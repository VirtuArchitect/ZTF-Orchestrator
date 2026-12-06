"""Opt-in image upload guard. No replacement, deletion or write retry.

Existing images require content evidence, not just a matching name. New images
use one v4 create request, task verification and independent content readback.
"""
from copy import deepcopy
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import ssl
import tempfile
import time
import urllib.parse
import urllib.request
import uuid

IMAGE_POLICY_VERSION = 2
ROOT = '/api/vmm/v4.0/content/images'
MAX_BYTES = 2 * 1024 * 1024


class ImageJournal:
    """Durable non-secret admission evidence, under the existing creation lock."""
    def __init__(self, pc):
        self.pc = pc
        root = Path(os.environ.get('ZTF_DATA_DIR', '/var/lib/ztf-orchestrator')) / 'runtime-state'
        if root.is_symlink():
            fail('The image submission evidence directory cannot be a symbolic link.')
        root.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.path = root / 'pc-image-creation-journal.json'
        if self.path.is_symlink():
            fail('Image submission evidence cannot be a symbolic link.')
        try:
            if self.path.exists():
                with self.path.open('rb') as stream:
                    raw = stream.read(MAX_BYTES + 1)
                if len(raw) > MAX_BYTES:
                    raise ValueError()
                self.data = json.loads(raw)
                if (not isinstance(self.data, dict) or set(self.data) != {'version', 'records'}
                        or type(self.data['version']) is not int or self.data['version'] != 1
                        or not isinstance(self.data['records'], dict)):
                    raise ValueError()
            else:
                self.data = {'version': 1, 'records': {}}
        except Exception:
            fail('Existing image submission evidence is unreadable; do not overwrite or replay it.')

    def key(self, wanted):
        return hashlib.sha256(json.dumps([self.pc, wanted['name']], separators=(',', ':')).encode()).hexdigest()

    def signature(self, wanted, placements):
        return hashlib.sha256(json.dumps([wanted, sorted(placements)], sort_keys=True, separators=(',', ':')).encode()).hexdigest()

    def save(self):
        raw = json.dumps(self.data, sort_keys=True, separators=(',', ':')).encode()
        if len(raw) > MAX_BYTES:
            fail('Image submission evidence is full; reconcile before another upload.')
        descriptor, name = tempfile.mkstemp(prefix='.image-journal-', dir=self.path.parent)
        try:
            with os.fdopen(descriptor, 'wb') as stream:
                stream.write(raw); stream.flush(); os.fsync(stream.fileno())
            os.replace(name, self.path)
            if os.name == 'posix':
                directory = os.open(self.path.parent, os.O_RDONLY | os.O_DIRECTORY)
                try:
                    os.fsync(directory)
                finally:
                    os.close(directory)
        finally:
            if os.path.exists(name):
                os.unlink(name)

    def check(self, wanted, placements, row, client):
        record = self.data['records'].get(self.key(wanted))
        if record is None:
            return
        if (not isinstance(record, dict) or record.get('intentSha256') != self.signature(wanted, placements)
                or record.get('state') not in {'uncertain', 'verified'}):
            fail('Prior image submission intent differs or is unreadable; reconcile without replay.')
        if row is None:
            fail('An earlier image submission is recorded but its image is absent; reconcile without replay.')
        if record['state'] == 'uncertain':
            task_id = record.get('taskId')
            if not task_id or client.task_status(task_id) != 'SUCCEEDED':
                fail('An earlier image submission remains uncertain; reconcile the original task without replay.')
            self.complete(wanted, row)
        elif record.get('imageUuid') != row.get('extId') or record.get('ownerUuid') != row.get('ownerExtId'):
            fail('A previously verified image changed identity or owner; no new upload is permitted.')

    def begin(self, wanted, placements):
        request_id = str(uuid.uuid4())
        self.data['records'][self.key(wanted)] = {'intentSha256': self.signature(wanted, placements),
            'state': 'uncertain', 'requestId': request_id}
        self.save()  # Must finish before a network mutation can be submitted.
        return request_id

    def task(self, wanted, task_id):
        self.data['records'][self.key(wanted)]['taskId'] = task_id
        self.save()

    def complete(self, wanted, row):
        self.data['records'][self.key(wanted)].update(state='verified', imageUuid=row['extId'], ownerUuid=row['ownerExtId'])
        self.save()


