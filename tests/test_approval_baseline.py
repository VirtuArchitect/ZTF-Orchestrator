"""Synthetic PE responses only. Never contacts an appliance or target cluster."""
import io
import json
import ssl
from datetime import timedelta

import pytest
import yaml

import approval_baseline as baseline
import pe_direct
import prism_drift
from approvals import ApprovalManager
from tests.conftest import create_account_session

IDENTITY = '12345678-1234-4234-8234-123456789abc'


def content(**changes):
    fields = dict(name='EXAMPLE', pe_credential='saved_pe', ntp_servers_list=['192.0.2.21'])
    fields.update(changes)
    return yaml.safe_dump({'clusters': {'192.0.2.10': fields}})


@pytest.fixture
def fake_pe(monkeypatch):
    calls = []
    class Client:
        def __init__(self, config, credential):
            assert config['verify_tls'] is True
            assert credential == ('test-user', 'test-only-password')
        def request(self, method, path):
            calls.append((method, path))
            assert (method, path) == ('GET', '/cluster/')
            return {'uuid': IDENTITY, 'name': 'EXAMPLE'}
    monkeypatch.setattr(pe_direct, 'Client', Client)
    def setting(url, ref, key, lookup):
        calls.append(('GET', prism_drift.SETTINGS[key]))
        assert url == 'https://192.0.2.10:9440'
        assert lookup(ref) == ('test-user', 'test-only-password', '')
        return False if key == 'enable_pulse' else ['192.0.2.20']
    monkeypatch.setattr(prism_drift, 'read_setting', setting)
    return calls


def lookup(_):
    return 'test-user', 'test-only-password', ''


def test_capture_reads_only_requested_settings_and_checks_identity_twice(fake_pe):
    record = baseline.collect('config-cluster', 'example.yml', content(), IDENTITY, 'requester', lookup)
    assert fake_pe == [('GET', '/cluster/'), ('GET', '/cluster/ntp_servers'), ('GET', '/cluster/')]
    assert record['observed'] == {'clusters': {'https://192.0.2.10:9440': {'ntp_servers_list': ['192.0.2.20']}}}
    assert record['proposed']['clusters'][record['target']]['ntp_servers_list'] == ['192.0.2.21']
    assert 'test-only-password' not in json.dumps(record) and 'test-user' not in json.dumps(record)
    assert record['settings'] == ['ntp_servers_list']


@pytest.mark.parametrize('bad', [content(password='never-resolve'), content(ha_reservation=True),
    'clusters: {}', 'clusters: {192.0.2.10: {}, 192.0.2.11: {}}',
    content().replace('192.0.2.10', '127.0.0.1'), content().replace('192.0.2.10', '169.254.169.254')],
    ids=['inline-secret', 'unsupported-setting', 'no-target', 'multi-target', 'loopback', 'link-local'])
def test_invalid_scope_rejected_before_credentials_or_network(bad, fake_pe):
    def no_lookup(_):
        pytest.fail('Credentials must not be resolved')
    with pytest.raises(ValueError):
        baseline.collect('config-cluster', '', bad, IDENTITY, 'op', no_lookup)
    assert fake_pe == []


def test_identity_mismatch_and_failed_read_never_yield_partial_baseline(fake_pe, monkeypatch):
    with pytest.raises(baseline.CollectionError):
        baseline.collect('config-cluster', '', content(), '99999999-1234-4234-8234-123456789abc', 'op', lookup)
    assert fake_pe == [('GET', '/cluster/')]
    monkeypatch.setattr(prism_drift, 'read_setting', lambda *args: (_ for _ in ()).throw(ValueError('private raw response')))
    with pytest.raises(baseline.CollectionError) as error:
        baseline.collect('config-cluster', '', content(), IDENTITY, 'op', lookup)
    assert 'private raw response' not in str(error.value)


def test_real_clients_use_fixed_get_paths_verified_tls_and_no_redirects(monkeypatch):
    calls = []
    class Response(io.BytesIO):
        pass
    class Opener:
        def open(self, request, timeout):
            calls.append((request.get_method(), request.full_url, timeout))
            assert request.data is None
            if '/v2.0/cluster/' in request.full_url:
                result = {'uuid': IDENTITY, 'name': 'EXAMPLE'}
            elif request.full_url.endswith('/pulse'):
                result = {'enable': False}
            else:
                result = ['192.0.2.20']
            return Response(json.dumps(result).encode())
    def opener(*handlers):
        https = [h for h in handlers if hasattr(h, '_context')][0]
        assert https._context.verify_mode == ssl.CERT_REQUIRED and https._context.check_hostname
        redirects = [h for h in handlers if hasattr(h, 'redirect_request')][0]
        assert redirects.redirect_request(None, None, 302, 'redirect', {}, 'https://other.invalid') is None
        return Opener()
    monkeypatch.setattr(prism_drift.urllib.request, 'build_opener', opener)
    record = baseline.collect('config-cluster', '', content(name_servers_list=['192.0.2.53'], enable_pulse=True), IDENTITY, 'op', lookup)
    assert len(calls) == 5
    assert all(method == 'GET' and url.startswith('https://192.0.2.10:9440/PrismGateway/services/rest/') for method, url, _ in calls)
    assert record['observed']['clusters'][record['target']]['enable_pulse'] is False


