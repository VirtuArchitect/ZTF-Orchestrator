"""Read-only, bounded handover exports and the approved ZTF document format."""
import base64
from copy import deepcopy
import hashlib
import json
import struct
import pytest
import deployment_handover as handover
from tests.test_cluster_workspace import fixture_records


def build(data=None, **options):
    options.setdefault('anonymise', True)
    return handover.build('c1', *(data or fixture_records()), {'version': '1.8.5', 'commit': 'example'}, **options)


def test_internal_default_retains_names_and_distinguishes_repeated_workflows():
    records = fixture_records()
    records[2]['runs'] = []
    records[1][0]['steps'].append({'workflow': 'config-cluster', 'configFile': '02_example_ha.yml'})
    value = handover.build('c1', *records, {'version': '1.8.5'})
    report = value['report']
    assert report['anonymised'] is False
    assert report['requested']['pipeline'] == 'Baseline'
    assert [s['workflow'] for s in report['recorded']['stages']] == ['Configure Cluster'] * 2
    assert [s['configFile'] for s in report['recorded']['stages']] == ['shared.yml', '02_example_ha.yml']
    assert all(s['status'] == 'not_recorded' for s in report['recorded']['stages'])
    assert 'Baseline' in value['html'] and '02_example_ha.yml' in value['html']
    assert 'never-return-this' not in json.dumps(value)


def test_thirteen_configuration_steps_keep_their_own_names_without_inventing_results():
    records = fixture_records(); records[2]['runs'] = []
    files = [f'{i:02d}_EXAMPLE_baseline_{i}.yml' for i in range(1,14)]
    records[1][0]['steps'] = [{'workflow':'config-cluster','configFile':name} for name in files]
    internal = build(records, anonymise=False)
    assert [s['configFile'] for s in internal['report']['recorded']['stages']] == files
    assert all(s['status']=='not_recorded' for s in internal['report']['recorded']['stages'])
    external = build(records, anonymise=True)
    assert all(name not in json.dumps(external) for name in files)


def test_snapshot_is_immutable_and_never_exports_raw_or_secret_payloads():
    records = fixture_records(); before = deepcopy(records)
    value = build(records)
    assert records == before
    assert value['fingerprint'] == hashlib.sha256(handover.canonical(value['report'])).hexdigest()
    # Trusted artwork is verified byte-for-byte separately; its compressed base64
    # can coincidentally contain short fixture names such as DC1.
    encoded = json.dumps({**value, 'html': value['html'].replace(
        base64.b64encode(handover.COVER.read_bytes()).decode('ascii'), '[approved cover]')})
    for secret in ['never-return-this', 'private', 'secret', 'configContent', 'peCredential', 'shared.yml', 'HCI-01', 'DC1', 'Team', 'deploy1', 'run1']:
        assert secret not in encoded
    assert value['report']['acceptance']['state'] == 'Acceptance not evidenced'
    assert value['report']['recorded']['stages'][0]['status'] == 'success'


def test_approved_cover_and_standard_document_geometry_are_embedded_verbatim():
    html = build()['html']
    assert base64.b64encode(handover.COVER.read_bytes()).decode() in html
    for css in ['size:Letter portrait', 'margin:70pt 51pt 50pt 49pt', '11pt/1.38 Arial', '#17365D', '#F3F6FA', 'counter(pages)', 'break-after:page']:
        assert css in html
    assert "default-src 'none'" in html
    assert '<script' not in html and '\u2014' not in html


def test_print_cover_uses_original_full_resolution_artwork_without_upscaling():
    original = handover.COVER.parents[3] / 'docs/assets/quick-guides/branding/operational-quick-guides-cover.png'
    raw = handover.COVER.read_bytes()
    assert raw == original.read_bytes()
    assert raw[:8] == b'\x89PNG\r\n\x1a\n'
    width, height = struct.unpack('>II', raw[16:24])
    assert (width,height) == (1836,2376)
    assert width/8.5 >= 200 and height/11 >= 200
    html = build()['html']
    assert 'data:image/png;base64,' in html
    assert 'data:image/jpeg;base64,' not in html
    assert 'print-color-adjust:exact' in html


def test_identified_export_is_escaped_and_omits_endpoints_and_arbitrary_notes():
    records = fixture_records()
    records[0]['clusters'][0].update(name='<img src=x onerror=alert(1)>', peEndpoint='https://private', notes='private')
    result = build(records, anonymise=False)
    assert '&lt;img src=x onerror=alert(1)&gt;' in result['html']
    assert '<img src=x' not in result['html'] and 'https://private' not in json.dumps(result)


def test_selected_run_never_merges_old_receipts_or_infers_filename_success():
    records = fixture_records()
    newer = deepcopy(records[2]['runs'][0]); newer.update(id='run2', updatedAt='2026-02-01T00:00:00Z', steps=[], deploymentJobId='missing')
    records[2]['runs'].append(newer)
    assert build(records)['report']['recorded']['stages'][0]['status'] == 'not_recorded'
    assert build(records, run_id='run1')['report']['recorded']['stages'][0]['status'] == 'success'
    with pytest.raises(handover.UnlinkedRun): build(records, run_id='other')
    records[2]['runs'] = []
    result = build(records)['report']
    assert result['recorded']['deployment'] is None
    assert result['recorded']['stages'][0]['status'] == 'not_recorded'


