"""Offline review and approval binding regression tests. No target connections."""
import json

import pytest

from approval_review import build_review, rollback_guidance
from approvals import ApprovalManager
from tests.conftest import create_account_session


def evidence(**overrides):
    return {'baselineContent': 'ntp_servers: [192.0.2.20]\n',
            'baselineSource': 'CHG-EXAMPLE, fictional cluster NTP readback',
            'baselineCapturedAt': '2026-01-01T10:00:00Z',
            'rollbackPlan': 'Owner: platform team. Stop on health errors. Restore captured NTP list using supported tooling. Verify time synchronisation.',
            **overrides}


def test_normalised_diff_preserves_types_and_list_order():
    packet = build_review('config-cluster', 'cluster.yml', 'ntp_servers: [192.0.2.21]\n', evidence())
    assert '-    "192.0.2.20"' in packet['diff']
    assert '+    "192.0.2.21"' in packet['diff']
    assert packet['baseline']['status'] == 'operator_supplied'
    assert packet['rollback']['automatic'] is False
    assert 'time synchronisation' in ' '.join(packet['rollback']['steps'])
    same = build_review('config-cluster', '', '{"ntp_servers": ["192.0.2.20"]}', evidence())
    assert same['comparison'] == 'no_visible_difference'
    assert same['diff'] == ''
    assert packet['digest'] != same['digest']


def test_missing_baseline_is_unknown_not_empty_state():
    p = build_review('config-cluster', '', 'ntp_servers: []', evidence(baselineContent='', baselineSource='', baselineCapturedAt=''))
    assert p['comparison'] == 'unavailable'
    assert p['diff'] is None
    assert p['baseline']['content'] is None


def test_review_masks_secrets_and_keeps_references():
    p = build_review('config-cluster', '', 'password: new-secret\nsecret_ref: vault-record\nurl: https://user:pw@example.invalid\n',
                     evidence(baselineContent='password: old-secret\nsecret_ref: vault-record\nurl: https://user:pw@example.invalid\n'))
    encoded = json.dumps(p)
    assert 'new-secret' not in encoded and 'old-secret' not in encoded and 'user:pw' not in encoded
    assert 'vault-record' in encoded and '[REDACTED]' in encoded
    assert p['comparison'] == 'no_visible_difference'
    assert 'secret-only changes may not be visible' in p['limitations']


@pytest.mark.parametrize('bad', ['x: 1\nx: 2', 'x: &x [*x]', 'x: !!python/object/apply:os.system [echo]',
                               '42', 'x: .nan', 'x: 2026-01-01', 'x: ' + '[' * 100 + '0' + ']' * 100,
                               'x: ' + 'a' * 32768, '{1: value}'],
                         ids=['duplicate', 'alias', 'unsafe-tag', 'scalar', 'nan', 'date', 'depth', 'size', 'key-type'])
def test_rejects_ambiguous_or_unbounded_config(bad):
    with pytest.raises(ValueError):
        build_review('config-cluster', '', bad, evidence())


@pytest.mark.parametrize('overrides', [{'baselineSource': ''}, {'baselineCapturedAt': '2026-01-01'},
                                      {'baselineCapturedAt': '2999-01-01T00:00:00Z'}, {'rollbackPlan': ''},
                                      {'baselineContent': '', 'baselineSource': 'invented'}])
def test_review_requires_provenance_and_recovery_steps(overrides):
    with pytest.raises(ValueError):
        build_review('config-cluster', '', 'x: 1', evidence(**overrides))


@pytest.mark.parametrize('length,accepted', [(5999, True), (6000, True), (6001, False)],
                         ids=['below-limit', 'at-limit', 'above-limit'])
def test_site_recovery_plan_length_boundary(length, accepted):
    plan = 'x' * length
    if not accepted:
        with pytest.raises(ValueError, match='Site-specific rollback steps.*6000'):
            build_review('config-cluster', '', 'x: 1', evidence(rollbackPlan=plan))
        return
    packet = build_review('config-cluster', '', 'x: 1', evidence(rollbackPlan=plan))
    assert packet['rollback']['sitePlan'] == plan


@pytest.mark.parametrize('shape', ['mapping', 'sequence'])
@pytest.mark.parametrize('depth,accepted', [(19, True), (20, True), (21, False)],
                         ids=['below-limit', 'at-limit', 'above-limit'])
def test_configuration_depth_boundary(shape, depth, accepted):
    value = 'leaf'
    # The outer collection is depth zero; the leaf is at the requested depth.
    for _ in range(depth):
        value = {'child': value} if shape == 'mapping' else [value]
    proposed = json.dumps(value)
    if not accepted:
        with pytest.raises(ValueError, match='Review configuration must be bounded'):
            build_review('config-cluster', '', proposed, evidence())
        return
    packet = build_review('config-cluster', '', proposed, evidence())
    assert json.loads(packet['proposed']) == value


@pytest.mark.parametrize('nodes,accepted', [(1999, True), (2000, True), (2001, False)],
                         ids=['below-limit', 'at-limit', 'above-limit'])
def test_configuration_node_count_boundary(nodes, accepted):
    # One mapping, one sequence and the scalar values count as nodes; keys do not.
    value = {'items': [0] * (nodes - 2)}
    proposed = json.dumps(value)
    if not accepted:
        with pytest.raises(ValueError, match='Review configuration must be bounded'):
            build_review('config-cluster', '', proposed, evidence())
        return
    packet = build_review('config-cluster', '', proposed, evidence())
    assert json.loads(packet['proposed']) == value


