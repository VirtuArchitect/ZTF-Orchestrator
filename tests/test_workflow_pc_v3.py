"""PC 2024.2 baseline contracts using only synthetic objects and transports."""
from copy import deepcopy
import io
import json
from types import SimpleNamespace

import pytest
import reviewed_objects as ops
import reviewed_pc_v3 as reviews
from scripts import ztf_pc_v3_checks as checks

PC='00000000-0000-4000-8000-000000000001'
ID='00000000-0000-4000-8000-000000000002'
TASK='00000000-0000-4000-8000-000000000003'
DATA={'existing_entity_policy':'verify-or-create','pc_api_version':'v3','expected_pc_uuid':PC,'acknowledge_pc_wide':True}

@pytest.mark.parametrize('version,ok',[
    ('pc.2024.2.0.5',True),('2024.2.0.5',True),('pc.2024.2.0.4',False),('pc.2024.1',False),
    ('pc.2024.3',True),('pc.7.0',True),('pc.7.5.1',True),('default',False),('',False),(None,False)])
def test_observed_minimum_version(version,ok):
    assert checks.supported_version(version) is ok

@pytest.fixture
def fixture(monkeypatch,tmp_path):
    monkeypatch.setenv('ZTF_DATA_DIR',str(tmp_path))
    from scripts import ztf_existing_entities as existing
    import sys
    monkeypatch.setitem(sys.modules,'framework.helpers.existing_entities',existing)
    class Target:
        pc=PC
        def __init__(self): self.rows=[]; self.writes=[]; self.fail=False; self.race=False; self.reads=0
        def inventory(self,resource):
            self.reads+=1
            if self.race and self.reads>1: return self.rows+[row({'name':'test','resources':{}},resource)]
            return deepcopy(self.rows)
        def request(self,method,path,body,request_id):
            assert method=='POST'; self.writes.append(deepcopy(body)); resource=path.rsplit('/',1)[1]
            if self.fail: raise checks.CheckError('Acknowledgement lost; no retry.')
            if resource in {'address_groups','service_groups'}:
                spec={'name':body['name'],'resources':{k:v for k,v in body.items() if k not in {'name','description'}}}
                if 'description' in body: spec['description']=body['description']
                self.rows.append(row(spec,resource))
                return {'kind':checks.KINDS[resource],'name':body['name'],'uuid':ID}
            self.rows.append(row(body['spec'],resource))
            return {'task_uuid':TASK}
        def wait(self,task): assert task==TASK
    target=Target(); monkeypatch.setattr(checks,'Client',lambda data:target)
    def batch(resource):
        return SimpleNamespace(session=SimpleNamespace(_ztf_checked_pc_data=deepcopy(DATA)),resource_type='/'+resource)
    return SimpleNamespace(target=target,batch=batch)

def row(spec,resource='vpcs'):
    return {'metadata':{'kind':checks.KINDS[resource],'uuid':ID,'spec_version':1},
            'spec':deepcopy(spec),'status':{'state':'COMPLETE',**deepcopy(spec)}}

def payload(resource='vpcs',name='test'):
    return {'metadata':{'kind':checks.KINDS[resource]},'spec':{'name':name,'description':'operations','resources':{'example':True}}}

@pytest.mark.parametrize('resource',['vpcs','network_security_rules','protection_rules','recovery_plans'])
def test_create_then_skip_and_refuse_changed_intent(fixture,resource):
    p=payload(resource); data=deepcopy(p)
    checks.batch_create(fixture.batch(resource),[p])
    checks.batch_create(fixture.batch(resource),[p])
    assert fixture.target.writes==[data] and p==data
    p['spec']['resources']['example']=False
    with pytest.raises(checks.CheckError,match='differs'):
        checks.batch_create(fixture.batch(resource),[p])
    assert len(fixture.target.writes)==1

@pytest.mark.parametrize('resource,body',[
    ('address_groups',{'name':'test','description':'operations','ip_address_block_list':[{'ip':'192.0.2.0','prefix_length':24}]}),
    ('service_groups',{'name':'test','is_system_defined':False,'service_list':[{'protocol':'TCP','tcp_port_range_list':[{'start_port':443,'end_port':443}]}]})])
def test_synchronous_groups_readback_and_skip(fixture,resource,body):
    checks.batch_create(fixture.batch(resource),[body]); checks.batch_create(fixture.batch(resource),[body])
    assert len(fixture.target.writes)==1

