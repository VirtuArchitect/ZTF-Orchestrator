"""Synthetic PC category creation contracts; no live endpoints or credentials."""
from copy import deepcopy
import io
import json
import logging
from pathlib import Path
import sys
from types import SimpleNamespace
import urllib.error
import urllib.parse

import pytest
from tests.test_existing_entities import load

PC = '00000000-0000-4000-8000-000000000001'
OWNER = '00000000-0000-4000-8000-000000000002'
ID = '00000000-0000-4000-8000-000000000003'
INTENT = {'existing_entity_policy': 'verify-or-create', 'expected_pc_uuid': PC,
          'acknowledge_pc_wide': True, 'pc_ip': 'pc.example.com',
          'categories': [{'name': 'Environment', 'values': ['Production'], 'description': 'Deployment'}]}
ROW = {'$objectType': 'prism.v4.config.Category', 'extId': ID, 'ownerUuid': OWNER,
       'key': 'Environment', 'value': 'Production', 'description': 'Deployment', 'type': 'USER'}


def configured(module, data=None):
    data = deepcopy(data or INTENT)
    data['v4_api_util'] = SimpleNamespace(ip_address=data['pc_ip'], port=9440, user='fixture', pwd='fixture-only')
    return module.CategoryClient(data)


@pytest.fixture
def fixture(monkeypatch, tmp_path):
    module = load('ztf_pc_category_guard')
    existing = load('ztf_existing_entities')
    monkeypatch.setitem(sys.modules, 'framework.helpers.existing_entities', existing)
    monkeypatch.setenv('ZTF_DATA_DIR', str(tmp_path))

    class Client:
        def __init__(self):
            self.pc, self.pairs = module.category_intent(INTENT)
            self.rows = {}; self.writes = []; self.lost = False; self.drift = False; self.snapshots = 0
        def inventory(self):
            self.snapshots += 1
            return deepcopy(self.rows)
        def request(self, method, path, body=None):
            if method == 'POST':
                self.writes.append(deepcopy(body))
                row = ROW | body | {'extId': '00000000-0000-4000-8000-' + str(10+len(self.writes)).zfill(12)}
                self.rows[(body['key'], body['value'])] = row
                if self.lost: raise RuntimeError('never-print-target-secret')
                return {'data': deepcopy(row)}
            row = next(r for r in self.rows.values() if path.endswith(r['extId']))
            return {'data': row | ({'ownerUuid': PC} if self.drift else {})}

    target = Client()
    def factory(data):
        target.pc, target.pairs = module.category_intent(data)
        return target
    monkeypatch.setattr(module, 'CategoryClient', factory)

    class Base:
        def __init__(self):
            self.data = deepcopy(INTENT); self.exceptions = []; self.results = {}; self.legacy = []
            self.logger = logging.getLogger('category-create-test')
        def run(self, **kwargs):
            self.execute(**kwargs); self.verify(**kwargs); return self.results
        def _existing_entities_original_execute(self, **kwargs): self.legacy.append('execute')
        def _existing_entities_original_verify(self, **kwargs): self.legacy.append('verify')
    script = type('CategoryScript', (module.CheckedPcCategories, Base), {})()
    return SimpleNamespace(module=module, target=target, script=script)


def test_missing_pair_created_once_then_exact_rerun_skips(fixture):
    result = fixture.script.run()
    assert len(fixture.target.writes) == 1
    assert result['Existing_entity_check']['Environment']['Production'] == 'CREATED_AND_VERIFIED'
    assert fixture.script.run()['Existing_entity_check']['Environment']['Production'] == 'ALREADY_CONFIGURED'
    assert len(fixture.target.writes) == 1 and not fixture.script.legacy


def test_exact_existing_pair_keeps_other_values_and_associations(fixture):
    fixture.target.rows[('Environment','Production')] = ROW | {'associations': [{'count': 5}]}
    fixture.target.rows[('Environment','Other')] = ROW | {'value': 'Other', 'extId': OWNER}
    before = deepcopy(fixture.target.rows)
    assert fixture.script.run()['Create_Categories'] == {'Environment': 'PASS'}
    assert not fixture.target.writes and fixture.target.rows == before


@pytest.mark.parametrize('change', [{'description':'Other'}, {'type':'SYSTEM'}, {'type':'INTERNAL'}, {'ownerUuid':None}])
def test_conflicting_existing_pair_blocks_without_mutation(fixture, change):
    fixture.target.rows[('Environment','Production')] = ROW | change
    with pytest.raises(SystemExit):fixture.script.run()
    assert not fixture.target.writes


