"""Cluster workspace projections never submit work or rewrite retained records."""
from copy import deepcopy
import json
import pytest
import cluster_workspace as workspace


def fixture_records():
    state = {'clusters': [dict(id='c1', name='HCI-01', datacenter='DC1', owner='Team',
        expectedNodes=[{'serial': 'NODE1'}], configFiles=['shared.yml'], pipelineId='p1', recoveryProfileId='r1', peCredential='never-return-this')]}
    pipeline = [{'id': 'p1', 'name': 'Baseline', 'steps': [{'workflow': 'config-cluster', 'configFile': 'shared.yml'}]}]
    recovery = {'profiles': [{'id': 'r1', 'name': 'Baseline recovery', 'pipelineId': 'p1', 'revisions': [{'approvedBy': 'reviewer', 'deploymentContent': 'private'}]}],
        'runs': [{'id': 'run1', 'profileId': 'r1', 'status': 'needs_reconciliation', 'mode': 'recovery',
            'updatedAt': '2026-01-01T00:00:00Z', 'deploymentJobId': 'deploy1', 'currentJobId': 'step2',
            'snapshot': {'steps': [{'workflow': 'config-cluster', 'configFile': 'old.yml', 'configContent': 'secret'}]},
            'steps': [{'index': 0, 'jobId': 'step1', 'status': 'success'}]}]}
    jobs = [{'id': 'deploy1', 'workflow': 'cluster-create-foundation-vm', 'status': 'success', 'logs': ['private']},
            {'id': 'same-file', 'workflow': 'config-cluster', 'status': 'success', 'configFile': 'shared.yml'},
            {'id': 'other', 'configFile': 'unrelated.yml', 'workflow': 'config-cluster'}]
    approvals = [{'id': 'a1', 'workflow': 'config-cluster', 'pipelineId': 'p1', 'status': 'pending', 'configContent': 'secret', 'notes': 'private'},
                 {'id': 'other', 'status': 'approved', 'pipelineId': 'other'}]
    return state, pipeline, recovery, jobs, approvals


def test_projection_preserves_every_input_and_excludes_sensitive_payloads():
    records = fixture_records(); before = deepcopy(records)
    result = workspace.project('c1', *records)
    assert records == before
    assert result['pipeline']['source'] == 'recovery_snapshot'
    assert result['pipeline']['stages'][0]['configFile'] == 'old.yml'
    assert result['pipeline']['completedStages'] == 1
    assert result['nextAction']['target'] == 'recovery'
    assert result['nextAction']['recordId'] == 'run1'
    assert {j['id']: j['association'] for j in result['jobs']} == {'deploy1': 'recovery_record', 'same-file': 'filename'}
    assert [a['id'] for a in result['approvals']] == ['a1']
    encoded = json.dumps(result)
    assert all(value not in encoded for value in ['private', 'secret', 'never-return-this', 'configContent', 'peCredential', 'deploymentContent'])


def test_shared_filename_success_is_not_pipeline_completion():
    state, pipelines, recovery, jobs, approvals = fixture_records()
    recovery['runs'] = []
    result = workspace.project('c1', state, pipelines, recovery, jobs, approvals)
    assert result['pipeline']['completedStages'] == 0
    assert result['pipeline']['stages'][0]['status'] == 'not_recorded'
    assert result['deployment'] is None
    assert result['nextAction']['target'] == 'approvals'


def test_expired_approval_is_projected_without_rewriting_it():
    state, pipelines, recovery, jobs, approvals = fixture_records()
    recovery['runs'] = []; approvals[0]['expiresAt'] = '2000-01-01T00:00:00Z'
    result = workspace.project('c1', state, pipelines, recovery, jobs, approvals)
    assert result['approvals'][0]['status'] == 'expired'
    assert approvals[0]['status'] == 'pending'
    assert result['nextAction']['target'] == 'pipeline'


def test_missing_links_and_unknown_cluster_have_honest_empty_states():
    state, _, _, jobs, _ = fixture_records()
    result = workspace.project('c1', state, [], {'profiles': [], 'runs': []}, jobs, [])
    assert result['pipeline'] is None and result['recoveryProfile'] is None
    assert result['nextAction']['target'] == 'records'
    assert workspace.project('missing', state, [], {'profiles': [], 'runs': []}, [], []) is None


def test_other_profile_sequence_never_supplies_current_pipeline_results():
    records = fixture_records(); records[2]['profiles'][0]['pipelineId'] = 'other'
    result = workspace.project('c1', *records)
    assert result['pipeline']['source'] == 'saved_definition'
    assert result['pipeline']['completedStages'] == 0
    assert result['recoveryRun']['completedSteps'] == 1


def test_read_endpoint_does_not_refresh_recovery_or_submit_jobs(client, auth_headers, monkeypatch):
    import server
    records = fixture_records()
    # Keep normal validated operations storage separate from the pure projection fixture.
    raw = {'version': 1, 'revision': 0, 'clusters': [], 'attention': {}}
    server.write_json(server.CONFIG_DIR / 'cluster_operations.json', raw)
    def forbidden(*args, **kwargs): raise AssertionError('Read-only workspace attempted a mutation')
    monkeypatch.setattr(server._job_manager, 'submit', forbidden)
    monkeypatch.setattr(server._recovery_service, 'overview', forbidden)
    monkeypatch.setattr(server._operations_service, 'summary', forbidden)
    monkeypatch.setattr(server._operations_service, 'load', lambda: deepcopy(records[0]))
    monkeypatch.setitem(server._operations_service.s, 'pipelines', lambda: deepcopy(records[1]))
    monkeypatch.setitem(server._operations_service.s, 'jobs', lambda: deepcopy(records[3]))
    # The registered bound load method reads actual, empty recovery state, not overview().
    before = (server.CONFIG_DIR / 'cluster_operations.json').read_bytes()
    response = client.get('/api/operations/clusters/c1/workspace', headers=auth_headers)
    assert response.status_code == 200
    assert response.json['cluster']['id'] == 'c1'
    assert (server.CONFIG_DIR / 'cluster_operations.json').read_bytes() == before
    assert client.get('/api/operations/clusters/unknown/workspace', headers=auth_headers).status_code == 404


@pytest.mark.parametrize('role', ['operator', 'viewer'])
def test_endpoint_preserves_existing_role_boundary(client, role):
    import server
    from tests.conftest import create_account_session
    token = create_account_session(server, 'scoped-fixture', role)
    assert client.get('/api/operations/clusters/c1/workspace', headers={'Authorization': 'Bearer ' + token}).status_code == 403


def test_endpoint_requires_authentication(client):
    assert client.get('/api/operations/clusters/c1/workspace').status_code == 401
