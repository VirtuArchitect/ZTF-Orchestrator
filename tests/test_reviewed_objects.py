"""Reviewed updates: synthetic targets only, no infrastructure or SSH access."""
from copy import deepcopy
from types import SimpleNamespace
import json

import pytest

import reviewed_objects as ops
import reviewed_object_routes as routes
from tests.conftest import create_account_session

PC, CLUSTER, VM = [f'00000000-0000-4000-8000-{i:012d}' for i in (1, 2, 3)]
INTENT = {'pc_endpoint': 'https://pc.example.com:9440', 'pc_credential': 'pc_admin',
          'expected_pc_uuid': PC, 'cluster_uuid': CLUSTER, 'vm_uuid': VM,
          'expected_name': 'example-vm', 'description': 'Reviewed description'}
ROW = {'extId': VM, 'name': 'example-vm', 'description': 'Original description',
       '$objectType': 'vmm.v4.ahv.config.Vm', 'cluster': {'extId': CLUSTER},
       'memorySizeBytes': 2147483648, 'disks': [{'extId': 'keep-disk'}], 'powerState': 'ON'}


class Target:
    def __init__(self):
        self.row, self.etag, self.puts = deepcopy(ROW), '"1"', []
        self.status, self.readback = 'SUCCEEDED', True

    def snapshot(self):
        return deepcopy(self.row), self.etag

    def update(self, row, etag, request_id):
        self.puts.append((deepcopy(row), etag, request_id))
        if self.readback:
            self.row['description'] = INTENT['description']
        self.etag = '"2"'
        return 'task-1'

    def task(self, task_id):
        assert task_id == 'task-1'
        return self.status


def test_preview_is_read_only_and_update_has_conditional_identity():
    target, evidence = Target(), []
    plan = ops.build_plan(INTENT, target)
    assert plan['before']['description'] == ROW['description'] and not target.puts
    result = ops.execute(plan, target, lambda: None, lambda state, **kw: evidence.append((state, kw)))
    assert result == 'UPDATED_AND_VERIFIED' and len(target.puts) == 1
    assert target.puts[0][1] == '"1"' and target.puts[0][2] == evidence[0][1]['requestId']
    assert [state for state, _ in evidence] == ['uncertain', 'uncertain', 'verified']


@pytest.mark.parametrize('change', ['etag', 'body'])
def test_concurrent_target_change_stops_before_put(change):
    target = Target()
    plan = ops.build_plan(INTENT, target)
    if change == 'etag':
        target.etag = '"3"'
    else:
        target.row['memorySizeBytes'] += 1
    with pytest.raises(ops.ReviewError, match='changed after review'):
        ops.execute(plan, target, lambda: None, lambda *a, **k: None)
    assert not target.puts


def test_matching_description_is_verified_skip_without_update():
    target = Target()
    target.row['description'] = INTENT['description']
    plan = ops.build_plan(INTENT, target)
    assert ops.execute(plan, target, lambda: None, lambda *a, **k: None) == 'ALREADY_CONFIGURED'
    assert not target.puts


@pytest.mark.parametrize('status', ['FAILED', 'UNKNOWN', 'RUNNING'])
def test_uncertain_or_failed_task_never_repeats_put(status):
    target = Target()
    target.status = status
    evidence = []
    with pytest.raises(ops.ReviewError):
        ops.execute(ops.build_plan(INTENT, target), target, lambda: None,
                    lambda state, **kw: evidence.append(state), sleep=lambda _: None)
    assert len(target.puts) == 1 and evidence[-1] == 'uncertain'


def test_readback_failure_and_evidence_failure_do_not_trigger_write_retry():
    target = Target()
    target.readback = False
    with pytest.raises(ops.ReviewError, match='readback'):
        ops.execute(ops.build_plan(INTENT, target), target, lambda: None, lambda *a, **k: None)
    assert len(target.puts) == 1
    target = Target()
    def no_evidence(*a, **k):
        raise OSError('fixture storage unavailable')
    with pytest.raises(OSError):
        ops.execute(ops.build_plan(INTENT, target), target, lambda: None, no_evidence)
    assert not target.puts


@pytest.mark.parametrize('change', [{'memory_mb': 4096}, {'description': None}, {'verify_tls': False},
                                    {'pc_endpoint': 'https://user:password@pc.example.com'}, {'vm_uuid': '../other'}])
