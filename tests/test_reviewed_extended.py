"""Version-independent corrections over the existing conditional v4 adapters.

Every target and authentication session is synthetic. No external API calls.
"""
from copy import deepcopy
from types import SimpleNamespace
from tests.conftest import create_account_session
from urllib.parse import parse_qs, urlsplit

import pytest
import reviewed_objects as ops
import reviewed_object_routes as routes
from tests.test_reviewed_objects import PC, CLUSTER, VM, INTENT, COLD_ROW, SUBNET_INTENT, SUBNET_ROW, api
from tests.test_reviewed_images import VALUE as IMAGE_INTENT, ROW as IMAGE_ROW

RESIZE = {key: value for key, value in INTENT.items() if key != 'description'} | {
    'operation': ops.RESIZE, 'num_sockets': 1, 'num_cores_per_socket': 1,
    'memory_size_mib': 1024, 'acknowledge_guest_requirements': True}


def rename(value, operation):
    return {key: item for key, item in value.items() if key != 'description'} | {
        'operation': operation, 'new_name': 'reviewed-new-name', 'acknowledge_name_references': True}


CASES = [(RESIZE, COLD_ROW | {'numSockets': 2, 'memorySizeBytes': 4294967296}),
         (rename(INTENT, 'pc-vm-rename'), COLD_ROW),
         (rename(SUBNET_INTENT, 'pc-vlan-rename'), SUBNET_ROW),
         (rename(IMAGE_INTENT, 'pc-image-rename'), IMAGE_ROW)]


class Target(ops.Client):
    def __init__(self, value, row):
        super().__init__(value, lambda reference: ('fixture', 'fixture-only'))
        self.row, self.etag, self.writes = deepcopy(row), '"1"', []
        self.extra, self.state, self.lost = [], 'SUCCEEDED', False
        self.total_override, self.hide_selected = None, False

    def request(self, method, path, body=None, etag=None, request_id=None, expected_status=None):
        if method == 'PUT':
            assert etag == self.etag and request_id and expected_status == 202
            self.writes.append(deepcopy(body)); self.row.update(ops.desired(self.config)); self.etag = '"2"'
            if self.lost:
                raise ops.ReviewError('Fixture acknowledgement was lost.')
            return {'data': {'$objectType': 'prism.v4.config.TaskReference', 'extId': 'task-1'}}, ''
        assert method == 'GET'
        if path.endswith('/domain-managers'):
            return {'data': [{'extId': PC}], 'metadata': {'totalAvailableResults': 1}}, ''
        if '/tasks/' in path:
            return {'data': {'extId': 'task-1', 'status': self.state}}, ''
        if '?' in path:
            params = parse_qs(urlsplit(path).query)
            page = int(params['$page'][0]); rows = ([] if self.hide_selected else [self.row]) + self.extra
            return {'data': deepcopy(rows[100 * page:100 * (page + 1)]),
                    'metadata': {'totalAvailableResults': self.total_override if self.total_override is not None else len(rows)}}, ''
        assert path == ops.resource_path(self.config)
        return {'data': deepcopy(self.row)}, self.etag


@pytest.mark.parametrize('value,row', CASES)
def test_preview_is_read_only_then_exact_conditional_update(value, row):
    target = Target(value, row); before = deepcopy(row); evidence = []
    plan = ops.build_plan(value, target)
    assert plan['version'] == 5 and not target.writes and 'protectedSha256' in plan
    result = ops.execute(plan, target, lambda: None,
                         lambda state, **kw: evidence.append((state, kw)), sleep=lambda _: None)
    assert result == 'UPDATED_AND_VERIFIED' and len(target.writes) == 1
    assert ops.protected_properties(value, before) == ops.protected_properties(value, target.row)
    assert [state for state, _ in evidence] == ['uncertain', 'uncertain', 'verified']
    assert 'fixture-secret' not in ops.canonical(plan)
    assert 'source' not in target.writes[0] and 'guestCustomization' not in target.writes[0]
    assert 'powerState' not in target.writes[0]


