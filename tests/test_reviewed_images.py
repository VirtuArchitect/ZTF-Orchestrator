"""PC-wide image metadata: synthetic API targets only, no infrastructure writes."""
from copy import deepcopy
import io
import json
from types import SimpleNamespace

import pytest
import reviewed_objects as ops
import reviewed_object_routes as routes
from tests.test_reviewed_objects import api, PC, CLUSTER, VM, INTENT, ExpandedTarget
from tests.conftest import create_account_session

VALUE = {key: value for key, value in INTENT.items() if key not in {'vm_uuid', 'cluster_uuid'}} | {
    'operation': ops.IMAGE, 'image_uuid': VM, 'acknowledge_pc_wide': True}
ROW = {'$objectType': 'vmm.v4.content.Image', 'extId': VM, 'name': VALUE['expected_name'],
       'description': 'Original description', 'type': 'DISK_IMAGE', 'sizeBytes': 4096,
       'checksum': {'$objectType': 'vmm.v4.content.ImageSha256Checksum', 'hexDigest': 'a' * 64},
       'ownerExtId': PC, 'categoryExtIds': [], 'clusterLocationExtIds': [CLUSTER],
       'source': {'$objectType': 'vmm.v4.content.UrlSource', 'url': 'https://images.example.com/disk?token=fixture-secret'},
       'lastUpdateTime': '2026-12-05T00:00:00Z'}


def target():
    return ExpandedTarget(VALUE, ROW)


@pytest.mark.parametrize('description', ['Original description', None])
@pytest.mark.parametrize('kind', ['DISK_IMAGE', 'ISO_IMAGE'])
def test_image_preview_and_execution(description, kind):
    client = target(); client.row.update(description=description, type=kind)
    plan = ops.build_plan(VALUE, client)
    assert plan['version'] == 4 and not client.puts
    assert ops.confirmation(plan) == 'UPDATE PC IMAGE DESCRIPTION ' + VM
    assert 'fixture-secret' not in ops.canonical(plan)  # source is hashed, never persisted/exported.
    assert ops.execute(plan, client, lambda: None, lambda *a, **k: None) == 'UPDATED_AND_VERIFIED'
    assert len(client.puts) == 1
    assert ops.image_protected(client.row) == ops.image_protected(ROW | {'type': kind})


@pytest.mark.parametrize('change', [
    {'acknowledge_pc_wide': False}, {'acknowledge_pc_wide': 1}, {'acknowledge_pc_wide': 'true'},
    {'cluster_uuid': CLUSTER}, {'vm_uuid': VM}, {'category_uuid': VM}, {'source': {}},
    {'ownerExtId': PC}, {'type': 'ISO_IMAGE'}, {'description': 'x' * 1001},
    {'image_uuid': '../other'}, {'expected_name': ''}, {'verify_tls': False},
])
def test_image_intent_cannot_broaden_scope(change):
    with pytest.raises(ops.ReviewError): ops.intent(VALUE | change)


@pytest.mark.parametrize('change', [
    {'extId': PC}, {'name': 'other'}, {'$objectType': 'vmm.v4.content.Unknown'},
    {'type': '_UNKNOWN'}, {'ownerExtId': None}, {'sizeBytes': 0}, {'sizeBytes': True},
    {'checksum': None}, {'checksum': {'hexDigest': 'a'*64}},
    {'checksum': {'$objectType': 'vmm.v4.content.ImageSha256Checksum', 'hexDigest': 'x'*64}},
    {'checksum': {'$objectType': 'vmm.v4.content.ImageSha256Checksum', 'hexDigest': 12}},
    {'categoryExtIds': None}, {'clusterLocationExtIds': None}, {'clusterLocationExtIds': [CLUSTER, CLUSTER]},
    {'description': 42}, {'description': 'x'*1001}, {'ownerExtId': 'not-uuid'},
])
def test_image_readability_and_exact_identity_fail_closed(change):
    client = target(); client.row.update(change)
    with pytest.raises(ops.ReviewError): ops.build_plan(VALUE, client)
    assert not client.puts


def test_sha1_readback_is_supported_without_claiming_content_validation():
    client = target()
    client.row['checksum'] = {'$objectType': 'vmm.v4.content.ImageSha1Checksum', 'hexDigest': 'a'*40}
    assert ops.build_plan(VALUE, client)['version'] == 4