def test_unsupported_properties_and_unsafe_input_rejected(change):
    with pytest.raises(ops.ReviewError):
        ops.intent({**INTENT, **change})


def test_transport_mutates_only_description_and_requires_task_reference(monkeypatch):
    client = ops.Client(INTENT, lambda _: ('admin', 'never-log-password'))
    captured = []
    def request(method, path, body, etag, request_id):
        captured.append((method, path, deepcopy(body), etag, request_id))
        return {'data': {'extId': 'task-1', '$objectType': 'prism.v4.config.TaskReference'}}, ''
    monkeypatch.setattr(client, 'request', request)
    assert client.update(ROW, '"4"', 'request-1') == 'task-1'
    expected = deepcopy(ROW)
    expected['description'] = INTENT['description']
    assert captured == [('PUT', '/api/vmm/v4.0/ahv/config/vms/' + VM, expected, '"4"', 'request-1')]
    assert ROW['description'] == 'Original description'


@pytest.mark.parametrize('failure', ['etag', 'pc', 'cluster', 'vm', 'name', 'description', 'incomplete'])
def test_snapshot_identity_and_authoritative_evidence_required(monkeypatch, failure):
    client = ops.Client(INTENT, lambda _: ('admin', 'password'))
    row, pc, total, etag = deepcopy(ROW), PC, 1, '"1"'
    if failure == 'etag': etag = ''
    if failure == 'pc': pc = VM
    if failure == 'cluster': row['cluster'] = {'extId': PC}
    if failure == 'vm': row['extId'] = PC
    if failure == 'name': row['name'] = 'wrong-vm'
    if failure == 'description': row.pop('description')
    if failure == 'incomplete': total = 2
    monkeypatch.setattr(client, 'request', lambda method, path: (
        ({'data': [{'extId': pc}], 'metadata': {'totalAvailableResults': total}}, '')
        if 'domain-managers' in path else ({'data': row}, etag)))
    with pytest.raises(ops.ReviewError): client.snapshot()


@pytest.fixture
def api(client, auth_headers, monkeypatch):
    import server
    target = Target()
    monkeypatch.setattr(ops, 'Client', lambda *a: target)
    server._require_engines()
    submitted = []
    def submit(payload, actor):
        submitted.append((deepcopy(payload), actor))
        return {'id': 'fixture-job-1'}
    monkeypatch.setattr(server._job_manager, 'submit', submit)
    return SimpleNamespace(client=client, headers=auth_headers, server=server, target=target, submitted=submitted)


def preview(api):
    response = api.client.post('/api/reviewed-objects/plan', json={'intent': INTENT}, headers=api.headers)
    assert response.status_code == 201, response.json
    assert response.headers['Cache-Control'] == 'no-store'
    return response.json


def apply(api, row):
    return api.client.post('/api/reviewed-objects/apply', json={'planId': row['id'],
        'confirmation': 'UPDATE DESCRIPTION ' + VM}, headers=api.headers)


def test_governance_disabled_and_single_use_job_binding_preserve_old_records(api, monkeypatch):
    s = api.server
    assert s._workflow_requires_approval(ops.WORKFLOW, {'approvalRequiredWorkflows': []}) is False
    monkeypatch.setattr(s, '_workflow_requires_approval', lambda _: False)
    originals = {'pipelines.json': [{'id': 'existing-pipeline', 'completed': True}],
                 'recovery_runs.json': [{'id': 'existing-recovery', 'step': '08', 'completed': ['01', '07']}],
                 'approvals.json': [{'id': 'old', 'status': 'approved'}]}
    for name, value in originals.items(): s._storage.write_json(s.CONFIG_DIR / name, value)
    row = preview(api)
    assert row['plan']['approvalRequired'] is False and not api.target.puts
    assert apply(api, row).status_code == 202
    assert apply(api, row).json['id'] == 'fixture-job-1' and len(api.submitted) == 1
    for name, value in originals.items(): assert s._storage.read_json(s.CONFIG_DIR / name) == value