def test_system_key_with_different_value_blocks_new_pair(fixture):
    fixture.target.rows[('Environment','Other')] = ROW | {'value':'Other','type':'SYSTEM'}
    with pytest.raises(SystemExit):fixture.script.run()
    assert not fixture.target.writes


def test_all_intents_checked_before_first_create(fixture):
    fixture.script.data['categories'].append({'name':'Existing','values':['X'],'description':'Wanted'})
    fixture.target.rows[('Existing','X')] = ROW | {'key':'Existing','value':'X','description':'Conflict'}
    with pytest.raises(SystemExit):fixture.script.run()
    assert not fixture.target.writes


def test_lost_acknowledgement_has_no_retry_or_false_success(fixture, caplog):
    fixture.target.lost = True
    with pytest.raises(SystemExit):fixture.script.run()
    assert len(fixture.target.writes)==1 and not fixture.script.results
    assert 'never-print-target-secret' not in caplog.text


def test_wrong_owner_readback_stops_without_replay(fixture):
    fixture.target.drift = True
    with pytest.raises(SystemExit):fixture.script.run()
    assert len(fixture.target.writes)==1 and not fixture.script.results


def test_concurrent_pair_appearing_after_preflight_stops(fixture):
    inventory = fixture.target.inventory
    def changed():
        if fixture.target.snapshots:fixture.target.rows[('Environment','Production')] = ROW
        return inventory()
    fixture.target.inventory = changed
    with pytest.raises(SystemExit):fixture.script.run()
    assert not fixture.target.writes


def test_partial_creation_keeps_completed_pair_and_never_replays(fixture):
    fixture.script.data['categories'][0]['values'].append('Staging')
    request = fixture.target.request
    def fail_second(method,path,body=None):
        if method=='POST' and fixture.target.writes:fixture.target.lost=True
        return request(method,path,body)
    fixture.target.request=fail_second
    with pytest.raises(SystemExit):fixture.script.run()
    assert len(fixture.target.writes)==2 and ('Environment','Production') in fixture.target.rows
    assert fixture.script._category_decisions[('Environment','Production')]=='CREATED_AND_VERIFIED'


def test_absent_policy_preserves_original_methods(fixture):
    fixture.script.data.pop('existing_entity_policy')
    fixture.script.run()
    assert fixture.script.legacy==['execute','verify'] and not fixture.target.writes


@pytest.mark.parametrize('change', [
    {'expected_pc_uuid':'invalid'}, {'expected_pc_uuid':'00000000-0000-0000-0000-000000000000'},
    {'acknowledge_pc_wide':False}, {'acknowledge_pc_wide':1}, {'verify_tls':'false'},
    {'verify_tls':False}, {'categories':[]}, {'categories':[{'name':'Env','values':[]}]},
    {'categories':[{'name':'Env','values':['A','A']}]},
    {'categories':[{'name':'$System','values':['A']}]},
    {'categories':[{'name':'Env','values':['A'],'ownerUuid':OWNER}]},
    {'categories':[{'name':'Env','values':['A'],'description':None}]},
    {'categories':[{'name':'Env','values':['A'],'description':'x'*1025}]},
])
def test_invalid_intent_blocks_before_any_client_request(change):
    module=load('ztf_pc_category_guard')
    with pytest.raises(module.CategoryGuardError):module.category_intent(INTENT|change)


def test_explicit_tls_exception_is_supported():
    module=load('ztf_pc_category_guard')
    configured(module,INTENT|{'verify_tls':False,'tls_bypass_reason':'Initial deployment test'})


def test_complete_paginated_inventory_and_pc_identity(monkeypatch):
    module=load('ztf_pc_category_guard');client=configured(module);calls=[]
    rows=[ROW|{'value':str(i),'extId':'00000000-0000-4000-8000-'+str(i+100).zfill(12)} for i in range(101)]
    def request(method,path,body=None):
        calls.append((method,path))
        if path.endswith('domain-managers'):return {'data':[{'extId':PC}],'metadata':{'totalAvailableResults':1}}
        page=int(urllib.parse.parse_qs(urllib.parse.urlsplit(path).query)['$page'][0])
        return {'data':rows[page*100:page*100+100],'metadata':{'totalAvailableResults':101}}
    monkeypatch.setattr(client,'request',request)
    assert len(client.inventory())==101
    assert len(calls)==4 and all(method=='GET' for method,_ in calls)


