"""Explicit PC 2024.2.0.5+ contracts for checked Workflow 1.x creation.

No batch API, redirects, write retry, replacement or implicit update. A durable
journal is written before submission. Legacy execution without the policy is unchanged.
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

V3_POLICY_VERSION = 1
ROOT = '/api/nutanix/v3/'
KINDS = {'vpcs': 'vpc', 'address_groups': 'address_group', 'service_groups': 'service_group',
         'network_security_rules': 'network_security_rule', 'protection_rules': 'protection_rule',
         'recovery_plans': 'recovery_plan', 'vms': 'vm', 'subnets': 'subnet', 'images': 'image', 'clusters': 'cluster'}
BATCH_RESOURCES = {'address_groups', 'service_groups', 'network_security_rules', 'protection_rules', 'recovery_plans', 'vpcs'}
NAMED_ACTIONS = {'CreateAddressGroups', 'CreateServiceGroups', 'CreateNetworkSecurityPolicy', 'CreateProtectionPolicy', 'CreateRecoveryPlan', 'CreateVPC'}
CONFIG_KEYS = {'existing_entity_policy','pc_api_version','expected_pc_uuid','acknowledge_pc_wide','verify_tls',
               'tls_bypass_reason','pc_ip','pc_credential','vaults','vault_to_use','categories','address_groups',
               'service_groups','security_policies','protection_rules','recovery_plans','remote_azs'}
MAX_BYTES = 2 * 1024 * 1024

class CheckError(ValueError):
    pass

def fail(message):
    raise CheckError(message)

def identity(value):
    try:
        parsed = uuid.UUID(value)
        if not parsed.int or str(parsed) != value:
            raise ValueError()
        return value
    except (ValueError, TypeError, AttributeError):
        fail('Provide a canonical non-nil PC/object UUID.')

def supported_version(value):
    if not isinstance(value, str):
        return False
    match = re.fullmatch(r'(?:pc\.)?(\d+(?:\.\d+){1,4})', value)
    if not match:
        return False
    parts = tuple(int(p) for p in match[1].split('.'))
    return (7 <= parts[0] < 100) or parts + (0,) * (4-len(parts)) >= (2024, 2, 0, 5)

def scope(data):
    if data.get('existing_entity_policy') != 'verify-or-create' or data.get('pc_api_version') != 'v3':
        fail('Select the explicit v3 checked-creation contract.')
    identity(data.get('expected_pc_uuid'))
    if data.get('acknowledge_pc_wide') is not True:
        fail('Acknowledge the PC-wide checked-creation scope.')
    if type(data.get('verify_tls', True)) is not bool:
        fail('TLS verification must be a boolean.')
    if not data.get('verify_tls', True) and (not isinstance(data.get('tls_bypass_reason'), str)
            or not 10 <= len(data['tls_bypass_reason'].strip()) <= 500):
        fail('Provide a bounded per-run TLS exception reason.')

class Client:
    def __init__(self, data, credentials=None, endpoint=None):
        self.reviewed_update = False
        self.data = data
        self.pc = identity(data.get('expected_pc_uuid'))
        if credentials is None:
            session = data['pc_session']
            host = getattr(session, '_RestAPIUtil__IP_ADDRESS', None)
            port = getattr(session, '_RestAPIUtil__PORT', None)
            auth = getattr(getattr(session, '_RestAPIUtil__session', None), 'auth', None)
            if host != data.get('pc_ip') or getattr(session, '_RestAPIUtil__SSL_ENABLED', None) is not True:
                fail('The resolved HTTPS PC session does not match the reviewed endpoint.')
            endpoint = 'https://' + ('['+host+']' if ':' in host else host) + (port or '')
            credentials = auth.username, auth.password
        try:
            target = urllib.parse.urlsplit(endpoint)
            if target.scheme != 'https' or not target.hostname or target.username or target.password or target.path or target.query or target.fragment:
                raise ValueError()
            target.port
            user, password = credentials
            if not all(isinstance(s, str) and s for s in (user, password)):
                raise ValueError()
        except (ValueError, TypeError, AttributeError):
            fail('Provide a resolved credential and specific HTTPS PC endpoint.')
        self.base = endpoint
        self.authorization = 'Basic '+base64.b64encode((user+':'+password).encode()).decode()
        context = ssl.create_default_context() if data.get('verify_tls', True) else ssl._create_unverified_context()
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *args, **kwargs):
                return None
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect(), urllib.request.HTTPSHandler(context=context))

    def request(self, method, path, body=None, request_id=None):
        # All paths are assembled locally from allowlisted resources and encoded identities.
        if not path.startswith(ROOT) or '?' in path or '#' in path or '..' in path:
            fail('Unsupported checked PC request.')
        relative = path[len(ROOT):].split('/')
        allowed = method == 'GET' and (relative == ['prism_central'] or len(relative) == 2 and relative[0] in {*KINDS, 'tasks'})
        allowed |= method == 'POST' and (len(relative) == 2 and relative[0] in KINDS and relative[1] == 'list'
                    or len(relative) == 1 and relative[0] in BATCH_RESOURCES | {'images'})
        allowed |= method == 'POST' and relative[0] == 'categories' and relative[-1] == 'list' and len(relative) in {2, 3}
        allowed |= method == 'PUT' and relative[0] == 'categories' and len(relative) in {2, 3}
        allowed |= (self.reviewed_update and method == 'PUT' and len(relative) == 2 and relative[0] in KINDS
                    and isinstance(body,dict) and type(body.get('metadata',{}).get('spec_version')) is int
                    and body['metadata']['spec_version'] >= 0 and body['metadata'].get('uuid') == relative[1])
        if not allowed:
            fail('This contract permits only checked creation and evidence reads.')
        headers = {'Authorization': self.authorization, 'Content-Type': 'application/json', 'Accept': 'application/json', 'Cache-Control': 'no-cache'}
        if request_id:
            headers['Ntnx-Request-Id'] = identity(request_id)
        req = urllib.request.Request(self.base+path, method=method, headers=headers,
                data=json.dumps(body).encode() if body is not None else None)
        try:
            with self.opener.open(req, timeout=30) as response:
                expected = {200} if method == 'GET' or path.endswith('/list') or method == 'PUT' and relative[0] == 'categories' or method == 'POST' and relative[0] in {'address_groups','service_groups'} else {202}
                if response.status not in expected:
                    raise ValueError()
                raw = response.read(MAX_BYTES+1)
                if len(raw) > MAX_BYTES:
                    raise ValueError()
                result = json.loads(raw)
                if not isinstance(result, dict):
                    raise ValueError()
                return result
        except Exception:
            fail('PC transport, TLS or response verification failed; reconcile without write replay.')

    def check_pc(self):
        row = self.request('GET', ROOT+'prism_central')
        if row.get('metadata', {}).get('uuid') != self.pc or not supported_version(row.get('resources', {}).get('version')):
            fail('PC identity/version cannot be verified as the reviewed PC 2024.2.0.5+ target.')
        self.version = row['resources']['version']

    def pages(self, path, kind, key):
        rows, seen, total, offset = [], set(), None, 0
        for _ in range(501):
            result = self.request('POST', path, {'kind': kind, 'offset': offset, 'length': 100})
            page, metadata = result.get('entities'), result.get('metadata')
            if not isinstance(page, list) or not isinstance(metadata, dict) or len(page) > 100:
                fail('PC inventory is malformed or incomplete.')
            count = metadata.get('total_matches')
            if count is not None:
                if type(count) is not int or not 0 <= count <= 50000 or total is not None and count != total or offset+len(page) > count:
                    fail('PC inventory totals changed or are unreadable.')
                total = count
            elif metadata.get('offset') != offset or type(metadata.get('length')) is not int or metadata['length'] != len(page):
                fail('PC inventory pagination cannot be verified.')
            for row in page:
                token = key(row)
                if token in seen:
                    fail('PC inventory repeats an identity; no creation is permitted.')
                seen.add(token)
            rows.extend(page); offset += len(page)
            if total is not None and offset == total or total is None and not page:
                return rows
            if not page or offset > 50000:
                fail('PC inventory ended before completion.')
        fail('PC inventory exceeds the bounded checked-creation limit.')

    def inventory(self, resource):
        if resource not in KINDS:
            fail('Unsupported inventory resource.')
        self.check_pc()
        def normalize(row):
            if resource in {'address_groups','service_groups'}:
                value=row.get(KINDS[resource],row)
                entity=identity(value.get('uuid') or row.get('uuid'))
                spec={'name':value.get('name'),'resources':{k:v for k,v in value.items() if k not in {'uuid','name','description'}}}
                if 'description' in value: spec['description']=value['description']
                return {'metadata':{'uuid':entity,'kind':KINDS[resource]},'spec':spec,'status':{'state':'COMPLETE',**deepcopy(spec)}}
            return row
        rows=self.pages(ROOT+resource+'/list', KINDS[resource],lambda row: identity(normalize(row).get('metadata',{}).get('uuid')))
        return [normalize(row) for row in rows]

    def task_status(self, task_id):
        row = self.request('GET', ROOT+'tasks/'+identity(task_id))
        if row.get('uuid') != task_id:
            fail('The recorded task identity cannot be verified.')
        return row.get('status')

    def wait(self, task_id, sleep=time.sleep):
        for _ in range(300):
            state = self.task_status(task_id)
            if state == 'SUCCEEDED':
                return
            if state not in {'QUEUED', 'RUNNING', 'PENDING'}:
                fail('The PC creation task failed or has unknown state; reconcile without replay.')
            sleep(2)
        fail('Task monitoring timed out; reconcile the original task without replay.')

class Journal:
    def __init__(self, pc, resource):
        self.pc, self.resource = pc, resource
        root = Path(os.environ.get('ZTF_DATA_DIR', '/var/lib/ztf-orchestrator'))/'runtime-state'
        if root.is_symlink():
            fail('Checked-creation evidence storage cannot be a symbolic link.')
        root.mkdir(parents=True, mode=0o700, exist_ok=True)
        self.path = root/'workflow-pc-creation-journal.json'
        if self.path.is_symlink():
            fail('Checked-creation evidence cannot be a symbolic link.')
        try:
            if self.path.exists():
                with self.path.open('rb') as stream: raw=stream.read(MAX_BYTES+1)
            else: raw=b'{"version":1,"records":{}}'
            self.data = json.loads(raw)
            if len(raw) > MAX_BYTES or self.data.get('version') != 1 or not isinstance(self.data.get('records'), dict):
                raise ValueError()
        except Exception:
            fail('Prior creation evidence is unreadable; never overwrite it to force a retry.')

    def key(self, name):
        return hashlib.sha256(json.dumps([self.pc,self.resource,name.casefold()]).encode()).hexdigest()

    def check(self, name, wanted, row):
        record = self.data['records'].get(self.key(name))
        if record is not None:
            if not isinstance(record,dict) or record.get('intent') != hashlib.sha256(json.dumps(wanted,sort_keys=True).encode()).hexdigest() or record.get('state') != 'verified' or row is None:
                fail('Earlier creation is uncertain, absent or has changed intent; reconcile without replay.')
            if record.get('uuid') != row.get('metadata', {}).get('uuid'):
                fail('The previously created object identity changed; reconcile without replay.')

    def save(self, name, wanted, state, **evidence):
        self.data['records'][self.key(name)] = {'intent':hashlib.sha256(json.dumps(wanted,sort_keys=True).encode()).hexdigest(), 'state':state, **evidence}
        raw = json.dumps(self.data,sort_keys=True).encode()
        if len(raw) > MAX_BYTES:
            fail('Checked-creation evidence is full; no mutation submitted.')
        fd, temporary = tempfile.mkstemp(prefix='.workflow-journal-', dir=self.path.parent)
        try:
            with os.fdopen(fd,'wb') as stream:
                stream.write(raw); stream.flush(); os.fsync(stream.fileno())
            os.replace(temporary,self.path)
            if os.name == 'posix':
                directory = os.open(self.path.parent,os.O_RDONLY|os.O_DIRECTORY)
                try: os.fsync(directory)
                finally: os.close(directory)
        finally:
            if os.path.exists(temporary): os.unlink(temporary)

def batch_create(batch, payloads):
    data = getattr(batch.session, '_ztf_checked_pc_data', None)
    if data is None:
        return batch._existing_entities_original_batch_create(payloads)
    script=getattr(batch.session,'_ztf_checked_pc_script',None)
    if script is not None and script.exceptions:
        fail('An input could not be mapped; no partial batch may be submitted.')
    scope(data)
    resource = batch.resource_type.strip('/')
    if resource not in BATCH_RESOURCES or not isinstance(payloads,list) or not 1 <= len(payloads) <= 1000:
        fail('This entity has no checked Workflow 1.x creation contract.')
    client = Client(data); journal = Journal(client.pc,resource)
    expected, names = [], set()
    for payload in payloads:
        if resource in {'address_groups','service_groups'} and isinstance(payload,dict) and 'spec' not in payload:
            fields={'name','description','ip_address_block_list'} if resource=='address_groups' else {'name','description','is_system_defined','service_list'}
            if set(payload)-fields or payload.get('is_system_defined',False) is not False:
                fail('System-defined or unknown group properties cannot be created.')
            resources={k:v for k,v in payload.items() if k not in {'name','description'}}
            spec={'name':payload.get('name'),'resources':resources}
            if payload.get('description') is not None: spec['description']=payload['description']
            payload={'metadata':{'kind':KINDS[resource]},'spec':spec}
        if not isinstance(payload,dict) or set(payload)-{'spec','metadata','api_version'}:
            fail('Provide a documented v3 entity creation specification.')
        spec = payload.get('spec')
        if not isinstance(spec,dict) or set(spec)-{'name','description','resources','cluster_reference'} or not isinstance(spec.get('resources'),dict):
            fail('Only complete v3 entity specs are accepted for checked creation.')
        name = spec.get('name')
        if not isinstance(name,str) or not name.strip() or len(name)>256 or any(ord(c)<32 for c in name) or name.casefold() in names:
            fail('Creation names are missing, ambiguous or repeated.')
        if payload.get('metadata',{}).get('kind') != KINDS[resource] or set(payload.get('metadata',{}))-{'kind'}:
            fail('Checked creation cannot override object ownership, associations or identity.')
        names.add(name.casefold()); expected.append(deepcopy(payload))
    def snapshot():
        from framework.helpers.existing_entities import same
        rows = client.inventory(resource); found = {}
        for payload in expected:
            name=payload['spec']['name']; matches=[r for r in rows if r.get('spec',{}).get('name','').casefold()==name.casefold()]
            if len(matches)>1: fail('Multiple objects have a requested name; reconcile manually.')
            row=matches[0] if matches else None
            if row:
                status=row.get('status',{})
                if status.get('state')!='COMPLETE' or not same(payload['spec'],row.get('spec',{})) or not same(payload['spec'],status):
                    fail('An existing object differs from the requested managed properties; use a separately reviewed correction.')
            found[name]=row
        return found
    observed=snapshot()
    for payload in expected: journal.check(payload['spec']['name'],payload,observed[payload['spec']['name']])
    for payload in expected:
        name=payload['spec']['name']; fresh=snapshot()
        if fresh!=observed: fail('Inventory changed after preflight; reconcile without replay.')
        if observed[name] is not None: continue
        request_id=str(uuid.uuid4()); journal.save(name,payload,'uncertain',requestId=request_id)
        body=payload
        if resource in {'address_groups','service_groups'}:
            body={**payload['spec']['resources'],'name':name}
            if 'description' in payload['spec']: body['description']=payload['spec']['description']
        response=client.request('POST',ROOT+resource,body,request_id)
        task=None
        if resource in {'address_groups','service_groups'}:
            if response.get('name')!=name or response.get('kind')!=KINDS[resource]:
                fail('Group creation acknowledgement is not verifiable; reconcile without replay.')
            created_id=identity(response.get('uuid'))
        else:
            task=identity(response.get('status',{}).get('execution_context',{}).get('task_uuid') or response.get('task_uuid'))
            journal.save(name,payload,'uncertain',requestId=request_id,taskId=task)
            client.wait(task)
        current=snapshot()
        if current[name] is None: fail('The created object could not be independently verified.')
        if resource in {'address_groups','service_groups'} and current[name]['metadata']['uuid']!=created_id:
            fail('The created group identity differs from its acknowledgement.')
        journal.save(name,payload,'verified',uuid=current[name]['metadata']['uuid'],taskId=task)
        observed=current
    data.setdefault('_ztf_checked_decisions',{})[resource]={p['spec']['name']:'VERIFIED' for p in expected}
    data.setdefault('_ztf_checked_specs',{})[resource]=deepcopy(expected)
    return []  # Tasks and readback are already verified; do not invoke legacy batch retries.

class CheckedPcEntities:
    def verify(self, **kwargs):
        if 'existing_entity_policy' not in self.data:
            return self._existing_entities_original_verify(**kwargs)
        try:
            if self.exceptions:
                fail('Creation failed; no successful verification may be recorded.')
            from framework.helpers.existing_entities import same
            resource={'CreateAddressGroups':'address_groups','CreateServiceGroups':'service_groups',
                'CreateNetworkSecurityPolicy':'network_security_rules','CreateProtectionPolicy':'protection_rules',
                'CreateRecoveryPlan':'recovery_plans','CreateVPC':'vpcs'}[type(self).__name__]
            expected=self.data.get('_ztf_checked_specs',{}).get(resource)
            if not expected:
                fail('No independently checked creation result was recorded.')
            rows=Client(self.data).inventory(resource)
            for payload in expected:
                matches=[row for row in rows if row.get('spec',{}).get('name','').casefold()==payload['spec']['name'].casefold()]
                if (len(matches)!=1 or matches[0].get('status',{}).get('state')!='COMPLETE'
                        or not same(payload['spec'],matches[0].get('spec',{}))
                        or not same(payload['spec'],matches[0].get('status',{}))):
                    fail('Final managed-property verification failed; reconcile without replay.')
                Journal(identity(self.data['expected_pc_uuid']),resource).check(payload['spec']['name'],payload,matches[0])
            self.results['Existing_entity_check']=deepcopy(self.data['_ztf_checked_decisions'][resource])
        except Exception as error:
            self.exceptions.append(str(error) if isinstance(error,CheckError) else 'Checked PC readback failed; reconcile without replay.')

    def run(self, **kwargs):
        if 'existing_entity_policy' not in self.data:
            return super().run(**kwargs)
        try:
            scope(self.data)
            fields = {
                'CreateAddressGroups': ('address_groups', {'name','description','subnets'}),
                'CreateServiceGroups': ('service_groups', {'name','description','service_details'}),
                'CreateNetworkSecurityPolicy': ('security_policies', {'name','desc','allow_ipv6_traffic','is_policy_hitlog_enabled','app_rule'}),
                'CreateProtectionPolicy': ('protection_rules', {'name','desc','start_time','protected_categories','schedules'}),
                'CreateRecoveryPlan': ('recovery_plans', {'name','desc','primary_location','recovery_location','stages','network_mappings','floating_ip_assignments'}),
                'CreateVPC': ('vpcs', {'name','description','type','routable_ips','dns'}),
            }
            key, allowed = fields[type(self).__name__]
            items=self.data.get(key,[])
            if not isinstance(items,list) or any(not isinstance(item,dict) or set(item)-allowed for item in items):
                fail('Requested creation properties have no validated v3 mapping; no fields may be silently ignored.')
            dependencies = ['address_groups','service_groups'] if key == 'security_policies' else ['clusters'] if key in {'protection_rules','recovery_plans'} else []
            if dependencies:
                target=Client(self.data)
                for resource in dependencies:
                    rows=target.inventory(resource)
                    names=[r.get('spec',{}).get('name') for r in rows]
                    if any(not isinstance(n,str) or not n.strip() for n in names) or len({n.casefold() for n in names})!=len(names):
                        fail('A dependency name is missing or ambiguous; resolve exact identities before creation.')
            if key in {'protection_rules','recovery_plans'} and self.data.get('remote_azs'):
                from framework.helpers.helper_functions import read_creds
                for host, settings in self.data['remote_azs'].items():
                    remote=identity(settings.get('expected_pc_uuid'))
                    credentials=read_creds(data=self.data,credential=settings.get('pc_credential'))
                    endpoint='https://'+('['+host+']' if ':' in host else host)+':9440'
                    target=Client({'expected_pc_uuid':remote,'verify_tls':self.data.get('verify_tls',True)},credentials,endpoint)
                    rows=target.inventory('clusters'); names=[r.get('spec',{}).get('name') for r in rows]
                    if any(not isinstance(n,str) or not n.strip() for n in names) or len({n.casefold() for n in names})!=len(names):
                        fail('Remote recovery-site cluster names are ambiguous; no creation is permitted.')
            from framework.helpers.existing_entities import creation_lock
            session=self.data['pc_session']; previous=getattr(session,'_ztf_checked_pc_data',None)
            previous_script=getattr(session,'_ztf_checked_pc_script',None)
            with creation_lock():
                session._ztf_checked_pc_data=self.data
                session._ztf_checked_pc_script=self
                try:
                    result=super().run(**kwargs)
                    if self.exceptions: fail('Checked creation failed; reconcile before retrying.')
                    return result
                finally:
                    if previous is None: del session._ztf_checked_pc_data
                    else: session._ztf_checked_pc_data=previous
                    if previous_script is None: del session._ztf_checked_pc_script
                    else: session._ztf_checked_pc_script=previous_script
        except Exception as error:
            self.logger.error(str(error) if isinstance(error,CheckError) else 'Checked PC creation failed; reconcile without replay.')
            raise SystemExit(1) from None

class Vpc:
    def __init__(self,session):
        from framework.scripts.python.helpers.pc_batch_op import PcBatchOp
        self.batch_op=PcBatchOp(session,resource_type='/vpcs',kind='vpc')

    def get_name_list(self):
        return []  # The checked batch adapter reads and compares every named object.

    def create_vpc_spec(self,item):
        import ipaddress
        if not isinstance(item,dict) or set(item)-{'name','type','description','routable_ips','dns'} or item.get('type','REGULAR')!='REGULAR':
            fail('Checked v3 VPC creation supports regular VPC name, description, routable prefixes and DNS IPs only.')
        resources={}
        if 'routable_ips' in item:
            if not isinstance(item['routable_ips'],list): fail('VPC routable prefixes must be a list.')
            networks=[ipaddress.ip_network(v,strict=True) for v in item['routable_ips']]
            if any(n.version!=4 for n in networks): fail('This v3 VPC contract supports IPv4 prefixes only.')
            resources['externally_routable_prefix_list']=[{'ip':str(n.network_address),'prefix_length':n.prefixlen} for n in networks]
        if 'dns' in item:
            if not isinstance(item['dns'],list): fail('VPC DNS addresses must be a list.')
            resources['common_domain_name_server_ip_list']=[{'ip':str(ipaddress.IPv4Address(v))} for v in item['dns']]
        spec={'name':item.get('name'),'resources':resources}
        if 'description' in item: spec['description']=item['description']
        return {'metadata':{'kind':'vpc'},'spec':spec}

class ImageClient(Client):
    """Adapt explicit v3 image evidence to the existing checked-image journal."""
    def __init__(self,data):
        scope(data)
        super().__init__(data)

    def inventory(self, root='/api/vmm/v4.0/content/images'):
        resource='images' if root=='/api/vmm/v4.0/content/images' else 'clusters'
        rows=super().inventory(resource); result=[]
        for row in rows:
            status=row.get('status',{}); resources=status.get('resources',{})
            if status.get('state')!='COMPLETE': fail('Image or placement cluster is not in a verified complete state.')
            if resource=='clusters':
                result.append({'extId':identity(row.get('metadata',{}).get('uuid')),'name':status.get('name')}); continue
            checksum=resources.get('checksum',{}); placements=resources.get('retrieval_uri_list')
            # Use placement references reported by the target, never the submitted source URI.
            locations=resources.get('current_cluster_reference_list')
            if not isinstance(locations,list): locations=resources.get('initial_placement_ref_list')
            if not isinstance(locations,list) or checksum.get('checksum_algorithm')!='SHA_256':
                fail('PC v3 does not expose independently readable SHA256/placement evidence for this image; reconcile manually.')
            result.append({'$objectType':'vmm.v4.content.Image','extId':identity(row.get('metadata',{}).get('uuid')),
                'ownerExtId':identity(row.get('metadata',{}).get('owner_reference',{}).get('uuid')),
                'name':status.get('name'),'description':status.get('description'),
                'type':resources.get('image_type'),'sizeBytes':resources.get('size_bytes'),
                'checksum':{'$objectType':'vmm.v4.content.ImageSha256Checksum','hexDigest':checksum.get('checksum_value')},
                'clusterLocationExtIds':[identity(r.get('uuid')) for r in locations]})
        return result

    def create(self,wanted,placements,report,sleep=time.sleep,request_id=None,evidence=lambda task:None):
        self.check_pc()
        payload={'metadata':{'kind':'image'},'spec':{'name':wanted['name'],'description':wanted.get('description',''),
            'resources':{'image_type':wanted['image_type'],'source_uri':wanted['url'],
                'checksum':{'checksum_algorithm':'SHA_256','checksum_value':wanted['sha256'].lower()},
                'initial_placement_ref_list':[{'kind':'cluster','uuid':p} for p in placements]}}}
        response=self.request('POST',ROOT+'images',payload,request_id)
        task=identity(response.get('status',{}).get('execution_context',{}).get('task_uuid') or response.get('task_uuid'))
        evidence(task); report('Checked v3 image task: '+task+'. Reconcile without replay on interruption.')
        self.wait(task,sleep)

class CategoryClient(Client):
    def __init__(self,data):
        scope(data)
        super().__init__(data)
        from framework.helpers.pc_category_guard import category_intent
        self.pc,self.pairs=category_intent(data)

    def inventory(self):
        self.check_pc(); result={}
        def category_key(row):
            name=row.get('name')
            if not isinstance(name,str) or not name.strip(): fail('Category identity is unreadable.')
            return name
        for key in self.pages(ROOT+'categories/list','category',category_key):
            name=category_key(key)
            rows=self.pages(ROOT+'categories/'+urllib.parse.quote(name,safe='')+'/list','category',lambda row:row.get('value'))
            # Keep key-only identities visible so protected keys cannot be recreated.
            if not rows:
                result[(name,'')]={'$contract':'v3','key':name,'value':'','type':'SYSTEM' if key.get('system_defined') is not False else 'USER','description':key.get('description')}
            for value in rows:
                if not isinstance(value.get('value'),str) or not value['value'].strip(): fail('Category value identity is unreadable.')
                result[(name,value['value'])]={'$contract':'v3','key':name,'value':value['value'],
                    'type':'USER' if key.get('system_defined') is False and value.get('system_defined') is False else 'SYSTEM',
                    'description':key.get('description'),'valueDescription':value.get('description')}
        return result

    def create(self,wanted):
        self.check_pc(); rows=self.inventory(); pair=(wanted['key'],wanted['value'])
        if pair in rows: fail('The category appeared after preflight; reconcile without overwriting it.')
        keys=[row for (key,_),row in rows.items() if key==wanted['key']]
        if any(row['type']!='USER' for row in keys): fail('System or internal categories are protected.')
        if keys and 'description' in wanted and any(row.get('description')!=wanted['description'] for row in keys):
            fail('The category key description differs; no implicit update is allowed.')
        journal=Journal(self.pc,'categories'); name=json.dumps(pair)
        journal.check(name,wanted,None)
        journal.save(name,wanted,'uncertain',requestId=str(uuid.uuid4()))
        keypath=ROOT+'categories/'+urllib.parse.quote(wanted['key'],safe='')
        # A PUT is the documented category create operation. Existing keys/values
        # are never submitted to it. No retry is performed if acknowledgement is lost.
        if not keys:
            self.request('PUT',keypath,{'name':wanted['key'],'description':wanted.get('description','')})
        self.request('PUT',keypath+'/'+urllib.parse.quote(wanted['value'],safe=''),{'value':wanted['value']})
        row=self.inventory().get(pair)
        if row is None or row['type']!='USER' or 'description' in wanted and row.get('description')!=wanted['description']:
            fail('The created category could not be independently verified.')
        journal.save(name,wanted,'verified')
        return row