@pytest.mark.parametrize('change', ['deleted', 'relinked'])
def test_retained_sequence_survives_current_pipeline_deletion_or_relinking(change):
    records = fixture_records()
    records[2]['runs'][0]['snapshot']['pipelineName'] = 'Reviewed original baseline'
    if change == 'deleted':
        records[1].clear()
    else:
        records[0]['clusters'][0]['pipelineId'] = 'new-pipeline'
        records[1].append({'id':'new-pipeline','name':'New current baseline','steps':[{'workflow':'other','configFile':'new.yml'}]})
    before = deepcopy(records)
    result = build(records, anonymise=False)
    assert result['report']['recorded']['sequenceSource'] == 'recovery_snapshot'
    assert result['report']['recorded']['pipeline'] == 'Reviewed original baseline'
    assert result['report']['recorded']['stages'][0]['configFile'] == 'old.yml'
    assert result['report']['recorded']['stages'][0]['status'] == 'success'
    assert result['report']['recorded']['stages'][0]['job'] == 'step1'
    assert records == before


@pytest.mark.parametrize('state', sorted(handover.PROFILE_BLOCKING | handover.PROFILE_TERMINAL))
def test_supported_recovery_states_remain_visible_in_json_and_html(state):
    records = fixture_records(); records[2]['runs'][0]['status'] = state
    result = build(records)
    assert result['report']['recorded']['run']['status'] == state
    assert state in result['html']


def test_acceptance_requires_a_recorded_dated_attestation_and_omits_its_free_text():
    records = fixture_records(); run = records[2]['runs'][0]; run['status'] = 'accepted'
    assert build(records)['report']['acceptance']['state'] == 'Acceptance not evidenced'
    run['acceptance'] = {'at': '2026-01-02T00:00:00Z', 'notes': 'private', 'by': 'private', 'reference': 'secret'}
    value = build(records)
    assert value['report']['acceptance']['state'] == 'Recorded operator acceptance'
    assert 'private' not in json.dumps(value) and 'secret' not in json.dumps(value)


def test_ambiguous_record_ids_fail_closed():
    records = fixture_records(); records[3].append(deepcopy(records[3][0]))
    with pytest.raises(ValueError): build(records)


@pytest.fixture
def records(client, monkeypatch):
    import server
    data = fixture_records()
    def forbidden(*args, **kwargs): raise AssertionError('Report attempted mutation or infrastructure access')
    monkeypatch.setattr(server._operations_service, 'load', lambda: deepcopy(data[0]))
    monkeypatch.setattr(server._operations_service, 'summary', forbidden)
    monkeypatch.setitem(server._operations_service.s, 'pipelines', lambda: deepcopy(data[1]))
    monkeypatch.setitem(server._operations_service.s, 'jobs', lambda: deepcopy(data[3]))
    for name in ['write', 'collect', 'config_exists']: monkeypatch.setitem(server._operations_service.s, name, forbidden)
    monkeypatch.setattr(server._recovery_service, 'load', lambda: deepcopy(data[2]))
    monkeypatch.setattr(server._recovery_service, 'overview', forbidden)
    monkeypatch.setattr(server._job_manager, 'submit', forbidden)
    monkeypatch.setattr(server, '_lookup_credential_ref', forbidden)
    original = server.read_json
    monkeypatch.setattr(server, 'read_json', lambda path, default=None: deepcopy(data[4]) if path == server.APPROVALS_FILE else original(path, default))
    monkeypatch.setattr(server, '_installed_build_metadata', lambda: {'version': '1.8.5'})
    return data


def test_authenticated_api_produces_one_consistent_noncacheable_snapshot(client, auth_headers, records):
    before = deepcopy(records)
    response = client.post('/api/operations/clusters/c1/handover', headers=auth_headers, json={'anonymise': True})
    assert response.status_code == 200 and response.headers['Cache-Control'] == 'no-store'
    assert response.json['fingerprint'] in response.json['html']
    assert records == before


@pytest.mark.parametrize('body,code', [({},400), ({'anonymise':'yes'},400), ({'anonymise':True,'endpoint':'private'},400), ({'anonymise':False,'runId':''},400), ({'anonymise':True,'runId':'other'},404)])
def test_invalid_requests_fail_closed(client, auth_headers, records, body, code):
    assert client.post('/api/operations/clusters/c1/handover', headers=auth_headers, json=body).status_code == code


@pytest.mark.parametrize('role', ['operator','viewer'])
def test_report_does_not_expand_scoped_roles(client, role):
    import server
    from tests.conftest import create_account_session
    headers = {'Authorization': 'Bearer ' + create_account_session(server, 'handover-fixture', role)}
    assert client.post('/api/operations/clusters/c1/handover', headers=headers, json={'anonymise':True}).status_code == 403


def test_report_requires_authentication(client):
    assert client.post('/api/operations/clusters/c1/handover', json={'anonymise':True}).status_code == 401