class ImageGuardError(ValueError):
    """Fixed operator-safe messages only."""


def fail(message):
    raise ImageGuardError(message)


def identity(value):
    try:
        parsed = uuid.UUID(value)
        if not parsed.int or str(parsed) != value:
            raise ValueError()
        return value
    except (ValueError, TypeError, AttributeError):
        fail('Checked image upload requires canonical non-nil UUIDs.')


def image_intent(data):
    identity(data.get('expected_pc_uuid'))
    if data.get('acknowledge_pc_wide') is not True:
        fail('Acknowledge PC-wide image scope before checked upload.')
    verify = data.get('verify_tls', True)
    reason = data.get('tls_bypass_reason', '')
    if type(verify) is not bool or not isinstance(reason, str) or len(reason) > 500 or any(ord(c) < 32 for c in reason):
        fail('Provide a boolean TLS setting and a bounded plain-text exception reason.')
    if not verify and len(reason.strip()) < 10:
        fail('A per-run TLS exception reason of at least ten characters is required.')
    images = data.get('images')
    if not isinstance(images, list) or not 1 <= len(images) <= 100:
        fail('Provide between one and 100 image intents.')
    names = set()
    for image in images:
        if not isinstance(image, dict) or set(image) - {'name', 'description', 'image_type', 'url', 'cluster_name_list', 'sha256', 'size_bytes'}:
            fail('Only documented checked image fields are accepted.')
        name = image.get('name')
        if not isinstance(name, str) or not name.strip() or len(name) > 256 or any(ord(c) < 32 for c in name) or name in names:
            fail('Provide unique bounded image names.')
        names.add(name)
        if image.get('image_type') not in {'DISK_IMAGE', 'ISO_IMAGE'}:
            fail('Checked upload supports disk and ISO images only.')
        if not isinstance(image.get('sha256'), str) or not re.fullmatch('[a-fA-F0-9]{64}', image['sha256']):
            fail('Each checked image requires its independently obtained SHA256 checksum.')
        if type(image.get('size_bytes')) is not int or not 0 < image['size_bytes'] <= 2**63 - 1:
            fail('Each checked image requires its exact positive size in bytes.')
        description = image.get('description', '')
        if not isinstance(description, str) or len(description) > 1000 or any(ord(c) < 32 for c in description):
            fail('Image descriptions must be bounded plain text.')
        clusters = image.get('cluster_name_list')
        if (not isinstance(clusters, list) or not 1 <= len(clusters) <= 100
                or any(not isinstance(c, str) or not c.strip() or len(c) > 256 or any(ord(ch) < 32 for ch in c) for c in clusters)
                or len(set(clusters)) != len(clusters)):
            fail('Provide unique explicit cluster names for image placement.')
        try:
            url = urllib.parse.urlsplit(image.get('url', ''))
            if url.scheme not in {'http', 'https'} or not url.hostname or url.username or url.password or url.fragment or any(ord(c) < 32 for c in image['url']):
                raise ValueError()
            url.port
        except (ValueError, TypeError, KeyError):
            fail('Provide an HTTP(S) image source without embedded credentials or fragments.')
    return deepcopy(images)