def test_exact_independent_approval_and_tamper_resistance(api):
    row = preview(api)
    assert row['plan']['approvalRequired']
    assert apply(api, row).status_code == 409 and not api.submitted
    response = api.client.post('/api/reviewed-objects/approval', json={'planId': row['id']}, headers=api.headers)
    assert response.status_code == 201, response.json
    aid = response.json['id']
    assert api.client.post('/api/approvals/' + aid + '/approve', json={}, headers=api.headers).status_code == 403
    create_account_session(api.server, 'second-admin', 'admin')
    api.server._approval_manager.decide(aid, 'approved', 'second-admin')
    assert apply(api, row).status_code == 202
    assert len(api.submitted) == 1 and not api.target.puts
    # A payload cannot supply a different change set or manufacture an override flag.
    assert api.client.post('/api/reviewed-objects/apply', json={'planId': row['id'], 'confirmation': 'x',
        'description': 'tampered'}, headers=api.headers).status_code == 409


def test_expiry_changed_target_and_maintenance_block_admission(api, monkeypatch):
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    row = preview(api)
    with ops.LOCK:
        rows, saved = routes.find(api.server, row['id'])
        saved['expiresAt'] = 1
        routes.save(api.server, rows)
    assert apply(api, row).status_code == 409
    row = preview(api)
    monkeypatch.setattr(api.server, '_maintenance_active', lambda: True)
    assert apply(api, row).status_code == 409
    assert not api.submitted


def test_worker_verified_update_and_replay_cannot_rewrite_completed_evidence(api, monkeypatch):
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    row = preview(api)
    assert apply(api, row).status_code == 202
    manager = SimpleNamespace(_stop=False, get_job=lambda *a, **k: {'status': 'running'},
        _set_diagnostics=lambda *a: None, _emit=lambda *a: None, _complete=lambda *a: None)
    payload, actor = api.submitted[0]
    routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
    _, completed = routes.find(api.server, row['id'])
    assert completed['state'] == 'verified' and len(api.target.puts) == 1
    before = deepcopy(completed)
    history = api.server._storage.read_json(api.server.HISTORY_FILE)
    routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
    assert api.server._storage.read_json(api.server.HISTORY_FILE) == history
    routes.run_job(api.server, manager, 'restarted-job-2', payload, actor)
    assert routes.find(api.server, row['id'])[1] == before
    assert len(api.target.puts) == 1


def test_uncertain_result_requires_read_only_reconciliation_before_new_plan(api, monkeypatch):
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    row = preview(api)
    assert apply(api, row).status_code == 202
    api.target.status = 'UNKNOWN'
    manager = SimpleNamespace(_stop=False, get_job=lambda *a, **k: {'status': 'running'},
        _set_diagnostics=lambda *a: None, _emit=lambda *a: None, _complete=lambda *a: None)
    payload, actor = api.submitted[0]
    routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
    assert routes.find(api.server, row['id'])[1]['state'] == 'uncertain'
    assert api.client.post('/api/reviewed-objects/plan', json={'intent': INTENT}, headers=api.headers).status_code == 400
    api.target.status = 'SUCCEEDED'
    response = api.client.post('/api/reviewed-objects/reconcile', json={'planId': row['id']}, headers=api.headers)
    assert response.status_code == 200 and response.json['state'] == 'reconciled'
    assert len(api.target.puts) == 1
    preview(api)


@pytest.mark.parametrize('role', ['viewer', 'operator'])
def test_non_administrator_cannot_review_approve_apply_or_read_evidence(client, role):
    import server
    token = create_account_session(server, 'scoped-' + role, role)
    headers = {'Authorization': 'Bearer ' + token}
    assert client.get('/api/reviewed-objects', headers=headers).status_code == 403
    for operation in ['plan', 'approval', 'apply', 'reconcile']:
        assert client.post('/api/reviewed-objects/' + operation, json={}, headers=headers).status_code == 403


def test_legacy_paths_reject_standalone_override_and_unsupported_policy(api):
    assert ops.WORKFLOW not in api.server.ALLOWED_WORKFLOWS
    assert api.server._pipeline_step_error({'workflow': ops.WORKFLOW, 'configFile': 'draft.yml'})
    response = api.client.post('/api/jobs', json={'workflow': ops.WORKFLOW, 'configContent': '{}'}, headers=api.headers)
    assert response.status_code in {400, 403}, response.json
    assert not api.submitted and not api.target.puts


