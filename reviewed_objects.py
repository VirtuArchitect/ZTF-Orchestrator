"""Explicit, single-use reviewed updates. Legacy creation paths never call this module.

Initial mutation adapter: PC v4.0 AHV VM description only, using If-Match.
No delete, replacement, power operation, shell fallback or automatic PUT retry.
"""
from copy import deepcopy
import base64
import hashlib
import json
import re
import ssl
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

import pc_unregistration as identities

WORKFLOW = 'review-existing-objects'
FILENAME = 'reviewed-object-plan.yml'
LOCK = threading.RLock()  # Single-process admission and evidence persistence.
EXECUTION_LOCK = threading.Lock()
TTL = 900
MAX_BYTES = 2 * 1024 * 1024
FIELDS = {'pc_endpoint', 'pc_credential', 'expected_pc_uuid', 'cluster_uuid', 'vm_uuid',
          'expected_name', 'description', 'verify_tls', 'tls_bypass_reason', 'source_job_id'}
COVERAGE = [
    {'entity': 'PC AHV VM', 'check': 'verify-or-create', 'update': 'description only; v4.0 and ETag required'},
    {'entity': 'PE VM', 'check': 'verify-or-create', 'update': 'unsupported; no validated conditional update adapter'},
    {'entity': 'PE/PC cluster VLAN subnet', 'check': 'verify-or-create', 'update': 'unsupported'},
    {'entity': 'PE container', 'check': 'verify-or-create', 'update': 'unsupported'},
    {'entity': 'Other Workflow 1.x entities / Calm / overlay / VPC', 'check': 'unsupported', 'update': 'unsupported'},
]


class ReviewError(ValueError):
    """Fixed, non-secret errors only."""


class PreconditionError(ReviewError):
    """The target definitively rejected a stale ETag without accepting the update."""


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=True)


def digest(value):
    return hashlib.sha256(canonical(value).encode()).hexdigest()


def intent(value):
    if not isinstance(value, dict) or set(value) - FIELDS or not FIELDS - {'verify_tls', 'tls_bypass_reason', 'source_job_id'} <= set(value):
        raise ReviewError('Provide only the documented PC VM description fields and credential reference.')
    result = deepcopy(value)
    try:
        result['pc_endpoint'] = identities.endpoint(value['pc_endpoint'])
        for field in ('expected_pc_uuid', 'cluster_uuid', 'vm_uuid'):
            result[field] = identities.cluster_uuid(value[field])
    except ValueError:
        raise ReviewError('Provide a specific HTTPS PC endpoint and canonical non-nil UUIDs.') from None
    if not isinstance(value['pc_credential'], str) or not re.fullmatch(r'[A-Za-z0-9_.-]{1,128}', value['pc_credential']):
        raise ReviewError('Select a saved credential reference, not a password.')
    for field, maximum in [('expected_name', 256), ('description', 1024), ('tls_bypass_reason', 200)]:
        text = value.get(field, '')
        if not isinstance(text, str) or len(text) > maximum or any(ord(c) < 32 or ord(c) == 127 for c in text):
            raise ReviewError('Names, descriptions and TLS reasons must be bounded plain text.')
    if not value['expected_name'].strip():
        raise ReviewError('Provide the expected VM name in addition to its UUID.')
    source = value.get('source_job_id', '')
    if not isinstance(source, str) or source and not re.fullmatch(r'[A-Za-z0-9_.-]{1,128}', source):
        raise ReviewError('The earlier job reference must be a bounded job identifier.')
    if source:
        result['source_job_id'] = source
    else:
        result.pop('source_job_id', None)
    result['verify_tls'] = value.get('verify_tls', True)
    if type(result['verify_tls']) is not bool:
        raise ReviewError('TLS verification must be a boolean.')
    result['tls_bypass_reason'] = value.get('tls_bypass_reason', '').strip() if not result['verify_tls'] else ''
    if not result['verify_tls'] and not result['tls_bypass_reason']:
        raise ReviewError('A TLS exception requires a per-run reason without credentials.')
    return result


