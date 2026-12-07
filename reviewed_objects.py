"""Explicit, single-use reviewed updates. Legacy creation paths never call this module.

Conditional v4.0 adapters: reviewed metadata and cold VM resource corrections.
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
SIZING = {'num_sockets': 'numSockets', 'num_cores_per_socket': 'numCoresPerSocket', 'memory_size_mib': 'memorySizeBytes'}
CATEGORY = 'pc-category-description'
IMAGE = 'pc-image-description'
RESIZE = 'pc-vm-resize'
V3_RENAME = 'pc-v3-rename'
V3_RESIZE = 'pc-v3-vm-resize'
V3_CORRECTIONS = {V3_RENAME, V3_RESIZE}
RENAMES = {'pc-vm-rename', 'pc-vlan-rename', 'pc-image-rename', V3_RENAME}
V3_DESCRIPTION = 'pc-v3-description'
EXTENDED = RENAMES | {RESIZE, V3_DESCRIPTION} | V3_CORRECTIONS


def is_image(value):
    return operation(value) in {IMAGE, 'pc-image-rename'}


def is_subnet(value):
    return operation(value) in {'pc-vlan-description', 'pc-vlan-rename'}
READBACK_LIMITS = [
    {'property': 'Destructive and automatic operations', 'handling': 'No automatic shutdown, disk/NIC replacement, guest-customisation replay, image-content replacement or whole-pipeline replay. These are preservation boundaries, not missing version numbers. Use a separate reviewed migration or recovery procedure.'},
    {'property': 'PC VM image provenance', 'handling': 'Verified skip only when every requested source image resolves uniquely and the current disk source references match. Missing provenance requires manual review; never detach or recreate disks.'},
    {'property': 'Guest customization', 'handling': 'Creation-only. Existing objects require manual guest validation; never infer a match from a name or replay customization.'},
    {'property': 'PE VM boot/additional disks', 'handling': 'Creation-only inputs are blocked on an existing VM. Reconcile disk identity, content and ownership manually; no replacement adapter.'},
    {'property': 'Subnet virtual-switch mapping', 'handling': 'Existing creation intents with virtual_switch remain blocked until authoritative switch mapping is available. Do not remove the setting simply to force a skip.'},
    {'property': 'PE containers and other entity types', 'handling': 'Existing supported container properties may be verified for creation skips. Conflicts require manual reconciliation; no implicit update, migration or replacement.'},
]
COVERAGE = [
    {'entity': 'PC AHV VM', 'check': 'verify-or-create', 'update': 'description; exact-object name; powered-off CPU/memory increases and separately acknowledged reductions; v3 spec_version or v4.0 ETag required'},
    {'entity': 'PE VM', 'check': 'verify-or-create', 'update': 'unsupported; no validated conditional update adapter'},
    {'entity': 'PC cluster VLAN subnet', 'check': 'verify-or-create', 'update': 'description or exact-object name only; v3 spec_version or v4.0 ETag required'},
    {'entity': 'PE cluster VLAN subnet', 'check': 'verify-or-create', 'update': 'manual; no conditional adapter'},
    {'entity': 'PE container', 'check': 'verify-or-create', 'update': 'unsupported'},
    {'entity': 'PC user category', 'check': 'verify-or-create; explicit v3 or v4.0; exact user key/value pairs and PC-wide acknowledgement', 'update': 'description only through v4.0 and ETag; v3 existing values are never overwritten'},
    {'entity': 'PC disk / ISO image', 'check': 'verify-or-create; explicit v3 or v4.0; authoritative SHA256, size, type and placement required', 'update': 'description through v3 spec_version or v4.0 ETag; exact-object name through v3 spec_version or v4.0 ETag'},
    {'entity': 'PC address / service groups', 'check': 'verify-or-create through explicit v3; complete managed properties; system groups blocked', 'update': 'manual; no validated conditional group update'},
    {'entity': 'PC VPC / overlay networks', 'check': 'verify-or-create for regular VPCs through explicit v3; overlay subnet checks remain manual', 'update': 'v3 description or exact-object name only; address, routing and dependency changes remain manual'},
    {'entity': 'PC security policies', 'check': 'verify-or-create for the pinned Workflow 1.x v3 rule model; unreadable rules block', 'update': 'v3 description or exact-object name only; rule ordering, references and traffic changes remain manual'},
    {'entity': 'PC users / roles', 'check': 'unsupported; identity-provider and permission semantics must be verified', 'update': 'unsupported; credential replacement and privilege changes require separate authorization'},
    {'entity': 'PC protection policies / recovery plans', 'check': 'verify-or-create with complete v3 spec/status and dependency evidence', 'update': 'v3 description or exact-object name only; retention, sites and recovery ordering remain manual'},
    {'entity': 'NCM Self-Service / Calm blueprints (separate scope)', 'check': 'unsupported; NCM version and project-scoped revision comparison required', 'update': 'unsupported; updating a blueprint must not relaunch applications'},
    {'entity': 'SYSTEM / INTERNAL categories', 'check': 'blocked; protected category keys are never created or overwritten', 'update': 'blocked; no generic override for vendor-protected entities'},
    {'entity': 'Automatic whole-pipeline reconciliation', 'check': 'unsupported; checks are opt-in per creation script', 'update': 'blocked; completed work, approval intent and recovery retry boundaries are preserved'},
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
    if isinstance(value, dict) and value.get('operation') in V3_CORRECTIONS:
        from reviewed_pc_v3_corrections import intent as v3_intent
        return v3_intent(value)
    if isinstance(value, dict) and value.get('operation') == V3_DESCRIPTION:
        from reviewed_pc_v3 import intent as v3_intent
        return v3_intent(value)
    if not isinstance(value, dict):
        raise ReviewError('Provide a documented reviewed-update intent.')
    operation = value.get('operation', 'pc-vm-description')
    if not isinstance(operation, str) or operation not in {'pc-vm-description', 'pc-vm-sizing', 'pc-vlan-description', CATEGORY, IMAGE} | EXTENDED:
        raise ReviewError('This operation has no reviewed update adapter. Use the supported scope matrix.')
    allowed = FIELDS | {'operation'}
    required = FIELDS - {'verify_tls', 'tls_bypass_reason', 'source_job_id'}
    if operation in {'pc-vm-sizing', RESIZE}:
        allowed = (allowed - {'description'}) | set(SIZING)
        required = (required - {'description'}) | set(SIZING)
        if operation == RESIZE:
            allowed |= {'acknowledge_guest_requirements'}
            required |= {'acknowledge_guest_requirements'}
    elif operation in {'pc-vlan-description', 'pc-vlan-rename'}:
        allowed = (allowed - {'vm_uuid'}) | {'subnet_uuid'}
        required = (required - {'vm_uuid'}) | {'subnet_uuid'}
    elif operation == CATEGORY:
        fields = {'category_uuid', 'expected_key', 'expected_value', 'acknowledge_pc_wide'}
        allowed = (allowed - {'vm_uuid', 'cluster_uuid', 'expected_name'}) | fields
        required = (required - {'vm_uuid', 'cluster_uuid', 'expected_name'}) | fields
    elif operation in {IMAGE, 'pc-image-rename'}:
        allowed = (allowed - {'vm_uuid', 'cluster_uuid'}) | {'image_uuid', 'acknowledge_pc_wide'}
        required = (required - {'vm_uuid', 'cluster_uuid'}) | {'image_uuid', 'acknowledge_pc_wide'}
    if operation in RENAMES:
        allowed = (allowed - {'description'}) | {'new_name', 'acknowledge_name_references'}
        required = (required - {'description'}) | {'new_name', 'acknowledge_name_references'}
    if set(value) - allowed or not required <= set(value):
        raise ReviewError('Provide only the documented fields for the selected operation and a saved credential reference.')
    result = deepcopy(value)
    try:
        result['pc_endpoint'] = identities.endpoint(value['pc_endpoint'])
        fields = ('expected_pc_uuid', 'image_uuid') if is_image(value) else ('expected_pc_uuid', 'category_uuid') if operation == CATEGORY else (
            'expected_pc_uuid', 'cluster_uuid', 'subnet_uuid' if is_subnet(value) else 'vm_uuid')
        for field in fields:
            result[field] = identities.cluster_uuid(value[field])
    except ValueError:
        raise ReviewError('Provide a specific HTTPS PC endpoint and canonical non-nil UUIDs.') from None
    if not isinstance(value['pc_credential'], str) or not re.fullmatch(r'[A-Za-z0-9_.-]{1,128}', value['pc_credential']):
        raise ReviewError('Select a saved credential reference, not a password.')
    for field, maximum in [('expected_name', 128 if operation == 'pc-vlan-description' else 256), ('description', 1000 if operation in {'pc-vlan-description', IMAGE} else 1024), ('tls_bypass_reason', 200)]:
        text = value.get(field, '')
        if not isinstance(text, str) or len(text) > maximum or any(ord(c) < 32 or ord(c) == 127 for c in text):
            raise ReviewError('Names, descriptions and TLS reasons must be bounded plain text.')
    if operation in RENAMES:
        name = value['new_name']
        maximum = 128 if is_subnet(value) else 256
        if (not isinstance(name, str) or not name.strip() or name != name.strip() or len(name) > maximum
                or any(ord(c) < 32 or ord(c) == 127 for c in name)):
            raise ReviewError('Provide a bounded new name without control characters or surrounding whitespace.')
        if value['acknowledge_name_references'] is not True:
            raise ReviewError('Acknowledge that external name-based references must be reviewed separately.')
        if operation == 'pc-vm-rename' and re.search(r'(^|[-_])(cvm|pcvm|prism)([-_]|$)', name, re.I):
            raise ReviewError('Infrastructure-reserved VM names cannot be requested by this operation.')
    if operation == CATEGORY:
        if value['acknowledge_pc_wide'] is not True:
            raise ReviewError('Acknowledge that this category description is PC-wide, not cluster-scoped.')
        for field in ('expected_key', 'expected_value'):
            text = value[field]
            if (not isinstance(text, str) or not text.strip() or len(text) > 64
                    or text.startswith('$') or '/' in text or any(ord(c) < 32 or ord(c) == 127 for c in text)):
                raise ReviewError('Provide the exact category key and value as bounded plain text, without a leading dollar sign or slash.')
    elif not value['expected_name'].strip():
        raise ReviewError('Provide the expected object name in addition to its UUID.')
    if is_image(value) and value['acknowledge_pc_wide'] is not True:
        raise ReviewError('Acknowledge that this image description is PC-wide, not cluster-scoped.')
    if operation in {'pc-vm-sizing', RESIZE}:
        for field, maximum in [('num_sockets', 64), ('num_cores_per_socket', 64), ('memory_size_mib', 4194304)]:
            if type(value[field]) is not int or not 1 <= value[field] <= maximum:
                raise ReviewError('CPU and memory values must be positive bounded integers.')
        if value['num_sockets'] * value['num_cores_per_socket'] > 256 or value['memory_size_mib'] % 1024:
            raise ReviewError('Use at most 256 vCPUs and whole GiB memory increments.')
        if operation == RESIZE and value['acknowledge_guest_requirements'] is not True:
            raise ReviewError('Acknowledge that the requested CPU and memory meet guest and application requirements.')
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


def operation(value):
    return value.get('operation', 'pc-vm-description')


def object_uuid(value):
    if operation(value) in {V3_DESCRIPTION} | V3_CORRECTIONS:
        return value['entity_uuid']
    if is_image(value):
        return value['image_uuid']
    if operation(value) == CATEGORY:
        return value['category_uuid']
    return value['subnet_uuid'] if is_subnet(value) else value['vm_uuid']


def confirmation(plan):
    if operation(plan['intent']) in V3_CORRECTIONS:
        return ('RENAME PC V3 OBJECT ' if operation(plan['intent']) == V3_RENAME else 'RESIZE PC V3 POWERED-OFF VM ') + plan['objectUuid']
    if operation(plan['intent']) == V3_DESCRIPTION:
        return 'UPDATE PC V3 DESCRIPTION ' + plan['objectUuid']
    verb = {'pc-vm-description': 'UPDATE DESCRIPTION', 'pc-vm-sizing': 'INCREASE VM RESOURCES',
            'pc-vlan-description': 'UPDATE SUBNET DESCRIPTION', CATEGORY: 'UPDATE PC CATEGORY DESCRIPTION', IMAGE: 'UPDATE PC IMAGE DESCRIPTION',
            RESIZE: 'RESIZE POWERED-OFF VM', 'pc-vm-rename': 'RENAME PC VM',
            'pc-vlan-rename': 'RENAME PC VLAN SUBNET', 'pc-image-rename': 'RENAME PC IMAGE'}[operation(plan['intent'])]
    return verb + ' ' + plan['objectUuid']


def desired(value):
    if operation(value) in V3_CORRECTIONS:
        from reviewed_pc_v3_corrections import desired as v3_desired
        return v3_desired(value)
    if operation(value) in {'pc-vm-sizing', RESIZE}:
        return {target: value[source] * (1048576 if source == 'memory_size_mib' else 1)
                for source, target in SIZING.items()}
    if operation(value) in RENAMES:
        return {'name': value['new_name']}
    return {'description': value['description']}


def resource_path(value):
    if is_image(value):
        return '/api/vmm/v4.0/content/images/' + object_uuid(value)
    if operation(value) == CATEGORY:
        return '/api/prism/v4.0/config/categories/' + object_uuid(value)
    root = '/api/networking/v4.0/config/subnets/' if is_subnet(value) else '/api/vmm/v4.0/ahv/config/vms/'
    return root + object_uuid(value)


def managed_properties(value, row):
    if operation(value) in V3_CORRECTIONS:
        from reviewed_pc_v3_corrections import properties
        return properties(value, row)
    if operation(value) == V3_DESCRIPTION:
        from reviewed_pc_v3 import properties
        return properties(value, row)
    requested = desired(value)
    if is_image(value):
        checksum = row.get('checksum')
        if (row.get('extId') != value['image_uuid'] or row.get('name') != value['expected_name']
                or row.get('$objectType') != 'vmm.v4.content.Image'
                or row.get('type') not in {'DISK_IMAGE', 'ISO_IMAGE'}
                or type(row.get('sizeBytes')) is not int or row['sizeBytes'] <= 0
                or 'description' not in row or row['description'] is not None and (
                    not isinstance(row['description'], str) or len(row['description']) > 1000)
                or not isinstance(checksum, dict)
                or (checksum.get('$objectType'), len(checksum.get('hexDigest', '')) if isinstance(checksum.get('hexDigest'), str) else 0)
                    not in {('vmm.v4.content.ImageSha256Checksum', 64), ('vmm.v4.content.ImageSha1Checksum', 40)}
                or not re.fullmatch(r'[a-fA-F0-9]+', checksum.get('hexDigest', ''))):
            raise ReviewError('The exact disk/ISO image identity, description, size or checksum is unreadable or unsupported.')
        try:
            if identities.cluster_uuid(row.get('ownerExtId')) != row.get('ownerExtId'):
                raise ValueError()
            for field in ('categoryExtIds', 'clusterLocationExtIds'):
                ids = row.get(field)
                if not isinstance(ids, list) or len(ids) != len(set(ids)):
                    raise ValueError()
                for identity in ids:
                    if identities.cluster_uuid(identity) != identity:
                        raise ValueError()
        except (ValueError, TypeError):
            raise ReviewError('Readable image ownership, category and location UUIDs are required.') from None
    if operation(value) == CATEGORY:
        if (row.get('extId') != value['category_uuid'] or row.get('$objectType') != 'prism.v4.config.Category'
                or row.get('key') != value['expected_key'] or row.get('value') != value['expected_value']
                or row.get('type') != 'USER' or 'description' not in row
                or row['description'] is not None and (not isinstance(row['description'], str) or len(row['description']) > 1024)):
            raise ReviewError('The exact user-category identity, key/value or description could not be verified. System and internal categories are unsupported.')
        try:
            if identities.cluster_uuid(row.get('ownerUuid')) != row.get('ownerUuid'):
                raise ValueError()
        except (ValueError, TypeError):
            raise ReviewError('A readable, canonical category owner UUID is required; ownership changes are unsupported.') from None
    elif not is_image(value) and any(field not in row or type(row[field]) is not type(wanted) for field, wanted in requested.items()):
        raise ReviewError('Requested properties lack authoritative readable evidence.')
    if operation(value) in {'pc-vm-sizing', RESIZE}:
        if (row.get('powerState') != 'OFF' or row.get('isAgentVm') is not False
                or row.get('isCpuPassthroughEnabled') is not False
                or row.get('isVcpuHardPinningEnabled') is not False
                or row.get('numThreadsPerCore') != 1 or row.get('numNumaNodes') != 1
                or type(row.get('numThreadsPerCore')) is not int or type(row.get('numNumaNodes')) is not int
                or row.get('gpus') or row.get('vtpmConfig') or row.get('protectionType') != 'UNPROTECTED'
                or row.get('isCrossClusterMigrationInProgress') is not False
                or re.search(r'(^|[-_])(cvm|pcvm|prism)([-_]|$)', row.get('name', ''), re.I)):
            raise ReviewError('Resource changes require a powered-off, unprotected ordinary VM with readable standard CPU topology and no agent, passthrough, pinning, GPU, vTPM or migration state. No power action is performed.')
        if any(row[key] <= 0 or operation(value) == 'pc-vm-sizing' and requested[key] < row[key] for key in requested):
            raise ReviewError('Resource decreases are not supported. Review increases only.')
    return {field: row[field] for field in requested}, requested


def plan_version(value):
    if operation(value) in V3_CORRECTIONS:
        return 7
    if operation(value) == V3_DESCRIPTION:
        return 6
    return 5 if operation(value) in EXTENDED else 4 if operation(value) == IMAGE else 3 if operation(value) == CATEGORY else 1 if operation(value) == 'pc-vm-description' else 2


def protected_properties(value, row):
    if operation(value) in V3_CORRECTIONS:
        from reviewed_pc_v3_corrections import protected
        return protected(value, row)
    if operation(value) == V3_DESCRIPTION:
        from reviewed_pc_v3 import protected
        return protected(row)
    return {key: item for key, item in row.items()
            if key not in set(desired(value)) | {'updateTime', 'lastUpdateTime', 'links'}}


def readback_snapshot(plan, client):
    return client.snapshot(readback=True) if operation(plan['intent']) in RENAMES else client.snapshot()


def image_protected(row):
    # Never persist source URLs/credentials; compare their digest with all other fetched properties.
    return {key: value for key, value in row.items() if key not in {'description', 'lastUpdateTime', 'links'}}


def stable_properties(row, fields):
    return {key: value for key, value in row.items() if key not in set(fields) | {'updateTime', 'links'}}


def verify_readback(plan, before, current):
    selected = plan['intent']
    if operation(selected) in RENAMES:
        selected = dict(selected, expected_name=selected['new_name'])
    observed, _ = managed_properties(selected, current)
    if observed != plan['after']:
        raise ReviewError('The update completed but requested property readback did not match.')
    if operation(plan['intent']) in EXTENDED:
        if digest(protected_properties(plan['intent'], current)) != plan.get('protectedSha256'):
            raise ReviewError('Protected object properties changed; reconcile without repeating the update.')
    elif operation(plan['intent']) == IMAGE:
        if digest(image_protected(current)) != plan.get('protectedSha256'):
            raise ReviewError('Protected image properties changed. Reconcile manually before another attempt.')
    elif operation(plan['intent']) == CATEGORY:
        if digest(stable_properties(current, plan['after'])) != plan.get('protectedSha256'):
            raise ReviewError('Protected category properties changed. Reconcile manually before another attempt.')
    elif stable_properties(current, plan['after']) != stable_properties(before, plan['after']):
        raise ReviewError('Non-description properties changed during execution. Reconcile before another attempt.')


class Client:
    def __new__(cls, value, resolver):
        if isinstance(value, dict) and value.get('operation') in V3_CORRECTIONS:
            from reviewed_pc_v3_corrections import Client as V3Client
            return V3Client(value, resolver)
        if isinstance(value, dict) and value.get('operation') == V3_DESCRIPTION:
            from reviewed_pc_v3 import Client as V3Client
            return V3Client(value, resolver)
        return super().__new__(cls)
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

    def request(self, method, path, body=None, etag=None, request_id=None, expected_status=None):
        headers = {'Authorization': self.authorization, 'Accept': 'application/json', 'Content-Type': 'application/json'}
        if method == 'PUT':
            if not etag or not request_id:
                raise ReviewError('Conditional update identity is missing.')
            headers.update({'If-Match': etag, 'Ntnx-Request-Id': request_id})
        req = urllib.request.Request(self.base + path, method=method, headers=headers,
                                     data=canonical(body).encode() if body is not None else None)
        try:
            with self.opener.open(req, timeout=30) as response:
                if expected_status is not None and response.status != expected_status:
                    raise ReviewError('The target returned an unsupported update contract. Reconcile manually; no replay is permitted.')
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

    def snapshot(self, readback=False):
        selected = self.config
        if readback:
            if operation(selected) not in RENAMES:
                raise ReviewError('Readback identity switching is limited to explicit rename plans.')
            selected = dict(selected, expected_name=selected['new_name'])
        listing, _ = self.request('GET', '/api/prism/v4.0/config/domain-managers')
        rows = listing['data']
        if (not isinstance(rows, list) or len(rows) != 1 or not isinstance(rows[0], dict)
                or not isinstance(listing.get('metadata'), dict)
                or type(listing['metadata'].get('totalAvailableResults')) is not int
                or listing['metadata']['totalAvailableResults'] != 1
                or rows[0].get('extId') != self.config['expected_pc_uuid']):
            raise ReviewError('PC identity is missing, ambiguous or different from the reviewed target.')
        response, etag = self.request('GET', resource_path(self.config))
        row = response['data']
        subnet = is_subnet(self.config)
        category = operation(self.config) == CATEGORY
        if not isinstance(row, dict):
            raise ReviewError('The object response is unreadable.')
        if not is_image(self.config) and not category and (row.get('extId') != object_uuid(self.config)
                or row.get('name') != selected['expected_name']
                or (row.get('clusterReference') if subnet else row.get('cluster', {}).get('extId')) != self.config['cluster_uuid']
                or row.get('$objectType') != ('networking.v4.config.Subnet' if subnet else 'vmm.v4.ahv.config.Vm')
                or (operation(self.config) not in {'pc-vm-sizing', RESIZE} and
                    (not isinstance(row.get('description'), str) or len(row['description']) > (1000 if subnet else 1024)))):
            raise ReviewError('The exact VM identity, cluster scope or description could not be verified.')
        if subnet and (row.get('subnetType') != 'VLAN' or row.get('vpcReference')
                       or type(row.get('networkId')) is not int or not 0 <= row['networkId'] <= 4094):
            raise ReviewError('Only a verified cluster-scoped VLAN subnet can use this adapter. Overlay and VPC updates require manual review.')
        managed_properties(selected, row)
        if operation(self.config) == 'pc-vm-rename' and (row.get('isAgentVm') is not False
                or re.search(r'(^|[-_])(cvm|pcvm|prism)([-_]|$)', row.get('name', ''), re.I)):
            raise ReviewError('Rename requires a verified ordinary VM; agent and infrastructure VMs are blocked.')
        if (not isinstance(etag, str) or not 1 <= len(etag) <= 256
                or any(ord(c) < 32 or ord(c) == 127 for c in etag)):
            raise ReviewError('A usable ETag is required; this target cannot perform reviewed updates.')
        return row, etag

    def check_name(self, readback=False):
        """Complete PC-wide collision checks; no filter may hide duplicates."""
        if operation(self.config) not in RENAMES:
            raise ReviewError('Name checks require an explicit rename operation.')
        root = resource_path(self.config).rsplit('/', 1)[0]
        expected = self.config['new_name'] if readback else self.config['expected_name']
        names = {self.config['expected_name'].casefold(), self.config['new_name'].casefold()}
        rows, seen, total, page, selected = 0, set(), None, 0, False
        while True:
            response, _ = self.request('GET', root + '?' + urllib.parse.urlencode(
                {'$page': page, '$limit': 100, '$orderby': 'name,extId'}), expected_status=200)
            metadata = response.get('metadata')
            count = metadata.get('totalAvailableResults') if isinstance(metadata, dict) else None
            data = response.get('data')
            if (type(count) is not int or not 0 <= count <= 50000 or total is not None and count != total
                    or not isinstance(data, list) or len(data) > 100 or rows + len(data) > count
                    or not data and rows != count):
                raise ReviewError('Complete name collision inventory could not be verified.')
            total = count
            for row in data:
                if not isinstance(row, dict) or not isinstance(row.get('name'), str) or not row['name'].strip():
                    raise ReviewError('The name collision inventory contains unreadable identities.')
                try:
                    identity = identities.cluster_uuid(row.get('extId'))
                except ValueError:
                    raise ReviewError('The name collision inventory contains unreadable identities.') from None
                if identity in seen:
                    raise ReviewError('The name collision inventory repeats an object identity.')
                seen.add(identity)
                if identity == object_uuid(self.config):
                    if row['name'] != expected:
                        raise ReviewError('The selected name changed during collision checks.')
                    selected = True
                elif row['name'].casefold() in names:
                    raise ReviewError('A current or requested name is already used by another object; no rename is permitted.')
            rows += len(data)
            if rows == total:
                if not selected:
                    raise ReviewError('The exact selected object is missing from the complete name inventory.')
                return
            page += 1

    def update(self, row, etag, request_id):
        managed_properties(self.config, row)
        if operation(self.config) == CATEGORY:
            # Category v4.0 updates are synchronous. Never send associations or accept an async fallback.
            body = {key: row[key] for key in ('extId', 'key', 'value', 'type', 'ownerUuid')}
            body['description'] = self.config['description']
            response, _ = self.request('PUT', resource_path(self.config), body, etag, request_id, expected_status=200)
            message = response['data']
            if (not isinstance(message, dict) or message.get('$objectType') != 'prism.v4.error.AppMessage'
                    or message.get('severity') != 'INFO' or not isinstance(message.get('code'), str)
                    or not 1 <= len(message['code']) <= 256):
                raise ReviewError('Category acknowledgement could not be verified. Reconcile manually; no replay is permitted.')
            return None
        body = deepcopy(row)  # Retain unmanaged properties; never replace the object.
        if operation(self.config) in EXTENDED and not is_image(self.config):
            # Creation inputs and power transitions are never replayed by a
            # name/resource correction. Preserve them in protected readback.
            for key in ('guestCustomization', 'source', 'powerState'):
                body.pop(key, None)
        if is_image(self.config):
            # Source is an import input, not metadata: never replay URLs, VM disks or credentials.
            body = {key: deepcopy(row[key]) for key in ('name', 'type', 'categoryExtIds')}
            if operation(self.config) == 'pc-image-rename':
                body['description'] = row['description']
        body.update(desired(self.config))
        if is_image(self.config) or operation(self.config) in EXTENDED:
            response, _ = self.request('PUT', resource_path(self.config), body, etag, request_id, expected_status=202)
        else:
            response, _ = self.request('PUT', resource_path(self.config), body, etag, request_id)
        task = response['data']
        if (is_image(self.config) or operation(self.config) in EXTENDED) and (not isinstance(task, dict) or task.get('$objectType') != 'prism.v4.config.TaskReference'):
            raise ReviewError('The image update response has no authoritative task. No replay is permitted.')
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
    if operation(selected) in RENAMES:
        client.check_name()
    before, after = managed_properties(selected, row)
    impact = {V3_RENAME: 'Exact-object name only through the conditional v3 contract. Complete PC-wide collision checks and external name-reference acknowledgement are required. No guest hostname, rule, routing, retention, ownership, image source or workload change.',
              V3_RESIZE: 'Explicit powered-off ordinary AHV VM CPU/memory correction, including acknowledged reductions, through v3 spec_version. Preserve power, standard CPU/NUMA topology, disks, NICs, guest inputs and ownership. No power action or pipeline replay.',
              V3_DESCRIPTION: 'Description only, by exact PC and object UUID. Preserve the fetched v3 specification and use spec_version concurrency. No name, resource, rule, routing, retention, ownership, application or workload changes. PC 2024.2.0.5+ evidence required.',
              'pc-vm-description': 'Description only. No rename, power, sizing, disk, NIC or storage changes.',
              'pc-vm-sizing': 'Powered-off VM CPU/memory increases only. Capacity is validated by the target. No power, topology, disk, NIC or storage operation.',
              'pc-vlan-description': 'VLAN subnet description only. No VLAN ID, IP, DHCP, routing or virtual-switch changes.',
              IMAGE: 'PC-wide image description only. No import, file upload, rename, owner, category, placement or content change. Conditional v4.0 task and protected-property readback required.',
              CATEGORY: 'PC-wide user-category description only. Key, value, owner and entity/policy associations are not modified. Synchronous v4.0 acknowledgement and readback required.',
              RESIZE: 'Explicit powered-off ordinary VM CPU/memory resize, including reductions. Verify guest/application requirements; the VM stays powered off. No power, topology, disk or NIC change.',
              'pc-vm-rename': 'Name only, by exact PC/cluster/VM UUID. Review external name-based references separately. No power, guest hostname, disk or NIC change.',
              'pc-vlan-rename': 'VLAN subnet name only, by exact PC/cluster/subnet UUID. No VLAN ID, IP, DHCP, routing or virtual-switch change. Review external name-based references separately.',
              'pc-image-rename': 'PC-wide image name only. Review external name-based references separately. Content, checksum, description, owner, categories and locations stay unchanged; no source is replayed.'}[operation(selected)]
    plan = {'version': plan_version(selected),
            'workflow': WORKFLOW, 'intent': selected, 'objectUuid': object_uuid(selected),
            'etag': etag, 'snapshotSha256': digest(row), 'before': before, 'after': after,
            'decision': 'ALREADY_CONFIGURED' if before == after else 'UPDATE', 'impact': impact}
    if operation(selected) == CATEGORY:
        plan['protectedSha256'] = digest(stable_properties(row, after))
    if operation(selected) == IMAGE:
        plan['protectedSha256'] = digest(image_protected(row))
    if operation(selected) in EXTENDED:
        plan['protectedSha256'] = digest(protected_properties(selected, row))
    return plan


def execute(plan, client, authorize, evidence, cancelled=lambda: False, sleep=time.sleep):
    expected_version = plan_version(plan['intent'])
    if plan.get('version') != expected_version:
        raise ReviewError('Unsupported plan version. Generate a fresh plan for this operation.')
    authorize()
    row, etag = client.snapshot()
    before, after = managed_properties(plan['intent'], row)
    if before != plan['before'] or after != plan['after']:
        raise ReviewError('The plan properties differ from the selected operation. Generate a new plan.')
    if operation(plan['intent']) == IMAGE and digest(image_protected(row)) != plan.get('protectedSha256'):
        raise ReviewError('The protected image snapshot differs from the plan. Generate a new plan.')
    if operation(plan['intent']) == CATEGORY and digest(stable_properties(row, after)) != plan.get('protectedSha256'):
        raise ReviewError('The protected category snapshot differs from the plan. Generate a new plan.')
    if operation(plan['intent']) in EXTENDED and digest(protected_properties(plan['intent'], row)) != plan.get('protectedSha256'):
        raise ReviewError('Protected object properties differ from the plan. Generate a new plan.')
    if etag != plan['etag'] or digest(row) != plan['snapshotSha256']:
        raise ReviewError('The target changed after review. Generate a new plan.')
    if plan['decision'] == 'ALREADY_CONFIGURED':
        return 'ALREADY_CONFIGURED'
    if operation(plan['intent']) in RENAMES:
        client.check_name()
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
    if operation(plan['intent']) == CATEGORY:
        if task_id is not None:
            raise ReviewError('Unsupported category completion contract. Manual reconciliation is required.')
        evidence('uncertain', responseVerified=True)
        authorize()
        if cancelled():
            raise ReviewError('Readback stopped after submission. Reconcile the acknowledged update; do not repeat it.')
        current, _ = client.snapshot()
        verify_readback(plan, row, current)
        evidence('verified', result='UPDATED_AND_VERIFIED')
        return 'UPDATED_AND_VERIFIED'
    evidence('uncertain', taskId=task_id)
    for _ in range(60):
        authorize()
        if cancelled():
            raise ReviewError('Monitoring stopped after submission. Reconcile the recorded task; do not repeat the update.')
        state = client.task(task_id)
        if state == 'SUCCEEDED':
            current, _ = readback_snapshot(plan, client)
            if operation(plan['intent']) in RENAMES:
                client.check_name(readback=True)
            # Every field explicitly mutated by this workflow must be read back.
            verify_readback(plan, row, current)
            evidence('verified', result='UPDATED_AND_VERIFIED')
            return 'UPDATED_AND_VERIFIED'
        if state in {'FAILED', 'CANCELED', 'CANCELLED'}:
            raise ReviewError('The target task did not succeed. Reconcile before another attempt.')
        if state not in {'QUEUED', 'RUNNING', 'PENDING'}:
            raise ReviewError('The target task status is unknown. Reconcile before another attempt.')
        sleep(2)
    raise ReviewError('Task monitoring timed out. Reconcile the recorded task; do not repeat the update.')