def test_http_412_is_definitive_rejection_and_never_retried(monkeypatch):
    import urllib.error
    client = ops.Client(INTENT, lambda _: ('admin', 'never-log-password'))
    captured = []
    def reject(request, timeout):
        captured.append(request)
        assert timeout == 30
        assert request.get_header('If-match') == '"1"'
        assert request.get_header('Ntnx-request-id')
        raise urllib.error.HTTPError(request.full_url, 412, 'never-log-target-message', {}, None)
    monkeypatch.setattr(client.opener, 'open', reject)
    monkeypatch.setattr(client, 'snapshot', lambda: (deepcopy(ROW), '"1"'))
    evidence = []
    with pytest.raises(ops.PreconditionError) as error:
        ops.execute(ops.build_plan(INTENT, client), client, lambda: None,
                    lambda state, **kw: evidence.append(state))
    assert len(captured) == 1 and evidence == ['uncertain', 'rejected']
    assert 'never-log' not in str(error.value)


def test_non_description_readback_drift_stops_verification():
    target = Target()
    original = target.update
    def changed(*args):
        result = original(*args)
        target.row['memorySizeBytes'] += 1024
        return result
    target.update = changed
    with pytest.raises(ops.ReviewError, match='Non-description'):
        ops.execute(ops.build_plan(INTENT, target), target, lambda: None, lambda *a, **k: None)
    assert len(target.puts) == 1


def test_revoked_requester_cannot_execute_an_admitted_job(api, monkeypatch):
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    row = preview(api)
    assert apply(api, row).status_code == 202
    monkeypatch.setattr(api.server, '_find_user', lambda _: {'role': 'operator'})
    manager = SimpleNamespace(_stop=False, get_job=lambda *a, **k: {'status': 'running'},
        _set_diagnostics=lambda *a: None, _emit=lambda *a: None, _complete=lambda *a: None)
    payload, actor = api.submitted[0]
    routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
    assert routes.find(api.server, row['id'])[1]['state'] == 'failed' and not api.target.puts


def test_plan_keeps_approval_requirement_when_governance_relaxes(api, monkeypatch):
    row = preview(api)
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    assert apply(api, row).status_code == 409 and not api.submitted


def test_corrupt_evidence_is_not_silently_reset(api):
    path = api.server.CONFIG_DIR / 'reviewed_object_updates.json'
    path.write_text('broken fixture evidence', encoding='utf-8')
    response = api.client.post('/api/reviewed-objects/plan', json={'intent': INTENT}, headers=api.headers)
    assert response.status_code == 400
    assert path.read_text() == 'broken fixture evidence' and not api.target.puts


def test_governance_selection_round_trips_without_changing_other_policies(api):
    settings = api.server.get_settings()
    original = list(settings['approvalRequiredWorkflows'])
    selected = sorted(set(original) | {ops.WORKFLOW})
    response = api.client.post('/api/settings', json={'approvalRequiredWorkflows': selected}, headers=api.headers)
    assert response.status_code == 200
    assert api.server._workflow_requires_approval(ops.WORKFLOW)
    remaining = [value for value in selected if value != ops.WORKFLOW]
    assert api.client.post('/api/settings', json={'approvalRequiredWorkflows': remaining}, headers=api.headers).status_code == 200
    assert not api.server._workflow_requires_approval(ops.WORKFLOW)
    assert set(api.server.get_settings()['approvalRequiredWorkflows']) == set(remaining)


def test_changed_approval_content_or_revoked_approver_cannot_admit_update(api, monkeypatch):
    row = preview(api)
    response = api.client.post('/api/reviewed-objects/approval', json={'planId': row['id']}, headers=api.headers)
    aid = response.json['id']
    create_account_session(api.server, 'second-admin', 'admin')
    api.server._approval_manager.decide(aid, 'approved', 'second-admin')
    lookup = api.server._approval_manager.get_approval
    monkeypatch.setattr(api.server._approval_manager, 'get_approval', lambda identity: {**lookup(identity), 'configContent': 'different intent'})
    assert apply(api, row).status_code == 409 and not api.submitted
    monkeypatch.setattr(api.server._approval_manager, 'get_approval', lookup)
    users = api.server._find_user
    monkeypatch.setattr(api.server, '_find_user', lambda username: {'role': 'operator'} if username == 'second-admin' else users(username))
    assert apply(api, row).status_code == 409 and not api.submitted