class Client:
    def __init__(self, value, resolver):
        self.config = intent(value)
        self.base = self.config['pc_endpoint']
        try:
            username, password = resolver(self.config['pc_credential'])
            if not username or not password:
                raise ValueError()
            self.authorization = 'Basic ' + base64.b64encode(f'{username}:{password}'.encode()).decode()
        except Exception:
            raise ReviewError('The selected credential reference could not be resolved.') from None
        context = ssl.create_default_context() if self.config['verify_tls'] else ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        if not self.config['verify_tls']:
            context.check_hostname = False
            context.verify_mode = ssl.CERT_NONE

        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *args, **kwargs):
                return None

        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect(),
                                                 urllib.request.HTTPSHandler(context=context))

    def request(self, method, path, body=None, etag=None, request_id=None):
        headers = {'Authorization': self.authorization, 'Accept': 'application/json', 'Content-Type': 'application/json'}
        if method == 'PUT':
            if not etag or not request_id:
                raise ReviewError('Conditional update identity is missing.')
            headers.update({'If-Match': etag, 'Ntnx-Request-Id': request_id})
        req = urllib.request.Request(self.base + path, method=method, headers=headers,
                                     data=canonical(body).encode() if body is not None else None)
        try:
            with self.opener.open(req, timeout=30) as response:
                raw = response.read(MAX_BYTES + 1)
                if len(raw) > MAX_BYTES:
                    raise ValueError()
                result = json.loads(raw)
                if not isinstance(result, dict) or 'data' not in result:
                    raise ValueError()
                return result, response.headers.get('ETag', '')
        except urllib.error.HTTPError as error:
            if error.code == 412:
                raise PreconditionError('The object changed after review. Generate a new plan; no update retry was submitted.') from None
            raise ReviewError('The target rejected the request. Reconcile target state before another attempt.') from None
        except Exception as error:
            if isinstance(error, ReviewError):
                raise
            raise ReviewError('Transport, TLS or response verification failed. Reconcile before another attempt.') from None

    def snapshot(self):
        listing, _ = self.request('GET', '/api/prism/v4.0/config/domain-managers')
        rows = listing['data']
        if (not isinstance(rows, list) or len(rows) != 1 or not isinstance(rows[0], dict)
                or not isinstance(listing.get('metadata'), dict)
                or type(listing['metadata'].get('totalAvailableResults')) is not int
                or listing['metadata']['totalAvailableResults'] != 1
                or rows[0].get('extId') != self.config['expected_pc_uuid']):
            raise ReviewError('PC identity is missing, ambiguous or different from the reviewed target.')
        response, etag = self.request('GET', '/api/vmm/v4.0/ahv/config/vms/' + self.config['vm_uuid'])
        row = response['data']
        if (not isinstance(row, dict) or row.get('extId') != self.config['vm_uuid']
                or row.get('name') != self.config['expected_name']
                or row.get('cluster', {}).get('extId') != self.config['cluster_uuid']
                or row.get('$objectType') != 'vmm.v4.ahv.config.Vm'
                or not isinstance(row.get('description'), str) or len(row['description']) > 1024):
            raise ReviewError('The exact VM identity, cluster scope or description could not be verified.')
        if (not isinstance(etag, str) or not 1 <= len(etag) <= 256
                or any(ord(c) < 32 or ord(c) == 127 for c in etag)):
            raise ReviewError('A usable ETag is required; this target cannot perform reviewed updates.')
        return row, etag

    def update(self, row, etag, request_id):
        body = deepcopy(row)  # Nutanix v4 update contract: GET entity, change only description, PUT with ETag.
        body['description'] = self.config['description']
        response, _ = self.request('PUT', '/api/vmm/v4.0/ahv/config/vms/' + self.config['vm_uuid'], body, etag, request_id)
        task = response['data']
        if not isinstance(task, dict) or not str(task.get('$objectType', '')).endswith('.TaskReference'):
            raise ReviewError('The update response has no verifiable task. Reconcile before retrying.')
        task_id = task.get('extId')
        if not isinstance(task_id, str) or not re.fullmatch(r'[A-Za-z0-9_+=:/.-]{1,256}', task_id):
            raise ReviewError('The update task identity is unavailable. Reconcile before retrying.')
        return task_id

    def task(self, task_id):
        response, _ = self.request('GET', '/api/prism/v4.0/config/tasks/' + urllib.parse.quote(task_id, safe=''))
        task = response['data']
        if not isinstance(task, dict) or task.get('extId') != task_id:
            raise ReviewError('Task identity could not be verified.')
        return task.get('status')


def build_plan(value, client):
    selected = intent(value)
    row, etag = client.snapshot()
    before = row['description']
    return {'version': 1, 'workflow': WORKFLOW, 'intent': selected, 'objectUuid': selected['vm_uuid'],
            'etag': etag, 'snapshotSha256': digest(row), 'before': {'description': before},
            'after': {'description': selected['description']},
            'decision': 'ALREADY_CONFIGURED' if before == selected['description'] else 'UPDATE',
            'impact': 'Description only. No rename, power, sizing, disk, NIC or storage changes.'}


def execute(plan, client, authorize, evidence, cancelled=lambda: False, sleep=time.sleep):
    authorize()
    row, etag = client.snapshot()
    if etag != plan['etag'] or digest(row) != plan['snapshotSha256']:
        raise ReviewError('The target changed after review. Generate a new plan.')
    if plan['decision'] == 'ALREADY_CONFIGURED':
        return 'ALREADY_CONFIGURED'
    authorize()
    if cancelled():
        raise ReviewError('The job was cancelled before submission.')
    # Persist uncertainty BEFORE writing. A crash or lost response must never enable a replay.
    request_id = str(uuid.uuid4())
    evidence('uncertain', requestId=request_id)
    try:
        task_id = client.update(row, etag, request_id)
    except PreconditionError:
        evidence('rejected', result='STALE_ETAG_REJECTED')
        raise
    evidence('uncertain', taskId=task_id)
    for _ in range(60):
        authorize()
        if cancelled():
            raise ReviewError('Monitoring stopped after submission. Reconcile the recorded task; do not repeat the update.')
        state = client.task(task_id)
        if state == 'SUCCEEDED':
            current, _ = client.snapshot()
            # Every field explicitly mutated by this workflow must be read back.
            if current['description'] != plan['after']['description']:
                raise ReviewError('The task succeeded but requested description readback did not match.')
            stable = lambda value: {key: item for key, item in value.items() if key not in {'description', 'updateTime', 'links'}}
            if stable(current) != stable(row):
                raise ReviewError('Non-description properties changed during execution. Reconcile before another attempt.')
            evidence('verified', result='UPDATED_AND_VERIFIED')
            return 'UPDATED_AND_VERIFIED'
        if state in {'FAILED', 'CANCELED', 'CANCELLED'}:
            raise ReviewError('The target task did not succeed. Reconcile before another attempt.')
        if state not in {'QUEUED', 'RUNNING', 'PENDING'}:
            raise ReviewError('The target task status is unknown. Reconcile before another attempt.')
        sleep(2)
    raise ReviewError('Task monitoring timed out. Reconcile the recorded task; do not repeat the update.')