def test_captured_packet_is_bound_retained_and_expires(tmp_path, fake_pe, monkeypatch):
    manager = ApprovalManager(tmp_path / 'approvals.json')
    raw = content()
    record = baseline.collect('config-cluster', 'example.yml', raw, IDENTITY, 'requester', lookup)
    manager.store_baseline(record)
    manager = ApprovalManager(tmp_path / 'approvals.json')  # Retained evidence survives reload.
    review = dict(baselineId=record['id'], rollbackPlan='Restore only changed NTP settings, verify time synchronisation; owner: platform team.')
    for owner, filename, proposed in [('other-admin', 'example.yml', raw), ('requester', 'other.yml', raw), ('requester', 'example.yml', raw + '\n')]:
        with pytest.raises(ValueError):
            manager.create_request('config-cluster', filename, proposed, owner, review=review)
    with pytest.raises(ValueError):
        manager.create_request('config-cluster', 'example.yml', raw, 'requester', review={**review, 'baselineContent': 'forged: true'})
    a = manager.create_request('config-cluster', 'example.yml', raw, 'requester', review=review)
    packet = a['changeReview']
    assert packet['baseline']['status'] == 'server_collected'
    assert packet['baseline']['clusterUuid'] == IDENTITY
    assert '+        "192.0.2.21"' in packet['diff']
    assert 'pe_credential' not in packet['baseline']['content']
    monkeypatch.setattr(baseline, 'now', lambda: baseline.datetime.fromisoformat(record['expiresAt']) + timedelta(seconds=1))
    with pytest.raises(ValueError, match='expired'):
        manager.decide(a['id'], 'approved', 'other-admin', review_digest=packet['digest'], review_acknowledged=True)
    with pytest.raises(ValueError, match='expired'):
        manager.create_request('config-cluster', 'example.yml', raw, 'requester', review=review)


def test_collection_api_roles_preview_create_and_approve(client, auth_headers, fake_pe, monkeypatch):
    import server
    monkeypatch.setattr(server, '_lookup_credential_ref', lookup)
    body = dict(workflow='config-cluster', configFile='example.yml', configContent=content(), expectedClusterUuid=IDENTITY)
    for role in ['operator', 'viewer']:
        token = create_account_session(server, 'scoped-' + role, role)
        assert client.post('/api/approvals/collect-baseline', json=body, headers={'Authorization': 'Bearer ' + token}).status_code == 403
    assert client.post('/api/approvals/collect-baseline', json=body).status_code == 401
    assert fake_pe == []
    captured = client.post('/api/approvals/collect-baseline', json=body, headers=auth_headers)
    assert captured.status_code == 201, captured.get_json()
    data = captured.get_json()
    assert 'test-only-password' not in json.dumps(data)
    assert 'owner' not in data
    review = dict(baselineId=data['id'], rollbackPlan='Platform team restores changed settings and verifies synchronisation.')
    request = {key: value for key, value in body.items() if key != 'expectedClusterUuid'} | {'review': review}
    preview = client.post('/api/approvals/review-preview', json=request, headers=auth_headers)
    assert preview.status_code == 200
    created = client.post('/api/approvals', json=request, headers=auth_headers)
    assert created.status_code == 201
    approval = created.get_json()
    assert approval['changeReview'] == preview.get_json()
    token = create_account_session(server, 'independent-approver', 'admin')
    ack = {'reviewDigest': approval['changeReview']['digest'], 'reviewAcknowledged': True}
    assert client.post('/api/approvals/' + approval['id'] + '/approve', json=ack, headers={'Authorization': 'Bearer ' + token}).get_json()['status'] == 'approved'
    # Preview/create/approve reuse retained evidence, not fresh or repeated target calls.
    assert len(fake_pe) == 3


def test_api_failure_cannot_save_partial_or_override_tls(client, auth_headers, fake_pe, monkeypatch):
    import server
    monkeypatch.setattr(server, '_lookup_credential_ref', lookup)
    body = dict(workflow='config-cluster', configContent=content(), expectedClusterUuid=IDENTITY)
    assert client.post('/api/approvals/collect-baseline', json={**body, 'verify_tls': False}, headers=auth_headers).status_code == 400
    assert fake_pe == []
    monkeypatch.setattr(prism_drift, 'read_setting', lambda *a: (_ for _ in ()).throw(ValueError('sensitive raw data')))
    response = client.post('/api/approvals/collect-baseline', json=body, headers=auth_headers)
    assert response.status_code == 502 and 'sensitive raw data' not in response.get_data(as_text=True)
    assert server.read_json(server.APPROVAL_BASELINES_FILE, []) == []
