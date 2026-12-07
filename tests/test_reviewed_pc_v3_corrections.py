"""Synthetic v3 correction contracts: never connect to Prism or alter a cluster."""
from copy import deepcopy
import pytest
import reviewed_objects as ops
import reviewed_pc_v3_corrections as v3
from tests.test_workflow_pc_v3 import INTENT, PC, ID, TASK, row

CLUSTER = '00000000-0000-4000-8000-000000000004'
OWNER = '00000000-0000-4000-8000-000000000005'


def selected(operation=v3.RENAME, resource='vms'):
    value = {k: v for k, v in INTENT.items() if k != 'description'}
    value.update(operation=operation, entity_type=resource)
    if operation == v3.RENAME:
        value.update(new_name='reviewed-name', acknowledge_name_references=True)
    else:
        value.update(cluster_uuid=CLUSTER, num_sockets=1, num_cores_per_socket=2,
                     memory_size_mib=4096, acknowledge_guest_requirements=True)
    return value


def source(resource='vms'):
    resources = dict(power_state='OFF', hypervisor_type='AHV', is_agent_vm=False,
                     hardware_virtualization_enabled=False, is_vcpu_hard_pinned=False,
                     memory_overcommit_enabled=False, num_threads_per_core=1,
                     vnuma_config={'num_vnuma_nodes': 1}, gpu_list=[],
                     vtpm_config={'vtpm_enabled': False}, protection_type='UNPROTECTED',
                     num_sockets=2, num_vcpus_per_socket=2, memory_size_mib=8192,
                     disk_list=[{'uuid': TASK}], nic_list=[{'uuid': OWNER}]) if resource == 'vms' else {'untouched': True}
    result = row({'name': 'test', 'description': 'preserved', 'resources': resources,
                  'cluster_reference': {'uuid': CLUSTER}}, resource)
    result['metadata']['owner_reference'] = {'uuid': OWNER, 'kind': 'user'}
    return result


class Target(v3.Client):
    def __init__(self, value):
        self.config = ops.intent(value)
        self.current = source(value['entity_type'])
        self.writes = []
        self.calls = []
        self.extra = []
        self.state = 'SUCCEEDED'
        self.lost = False
        self.drift = False

    def check_pc(self):
        self.calls.append('pc')

    def inventory(self, resource):
        assert resource == self.config['entity_type']
        self.calls.append('inventory')
        return [deepcopy(self.current), *deepcopy(self.extra)]

    def request(self, method, path, body=None, request_id=None):
        assert path.endswith('/' + self.config['entity_type'] + '/' + ID)
        self.calls.append(method)
        if method == 'GET':
            return deepcopy(self.current)
        assert method == 'PUT' and request_id
        self.writes.append(deepcopy(body))
        self.current.update(spec=deepcopy(body['spec']))
        self.current['metadata']['spec_version'] += 1
        self.current['status'] = {'state': 'COMPLETE', **deepcopy(body['spec'])}
        if self.drift:
            self.current['metadata']['owner_reference']['uuid'] = PC
        if self.lost:
            raise ops.ReviewError('Acknowledgement lost; reconcile without replay.')
        return {'task_uuid': TASK}

    def task(self, task):
        assert task == TASK
        return self.state


def execute(target, plan=None, **kwargs):
    events = []
    result = ops.execute(plan or ops.build_plan(target.config, target), target, lambda: None,
                         lambda state, **kw: events.append(state), sleep=lambda _: None, **kwargs)
    return result, events


@pytest.mark.parametrize('resource', sorted(v3.base.RESOURCES))
def test_name_changes_only_name_and_reads_collision_inventory_three_times(resource):
    target = Target(selected(resource=resource)); before = deepcopy(target.current)
    plan = ops.build_plan(target.config, target)
    assert plan['version'] == 7
    assert ops.confirmation(plan) == 'RENAME PC V3 OBJECT ' + ID
    assert execute(target, plan) == ('UPDATED_AND_VERIFIED', ['uncertain', 'uncertain', 'verified'])
    expected = deepcopy(before['spec']); expected['name'] = 'reviewed-name'
    assert target.writes == [{'metadata': before['metadata'], 'spec': expected}]
    assert target.calls.count('inventory') == 3


