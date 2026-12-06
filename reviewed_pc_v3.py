"""Version-6 description-only reviews. No conversion/reuse of earlier approvals."""
from copy import deepcopy
import re
from scripts.ztf_pc_v3_checks import Client as Transport, ROOT, KINDS, identity, CheckError

OPERATION = 'pc-v3-description'
RESOURCES = {'vms','subnets','images','vpcs','network_security_rules','protection_rules','recovery_plans'}

def intent(value):
    import reviewed_objects as ops
    allowed={'operation','pc_endpoint','pc_credential','expected_pc_uuid','entity_uuid','entity_type',
             'expected_name','description','acknowledge_pc_wide','verify_tls','tls_bypass_reason','source_job_id'}
    required=allowed-{'verify_tls','tls_bypass_reason','source_job_id'}
    if set(value)-allowed or not required<=set(value) or value.get('entity_type') not in RESOURCES:
        raise ops.ReviewError('Provide only documented v3 description-update fields and a supported entity type.')
    result=deepcopy(value)
    try:
        result['pc_endpoint']=ops.identities.endpoint(value['pc_endpoint'])
        identity(value['expected_pc_uuid']); identity(value['entity_uuid'])
    except ValueError:
        raise ops.ReviewError('Provide a specific HTTPS PC endpoint and exact canonical PC/object UUIDs.') from None
    if not isinstance(value['pc_credential'],str) or not re.fullmatch(r'[A-Za-z0-9_.-]{1,128}',value['pc_credential']):
        raise ops.ReviewError('Select a saved credential reference.')
    for field,maximum in [('expected_name',256),('description',1000)]:
        item=value[field]
        if not isinstance(item,str) or len(item)>maximum or any(ord(c)<32 for c in item) or field=='expected_name' and not item.strip():
            raise ops.ReviewError('Provide bounded plain-text identity and description.')
    if value.get('acknowledge_pc_wide') is not True or type(value.get('verify_tls',True)) is not bool:
        raise ops.ReviewError('Acknowledge the exact PC-wide object scope and select a boolean TLS policy.')
    result['verify_tls']=value.get('verify_tls',True)
    if not result['verify_tls']:
        reason=value.get('tls_bypass_reason')
        if not isinstance(reason,str) or not 10<=len(reason.strip())<=200 or any(ord(c)<32 for c in reason):
            raise ops.ReviewError('Provide a per-run TLS exception reason of 10 to 200 characters.')
    elif value.get('tls_bypass_reason'):
        raise ops.ReviewError('Remove the bypass reason when TLS verification is enabled.')
    if value.get('source_job_id') and (not isinstance(value['source_job_id'],str) or not re.fullmatch(r'[A-Za-z0-9_.-]{1,128}',value['source_job_id'])):
        raise ops.ReviewError('Provide an existing terminal job reference, without replaying its work.')
    return result

def properties(value,row):
    import reviewed_objects as ops
    from scripts.ztf_existing_entities import same
    metadata=row.get('metadata',{}); spec=row.get('spec',{}); status=row.get('status',{})
    if (metadata.get('uuid')!=value['entity_uuid'] or metadata.get('kind')!=KINDS[value['entity_type']]
            or type(metadata.get('spec_version')) is not int or metadata['spec_version']<0
            or spec.get('name')!=value['expected_name'] or status.get('name')!=value['expected_name']
            or status.get('state')!='COMPLETE' or not isinstance(spec.get('resources'),dict)
            or not isinstance(spec.get('description',''),str) or spec.get('description','')!=status.get('description','')
            or not isinstance(status.get('resources'),dict) or not same(spec['resources'],status['resources'])):
        raise ops.ReviewError('Exact v3 identity, complete state, description or spec_version cannot be verified.')
    return {'description':spec.get('description','')},{'description':value['description']}

def protected(row):
    metadata=deepcopy(row['metadata']); spec=deepcopy(row['spec'])
    for field in ('spec_version','spec_hash','last_update_time','last_update_time_usecs'):
        metadata.pop(field,None)
    spec.pop('description',None)
    return {'metadata':metadata,'spec':spec}

class Client(Transport):
    def __init__(self,value,resolver):
        import reviewed_objects as ops
        self.config=intent(value)
        try:
            super().__init__(self.config,credentials=resolver(self.config['pc_credential']),endpoint=self.config['pc_endpoint'])
        except Exception:
            raise ops.ReviewError('The selected PC credential or HTTPS connection settings could not be resolved.') from None
        self.reviewed_update=True

    def request(self,*args,**kwargs):
        import reviewed_objects as ops
        try: return super().request(*args,**kwargs)
        except CheckError as error: raise ops.ReviewError(str(error)) from None

    def snapshot(self):
        import reviewed_objects as ops
        try: self.check_pc()
        except CheckError as error: raise ops.ReviewError(str(error)) from None
        row=self.request('GET',ROOT+self.config['entity_type']+'/'+self.config['entity_uuid'])
        properties(self.config,row)
        return row,str(row['metadata']['spec_version'])

    def update(self,row,version,request_id):
        import reviewed_objects as ops
        if str(row['metadata']['spec_version'])!=version:
            raise ops.ReviewError('The v3 concurrency token changed; generate a new plan.')
        spec=deepcopy(row['spec']); spec['description']=self.config['description']
        body={'metadata':deepcopy(row['metadata']),'spec':spec}
        if 'api_version' in row: body['api_version']=row['api_version']
        response=self.request('PUT',ROOT+self.config['entity_type']+'/'+self.config['entity_uuid'],body,request_id)
        try: return identity(response.get('status',{}).get('execution_context',{}).get('task_uuid') or response.get('task_uuid'))
        except CheckError: raise ops.ReviewError('Update acknowledgement has no verifiable task; reconcile without replay.') from None

    def task(self,task_id):
        import reviewed_objects as ops
        try: return self.task_status(task_id)
        except CheckError as error: raise ops.ReviewError(str(error)) from None