def test_same_pc_and_vm_cannot_evade_active_plan_check_using_an_endpoint_alias(api, monkeypatch):
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    row = preview(api)
    assert apply(api, row).status_code == 202
    response = api.client.post('/api/reviewed-objects/plan', json={'intent': {**INTENT,
        'pc_endpoint': 'https://pc-alias.example.com:9440'}}, headers=api.headers)
    assert response.status_code == 400 and not api.target.puts


def test_another_administrator_can_reconcile_without_rewriting_requester_or_job_history(api, monkeypatch):
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    row = preview(api)
    assert apply(api, row).status_code == 202
    api.target.status = 'UNKNOWN'
    manager = SimpleNamespace(_stop=False, get_job=lambda *a, **k: {'status': 'running'},
        _set_diagnostics=lambda *a: None, _emit=lambda *a: None, _complete=lambda *a: None)
    payload, actor = api.submitted[0]
    routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
    history_path = api.server.HISTORY_FILE
    before = api.server._storage.read_json(history_path)
    token = create_account_session(api.server, 'reconcile-admin', 'admin')
    api.target.status = 'SUCCEEDED'
    response = api.client.post('/api/reviewed-objects/reconcile', json={'planId': row['id']},
        headers={'Authorization': 'Bearer ' + token})
    assert response.status_code == 200, response.json
    assert response.json['actor'] == 'admin' and response.json['reconciledBy'] == 'reconcile-admin'
    assert api.server._storage.read_json(history_path) == before
    assert len(api.target.puts) == 1


def test_optional_source_job_is_a_reference_not_a_restart_or_approval_reuse(api, monkeypatch):
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    monkeypatch.setattr(api.server._job_manager, 'get_job', lambda *a, **k: {'id': 'earlier-job', 'status': 'success', 'approvalId': 'old-approval'})
    response = api.client.post('/api/reviewed-objects/plan', json={'intent': {**INTENT,
        'source_job_id': 'earlier-job'}}, headers=api.headers)
    assert response.status_code == 201, response.json
    assert apply(api, response.json).status_code == 202
    payload, _ = api.submitted[0]
    assert payload['trace']['sourceJobId'] == 'earlier-job'
    assert payload['approvalId'] == '' and 'restartedFromJobId' not in payload
    monkeypatch.setattr(api.server._job_manager, 'get_job', lambda *a, **k: {'status': 'running'})
    response = api.client.post('/api/reviewed-objects/plan', json={'intent': {**INTENT,
        'source_job_id': 'active-job'}}, headers=api.headers)
    assert response.status_code == 400 and not api.target.puts


def test_worker_waits_for_durable_job_binding_during_queue_publication(api, monkeypatch):
    import threading

    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    row = preview(api)
    started, finished = threading.Event(), threading.Event()
    completions, workers = [], []
    manager = SimpleNamespace(_stop=False, get_job=lambda *a, **k: {'status': 'running'},
        _set_diagnostics=lambda *a: None, _emit=lambda *a: None,
        _complete=lambda *args: completions.append(args))

    def submit(payload, actor):
        def work():
            started.set()
            try:
                routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
            finally:
                finished.set()
        worker = threading.Thread(target=work)
        workers.append(worker)
        worker.start()
        assert started.wait(2)
        assert not finished.wait(0.1), 'Worker must wait for the admission lock and job binding'
        return {'id': 'fixture-job-1'}

    monkeypatch.setattr(api.server._job_manager, 'submit', submit)
    try:
        assert apply(api, row).status_code == 202
        assert finished.wait(5)
        assert completions == [('fixture-job-1', 'success', 0)]
        assert routes.find(api.server, row['id'])[1]['state'] == 'verified'
        assert len(api.target.puts) == 1
    finally:
        for worker in workers:
            worker.join(timeout=5)


SIZING_INTENT = {key: value for key, value in INTENT.items() if key != 'description'} | {
    'operation': 'pc-vm-sizing', 'num_sockets': 2, 'num_cores_per_socket': 2, 'memory_size_mib': 4096}