class ImageClient:
    """Bounded, uncached v4 transport with no redirects or mutation retry."""
    def __init__(self, data):
        image_intent(data)
        self.pc = data['expected_pc_uuid']
        session = data['pc_session']
        # The pinned 1.x transport exposes these only as private attributes.
        host = getattr(session, '_RestAPIUtil__IP_ADDRESS', None)
        port = getattr(session, '_RestAPIUtil__PORT', None)
        transport = getattr(session, '_RestAPIUtil__session', None)
        auth = getattr(transport, 'auth', None)
        try:
            if host != data.get('pc_ip') or getattr(session, '_RestAPIUtil__SSL_ENABLED', None) is not True:
                raise ValueError()
            netloc = '[' + host + ']' if ':' in host else host
            endpoint = urllib.parse.urlsplit('https://' + netloc + (port or ''))
            if endpoint.hostname != host.lower() or endpoint.username or endpoint.password or endpoint.path or endpoint.query or endpoint.fragment:
                raise ValueError()
            endpoint.port
            user, password = auth.username, auth.password
            if not isinstance(user, str) or not user or not isinstance(password, str) or not password:
                raise ValueError()
        except (ValueError, TypeError, AttributeError):
            fail('Checked upload requires the matching resolved HTTPS PC session.')
        self.base = endpoint.geturl()
        self.authorization = 'Basic ' + base64.b64encode((user + ':' + password).encode()).decode()
        context = ssl.create_default_context() if data.get('verify_tls', True) else ssl._create_unverified_context()

        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *args, **kwargs):
                return None

        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect(), urllib.request.HTTPSHandler(context=context))

    def request(self, method, path, body=None, request_id=None):
        if not (path.startswith(ROOT + '?') or path == '/api/prism/v4.0/config/domain-managers'
                or path.startswith('/api/clustermgmt/v4.0/config/clusters?')
                or path.startswith('/api/prism/v4.0/config/tasks/') or method == 'POST' and path == ROOT):
            fail('Unsupported image evidence request.')
        if method not in {'GET', 'POST'} or method == 'POST' and path != ROOT:
            fail('Only image creation and evidence readback are permitted.')
        headers = {'Authorization': self.authorization, 'Accept': 'application/json',
                   'Cache-Control': 'no-cache', 'Content-Type': 'application/json'}
        if method == 'POST':
            headers['Ntnx-Request-Id'] = request_id or str(uuid.uuid4())
        request = urllib.request.Request(self.base + path, method=method, headers=headers,
                                         data=json.dumps(body).encode() if body is not None else None)
        try:
            with self.opener.open(request, timeout=30) as response:
                if response.status != (202 if method == 'POST' else 200):
                    raise ValueError()
                raw = response.read(MAX_BYTES + 1)
                if len(raw) > MAX_BYTES:
                    raise ValueError()
                result = json.loads(raw)
                if not isinstance(result, dict) or 'data' not in result:
                    raise ValueError()
                return result
        except Exception:
            fail('Image evidence transport, TLS or response verification failed; reconcile without replay.')

    def read(self, path):
        return self.request('GET', path)

    def check_pc(self):
        result = self.read('/api/prism/v4.0/config/domain-managers')
        if (not isinstance(result.get('metadata'), dict)
                or type(result['metadata'].get('totalAvailableResults')) is not int or result['metadata']['totalAvailableResults'] != 1
                or not isinstance(result.get('data'), list) or len(result['data']) != 1
                or not isinstance(result['data'][0], dict) or result['data'][0].get('extId') != self.pc):
            fail('PC identity is missing, ambiguous or different from the selected target.')

    def inventory(self, root=ROOT):
        self.check_pc()
        rows, seen, total, page = [], set(), None, 0
        while True:
            result = self.read(root + '?' + urllib.parse.urlencode({'$page': page, '$limit': 100, '$orderby': 'name,extId'}))
            data, count = result.get('data'), result.get('metadata', {}).get('totalAvailableResults')
            if (type(count) is not int or not 0 <= count <= 50000 or total is not None and count != total
                    or not isinstance(data, list) or len(data) > 100 or len(rows) + len(data) > count
                    or not data and len(rows) != count):
                fail('Image or cluster inventory completeness could not be verified.')
            total = count
            for row in data:
                if not isinstance(row, dict) or not isinstance(row.get('name'), str) or not row['name'].strip():
                    fail('Image or cluster inventory identity is unreadable.')
                entity_id = identity(row.get('extId'))
                if entity_id in seen:
                    fail('Inventory repeats an identity; no upload is permitted.')
                seen.add(entity_id)
            rows.extend(data)
            if len(rows) == total:
                self.check_pc()
                return rows
            page += 1

    def task_status(self, task_id):
        if not isinstance(task_id, str) or not re.fullmatch(r'[A-Za-z0-9_+=:/.-]{1,256}', task_id):
            fail('The recorded image task identity is unreadable; reconcile without replay.')
        row = self.read('/api/prism/v4.0/config/tasks/' + urllib.parse.quote(task_id, safe=''))['data']
        if not isinstance(row, dict) or row.get('extId') != task_id:
            fail('Image creation task identity could not be verified.')
        return row.get('status')

    def create(self, wanted, placements, report, sleep=time.sleep, request_id=None, evidence=lambda task_id: None):
        body = {'name': wanted['name'], 'description': wanted.get('description', ''),
                'type': wanted['image_type'], 'sizeBytes': wanted['size_bytes'],
                'checksum': {'$objectType': 'vmm.v4.content.ImageSha256Checksum', 'hexDigest': wanted['sha256'].lower()},
                'source': {'$objectType': 'vmm.v4.content.UrlSource', 'url': wanted['url']},
                'clusterLocationExtIds': placements}
        task = self.request('POST', ROOT, body, request_id=request_id)['data']
        if (not isinstance(task, dict) or task.get('$objectType') != 'prism.v4.config.TaskReference'
                or not isinstance(task.get('extId'), str) or not re.fullmatch(r'[A-Za-z0-9_+=:/.-]{1,256}', task['extId'])):
            fail('Image creation acknowledgement has no verifiable task; reconcile without replay.')
        task_id = task['extId']
        evidence(task_id)
        report('Checked image creation task: ' + task_id + '. Reconcile this task on interruption; never replay an uncertain upload.')
        for _ in range(300):
            state = self.task_status(task_id)
            if state == 'SUCCEEDED':
                return
            if state not in {'QUEUED', 'RUNNING', 'PENDING'}:
                fail('Image creation task failed or has an unknown state; reconcile without replay.')
            sleep(2)
        fail('Image creation monitoring timed out; reconcile the recorded task without replay.')


