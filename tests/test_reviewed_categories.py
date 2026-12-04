"""PC-wide category metadata: synthetic local categories only, no vendor connections."""
from copy import deepcopy
import io
import json
from types import SimpleNamespace
import pytest
import reviewed_objects as ops
import reviewed_object_routes as routes
from tests.test_reviewed_objects import api, PC, CLUSTER, VM, INTENT, Target
from tests.conftest import create_account_session

VALUE = {key: value for key, value in INTENT.items() if key not in {'vm_uuid', 'cluster_uuid', 'expected_name'}} | {
    'operation': ops.CATEGORY, 'category_uuid': VM, 'expected_key': 'Environment',
    'expected_value': 'Production', 'acknowledge_pc_wide': True}
ROW = {'$objectType': 'prism.v4.config.Category', 'extId': VM, 'key': 'Environment',
       'value': 'Production', 'type': 'USER', 'ownerUuid': PC, 'description': 'Original description',
       'associations': [{'resourceType': 'VM', 'count': 2}]}
ACK = {'data': {'$objectType': 'prism.v4.error.AppMessage', 'code': 'fixture-success', 'severity': 'INFO'}}

class CategoryTarget(Target):
    def __init__(self):
        super().__init__()
        self.row = deepcopy(ROW)
        self.ack = True
    def update(self, row, etag, request_id):
        self.puts.append((deepcopy(row), etag, request_id))
        if self.readback: self.row['description'] = VALUE['description']
        if not self.ack: raise ops.ReviewError('Fixture acknowledgement lost')
        return None
    def task(self, identity):
        raise AssertionError('Synchronous categories must never poll or invent a task')

@pytest.mark.parametrize('description', ['Original description', None])
def test_category_preview_and_sync_execution(description):
    target = CategoryTarget(); target.row['description'] = description
    plan = ops.build_plan(VALUE, target)
    assert plan['version'] == 3 and not target.puts
    assert plan['before'] == {'description': description}
    assert ops.confirmation(plan) == 'UPDATE PC CATEGORY DESCRIPTION ' + VM
    events=[]
    assert ops.execute(plan,target,lambda:None,lambda state,**kw:events.append((state,kw))) == 'UPDATED_AND_VERIFIED'
    assert len(target.puts)==1 and events[1] == ('uncertain', {'responseVerified': True})
    assert target.row['ownerUuid']==PC and target.row['associations']==ROW['associations']

@pytest.mark.parametrize('change', [
    {'acknowledge_pc_wide':False}, {'acknowledge_pc_wide':'true'}, {'acknowledge_pc_wide':1},
    {'cluster_uuid':CLUSTER}, {'vm_uuid':VM}, {'expected_name':'unexpected'}, {'ownerUuid':PC},
    {'expected_key':'$System'}, {'expected_key':'a/b'}, {'expected_value':'a/b'},
    {'expected_value':'x'*65}, {'expected_key':'x\n'}, {'description':'x'*1025}])
def test_category_allowlist_and_pc_wide_acknowledgement(change):
    with pytest.raises(ops.ReviewError): ops.intent(VALUE | change)

@pytest.mark.parametrize('change', [
    {'extId':PC}, {'key':'Other'}, {'value':'Other'}, {'type':'SYSTEM'}, {'type':'INTERNAL'},
    {'type':'_UNKNOWN'}, {'ownerUuid':None}, {'ownerUuid':'not-uuid'}, {'description':42},
    {'$objectType':'prism.v4.config.Unknown'}])
def test_category_identity_and_owner_fail_closed(monkeypatch,change):
    client=ops.Client(VALUE,lambda _:('admin','fixture-only'))
    monkeypatch.setattr(client,'request',lambda method,path:(
        ({'data':[{'extId':PC}],'metadata':{'totalAvailableResults':1}},'') if 'domain-managers' in path
        else ({'data':ROW|change},'"1"')))
    with pytest.raises(ops.ReviewError):client.snapshot()