@pytest.mark.parametrize('sockets,cores,memory', [(1, 1, 1024), (4, 4, 16384)])
def test_cold_resize_increase_and_acknowledged_reduction(sockets, cores, memory):
    value = selected(v3.RESIZE); value.update(num_sockets=sockets, num_cores_per_socket=cores, memory_size_mib=memory)
    target = Target(value); before = deepcopy(target.current)
    plan = ops.build_plan(value, target)
    assert plan['version'] == 7 and ops.confirmation(plan) == 'RESIZE PC V3 POWERED-OFF VM ' + ID
    assert execute(target, plan)[0] == 'UPDATED_AND_VERIFIED'
    expected = deepcopy(before['spec']); expected['resources'].update(v3.desired(value))
    assert target.writes == [{'metadata': before['metadata'], 'spec': expected}]
    assert target.current['status']['resources']['power_state'] == 'OFF'


@pytest.mark.parametrize('operation', [v3.RENAME, v3.RESIZE])
def test_noop_old_plan_stale_snapshot_and_cancellation(operation):
    target = Target(selected(operation)); plan = ops.build_plan(target.config, target)
    old = deepcopy(plan); old['version'] = 6
    with pytest.raises(ops.ReviewError, match='version'): execute(target, old)
    with pytest.raises(ops.ReviewError, match='cancelled'): execute(target, plan, cancelled=lambda: True)
    target.current['metadata']['spec_version'] += 1
    with pytest.raises(ops.ReviewError, match='changed'): execute(target, plan)
    assert target.writes == []
    if operation == v3.RENAME:
        target.config['new_name'] = 'test'
    else:
        target.config.update(num_sockets=2, num_cores_per_socket=2, memory_size_mib=8192)
    assert execute(target)[0] == 'ALREADY_CONFIGURED' and target.writes == []


@pytest.mark.parametrize('field,bad', [
    ('power_state', 'ON'), ('hypervisor_type', 'ESX'), ('is_agent_vm', True),
    ('hardware_virtualization_enabled', True), ('is_vcpu_hard_pinned', True),
    ('memory_overcommit_enabled', True), ('num_threads_per_core', 2),
    ('vnuma_config', None), ('vnuma_config', {'num_vnuma_nodes': 2}),
    ('gpu_list', [{}]), ('vtpm_config', None), ('vtpm_config', {'vtpm_enabled': True}),
    ('protection_type', 'PROTECTED'), ('num_sockets', True), ('disk_list', [{}]),
    ('nic_list', [{'uuid': OWNER}, {'uuid': OWNER}]), ('nic_list', None),
])
def test_cold_vm_ineligibility_never_writes(field, bad):
    target = Target(selected(v3.RESIZE))
    for section in ('spec', 'status'): target.current[section]['resources'][field] = bad
    with pytest.raises(ops.ReviewError): ops.build_plan(target.config, target)
    assert target.writes == []


@pytest.mark.parametrize('field', ['power_state', 'is_agent_vm', 'vnuma_config', 'vtpm_config', 'protection_type', 'disk_list', 'nic_list'])
def test_missing_cold_safety_evidence_is_blocked(field):
    target = Target(selected(v3.RESIZE)); target.current['status']['resources'].pop(field)
    with pytest.raises(ops.ReviewError): ops.build_plan(target.config, target)


@pytest.mark.parametrize('field,bad', [('new_name', ' '), ('new_name', 'x\n'), ('acknowledge_name_references', False), ('description', 'not allowed')])
def test_rename_input_is_bounded(field, bad):
    with pytest.raises(ops.ReviewError): ops.intent({**selected(), field: bad})