def test_destructive_and_unknown_workflows_do_not_promise_undo():
    assert 'overwrite disks' in ' '.join(rollback_guidance('cluster-create-foundation-vm')['steps'])
    assert 'No tailored rollback template' in ' '.join(rollback_guidance('unrecognised')['steps'])


def test_manager_review_binding_is_atomic_and_persistent(tmp_path):
    path = tmp_path / 'approvals.json'
    manager = ApprovalManager(path)
    a = manager.create_request('config-cluster', 'cluster.yml', 'ntp_servers: []', 'operator', review=evidence())
    manager = ApprovalManager(path)
    for ack, digest in [(False, a['changeReview']['digest']), (True, 'different')]:
        with pytest.raises(ValueError):
            manager.decide(a['id'], 'approved', 'admin', review_digest=digest, review_acknowledged=ack)
        assert manager.get_approval(a['id'])['status'] == 'pending'
    result = manager.decide(a['id'], 'approved', 'admin', review_digest=a['changeReview']['digest'], review_acknowledged=True)
    assert result['reviewAcknowledgedBy'] == 'admin'
    assert result['changeReview'] == a['changeReview']


@pytest.mark.parametrize('field,value', [('configContent', 'changed: true'), ('configFile', 'other.yml'), ('workflow', 'config-pc')])
def test_stored_intent_tampering_invalidates_packet(tmp_path, field, value):
    manager = ApprovalManager(tmp_path / 'approvals.json')
    a = manager.create_request('config-cluster', 'cluster.yml', 'ntp_servers: []', 'operator', review=evidence())
    records = manager._load(); records[0][field] = value; manager._save(records)
    with pytest.raises(ValueError):
        manager.decide(a['id'], 'approved', 'admin', review_digest=a['changeReview']['digest'], review_acknowledged=True)


def test_changed_recovery_plan_invalidates_digest(tmp_path):
    manager = ApprovalManager(tmp_path / 'approvals.json')
    a = manager.create_request('config-cluster', '', 'x: 1', 'op', review=evidence())
    records = manager._load(); records[0]['changeReview']['rollback']['sitePlan'] = 'changed'; manager._save(records)
    with pytest.raises(ValueError):
        manager.decide(a['id'], 'approved', 'admin', review_digest=a['changeReview']['digest'], review_acknowledged=True)


def test_api_review_preview_create_decision_and_roles(client, auth_headers):
    import server
    op = {'Authorization': 'Bearer ' + create_account_session(server, 'review-operator', 'operator')}
    requester = {'Authorization': 'Bearer ' + create_account_session(server, 'review-requester', 'admin')}
    viewer = {'Authorization': 'Bearer ' + create_account_session(server, 'review-viewer', 'viewer')}
    body = {'workflow': 'config-cluster', 'configFile': 'cluster.yml', 'configContent': 'ntp_servers: [192.0.2.21]', 'review': evidence()}
    assert client.post('/api/approvals/review-preview', json=body).status_code == 401
    assert client.post('/api/approvals/review-preview', json=body, headers=viewer).status_code == 403
    assert client.post('/api/approvals/review-preview', json=body, headers=op).status_code == 403
    preview = client.post('/api/approvals/review-preview', json=body, headers=requester)
    assert preview.status_code == 200
    created = client.post('/api/approvals', json=body, headers=requester)
    assert created.status_code == 201
    a = created.get_json(); assert a['changeReview'] == preview.get_json()
    url = f'/api/approvals/{a["id"]}/approve'
    ack = {'reviewAcknowledged': True, 'reviewDigest': a['changeReview']['digest']}
    assert client.post(url, json=ack, headers=op).status_code == 403
    assert client.post(url, json=ack, headers=requester).status_code == 403
    assert client.post(url, json={}, headers=auth_headers).status_code == 409
    assert client.post(url, json={**ack, 'reviewAcknowledged': 'true'}, headers=auth_headers).status_code == 409
    assert client.post(url, json=ack, headers=auth_headers).get_json()['status'] == 'approved'
    retained = client.get(f'/api/approvals/{a["id"]}', headers=auth_headers).get_json()
    assert retained['changeReview'] == a['changeReview']
    assert retained['reviewAcknowledgedBy'] == 'admin'


def test_api_invalid_review_does_not_create_record(client, auth_headers):
    import server
    body = {'workflow': 'config-cluster', 'configContent': 'x: 1', 'review': evidence(rollbackPlan='')}
    assert client.post('/api/approvals', json=body, headers=auth_headers).status_code == 400
    assert server._approval_manager.list_approvals() == []
    assert client.post('/api/approvals/review-preview', json={**body, 'workflow': 'ztf2:apply'}, headers=auth_headers).status_code == 410


def test_legacy_and_rejection_remain_compatible(tmp_path):
    manager = ApprovalManager(tmp_path / 'approvals.json')
    legacy = manager.create_request('config-cluster', '', 'x: 1', 'op')
    assert 'changeReview' not in legacy
    assert manager.decide(legacy['id'], 'approved', 'admin')['status'] == 'approved'
    reviewed = manager.create_request('config-cluster', '', 'x: 1', 'op', review=evidence())
    assert manager.decide(reviewed['id'], 'rejected', 'admin')['status'] == 'rejected'


def test_expired_review_cannot_be_approved(tmp_path):
    manager = ApprovalManager(tmp_path / 'approvals.json')
    a = manager.create_request('config-cluster', '', 'x: 1', 'op', review=evidence())
    records = manager._load(); records[0]['expiresAt'] = '2000-01-01T00:00:00Z'; manager._save(records)
    with pytest.raises(ValueError, match='expired'):
        manager.decide(a['id'], 'approved', 'admin', review_digest=a['changeReview']['digest'], review_acknowledged=True)