COLD_ROW = ROW | {'powerState': 'OFF', 'numSockets': 1, 'numCoresPerSocket': 1,
    'isAgentVm': False, 'isCpuPassthroughEnabled': False, 'isVcpuHardPinningEnabled': False,
    'numThreadsPerCore': 1, 'numNumaNodes': 1, 'protectionType': 'UNPROTECTED',
    'isCrossClusterMigrationInProgress': False}
SUBNET_INTENT = {key: value for key, value in INTENT.items() if key != 'vm_uuid'} | {
    'operation': 'pc-vlan-description', 'subnet_uuid': VM}
SUBNET_ROW = {'extId': VM, 'name': INTENT['expected_name'], 'description': 'Original description',
    '$objectType': 'networking.v4.config.Subnet', 'clusterReference': CLUSTER,
    'subnetType': 'VLAN', 'networkId': 100, 'ipConfig': [], 'virtualSwitchReference': PC}


class ExpandedTarget(Target):
    def __init__(self, value, row):
        super().__init__()
        self.value, self.row = value, deepcopy(row)

    def update(self, row, etag, request_id):
        self.puts.append((deepcopy(row), etag, request_id))
        if self.readback:
            self.row.update(ops.desired(self.value))
        self.etag = '\"2\"'
        return 'task-1'


@pytest.mark.parametrize('value,row,phrase,path', [
    (SIZING_INTENT, COLD_ROW, 'INCREASE VM RESOURCES', '/api/vmm/v4.0/ahv/config/vms/'),
    (SUBNET_INTENT, SUBNET_ROW, 'UPDATE SUBNET DESCRIPTION', '/api/networking/v4.0/config/subnets/')])
def test_expanded_plan_execute_and_real_client_payload(monkeypatch, value, row, phrase, path):
    target = ExpandedTarget(value, row)
    plan = ops.build_plan(value, target)
    assert plan['version'] == 2 and ops.confirmation(plan) == phrase + ' ' + VM
    assert not target.puts
    assert ops.execute(plan, target, lambda: None, lambda *a, **k: None) == 'UPDATED_AND_VERIFIED'
    assert len(target.puts) == 1
    client = ops.Client(value, lambda _: ('admin', 'fixture-secret'))
    writes = []
    def request(method, uri, body=None, etag=None, request_id=None):
        if 'domain-managers' in uri:
            return {'data': [{'extId': PC}], 'metadata': {'totalAvailableResults': 1}}, ''
        if method == 'GET':
            assert uri == path + VM
            return {'data': row}, '\"1\"'
        writes.append((uri, body, etag, request_id))
        return {'data': {'extId': 'task-1', '$objectType': 'prism.v4.config.TaskReference'}}, ''
    monkeypatch.setattr(client, 'request', request)
    snapshot, etag = client.snapshot()
    client.update(snapshot, etag, 'request-1')
    assert writes == [(path + VM, row | ops.desired(value), '\"1\"', 'request-1')]
    assert row == (COLD_ROW if value == SIZING_INTENT else SUBNET_ROW)


@pytest.mark.parametrize('change', [
    {'powerState': 'ON'}, {'isAgentVm': True}, {'isAgentVm': None}, {'numNumaNodes': 2},
    {'isCpuPassthroughEnabled': True}, {'isVcpuHardPinningEnabled': True}, {'numThreadsPerCore': 2},
    {'isCrossClusterMigrationInProgress': True}, {'protectionType': 'PD_PROTECTED'},
    {'gpus': [{}]}, {'vtpmConfig': {'isVtpmEnabled': True}}, {'name': 'NTNX-example-CVM'},
    {'memorySizeBytes': 8589934592}])
def test_unsafe_resource_updates_fail_without_submission(change):
    target = ExpandedTarget(SIZING_INTENT, COLD_ROW | change)
    with pytest.raises(ops.ReviewError): ops.build_plan(SIZING_INTENT, target)
    assert not target.puts


@pytest.mark.parametrize('change', [{'num_sockets': True}, {'num_sockets': 0},
    {'num_sockets': 65}, {'num_cores_per_socket': 64, 'num_sockets': 64},
    {'memory_size_mib': 1025}, {'memory_size_mib': 4195328}, {'description': 'unexpected'},
    {'operation': 'delete-vm'}])
def test_sizing_input_bounds_and_allowlist(change):
    with pytest.raises(ops.ReviewError): ops.intent(SIZING_INTENT | change)