@pytest.mark.parametrize('field,bad', [('cluster_uuid', PC), ('entity_type', 'images'), ('num_sockets', True), ('num_sockets', 65), ('num_cores_per_socket', 0), ('memory_size_mib', 1025), ('acknowledge_guest_requirements', False)])
def test_resize_scope_and_values_are_checked(field, bad):
    value = {**selected(v3.RESIZE), field: bad}
    with pytest.raises(ops.ReviewError): ops.build_plan(value, Target(value))


@pytest.mark.parametrize('operation', [v3.RENAME, v3.RESIZE])
@pytest.mark.parametrize('field', ['guest_customization', 'source_uri', 'data_source_reference', 'power_state_mechanism'])
def test_creation_inputs_never_replay(operation, field):
    target = Target(selected(operation))
    for section in ('spec', 'status'): target.current[section]['resources'][field] = {'secret': 'fixture-only'}
    with pytest.raises(ops.ReviewError, match='no replay'): ops.build_plan(target.config, target)
    assert target.writes == []


@pytest.mark.parametrize('fault', ['collision', 'unsettled', 'missing', 'duplicate', 'changed'])
def test_name_inventory_must_be_complete_unambiguous_and_settled(fault):
    target = Target(selected()); extra = source(); extra['metadata']['uuid'] = TASK
    if fault == 'collision': extra['spec']['name'] = extra['status']['name'] = 'REVIEWED-NAME'
    elif fault == 'unsettled': extra['status']['state'] = 'PENDING'
    elif fault == 'missing': target.current['metadata']['uuid'] = OWNER
    elif fault == 'duplicate': extra['metadata']['uuid'] = ID
    else: target.current['spec']['name'] = target.current['status']['name'] = 'changed'
    target.extra = [extra]
    with pytest.raises(ops.ReviewError): ops.build_plan(target.config, target)
    assert target.writes == []


@pytest.mark.parametrize('operation', [v3.RENAME, v3.RESIZE])
@pytest.mark.parametrize('fault', ['lost', 'drift', 'failed', 'timeout'])
def test_failed_or_uncertain_updates_are_not_reported_verified_or_retried(operation, fault):
    target = Target(selected(operation)); plan = ops.build_plan(target.config, target)
    target.lost = fault == 'lost'; target.drift = fault == 'drift'
    target.state = {'failed': 'FAILED', 'timeout': 'RUNNING'}.get(fault, 'SUCCEEDED')
    events = []
    with pytest.raises(ops.ReviewError):
        ops.execute(plan, target, lambda: None, lambda state, **kw: events.append(state), sleep=lambda _: None)
    assert len(target.writes) == 1 and events[0] == 'uncertain' and 'verified' not in events


@pytest.mark.parametrize('operation', [v3.RENAME, v3.RESIZE])
def test_owner_system_object_and_protected_description(operation):
    for fault in ['owner', 'system', 'description']:
        target = Target(selected(operation)); plan = ops.build_plan(target.config, target)
        if fault == 'owner': target.current['metadata'].pop('owner_reference')
        elif fault == 'system': target.current['metadata']['system_defined'] = True
        else:
            target.current['spec']['description'] = target.current['status']['description'] = 'changed'
        with pytest.raises(ops.ReviewError): execute(target, plan)
        assert target.writes == []


from tests.test_reviewed_objects import api, create_account_session
from types import SimpleNamespace
import reviewed_object_routes as routes