def test_all_objects_preflight_before_any_write(fixture):
    fixture.target.rows=[row({'name':'conflict','resources':{'example':False}})]
    with pytest.raises(checks.CheckError):
        checks.batch_create(fixture.batch('vpcs'),[payload(name='missing'),payload(name='conflict')])
    assert fixture.target.writes==[]

def test_case_insensitive_duplicates_and_identity_race(fixture):
    with pytest.raises(checks.CheckError):
        checks.batch_create(fixture.batch('vpcs'),[payload(name='test'),payload(name='TEST')])
    fixture.target.race=True
    with pytest.raises(checks.CheckError): checks.batch_create(fixture.batch('vpcs'),[payload()])
    assert fixture.target.writes==[]

def test_lost_acknowledgement_is_durable_and_not_replayed(fixture):
    fixture.target.fail=True
    with pytest.raises(checks.CheckError): checks.batch_create(fixture.batch('vpcs'),[payload()])
    fixture.target.fail=False
    with pytest.raises(checks.CheckError,match='Earlier creation'):
        checks.batch_create(fixture.batch('vpcs'),[payload()])
    assert len(fixture.target.writes)==1

def test_deleted_completed_object_is_not_recreated(fixture):
    checks.batch_create(fixture.batch('vpcs'),[payload()]); fixture.target.rows=[]
    with pytest.raises(checks.CheckError,match='Earlier creation'):
        checks.batch_create(fixture.batch('vpcs'),[payload()])
    assert len(fixture.target.writes)==1

def test_legacy_batch_uses_original_without_new_policy():
    b=SimpleNamespace(session=SimpleNamespace(),_existing_entities_original_batch_create=lambda p:['original'])
    assert checks.batch_create(b,[{'anything':'legacy'}])==['original']

@pytest.mark.parametrize('bad',[{'owner_reference':{'uuid':ID}},{'uuid':ID},{'kind':'role'}])
def test_creation_cannot_override_ownership_or_identity(fixture,bad):
    p=payload(); p['metadata'].update(bad)
    with pytest.raises(checks.CheckError): checks.batch_create(fixture.batch('vpcs'),[p])
    assert fixture.target.writes==[]

def test_pagination_requires_terminal_evidence_and_no_repeated_ids():
    client=object.__new__(checks.Client); responses=[{'entities':[{'id':'one'}],'metadata':{'offset':0,'length':1}},
        {'entities':[],'metadata':{'offset':1,'length':0}}]
    client.request=lambda *args:responses.pop(0)
    assert client.pages(checks.ROOT+'categories/list','category',lambda r:r['id'])==[{'id':'one'}]
    client.request=lambda *args:{'entities':[{'id':'one'}],'metadata':{'total_matches':2}}
    with pytest.raises(checks.CheckError,match='repeats'): client.pages('x','x',lambda r:r['id'])

def test_no_mutating_fallback_or_arbitrary_endpoint():
    client=checks.Client({'expected_pc_uuid':PC},credentials=('fixture','fixture'),endpoint='https://pc.example.com:9440')
    for method,path in [('DELETE',checks.ROOT+'vms/'+ID),('POST','https://other.example.com'),('PUT',checks.ROOT+'vms/'+ID)]:
        with pytest.raises(checks.CheckError): client.request(method,path,{'metadata':{'uuid':ID,'spec_version':1}})

def test_wrong_pc_or_unreadable_version_prevents_inventory():
    client=object.__new__(checks.Client); client.pc=PC
    client.request=lambda *args:{'metadata':{'uuid':ID},'resources':{'version':'pc.2024.2.0.5'}}
    with pytest.raises(checks.CheckError,match='identity/version'): client.check_pc()

INTENT={'operation':'pc-v3-description','pc_endpoint':'https://pc.example.com:9440','pc_credential':'pc_admin',
        'expected_pc_uuid':PC,'entity_type':'vms','entity_uuid':ID,'expected_name':'test',
        'description':'updated','acknowledge_pc_wide':True,'verify_tls':True}

class ReviewedTarget:
    def __init__(self,intent=None):
        self.value=deepcopy(intent or INTENT); self.rows=row({'name':'test','description':'before','resources':{'num_sockets':2}},self.value['entity_type']); self.writes=[]
    def snapshot(self): return deepcopy(self.rows),str(self.rows['metadata']['spec_version'])
    def update(self,current,version,request_id):
        self.writes.append(deepcopy(current)); self.rows['spec']['description']='updated'; self.rows['status']['description']='updated'; self.rows['metadata']['spec_version']+=1
        return TASK
    def task(self,task): return 'SUCCEEDED'