def test_category_payload_changes_only_description_and_requires_sync_contract(monkeypatch):
    client=ops.Client(VALUE,lambda _:('admin','fixture-only'));calls=[]
    def request(method,path,body=None,etag=None,request_id=None,**kwargs):
        calls.append((method,path,body,etag,request_id,kwargs))
        return ACK,''
    monkeypatch.setattr(client,'request',request)
    assert client.update(ROW,'"1"','request-1') is None
    expected={key:ROW[key] for key in ['extId','key','value','type','ownerUuid']} | {'description':VALUE['description']}
    assert calls==[('PUT','/api/prism/v4.0/config/categories/'+VM,expected,'"1"','request-1',{'expected_status':200})]

@pytest.mark.parametrize('status,message', [
    (202,ACK),(204,ACK),(200,{'data':{'$objectType':'prism.v4.config.TaskReference','extId':'task-1'}}),
    (200,{'data':{'$objectType':'prism.v4.error.AppMessage','severity':'ERROR','code':'failure'}}),
    (200,{'data':{'$objectType':'prism.v4.error.ErrorResponse'}}),(200,{'data':{}})])
def test_unknown_or_async_acknowledgements_are_never_accepted(status,message):
    client=ops.Client(VALUE,lambda _:('admin','fixture-only'))
    class Response(io.BytesIO):
        headers={}
    def opened(request,timeout):
        response=Response(json.dumps(message).encode());response.status=status
        return response
    client.opener=SimpleNamespace(open=opened)
    with pytest.raises(ops.ReviewError):client.update(ROW,'"1"','request-1')

@pytest.mark.parametrize('field,value', [('key','Changed'),('value','Changed'),('ownerUuid',CLUSTER),
                                       ('associations',[]),('description','Wrong readback')])
def test_unexpected_post_write_drift_stays_uncertain(field,value):
    target=CategoryTarget();original=target.update
    def update(*args):
        result=original(*args);target.row[field]=value;return result
    target.update=update;events=[]
    with pytest.raises(ops.ReviewError):
        ops.execute(ops.build_plan(VALUE,target),target,lambda:None,lambda state,**kw:events.append(state))
    assert len(target.puts)==1 and events[-1]=='uncertain'


def test_lost_sync_ack_has_no_automatic_write_retry():
    target=CategoryTarget();target.ack=False;events=[]
    with pytest.raises(ops.ReviewError):
        ops.execute(ops.build_plan(VALUE,target),target,lambda:None,lambda state,**kw:events.append((state,kw)))
    assert len(target.puts)==1 and not any(kw.get('responseVerified') for _,kw in events)

@pytest.mark.parametrize('required',[False,True])
def test_category_api_governance_and_single_use_preserve_business_records(api,monkeypatch,required):
    target=CategoryTarget();monkeypatch.setattr(ops,'Client',lambda *a:target)
    monkeypatch.setattr(api.server,'_workflow_requires_approval',lambda _:required)
    originals={'pipelines.json':[{'id':'keep','completed':['01','07']}],
        'approvals.json':[{'id':'old','status':'approved'}],
        'recovery_runs.json':[{'id':'recovery','completed':['01','07'],'retry':'08'}]}
    for name,value in originals.items():api.server._storage.write_json(api.server.CONFIG_DIR/name,value)
    response=api.client.post('/api/reviewed-objects/plan',json={'intent':VALUE},headers=api.headers)
    assert response.status_code==201,response.json
    row=response.json;body={'planId':row['id'],'confirmation':ops.confirmation(row['plan'])}
    wrong=body|{'confirmation':'UPDATE DESCRIPTION '+VM}
    assert api.client.post('/api/reviewed-objects/apply',json=wrong,headers=api.headers).status_code==409
    if required:
        assert api.client.post('/api/reviewed-objects/apply',json=body,headers=api.headers).status_code==409
        result=api.client.post('/api/reviewed-objects/approval',json={'planId':row['id']},headers=api.headers)
        assert result.status_code==201,result.json
        create_account_session(api.server,'second-admin','admin')
        api.server._approval_manager.decide(result.json['id'],'approved','second-admin')
    assert api.client.post('/api/reviewed-objects/apply',json=body,headers=api.headers).status_code==202
    assert api.client.post('/api/reviewed-objects/apply',json=body,headers=api.headers).json['id']=='fixture-job-1'
    assert len(api.submitted)==1
    manager=SimpleNamespace(_stop=False,get_job=lambda *a,**k:{'status':'running'},
        _set_diagnostics=lambda *a:None,_emit=lambda *a:None,_complete=lambda *a:None)
    payload,actor=api.submitted[0];routes.run_job(api.server,manager,'fixture-job-1',payload,actor)
    assert routes.find(api.server,row['id'])[1]['state']=='verified' and len(target.puts)==1
    for name,value in originals.items():
        current=api.server._storage.read_json(api.server.CONFIG_DIR/name)
        if name=='approvals.json' and required:
            assert [item for item in current if item['id']=='old']==value  # New approval is prepended, not a rewrite.
            assert len(current)==len(value)+1
        else:assert current==value