@pytest.mark.parametrize('value,row', CASES)
def test_new_operations_cannot_reuse_old_plan_versions(value, row):
    target = Target(value, row); plan = ops.build_plan(value, target); plan['version'] = 4
    with pytest.raises(ops.ReviewError, match='version'):
        ops.execute(plan, target, lambda: None, lambda *a, **k: None)
    assert not target.writes


@pytest.mark.parametrize('value,row', CASES)
def test_lost_ack_and_failed_task_never_repeat_write(value, row):
    target = Target(value, row); plan = ops.build_plan(value, target); target.lost = True
    with pytest.raises(ops.ReviewError):
        ops.execute(plan, target, lambda: None, lambda *a, **k: None)
    assert len(target.writes) == 1
    target = Target(value, row); plan = ops.build_plan(value, target); target.state = 'FAILED'
    with pytest.raises(ops.ReviewError):
        ops.execute(plan, target, lambda: None, lambda *a, **k: None)
    assert len(target.writes) == 1


@pytest.mark.parametrize('value,row', CASES[1:])
@pytest.mark.parametrize('stage', ['preview', 'execute'])
def test_case_insensitive_name_collision_blocks_without_write(value, row, stage):
    target = Target(value, row)
    plan = ops.build_plan(value, target) if stage == 'execute' else None
    target.extra = [{'extId': PC, 'name': value['new_name'].upper()}]
    with pytest.raises(ops.ReviewError, match='already used'):
        if plan:
            ops.execute(plan, target, lambda: None, lambda *a, **k: None)
        else:
            ops.build_plan(value, target)
    assert not target.writes


@pytest.mark.parametrize('value,row', CASES[1:])
@pytest.mark.parametrize('mode', ['missing', 'boolean-total', 'truncated', 'repeated'])
def test_name_inventory_must_be_complete_and_exact(value, row, mode):
    target = Target(value, row)
    if mode == 'missing': target.hide_selected = True
    if mode == 'boolean-total': target.total_override = True
    if mode == 'truncated': target.total_override = 2
    if mode == 'repeated': target.extra = [deepcopy(row)]
    with pytest.raises(ops.ReviewError):
        ops.build_plan(value, target)
    assert not target.writes


@pytest.mark.parametrize('change', [
    {'powerState': 'ON'}, {'isAgentVm': True}, {'numNumaNodes': 2}, {'numThreadsPerCore': 2},
    {'isCpuPassthroughEnabled': True}, {'isVcpuHardPinningEnabled': True}, {'protectionType': 'PROTECTED'},
    {'gpus': [{}]}, {'vtpmConfig': {}}, {'isCrossClusterMigrationInProgress': True},
])
def test_reductions_keep_cold_ordinary_vm_gates(change):
    # Non-empty vTPM evidence is required for this fixture to represent a device.
    if 'vtpmConfig' in change: change = {'vtpmConfig': {'isVtpmEnabled': True}}
    target = Target(RESIZE, CASES[0][1] | change)
    with pytest.raises(ops.ReviewError):
        ops.build_plan(RESIZE, target)
    assert not target.writes


@pytest.mark.parametrize('value,row', CASES)
@pytest.mark.parametrize('ack', [False, 1, 'true', None])
def test_new_acknowledgements_are_explicit_booleans(value, row, ack):
    field = 'acknowledge_guest_requirements' if value['operation'] == ops.RESIZE else 'acknowledge_name_references'
    with pytest.raises(ops.ReviewError):
        ops.intent(value | {field: ack})


@pytest.mark.parametrize('value,row', CASES[1:])
@pytest.mark.parametrize('name', ['', ' padded ', 'bad\nname', '../' + '\x7f', 'x' * 257])
def test_new_names_are_bounded_plain_text(value, row, name):
    with pytest.raises(ops.ReviewError):
        ops.intent(value | {'new_name': name})


@pytest.mark.parametrize('value,row', CASES)
def test_protected_readback_rejects_unrelated_changes(value, row):
    target = Target(value, row); plan = ops.build_plan(value, target)
    changed = deepcopy(row); changed.update(ops.desired(value)); changed['unexpectedField'] = 'drift'
    with pytest.raises(ops.ReviewError, match='Protected'):
        ops.verify_readback(plan, row, changed)


