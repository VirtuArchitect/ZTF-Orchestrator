"""Fleet reads never contact targets, resolve secrets, submit work or persist state."""
from copy import deepcopy
from datetime import datetime, timezone
import json
import pytest
import fleet_operations as fleet
from tests.test_cluster_workspace import fixture_records


def records():
    state, pipelines, recovery, jobs, approvals = fixture_records()
    state['revision'] = 7
    jobs.append({'id': 'step2', 'status': 'running', 'workflow': 'config-cluster'})
    second = deepcopy(state['clusters'][0])
    second.update(id='c2', name='HCI-02', datacenter='DC2')
    state['clusters'].append(second)
    return state, pipelines, recovery, jobs, approvals


def test_fleet_uses_durable_associations_and_deduplicates_totals_without_writes():
    data = records(); before = deepcopy(data)
    value = fleet.build(*data)
    assert data == before
    assert value['summary'] == {'clusters': 2, 'needsReview': 2, 'activeJobs': 1, 'pendingApprovals': 1}
    assert all(r['pipeline']['completedStages'] == 1 for r in value['clusters'])
    assert all(r['pipeline']['source'] == 'recovery_snapshot' for r in value['clusters'])
    assert all(r['activeJobIds'] == ['step2'] for r in value['clusters'])
    encoded = json.dumps(value)
    assert all(s not in encoded for s in ['private', 'secret', 'never-return-this', 'configContent', 'peCredential', 'deploymentContent', 'shared.yml'])


def test_shared_filename_job_never_becomes_activity_or_completion():
    state, pipelines, recovery, jobs, approvals = records()
    recovery['runs'] = []; approvals.clear()
    jobs.append({'id': 'filename-running', 'configFile': 'shared.yml', 'status': 'running'})
    result = fleet.build(state, pipelines, recovery, jobs, approvals)
    assert result['summary']['activeJobs'] == 0
    assert all(r['pipeline']['completedStages'] == 0 and r['pipeline']['source'] == 'saved_definition' for r in result['clusters'])
    assert all(r['deploymentStatus'] == 'not_recorded' for r in result['clusters'])


def test_all_pending_and_active_ids_are_counted_beyond_workspace_display_limit():
    state, pipelines, recovery, jobs, approvals = records()
    jobs.extend({'id': f'j{i}', 'status': 'running'} for i in range(120))
    recovery['runs'][0]['steps'].extend({'index': i + 1, 'jobId': f'j{i}', 'status': 'running'} for i in range(120))
    approvals.extend({'id': f'extra-a{i}', 'pipelineId': 'p1', 'status': 'pending'} for i in range(120))
    result = fleet.build(state, pipelines, recovery, jobs, approvals)
    assert result['summary']['activeJobs'] == 121
    assert result['summary']['pendingApprovals'] == 121


def test_expiry_and_missing_links_are_reviewed_without_rewriting_records():
    data = records(); state, _, _, _, approvals = data
    approvals[0]['expiresAt'] = '2000-01-01T00:00:00Z'
    state['clusters'][1]['pipelineId'] = 'removed'
    before = deepcopy(data)
    value = fleet.build(*data)
    assert value['summary']['pendingApprovals'] == 0
    assert value['clusters'][1]['needsReview']
    assert value['clusters'][1]['pipeline'] is None
    assert data == before


def test_record_checks_report_missing_files_and_unknown_live_checks_without_secret_values():
    state, pipelines, recovery, _, _ = records()
    before = deepcopy((state, pipelines, recovery))
    value = fleet.check_records(state['clusters'][0], pipelines, recovery, lambda _: False, datetime.now(timezone.utc).isoformat())
    checks = {c['id']: c for c in value['checks']}
    assert checks['configs']['status'] == 'review'
    assert checks['credentials']['status'] == 'pass'
    assert 'authentication were not tested' in checks['credentials']['detail']
    assert checks['baseline']['status'] == 'review'
    assert checks['evidence']['status'] == 'advisory'
    assert checks['live']['status'] == 'not_checked'
    assert 'blanket Good-health gate' in checks['live']['detail']
    assert (state, pipelines, recovery) == before
    assert 'never-return-this' not in json.dumps(value)


def test_good_evidence_age_is_not_an_assertion_of_good_cluster_health():
    state, pipelines, recovery, _, _ = records()
    now = datetime.now(timezone.utc).isoformat()
    state['clusters'][0]['observation'] = {'collectedAt': now, 'status': 'not_good', 'collectionStatus': 'complete'}
    value = fleet.check_records(state['clusters'][0], pipelines, recovery, lambda _: True, now)
    checks = {c['id']: c for c in value['checks']}
    assert checks['evidence']['status'] == 'pass'  # Timestamp age only, not a health/readiness verdict.
    assert checks['live']['status'] == 'not_checked'


@pytest.fixture
def read_only_records(client, monkeypatch):
    import server
    data = records()
    def forbidden(*args, **kwargs):
        raise AssertionError('Fleet attempted a write, secret resolution or infrastructure operation')
    monkeypatch.setattr(server._operations_service, 'load', lambda: deepcopy(data[0]))
    monkeypatch.setattr(server._operations_service, 'summary', forbidden)
    monkeypatch.setitem(server._operations_service.s, 'pipelines', lambda: deepcopy(data[1]))
    monkeypatch.setitem(server._operations_service.s, 'jobs', lambda: deepcopy(data[3]))
    monkeypatch.setitem(server._operations_service.s, 'config_exists', forbidden)
    monkeypatch.setitem(server._operations_service.s, 'collect', forbidden)
    monkeypatch.setitem(server._operations_service.s, 'write', forbidden)
    monkeypatch.setattr(server._recovery_service, 'overview', forbidden)
    monkeypatch.setattr(server._job_manager, 'submit', forbidden)
    monkeypatch.setattr(server, '_lookup_credential_ref', forbidden)
    return data