def verified(row, wanted, placements, previous=None):
    checksum = row.get('checksum')
    locations = row.get('clusterLocationExtIds')
    if (row.get('$objectType') != 'vmm.v4.content.Image' or row.get('name') != wanted['name']
            or row.get('type') != wanted['image_type'] or type(row.get('sizeBytes')) is not int
            or row['sizeBytes'] != wanted['size_bytes'] or row.get('description') != wanted.get('description', '')
            or not isinstance(checksum, dict) or checksum.get('$objectType') != 'vmm.v4.content.ImageSha256Checksum'
            or not isinstance(checksum.get('hexDigest'), str) or checksum['hexDigest'].lower() != wanted['sha256'].lower()
            or not isinstance(locations, list) or any(not isinstance(value, str) for value in locations)
            or len(set(locations)) != len(locations) or set(locations) != set(placements)):
        fail('An image name matches but content, type, description or placement differs or is unreadable. No overwrite is permitted.')
    identity(row.get('extId')); identity(row.get('ownerExtId'))
    if previous and (row['extId'] != previous['extId'] or row['ownerExtId'] != previous['ownerExtId']):
        fail('Image identity or ownership changed; reconcile without replay.')
    return deepcopy(row)


class CheckedPcImages:
    def run(self, **kwargs):
        if 'existing_entity_policy' not in self.data:
            return super().run(**kwargs)
        self._image_checked, self._image_failed = True, False
        try:
            if self.data['existing_entity_policy'] != 'verify-or-create':
                fail('Unsupported existing-entity policy; image upload stopped.')
            from framework.helpers.existing_entities import creation_lock
            with creation_lock():
                result = super().run(**kwargs)
                if self._image_failed or self.exceptions:
                    fail('Checked image upload did not complete; reconcile before another attempt.')
                return result
        except Exception as error:
            self.logger.error(str(error) if isinstance(error, ImageGuardError) else 'Checked image upload failed; reconcile manually.')
            raise SystemExit(1) from None

    def _image_snapshot(self, final=False):
        clusters = self._image_client.inventory('/api/clustermgmt/v4.0/config/clusters')
        for wanted in self._image_wanted:
            observed = []
            for name in wanted['cluster_name_list']:
                matches = [row for row in clusters if row['name'] == name]
                if len(matches) != 1:
                    fail('Placement cluster identity became ambiguous; reconcile without replay.')
                observed.append(matches[0]['extId'])
            if observed != self._image_placements[wanted['name']]:
                fail('Placement cluster identity changed; reconcile without replay.')
        rows = self._image_client.inventory()
        for wanted in self._image_wanted:
            matches = [row for row in rows if row['name'] == wanted['name']]
            previous = self._image_expected.get(wanted['name'])
            if len(matches) > 1:
                fail('Multiple images share a requested name; no upload is permitted.')
            if matches:
                if previous is None and not final:
                    fail('A requested image appeared after preflight; reconcile without replay.')
                self._image_expected[wanted['name']] = verified(matches[0], wanted, self._image_placements[wanted['name']], previous)
            elif previous is not None or final:
                fail('A requested image is missing during verification; reconcile without replay.')

    def execute(self, **kwargs):
        if not getattr(self, '_image_checked', False):
            return self._existing_entities_original_execute(**kwargs)
        original = self.data.get('images')
        try:
            self._image_wanted = image_intent(self.data)
            if self.data.get('pc_api_version') == 'v3':
                from framework.helpers.pc_v3_checks import ImageClient as V3ImageClient
                self._image_client = V3ImageClient(self.data)
            else:
                self._image_client = ImageClient(self.data)
            journal = ImageJournal(self._image_client.pc)
            clusters = self._image_client.inventory('/api/clustermgmt/v4.0/config/clusters')
            self._image_placements = {}
            for wanted in self._image_wanted:
                ids = []
                for name in wanted['cluster_name_list']:
                    matches = [row for row in clusters if row['name'] == name]
                    if len(matches) != 1:
                        fail('Each placement cluster must resolve to one exact identity.')
                    ids.append(matches[0]['extId'])
                self._image_placements[wanted['name']] = ids
            rows = self._image_client.inventory()
            self._image_expected, missing = {}, []
            for wanted in self._image_wanted:
                matches = [row for row in rows if row['name'] == wanted['name']]
                if len(matches) > 1:
                    fail('Multiple images share a requested name; no upload is permitted.')
                if matches:
                    self._image_expected[wanted['name']] = verified(matches[0], wanted, self._image_placements[wanted['name']])
                else:
                    missing.append(wanted)
                journal.check(wanted, self._image_placements[wanted['name']], self._image_expected.get(wanted['name']), self._image_client)
            self._image_skipped = set(self._image_expected)
            for wanted in missing:
                self._image_snapshot()
                request_id = journal.begin(wanted, self._image_placements[wanted['name']])
                self.logger.info('Checked image request ID: ' + request_id + '. Reconcile this request if acknowledgement is lost.')
                self._image_client.create(wanted, self._image_placements[wanted['name']], self.logger.info,
                    request_id=request_id, evidence=lambda task_id: journal.task(wanted, task_id))
                rows = [row for row in self._image_client.inventory() if row['name'] == wanted['name']]
                if len(rows) != 1:
                    fail('Created image identity is missing or ambiguous; reconcile without replay.')
                self._image_expected[wanted['name']] = verified(rows[0], wanted, self._image_placements[wanted['name']])
                journal.complete(wanted, self._image_expected[wanted['name']])
            self._image_snapshot(final=True)
        except Exception as error:
            self._image_failed = True
            self.exceptions.append(str(error) if isinstance(error, ImageGuardError) else 'Image preflight, upload or readback failed; reconcile without replay.')
        finally:
            self.data['images'] = original

    def verify(self, **kwargs):
        if not getattr(self, '_image_checked', False):
            return self._existing_entities_original_verify(**kwargs)
        if self._image_failed:
            return
        try:
            self._image_snapshot(final=True)
            self.results['Image_Upload'] = {item['name']: 'PASS' for item in self._image_wanted}
            self.results['Existing_entity_check'] = {item['name']: 'ALREADY_CONFIGURED' if item['name'] in self._image_skipped else 'CREATED_AND_VERIFIED' for item in self._image_wanted}
            self.results['Existing_image_pc_uuid'] = self._image_client.pc
        except Exception as error:
            self._image_failed = True
            self.exceptions.append(str(error) if isinstance(error, ImageGuardError) else 'Image verification failed; reconcile without replay.')