@pytest.mark.parametrize('which', ['pc', 'etag', 'name', 'uuid'])
def test_real_snapshot_requires_pc_identity_etag_and_exact_image(monkeypatch, which):
    client=ops.Client(VALUE,lambda _:('admin','fixture-password'))
    row=deepcopy(ROW)
    if which=='name':row['name']='other'
    if which=='uuid':row['extId']=PC
    def request(method,path):
        assert method=='GET'
        if 'domain-managers' in path:
            return {'data':[{'extId': CLUSTER if which=='pc' else PC}],'metadata':{'totalAvailableResults':1}},''
        assert path==ops.resource_path(VALUE)
        return {'data':row},'' if which=='etag' else '"1"'
    monkeypatch.setattr(client,'request',request)
    with pytest.raises(ops.ReviewError):client.snapshot()


@pytest.mark.parametrize('role',['operator','viewer'])
def test_image_api_denies_non_administrators(client,role):
    import server
    token=create_account_session(server,'image-'+role,role)
    response=client.post('/api/reviewed-objects/plan',json={'intent':VALUE},headers={'Authorization':'Bearer '+token})
    assert response.status_code==403


def test_real_transport_omits_import_inputs_and_preserves_categories():
    client = ops.Client(VALUE, lambda _: ('admin', 'fixture-password')); calls = []
    class Response(io.BytesIO):
        status = 202
        headers = {}
    def opened(request, timeout):
        assert request.full_url == 'https://pc.example.com:9440/api/vmm/v4.0/content/images/' + VM
        assert dict((k.lower(), v) for k,v in request.header_items())['if-match'] == '"1"'
        assert dict((k.lower(), v) for k,v in request.header_items())['ntnx-request-id'] == 'request-1'
        body = json.loads(request.data)
        assert body == {'name': ROW['name'], 'type': ROW['type'], 'categoryExtIds': [], 'description': VALUE['description']}
        assert 'fixture-secret' not in request.data.decode()
        calls.append(request.method)
        return Response(json.dumps({'data': {'$objectType': 'prism.v4.config.TaskReference', 'extId': 'task-1'}}).encode())
    client.opener = SimpleNamespace(open=opened)
    assert client.update(ROW, '"1"', 'request-1') == 'task-1'
    assert calls == ['PUT'] and ROW['description'] == 'Original description'


@pytest.mark.parametrize('status,body', [(200, {'data': {}}), (202, {'data': {'$objectType': 'other.TaskReference','extId':'task-1'}}),
                                      (202, {'data': {'$objectType':'prism.v4.config.TaskReference','extId':''}})])
def test_unknown_acknowledgement_has_no_retry(status, body):
    client = ops.Client(VALUE, lambda _: ('admin','fixture-password')); calls = []
    class Response(io.BytesIO):
        headers = {}
    def opened(request, timeout):
        calls.append(request.method); result = Response(json.dumps(body).encode()); result.status=status; return result
    client.opener = SimpleNamespace(open=opened)
    with pytest.raises(ops.ReviewError): client.update(ROW,'"1"','request-1')
    assert calls == ['PUT']


@pytest.mark.parametrize('field,value', [('checksum', {}), ('ownerExtId', CLUSTER), ('categoryExtIds',[PC]),
    ('clusterLocationExtIds',[]), ('sizeBytes',8192), ('source',None), ('name','other'), ('type','ISO_IMAGE')])
def test_protected_drift_after_write_stays_uncertain(field,value):
    client = target(); original = client.update; events=[]
    def update(*args):
        task=original(*args);client.row[field]=value;return task
    client.update=update
    with pytest.raises(ops.ReviewError):
        ops.execute(ops.build_plan(VALUE,client),client,lambda:None,lambda state,**kw:events.append(state))
    assert len(client.puts)==1 and events[-1]=='uncertain'