@pytest.mark.parametrize('acknowledged,active,drift',[(False,False,False),(True,True,False),(True,False,True),(True,False,False)])
def test_sync_reconciliation_requires_durable_ack_terminal_job_and_matching_readback(api,monkeypatch,acknowledged,active,drift):
    target=CategoryTarget();monkeypatch.setattr(ops,'Client',lambda *a:target)
    monkeypatch.setattr(api.server,'_workflow_requires_approval',lambda _:False)
    response=api.client.post('/api/reviewed-objects/plan',json={'intent':VALUE},headers=api.headers);row=response.json
    routes.event(api.server,row['id'],'uncertain',requestId='request-1',jobId='fixture-job',responseVerified=acknowledged)
    assert api.client.post('/api/reviewed-objects/plan',json={'intent':VALUE},headers=api.headers).status_code==400
    target.row['description']=VALUE['description']
    if drift:target.row['ownerUuid']=CLUSTER
    monkeypatch.setattr(api.server._job_manager,'get_job',lambda *a,**k:{'status':'running' if active else 'failed'})
    response=api.client.post('/api/reviewed-objects/reconcile',json={'planId':row['id']},headers=api.headers)
    assert response.status_code==(200 if acknowledged and not active and not drift else 409)
    assert not target.puts
    assert routes.find(api.server,row['id'])[1]['state']==('reconciled' if response.status_code==200 else 'uncertain')


def test_matching_category_description_is_verified_skip():
    target=CategoryTarget();target.row['description']=VALUE['description']
    plan=ops.build_plan(VALUE,target)
    assert plan['decision']=='ALREADY_CONFIGURED'
    assert ops.execute(plan,target,lambda:None,lambda *a,**k:None)=='ALREADY_CONFIGURED'
    assert not target.puts


def test_category_etag_and_protected_digest_rechecked_before_submission():
    for change in ['etag','protected']:
        target=CategoryTarget();plan=ops.build_plan(VALUE,target)
        if change=='etag':target.etag='"changed"'
        else:plan['protectedSha256']='invalid'
        with pytest.raises(ops.ReviewError):ops.execute(plan,target,lambda:None,lambda *a,**k:None)
        assert not target.puts


def test_category_http_success_is_conditionally_identified():
    client=ops.Client(VALUE,lambda _:('admin','fixture-only'));calls=[]
    class Response(io.BytesIO):
        headers={};status=200
    def opened(request,timeout):
        headers={key.lower():value for key,value in request.header_items()}
        assert headers['if-match']=='"1"' and headers['ntnx-request-id']=='request-1'
        body=json.loads(request.data);assert body['ownerUuid']==ROW['ownerUuid']
        assert not {'associations','detailedAssociations'} & set(body)
        calls.append(request.method)
        return Response(json.dumps(ACK).encode())
    client.opener=SimpleNamespace(open=opened)
    assert client.update(ROW,'"1"','request-1') is None
    assert calls==['PUT']