@pytest.mark.parametrize('value,row', CASES)
def test_api_governance_queue_and_terminal_reconciliation_preserve_records(api, monkeypatch, value, row):
    target = Target(value, row)
    monkeypatch.setattr(ops, 'Client', lambda *args: target)
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    paths = [api.server.CONFIG_DIR / name for name in ('pipelines.json', 'approvals.json', 'recovery_runs.json')]
    for path in paths:
        api.server._storage.write_json(path, [{'id': 'preserve-completed-record', 'completed': ['01', '07'], 'retry': '08'}])
    before = {p: api.server._storage.read_json(p) for p in paths}
    response = api.client.post('/api/reviewed-objects/plan', json={'intent': value}, headers=api.headers)
    assert response.status_code == 201, response.json
    selected = response.json
    response = api.client.post('/api/reviewed-objects/apply', json={'planId': selected['id'], 'confirmation': ops.confirmation(selected['plan'])}, headers=api.headers)
    assert response.status_code == 202, response.json
    assert len(api.submitted) == 1
    assert {p: api.server._storage.read_json(p) for p in before} == before


@pytest.mark.parametrize('value,row', CASES)
def test_independent_governance_approval_and_single_use_worker(api, monkeypatch, value, row):
    target = Target(value, row)
    monkeypatch.setattr(ops, 'Client', lambda *args: target)
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: True)
    record = api.client.post('/api/reviewed-objects/plan', json={'intent': value}, headers=api.headers).json
    body = {'planId': record['id'], 'confirmation': ops.confirmation(record['plan'])}
    assert api.client.post('/api/reviewed-objects/apply', json=body, headers=api.headers).status_code == 409
    approval = api.client.post('/api/reviewed-objects/approval', json={'planId': record['id']}, headers=api.headers)
    assert approval.status_code == 201
    assert api.client.post('/api/approvals/' + approval.json['id'] + '/approve', json={}, headers=api.headers).status_code == 403
    create_account_session(api.server, 'second-admin', 'admin')
    api.server._approval_manager.decide(approval.json['id'], 'approved', 'second-admin')
    assert api.client.post('/api/reviewed-objects/apply', json=body, headers=api.headers).status_code == 202
    assert api.client.post('/api/reviewed-objects/apply', json=body, headers=api.headers).json['id'] == 'fixture-job-1'
    assert len(api.submitted) == 1
    manager = SimpleNamespace(_stop=False, get_job=lambda *a, **k: {'status': 'running'},
        _set_diagnostics=lambda *a: None, _emit=lambda *a: None, _complete=lambda *a: None)
    payload, actor = api.submitted[0]
    routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
    assert routes.find(api.server, record['id'])[1]['state'] == 'verified'
    assert len(target.writes) == 1
    routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
    assert len(target.writes) == 1


@pytest.mark.parametrize('value,row', CASES)
@pytest.mark.parametrize('task,active,drift', [('SUCCEEDED',False,False),('SUCCEEDED',True,False),('SUCCEEDED',False,True),('FAILED',False,False)])
def test_reconciliation_requires_original_terminal_job_task_and_protected_readback(api, monkeypatch, value, row, task, active, drift):
    target = Target(value, row)
    monkeypatch.setattr(ops, 'Client', lambda *args: target)
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    record = api.client.post('/api/reviewed-objects/plan', json={'intent': value}, headers=api.headers).json
    routes.event(api.server, record['id'], 'uncertain', taskId='task-1', requestId='fixture-request', jobId='fixture-job')
    target.row.update(ops.desired(value)); target.state = task
    if drift: target.row['unexpectedProperty'] = 'drift'
    monkeypatch.setattr(api.server._job_manager, 'get_job', lambda *a, **k: {'status': 'running' if active else 'failed'})
    response = api.client.post('/api/reviewed-objects/reconcile', json={'planId': record['id']}, headers=api.headers)
    assert response.status_code == (200 if task == 'SUCCEEDED' and not active and not drift else 409)
    assert not target.writes