def test_image_noop_drift_and_lost_acknowledgement():
    client=target();client.row['description']=VALUE['description']
    assert ops.execute(ops.build_plan(VALUE,client),client,lambda:None,lambda *a,**k:None)=='ALREADY_CONFIGURED'
    assert not client.puts
    for field in ['etag','protected']:
        client=target();plan=ops.build_plan(VALUE,client)
        if field=='etag':client.etag='"changed"'
        else:plan['protectedSha256']='invalid'
        with pytest.raises(ops.ReviewError):ops.execute(plan,client,lambda:None,lambda *a,**k:None)
        assert not client.puts
    client=target();plan=ops.build_plan(VALUE,client);original=client.update;events=[]
    def lost(*args):original(*args);raise ops.ReviewError('Fixture lost acknowledgement')
    client.update=lost
    with pytest.raises(ops.ReviewError):ops.execute(plan,client,lambda:None,lambda state,**kw:events.append((state,kw)))
    assert len(client.puts)==1 and len(events)==1 and 'taskId' not in events[0][1]


@pytest.mark.parametrize('required',[False,True])
def test_image_api_governance_single_use_and_preservation(api,monkeypatch,required):
    client=target();monkeypatch.setattr(ops,'Client',lambda *a:client)
    monkeypatch.setattr(api.server,'_workflow_requires_approval',lambda _:required)
    originals={'pipelines.json':[{'id':'keep','steps':['01','07','08']}],
        'approvals.json':[{'id':'old','status':'approved'}],
        'recovery_runs.json':[{'id':'keep','completed':['01','07'],'retry':'08'}]}
    for name,value in originals.items():api.server._storage.write_json(api.server.CONFIG_DIR/name,value)
    row=api.client.post('/api/reviewed-objects/plan',json={'intent':VALUE},headers=api.headers).json
    assert row['plan']['version']==4
    body={'planId':row['id'],'confirmation':ops.confirmation(row['plan'])}
    assert api.client.post('/api/reviewed-objects/apply',json=body|{'confirmation':'UPDATE DESCRIPTION '+VM},headers=api.headers).status_code==409
    if required:
        assert api.client.post('/api/reviewed-objects/apply',json=body,headers=api.headers).status_code==409
        approval=api.client.post('/api/reviewed-objects/approval',json={'planId':row['id']},headers=api.headers)
        assert approval.status_code==201
        create_account_session(api.server,'second-admin','admin')
        api.server._approval_manager.decide(approval.json['id'],'approved','second-admin')
    assert api.client.post('/api/reviewed-objects/apply',json=body,headers=api.headers).status_code==202
    assert api.client.post('/api/reviewed-objects/apply',json=body,headers=api.headers).json['id']=='fixture-job-1'
    assert len(api.submitted)==1
    manager=SimpleNamespace(_stop=False,get_job=lambda *a,**k:{'status':'running'},_set_diagnostics=lambda *a:None,_emit=lambda *a:None,_complete=lambda *a:None)
    payload,actor=api.submitted[0];routes.run_job(api.server,manager,'fixture-job-1',payload,actor)
    assert routes.find(api.server,row['id'])[1]['state']=='verified' and len(client.puts)==1
    for name,value in originals.items():
        actual=api.server._storage.read_json(api.server.CONFIG_DIR/name)
        if name=='approvals.json' and required:
            assert [item for item in actual if item['id']=='old']==value and len(actual)==2
        else:assert actual==value


@pytest.mark.parametrize('task,active,drift', [('SUCCEEDED',False,False),('SUCCEEDED',True,False),('SUCCEEDED',False,True),('FAILED',False,False)])
def test_image_reconcile_requires_terminal_job_success_and_protected_readback(api,monkeypatch,task,active,drift):
    client=target();monkeypatch.setattr(ops,'Client',lambda *a:client)
    monkeypatch.setattr(api.server,'_workflow_requires_approval',lambda _:False)
    row=api.client.post('/api/reviewed-objects/plan',json={'intent':VALUE},headers=api.headers).json
    routes.event(api.server,row['id'],'uncertain',taskId='task-1',requestId='request-1',jobId='fixture-job')
    client.row['description']=VALUE['description'];client.status=task
    if drift:client.row['categoryExtIds']=[PC]
    monkeypatch.setattr(api.server._job_manager,'get_job',lambda *a,**k:{'status':'running' if active else 'failed'})
    result=api.client.post('/api/reviewed-objects/reconcile',json={'planId':row['id']},headers=api.headers)
    assert result.status_code==(200 if task=='SUCCEEDED' and not active and not drift else 409)
    assert not client.puts