def test_api_is_read_only_and_returns_noncacheable_checked_selection(client, auth_headers, read_only_records, monkeypatch):
    import server
    before = deepcopy(read_only_records)
    # Actual recovery and approval stores remain read-only and empty in this fixture.
    response = client.get('/api/operations/fleet', headers=auth_headers)
    assert response.status_code == 200 and response.headers['Cache-Control'] == 'no-store'
    assert response.json['summary']['clusters'] == 2
    response = client.post('/api/operations/fleet/checks', headers=auth_headers, json={'clusterIds': ['c2', 'c1'], 'revision': 7})
    assert response.status_code == 200 and response.headers['Cache-Control'] == 'no-store'
    assert response.json['scope'] == 'saved_records_only'
    assert [r['id'] for r in response.json['results']] == ['c2', 'c1']
    assert read_only_records == before
    assert client.post('/api/operations/fleet', headers=auth_headers, json={}).status_code == 405


@pytest.mark.parametrize('body,status', [
    ({'clusterIds': [], 'revision': 7}, 400),
    ({'clusterIds': ['c1', 'c1'], 'revision': 7}, 400),
    ({'clusterIds': ['c1'], 'revision': True}, 400),
    ({'clusterIds': ['c1'], 'revision': 7, 'endpoint': 'https://private.invalid'}, 400),
    ({'clusterIds': ['missing'], 'revision': 7}, 404),
    ({'clusterIds': ['c1'], 'revision': 6}, 409),
    ({'clusterIds': [f'c{i}' for i in range(51)], 'revision': 7}, 400),
    ({'clusterIds': [123], 'revision': 7}, 400),
])
def test_selection_validation_fails_closed(client, auth_headers, read_only_records, body, status):
    response = client.post('/api/operations/fleet/checks', headers=auth_headers, json=body)
    assert response.status_code == status


def test_corrupt_storage_returns_generic_unavailable_and_does_not_reset(client, auth_headers, read_only_records, monkeypatch):
    import server
    def unavailable(): raise ValueError('secret payload must never be returned')
    monkeypatch.setattr(server._operations_service, 'load', unavailable)
    for path, method in [('/api/operations/fleet', client.get), ('/api/operations/fleet/checks', client.post)]:
        response = method(path, headers=auth_headers, json={'clusterIds':['c1'], 'revision':7})
        assert response.status_code == 503
        assert 'secret payload' not in response.get_data(as_text=True)


@pytest.mark.parametrize('role', ['operator', 'viewer'])
def test_existing_scoped_roles_cannot_access_administrator_fleet(client, role):
    import server
    from tests.conftest import create_account_session
    token = create_account_session(server, 'scoped-fleet-fixture', role)
    headers = {'Authorization': 'Bearer ' + token}
    assert client.get('/api/operations/fleet', headers=headers).status_code == 403
    assert client.post('/api/operations/fleet/checks', headers=headers, json={'clusterIds':['c1'], 'revision':0}).status_code == 403


def test_fleet_requires_authentication(client):
    assert client.get('/api/operations/fleet').status_code == 401
    assert client.post('/api/operations/fleet/checks', json={'clusterIds':['c1'], 'revision':0}).status_code == 401


def test_fifty_selected_targets_all_receive_results(client, auth_headers, read_only_records):
    state = read_only_records[0]
    template = deepcopy(state['clusters'][0])
    state['clusters'] = [{**deepcopy(template), 'id': f'c{i}', 'name': f'HCI-{i}'} for i in range(50)]
    identities = [row['id'] for row in state['clusters']]
    response = client.post('/api/operations/fleet/checks', headers=auth_headers, json={'clusterIds':identities, 'revision':7})
    assert response.status_code == 200
    assert [r['id'] for r in response.json['results']] == identities


def test_ambiguous_cluster_identity_is_never_substituted(client, auth_headers, read_only_records):
    read_only_records[0]['clusters'][1]['id'] = 'c1'
    assert client.get('/api/operations/fleet', headers=auth_headers).status_code == 503
    assert client.post('/api/operations/fleet/checks', headers=auth_headers, json={'clusterIds':['c1'], 'revision':7}).status_code == 503


def test_config_observation_never_creates_directories_or_follows_unsafe_names(client, auth_headers, read_only_records, monkeypatch, tmp_path):
    import server
    missing = tmp_path / 'not-created-by-fleet'
    monkeypatch.setattr(server, 'get_settings', lambda: {'configDir': str(missing)})
    def forbidden(*args, **kwargs): raise AssertionError('Fleet attempted directory modification')
    monkeypatch.setattr(server, '_secure_mkdir', forbidden)
    monkeypatch.setattr(server, 'get_configs_dir', forbidden)
    result = client.post('/api/operations/fleet/checks', headers=auth_headers, json={'clusterIds':['c1'], 'revision':7})
    assert result.status_code == 200 and not missing.exists()
    assert next(c for c in result.json['results'][0]['checks'] if c['id']=='configs')['status']=='review'
    assert not server._fleet_config_exists('../private.yml')