@pytest.mark.parametrize('resource',sorted(reviews.RESOURCES))
def test_v6_description_plan_and_protected_readback(resource):
    value=deepcopy(INTENT); value['entity_type']=resource; target=ReviewedTarget(value)
    plan=ops.build_plan(value,target); assert plan['version']==6
    assert ops.confirmation(plan)=='UPDATE PC V3 DESCRIPTION '+ID
    events=[]
    assert ops.execute(plan,target,lambda:None,lambda state,**kw:events.append(state),sleep=lambda _:None)=='UPDATED_AND_VERIFIED'
    assert events==['uncertain','uncertain','verified'] and len(target.writes)==1
    assert target.rows['spec']['resources']=={'num_sockets':2}

def test_old_plan_cannot_authorize_new_contract_or_stale_snapshot():
    target=ReviewedTarget(); plan=ops.build_plan(INTENT,target); plan['version']=5
    with pytest.raises(ops.ReviewError,match='version'): ops.execute(plan,target,lambda:None,lambda *a,**k:None)
    plan=ops.build_plan(INTENT,target); target.rows['metadata']['spec_version']+=1
    with pytest.raises(ops.ReviewError,match='changed'): ops.execute(plan,target,lambda:None,lambda *a,**k:None)
    assert target.writes==[]

def test_description_update_rejects_resource_changes_and_protected_drift():
    with pytest.raises(ops.ReviewError): ops.intent({**INTENT,'num_sockets':4})
    target=ReviewedTarget(); plan=ops.build_plan(INTENT,target)
    target.rows['spec']['description']='updated';target.rows['status']['description']='updated';target.rows['spec']['resources']['num_sockets']=3
    target.rows['status']['resources']['num_sockets']=3
    with pytest.raises(ops.ReviewError,match='Protected'): ops.verify_readback(plan,None,target.rows)


def test_v3_review_blocks_unapplied_status_resources():
    target=ReviewedTarget()
    target.rows['status']['resources']['num_sockets']=3
    with pytest.raises(ops.ReviewError,match='cannot be verified'):
        ops.build_plan(INTENT,target)

def test_review_client_preserves_full_spec_and_concurrency(monkeypatch):
    target=reviews.Client(INTENT,lambda ref:('fixture','fixture-only'))
    source=ReviewedTarget().rows; calls=[]
    target.request=lambda method,path,body,request_id:calls.append(deepcopy(body)) or {'task_uuid':TASK}
    assert target.update(source,'1',TASK)==TASK
    assert calls[0]['metadata']==source['metadata']
    assert calls[0]['spec']=={**source['spec'],'description':'updated'}
    assert source['spec']['description']=='before'

def test_new_runtime_patches_are_idempotent_and_keep_legacy_branch(tmp_path,monkeypatch):
    import ast
    from tests.test_existing_entities import load
    patcher=load('patch_ztf_runtime'); monkeypatch.setattr(patcher,'RUNTIME_ROOT',tmp_path)
    root=tmp_path/'framework/scripts/python'
    targets=[('create_address_groups_pc.py','CreateAddressGroups','PcScript'),
        ('create_service_groups_pc.py','CreateServiceGroups','PcScript'),
        ('create_security_policy_pc.py','CreateNetworkSecurityPolicy','PcScript'),
        ('create_protection_policy_pc.py','CreateProtectionPolicy','Script'),
        ('create_recovery_plan.py','CreateRecoveryPlan','Script'),('create_vpc_pc.py','CreateVPC','PcScript')]
    for filename,name,base in targets:
        p=root/'pc/create'/filename;p.parent.mkdir(parents=True,exist_ok=True)
        p.write_text(f'class {name}({base}):\n    def execute(self):\n        for item in []:\n            if item["name"] in names:\n                continue\n        return "legacy"\n    def verify(self):\n        return "legacy verify"\n')
    batch=root/'helpers/pc_batch_op.py';batch.parent.mkdir(parents=True)
    batch.write_text('class PcBatchOp:\n    def batch_create(self, request_payload_list):\n        return "legacy"\n')
    pc=root/'pc/pc_script.py'
    pc.write_text("class PcScript:\n    def import_helpers_with_version_handling(self, entity):\n        if PcScript.compare_versions(self.data['pc_version'], ENTITY_VERSION_MAP[entity][0]):\n            pass\n")
    config=root/'pc/configure_pc.py';config.write_text('create_scripts = BatchScript(parallel=True)\n')
    patcher.patch_checked_pc_workflows()
    first={str(p.relative_to(root)):p.read_text() for p in root.rglob('*.py')}
    patcher.patch_checked_pc_workflows()
    assert first=={str(p.relative_to(root)):p.read_text() for p in root.rglob('*.py')}
    for text in first.values():ast.parse(text)
    assert all('CheckedPcEntities' in (root/'pc/create'/f).read_text() and 'existing_entity_policy' in (root/'pc/create'/f).read_text() for f,_,_ in targets)
    assert '_existing_entities_original_batch_create' in batch.read_text() and 'return "legacy"' in batch.read_text()