@pytest.mark.parametrize('change', [{'subnetType': 'OVERLAY'}, {'clusterReference': PC},
    {'vpcReference': PC}, {'networkId': '100'}, {'networkId': 4095}, {'description': None}])
def test_subnet_requires_exact_readable_vlan_scope(monkeypatch, change):
    client = ops.Client(SUBNET_INTENT, lambda _: ('admin', 'fixture-secret'))
    monkeypatch.setattr(client, 'request', lambda method, uri: (
        ({'data': [{'extId': PC}], 'metadata': {'totalAvailableResults': 1}}, '') if 'domain-managers' in uri
        else ({'data': SUBNET_ROW | change}, '\"1\"')))
    with pytest.raises(ops.ReviewError): client.snapshot()


def test_power_state_change_after_plan_blocks_resource_write():
    target = ExpandedTarget(SIZING_INTENT, COLD_ROW)
    plan = ops.build_plan(SIZING_INTENT, target)
    target.row['powerState'] = 'ON'
    with pytest.raises(ops.ReviewError):
        ops.execute(plan, target, lambda: None, lambda *a, **k: None)
    assert not target.puts


@pytest.mark.parametrize('value,row', [(SIZING_INTENT, COLD_ROW), (SUBNET_INTENT, SUBNET_ROW)])
def test_expanded_api_confirmation_job_binding_and_preservation(api, monkeypatch, value, row):
    target = ExpandedTarget(value, row)
    monkeypatch.setattr(ops, 'Client', lambda *a: target)
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: False)
    originals = {'pipelines.json': [{'id': 'keep', 'steps': ['completed']}],
                 'recovery_runs.json': [{'completed': ['01', '07'], 'retry': '08'}],
                 'approvals.json': [{'id': 'old', 'status': 'approved'}]}
    for name, data in originals.items(): api.server._storage.write_json(api.server.CONFIG_DIR / name, data)
    response = api.client.post('/api/reviewed-objects/plan', json={'intent': value}, headers=api.headers)
    assert response.status_code == 201, response.json
    selected = response.json
    assert apply(api, selected).status_code == 409  # Old description confirmation cannot broaden scope.
    response = api.client.post('/api/reviewed-objects/apply', json={'planId': selected['id'],
        'confirmation': ops.confirmation(selected['plan'])}, headers=api.headers)
    assert response.status_code == 202
    assert len(api.submitted) == 1 and not target.puts
    for name, data in originals.items(): assert api.server._storage.read_json(api.server.CONFIG_DIR / name, None) == data


@pytest.mark.parametrize('value,row', [(SIZING_INTENT, COLD_ROW), (SUBNET_INTENT, SUBNET_ROW)])
def test_expanded_operations_require_independent_exact_approval(api, monkeypatch, value, row):
    monkeypatch.setattr(ops, 'Client', lambda *a: ExpandedTarget(value, row))
    result = api.client.post('/api/reviewed-objects/plan', json={'intent': value}, headers=api.headers)
    selected = result.json
    body = {'planId': selected['id'], 'confirmation': ops.confirmation(selected['plan'])}
    assert api.client.post('/api/reviewed-objects/apply', json=body, headers=api.headers).status_code == 409
    response = api.client.post('/api/reviewed-objects/approval', json={'planId': selected['id']}, headers=api.headers)
    assert response.status_code == 201
    aid = response.json['id']
    create_account_session(api.server, 'second-admin', 'admin')
    api.server._approval_manager.decide(aid, 'approved', 'second-admin')
    with ops.LOCK:
        rows, saved = routes.find(api.server, selected['id'])
        saved['plan']['after'][next(iter(saved['plan']['after']))] = 'tampered'
        routes.save(api.server, rows)
    assert api.client.post('/api/reviewed-objects/apply', json=body, headers=api.headers).status_code == 409
    assert not api.submitted


def test_unknown_plan_version_never_submits():
    target = ExpandedTarget(SIZING_INTENT, COLD_ROW)
    plan = ops.build_plan(SIZING_INTENT, target)
    plan['version'] = 999
    with pytest.raises(ops.ReviewError, match='version'):
        ops.execute(plan, target, lambda: None, lambda *a, **k: None)
    assert not target.puts