@pytest.mark.parametrize('case',['total','boolean','repeat-id','repeat-pair','missing-page','pc'])
def test_incomplete_or_ambiguous_inventory_fails_closed(monkeypatch,case):
    module=load('ztf_pc_category_guard');client=configured(module)
    def request(method,path,body=None):
        if path.endswith('domain-managers'):return {'data':[{'extId':OWNER if case=='pc' else PC}],'metadata':{'totalAvailableResults':1}}
        rows=[ROW];total=1
        if case=='total':total=None
        if case=='boolean':total=True
        if case=='repeat-id':rows.append(ROW|{'value':'Other'});total=2
        if case=='repeat-pair':rows.append(ROW|{'extId':OWNER});total=2
        if case=='missing-page':rows=[];total=1
        return {'data':rows,'metadata':{'totalAvailableResults':total}}
    monkeypatch.setattr(client,'request',request)
    with pytest.raises(module.CategoryGuardError):client.inventory()


@pytest.mark.parametrize('status',[200,202,204,500])
def test_creation_transport_never_retries_or_accepts_unknown_contract(status):
    module=load('ztf_pc_category_guard');client=configured(module);calls=[]
    class Response(io.BytesIO):pass
    def opened(request,timeout):
        calls.append(request)
        assert request.get_method()=='POST' and request.get_header('Ntnx-request-id')
        response=Response(json.dumps({'data':ROW}).encode());response.status=status
        return response
    client.opener=SimpleNamespace(open=opened)
    with pytest.raises(module.CategoryGuardError):client.request('POST',module.ROOT+'categories',{'key':'Environment','value':'Production'})
    assert len(calls)==1


def test_http_error_is_not_replayed_or_exposed():
    module=load('ztf_pc_category_guard');client=configured(module);calls=[]
    def opened(request,timeout):
        calls.append(request)
        raise urllib.error.HTTPError(request.full_url,409,'never-print-target-secret',{},None)
    client.opener=SimpleNamespace(open=opened)
    with pytest.raises(module.CategoryGuardError) as error:client.request('POST',module.ROOT+'categories',{})
    assert len(calls)==1 and 'never-print-target-secret' not in str(error.value)


def test_backend_rejects_missing_category_patch_and_bad_scope(tmp_path):
    import server
    helper=tmp_path/'framework/helpers/existing_entities.py';helper.parent.mkdir(parents=True);helper.write_text('POLICY_VERSION = 1')
    config=tmp_path/'intent.yml'
    import yaml
    config.write_text(yaml.safe_dump(INTENT))
    with pytest.raises(ValueError,match='PC category runtime'):server._checked_ztf_main_arg(tmp_path,config,'CreateCategoryPc')
    config.write_text(yaml.safe_dump(INTENT|{'acknowledge_pc_wide':False}))
    with pytest.raises(ValueError,match='PC-wide'):server._checked_ztf_main_arg(tmp_path,config,'CreateCategoryPc')


def test_backend_accepts_exact_category_guard_without_rewriting_config(tmp_path):
    import server, yaml
    helper=tmp_path/'framework/helpers';helper.mkdir(parents=True)
    (helper/'existing_entities.py').write_text('POLICY_VERSION = 1')
    (helper/'pc_category_guard.py').write_text('CATEGORY_POLICY_VERSION = 1')
    for path,mixin in [('pe/create/create_vm_pe.py','CheckedPeVms'),('pe/create/create_pe_subnets.py','CheckedPeSubnets'),('pe/create/create_container_pe.py','CheckedContainers'),('pc/create/create_pc_vms.py','CheckedPcVms'),('pc/create/create_pc_subnets.py','CheckedPcSubnets'),('pc/create/create_pc_categories.py','CheckedPcCategories')]:
        file=tmp_path/'framework/scripts/python'/path;file.parent.mkdir(parents=True,exist_ok=True)
        file.write_text('from framework.helpers.'+('pc_category_guard' if mixin=='CheckedPcCategories' else 'existing_entities')+' import '+mixin)
    config=tmp_path/'intent.yml';config.write_text(yaml.safe_dump(INTENT));before=config.read_bytes()
    assert server._checked_ztf_main_arg(tmp_path,config,'CreateCategoryPc')==server._ztf_main_arg(tmp_path)
    assert config.read_bytes()==before