def test_new_creation_launch_rejects_mixed_config_and_missing_contract(tmp_path):
    import server,yaml
    p=tmp_path/'intent.yml'
    p.write_text(yaml.safe_dump({'existing_entity_policy':'verify-or-create'}))
    with pytest.raises(ValueError,match='explicit v3'):server._checked_ztf_main_arg(tmp_path,p,'CreateVPC')
    p.write_text(yaml.safe_dump({**DATA,'enable_dr':True}))
    with pytest.raises(ValueError,match='creation settings only'):server._checked_ztf_main_arg(tmp_path,p,'config-pc')

def test_v3_category_transport_rejects_protected_or_unreadable_keys(monkeypatch):
    client=object.__new__(checks.CategoryClient);client.pc=PC
    client.check_pc=lambda:None
    client.pages=lambda path,*args: [{'name':'System','system_defined':True,'description':'internal'}] if path.endswith('categories/list') else []
    rows=client.inventory(); assert rows[('System','')]['type']=='SYSTEM'
    with pytest.raises(checks.CheckError,match='protected'):client.create({'key':'System','value':'new'})

def test_v3_image_requires_target_content_evidence(monkeypatch):
    client=object.__new__(checks.ImageClient)
    r=row({'name':'test','resources':{'checksum':{'checksum_algorithm':'SHA_1'},'initial_placement_ref_list':[]}},'images')
    monkeypatch.setattr(checks.Client,'inventory',lambda self,resource:[r])
    with pytest.raises(checks.CheckError,match='SHA256'):client.inventory()


def test_partial_builder_errors_prevent_any_submission(fixture):
    batch,target=fixture.batch("vpcs"),fixture.target
    batch.session._ztf_checked_pc_script=SimpleNamespace(exceptions=['unmapped input'])
    with pytest.raises(checks.CheckError,match='partial batch'):
        checks.batch_create(batch,[{'metadata':{'kind':'vpc'},'spec':{'name':'test','resources':{}}}])
    assert target.writes==[]


from tests.test_reviewed_objects import api

@pytest.mark.parametrize('required',[False,True])
def test_v6_route_governance_and_duplicate_admission(api,monkeypatch,required):
    import reviewed_object_routes as routes
    from tests.conftest import create_account_session
    target=ReviewedTarget()
    monkeypatch.setattr(ops,'Client',lambda *args:target)
    monkeypatch.setattr(api.server,'_workflow_requires_approval',lambda _:required)
    originals={'pipelines.json':[{'id':'keep','completed':True}],
               'recovery_runs.json':[{'id':'keep','completed':['01','07'],'retry':'08'}]}
    for name,value in originals.items():api.server._storage.write_json(api.server.CONFIG_DIR/name,value)
    response=api.client.post('/api/reviewed-objects/plan',json={'intent':INTENT},headers=api.headers)
    assert response.status_code==201,response.json
    record=response.json;assert record['plan']['version']==6 and not target.writes
    body={'planId':record['id'],'confirmation':ops.confirmation(record['plan'])}
    if required:
        assert api.client.post('/api/reviewed-objects/apply',json=body,headers=api.headers).status_code==409
        approval=api.client.post('/api/reviewed-objects/approval',json={'planId':record['id']},headers=api.headers)
        assert approval.status_code==201
        assert api.client.post('/api/approvals/'+approval.json['id']+'/approve',json={},headers=api.headers).status_code==403
        create_account_session(api.server,'second-admin','admin')
        api.server._approval_manager.decide(approval.json['id'],'approved','second-admin')
    assert api.client.post('/api/reviewed-objects/apply',json={**body,'confirmation':'wrong'},headers=api.headers).status_code==409
    assert api.client.post('/api/reviewed-objects/apply',json=body,headers=api.headers).status_code==202
    assert api.client.post('/api/reviewed-objects/apply',json=body,headers=api.headers).json['id']=='fixture-job-1'
    assert len(api.submitted)==1
    manager=SimpleNamespace(_stop=False,get_job=lambda *a,**k:{'status':'running'},_set_diagnostics=lambda *a:None,_emit=lambda *a:None,_complete=lambda *a:None)
    payload,actor=api.submitted[0]
    routes.run_job(api.server,manager,'fixture-job-1',payload,actor)
    assert routes.find(api.server,record['id'])[1]['state']=='verified' and len(target.writes)==1
    routes.run_job(api.server,manager,'fixture-job-1',payload,actor)
    assert len(target.writes)==1
    for name,value in originals.items():assert api.server._storage.read_json(api.server.CONFIG_DIR/name)==value