@pytest.mark.parametrize('operation', [v3.RENAME, v3.RESIZE])
@pytest.mark.parametrize('required', [False, True])
def test_api_approval_and_single_use_queue_preserve_existing_work(api, monkeypatch, operation, required):
    value = selected(operation); target = Target(value)
    monkeypatch.setattr(ops, 'Client', lambda *args: target)
    monkeypatch.setattr(api.server, '_workflow_requires_approval', lambda _: required)
    paths = [api.server.CONFIG_DIR / name for name in ('pipelines.json', 'recovery_runs.json')]
    api.server._storage.write_json(api.server.CONFIG_DIR/'approvals.json', [{'id':'preserve-old-approval','status':'approved'}])
    for path in paths:
        api.server._storage.write_json(path, [{'id': 'preserve-completed-record', 'completed': ['01','07'], 'retry':'08'}])
    before = {p: api.server._storage.read_json(p) for p in paths}
    response = api.client.post('/api/reviewed-objects/plan', json={'intent':value}, headers=api.headers)
    assert response.status_code == 201, response.json
    record = response.json
    body = {'planId':record['id'], 'confirmation':ops.confirmation(record['plan'])}
    if required:
        assert api.client.post('/api/reviewed-objects/apply', json=body, headers=api.headers).status_code == 409
        approval = api.client.post('/api/reviewed-objects/approval', json={'planId':record['id']}, headers=api.headers)
        assert approval.status_code == 201
        assert api.client.post('/api/approvals/'+approval.json['id']+'/approve', json={}, headers=api.headers).status_code == 403
        create_account_session(api.server, 'second-admin', 'admin')
        api.server._approval_manager.decide(approval.json['id'], 'approved', 'second-admin')
    approvals = api.server._storage.read_json(api.server.CONFIG_DIR/'approvals.json')
    assert api.client.post('/api/reviewed-objects/apply', json=body, headers=api.headers).status_code == 202
    assert api.client.post('/api/reviewed-objects/apply', json=body, headers=api.headers).json['id'] == 'fixture-job-1'
    assert len(api.submitted) == 1
    manager = SimpleNamespace(_stop=False, get_job=lambda *a, **k:{'status':'running'}, _set_diagnostics=lambda *a:None, _emit=lambda *a:None, _complete=lambda *a:None)
    payload, actor = api.submitted[0]
    routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
    assert routes.find(api.server,record['id'])[1]['state'] == 'verified'
    routes.run_job(api.server, manager, 'fixture-job-1', payload, actor)
    assert len(target.writes) == 1
    assert {p:api.server._storage.read_json(p) for p in before} == before
    current = api.server._storage.read_json(api.server.CONFIG_DIR/'approvals.json')
    assert [a for a in current if a['id']=='preserve-old-approval'] == [a for a in approvals if a['id']=='preserve-old-approval']
    if required: assert next(a for a in current if a['id']==approval.json['id'])['jobId'] == 'fixture-job-1'


@pytest.mark.parametrize('operation', [v3.RENAME, v3.RESIZE])
@pytest.mark.parametrize('state,active,drift', [('SUCCEEDED',False,False),('SUCCEEDED',True,False),('SUCCEEDED',False,True),('FAILED',False,False)])
def test_reconciliation_checks_original_task_terminal_job_and_protected_state(api, monkeypatch, operation, state, active, drift):
    target = Target(selected(operation)); monkeypatch.setattr(ops,'Client',lambda *args:target)
    monkeypatch.setattr(api.server,'_workflow_requires_approval',lambda _:False)
    record=api.client.post('/api/reviewed-objects/plan',json={'intent':target.config},headers=api.headers).json
    target.update(target.current,'1',TASK); target.state=state
    if drift: target.current['metadata']['owner_reference']['uuid']=PC
    target.writes=[]
    routes.event(api.server,record['id'],'uncertain',taskId=TASK,requestId=TASK,jobId='fixture-job')
    monkeypatch.setattr(api.server._job_manager,'get_job',lambda *a,**k:{'status':'running' if active else 'failed'})
    response=api.client.post('/api/reviewed-objects/reconcile',json={'planId':record['id']},headers=api.headers)
    assert response.status_code == (200 if state=='SUCCEEDED' and not active and not drift else 409)
    assert target.writes == []


@pytest.mark.parametrize('name', ['prism', 'example-cvm-01', 'pcvm', 'bad\x7fname'])
def test_unsafe_new_vm_identity_is_rejected_before_submission(name):
    with pytest.raises(ops.ReviewError): ops.intent({**selected(), 'new_name':name})


@pytest.mark.parametrize('bad', [None, [], {}, {'metadata':None}, {'metadata':{},'spec':None,'status':{}}])
def test_unreadable_object_is_blocked_with_fixed_error(bad):
    with pytest.raises(ops.ReviewError, match='readable'): v3.properties(selected(), bad)