@pytest.fixture
def v3_category(monkeypatch,tmp_path):
    import logging,sys
    from scripts import ztf_pc_category_guard as guard
    from scripts import ztf_existing_entities as existing
    monkeypatch.setitem(sys.modules,'framework.helpers.pc_v3_checks',checks)
    monkeypatch.setitem(sys.modules,'framework.helpers.pc_category_guard',guard)
    monkeypatch.setitem(sys.modules,'framework.helpers.existing_entities',existing)
    monkeypatch.setenv('ZTF_DATA_DIR',str(tmp_path))
    data={**DATA,'pc_ip':'pc.example.com','categories':[{'name':'Environment','description':'fixture','values':['Production']}]}
    target=object.__new__(checks.CategoryClient);target.pc,target.pairs=guard.category_intent(data)
    target.check_pc=lambda:None
    rows={};writes=[]
    target.inventory=lambda:deepcopy(rows)
    def request(method,path,body,request_id=None):
        assert method=='PUT' and path.startswith(checks.ROOT+'categories/')
        writes.append(deepcopy(body))
        if 'value' in body:
            rows[('Environment',body['value'])]={'$contract':'v3','key':'Environment','value':body['value'],'type':'USER','description':'fixture','valueDescription':''}
        return deepcopy(body)
    target.request=request
    monkeypatch.setattr(checks,'CategoryClient',lambda _:target)
    class Base:
        def __init__(self):self.data=data;self.exceptions=[];self.results={};self.logger=logging.getLogger('fixture')
        def run(self,**kwargs):self.execute();self.verify();return self.results
    script=type('CategoryScript',(guard.CheckedPcCategories,Base),{})()
    return script,target,rows,writes


def test_v3_category_create_then_exact_skip_uses_only_v3_put(v3_category):
    script,target,rows,writes=v3_category
    assert script.run()['Existing_entity_check']['Environment']['Production']=='CREATED_AND_VERIFIED'
    assert len(writes)==2
    assert script.run()['Existing_entity_check']['Environment']['Production']=='ALREADY_CONFIGURED'
    assert len(writes)==2


def test_v3_category_unknown_result_blocks_replay(v3_category):
    script,target,rows,writes=v3_category
    def lost(*args,**kwargs):writes.append('attempt');raise checks.CheckError('Acknowledgement lost')
    target.request=lost
    with pytest.raises(SystemExit):script.run()
    script.exceptions=[]
    with pytest.raises(SystemExit):script.run()
    assert writes==['attempt']


def test_v3_image_normalized_evidence_and_single_submission(monkeypatch):
    from scripts import ztf_pc_image_guard as guard
    from tests.test_pc_image_creation_guard import WANTED,CLUSTER
    client=object.__new__(checks.ImageClient);client.pc=PC
    resources={'image_type':'DISK_IMAGE','size_bytes':4096,'checksum':{'checksum_algorithm':'SHA_256','checksum_value':'a'*64},'current_cluster_reference_list':[{'uuid':CLUSTER}]}
    image=row({'name':WANTED['name'],'description':'','resources':resources},'images')
    image['metadata']['owner_reference']={'uuid':PC}
    monkeypatch.setattr(checks.Client,'inventory',lambda self,resource:[image])
    result=client.inventory()[0]
    assert guard.verified(result,WANTED,[CLUSTER])['sizeBytes']==4096
    client.check_pc=lambda:None
    calls=[];evidence=[]
    client.request=lambda method,path,body,request_id:calls.append((method,path,deepcopy(body),request_id)) or {'task_uuid':TASK}
    client.wait=lambda task,sleep:None
    client.create(WANTED,[CLUSTER],lambda _:None,request_id=TASK,evidence=evidence.append)
    assert len(calls)==1 and calls[0][0:2]==('POST',checks.ROOT+'images')
    assert calls[0][2]['spec']['resources']['checksum']==resources['checksum'] and evidence==[TASK]
