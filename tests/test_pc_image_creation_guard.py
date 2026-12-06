"""Synthetic PC image guard targets only; never contact infrastructure."""
from copy import deepcopy
import io
import json
import logging
import sys
from types import SimpleNamespace
import urllib.error

import pytest
from tests.test_existing_entities import load

PC = '00000000-0000-4000-8000-000000000001'
CLUSTER = '00000000-0000-4000-8000-000000000002'
IMAGE = '00000000-0000-4000-8000-000000000003'
WANTED = {'name': 'tutorial-disk', 'image_type': 'DISK_IMAGE', 'sha256': 'a' * 64,
          'size_bytes': 4096, 'cluster_name_list': ['cluster-01'], 'url': 'https://images.example.com/disk.qcow2'}
INTENT = {'existing_entity_policy': 'verify-or-create', 'expected_pc_uuid': PC,
          'acknowledge_pc_wide': True, 'pc_ip': 'pc.example.com', 'images': [WANTED]}
ROW = {'$objectType': 'vmm.v4.content.Image', 'extId': IMAGE, 'ownerExtId': PC,
       'name': WANTED['name'], 'type': 'DISK_IMAGE', 'description': '', 'sizeBytes': 4096,
       'checksum': {'$objectType': 'vmm.v4.content.ImageSha256Checksum', 'hexDigest': 'a' * 64},
       'clusterLocationExtIds': [CLUSTER]}


@pytest.fixture
def fixture(monkeypatch, tmp_path):
    module = load('ztf_pc_image_guard')
    monkeypatch.setitem(sys.modules, 'framework.helpers.existing_entities', load('ztf_existing_entities'))
    monkeypatch.setenv('ZTF_DATA_DIR', str(tmp_path))

    class Client:
        pc = PC
        def __init__(self):
            self.rows = []; self.writes = []; self.failure = False
        def inventory(self, root=module.ROOT):
            if root != module.ROOT:
                return [{'extId': CLUSTER, 'name': 'cluster-01'}]
            return deepcopy(self.rows)
        def create(self, wanted, placements, report, **kwargs):
            self.writes.append(deepcopy(wanted))
            self.rows.append(deepcopy(ROW) | {'name': wanted['name']})
            if self.failure:
                raise RuntimeError('never-print-target-secret')

    target = Client()
    monkeypatch.setattr(module, 'ImageClient', lambda data: target)

    class Base:
        def __init__(self):
            self.data = deepcopy(INTENT); self.exceptions = []; self.results = {}; self.legacy = []
            self.logger = logging.getLogger('image-guard-test')
        def run(self, **kwargs):
            self.execute(); self.verify(); return self.results
        def _existing_entities_original_execute(self, **kwargs):
            self.legacy.append('execute')
        def _existing_entities_original_verify(self, **kwargs):
            self.legacy.append('verify')

    class Script(module.CheckedPcImages, Base):
        pass
    return SimpleNamespace(module=module, target=target, script=Script())


def test_create_then_skip_with_original_yaml_unchanged(fixture):
    before = deepcopy(fixture.script.data)
    assert fixture.script.run()['Existing_entity_check'][WANTED['name']] == 'CREATED_AND_VERIFIED'
    assert fixture.script.data == before and not fixture.script.legacy
    assert fixture.script.run()['Existing_entity_check'][WANTED['name']] == 'ALREADY_CONFIGURED'
    assert len(fixture.target.writes) == 1


@pytest.mark.parametrize('change', [
    {'sizeBytes': True}, {'sizeBytes': 8192}, {'checksum': None}, {'type': 'ISO_IMAGE'},
    {'description': 'Other'}, {'clusterLocationExtIds': []}, {'ownerExtId': None},
    {'extId': None}, {'clusterLocationExtIds': [CLUSTER, CLUSTER]},
])
def test_conflicting_image_never_uploads_or_overwrites(fixture, change):
    fixture.target.rows = [deepcopy(ROW) | change]
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert not fixture.target.writes and not fixture.script.results


def test_duplicate_name_is_ambiguous(fixture):
    fixture.target.rows = [ROW, ROW | {'extId': PC}]
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert not fixture.target.writes


def test_lost_ack_does_not_retry_or_leak(fixture, caplog):
    fixture.target.failure = True
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert len(fixture.target.writes) == 1 and not fixture.script.results
    assert 'never-print-target-secret' not in caplog.text


def test_all_intents_checked_before_first_create(fixture):
    fixture.script.data['images'].append(WANTED | {'name': 'conflict'})
    fixture.target.rows = [ROW | {'name': 'conflict', 'sizeBytes': 1}]
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert not fixture.target.writes


def test_absent_policy_preserves_original_execution(fixture):
    fixture.script.data.pop('existing_entity_policy')
    fixture.script.run()
    assert fixture.script.legacy == ['execute', 'verify'] and not fixture.target.writes


@pytest.mark.parametrize('change', [
    {'sha256': ''}, {'sha256': 'z' * 64}, {'size_bytes': True}, {'size_bytes': 0},
    {'url': 'file:///etc/passwd'}, {'url': 'https://user:password@example.com/image'},
    {'url': 'https://example.com/image\n'}, {'cluster_name_list': []}, {'cluster_name_list': ['x', 'x']},
    {'image_type': 'OVA'}, {'name': ''}, {'unsupported': True},
])
def test_invalid_image_intent(fixture, change):
    fixture.script.data['images'] = [WANTED | change]
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert not fixture.target.writes


def configured(module):
    transport = SimpleNamespace(auth=SimpleNamespace(username='fixture', password='fixture-only'))
    session = SimpleNamespace(**{'_RestAPIUtil__IP_ADDRESS': INTENT['pc_ip'], '_RestAPIUtil__PORT': ':9440',
                                '_RestAPIUtil__SSL_ENABLED': True, '_RestAPIUtil__session': transport})
    return module.ImageClient(deepcopy(INTENT) | {'pc_session': session})


def test_transport_does_not_retry_or_expose_error():
    module = load('ztf_pc_image_guard'); client = configured(module); calls = []
    def opened(request, timeout):
        calls.append(request)
        raise urllib.error.HTTPError(request.full_url, 500, 'never-print-secret', {}, None)
    client.opener = SimpleNamespace(open=opened)
    with pytest.raises(module.ImageGuardError) as error:
        client.request('POST', module.ROOT, {})
    assert len(calls) == 1 and 'never-print-secret' not in str(error.value)
    assert calls[0].get_header('Ntnx-request-id')
    with pytest.raises(module.ImageGuardError):
        client.request('DELETE', module.ROOT)
    assert len(calls) == 1


@pytest.mark.parametrize('state', ['FAILED', 'UNKNOWN', None])
def test_failed_task_cannot_be_success(state):
    module = load('ztf_pc_image_guard'); client = configured(module); calls = []
    def request(method, path, body=None, **kwargs):
        calls.append(method)
        return {'data': {'$objectType': 'prism.v4.config.TaskReference', 'extId': IMAGE, 'status': state}}
    client.request = request
    with pytest.raises(module.ImageGuardError):
        client.create(WANTED, [CLUSTER], lambda message: None, sleep=lambda seconds: None)
    assert calls == ['POST', 'GET']


def test_task_success_requires_single_create():
    module = load('ztf_pc_image_guard'); client = configured(module); calls = []
    def request(method, path, body=None, **kwargs):
        calls.append((method, path, body))
        return {'data': {'$objectType': 'prism.v4.config.TaskReference', 'extId': IMAGE, 'status': 'SUCCEEDED'}}
    client.request = request
    client.create(WANTED, [CLUSTER], lambda message: None, sleep=lambda seconds: None)
    assert [call[0] for call in calls] == ['POST', 'GET']
    assert calls[0][2]['checksum'] == ROW['checksum']


@pytest.mark.parametrize('count, rows', [(1, []), (True, []), (0, [ROW]), (2, [ROW, ROW])])
def test_incomplete_or_repeated_inventory_is_blocked(count, rows):
    module = load('ztf_pc_image_guard'); client = configured(module)
    client.check_pc = lambda: None
    client.read = lambda path: {'data': rows, 'metadata': {'totalAvailableResults': count}}
    with pytest.raises(module.ImageGuardError):
        client.inventory()


@pytest.mark.parametrize('change', [
    {'expected_pc_uuid': None}, {'expected_pc_uuid': '../other'}, {'acknowledge_pc_wide': 1},
    {'acknowledge_pc_wide': False}, {'verify_tls': 'false'}, {'verify_tls': False},
    {'verify_tls': False, 'tls_bypass_reason': 'short'}, {'tls_bypass_reason': 'secret\nvalue'},
])
def test_scope_and_tls_validation_precedes_upload(fixture, change):
    fixture.script.data.update(change)
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert not fixture.target.writes


def test_explicit_tls_exception_is_retained():
    module = load('ztf_pc_image_guard')
    value = INTENT | {'verify_tls': False, 'tls_bypass_reason': 'Isolated deployment test'}
    original = deepcopy(value)
    assert module.image_intent(value) == [WANTED]
    assert value == original


@pytest.mark.parametrize('pc, count', [(IMAGE, 1), (PC, True), (PC, 2)])
def test_pc_identity_must_be_exact(pc, count):
    module = load('ztf_pc_image_guard'); client = configured(module)
    client.read = lambda path: {'data': [{'extId': pc}], 'metadata': {'totalAvailableResults': count}}
    with pytest.raises(module.ImageGuardError):
        client.check_pc()


def test_bounded_transport_rejects_oversize_response():
    module = load('ztf_pc_image_guard'); client = configured(module)
    class Response(io.BytesIO):
        status = 200
    client.opener = SimpleNamespace(open=lambda request, timeout: Response(b'x' * (module.MAX_BYTES + 1)))
    with pytest.raises(module.ImageGuardError):
        client.read('/api/prism/v4.0/config/domain-managers')


def test_backend_rejects_unpatched_image_runtime(tmp_path):
    import server, yaml
    helper = tmp_path / 'framework/helpers/existing_entities.py'
    helper.parent.mkdir(parents=True)
    helper.write_text('POLICY_VERSION = 1')
    config = tmp_path / 'intent.yml'; config.write_text(yaml.safe_dump(INTENT))
    with pytest.raises(ValueError, match='PC image runtime'):
        server._checked_ztf_main_arg(tmp_path, config, 'PcImageUpload')


def test_uncertain_import_absent_from_inventory_cannot_be_submitted_again(fixture):
    fixture.target.failure = True
    with pytest.raises(SystemExit):
        fixture.script.run()
    fixture.target.rows = []  # Async import not yet visible, or lost response.
    fixture.target.failure = False
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert len(fixture.target.writes) == 1


def test_previously_completed_image_is_not_recreated_if_deleted(fixture):
    fixture.script.run()
    fixture.target.rows = []
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert len(fixture.target.writes) == 1


def test_pending_import_reconciles_read_only_only_after_original_task_succeeds(fixture):
    journal = fixture.module.ImageJournal(PC)
    journal.begin(WANTED, [CLUSTER]); journal.task(WANTED, IMAGE)
    fixture.target.rows = [deepcopy(ROW)]
    fixture.target.task_status = lambda task_id: 'RUNNING'
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert not fixture.target.writes
    fixture.target.task_status = lambda task_id: 'SUCCEEDED'
    fixture.script.exceptions = []
    result = fixture.script.run()
    assert result['Existing_entity_check'][WANTED['name']] == 'ALREADY_CONFIGURED'
    assert not fixture.target.writes
    assert fixture.module.ImageJournal(PC).data['records'][journal.key(WANTED)]['state'] == 'verified'


def test_unreadable_journal_never_allows_upload(fixture):
    journal = fixture.module.ImageJournal(PC)
    journal.path.write_text('broken')
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert not fixture.target.writes


def test_journal_contains_no_source_or_credential_values(fixture):
    fixture.script.data['images'][0]['url'] += '?token=never-store-this-token'
    fixture.script.run()
    journal = fixture.module.ImageJournal(PC)
    text = journal.path.read_text()
    assert 'never-store-this-token' not in text and 'https:' not in text and WANTED['name'] not in text


def test_journal_failure_prevents_network_submission(fixture, monkeypatch):
    def failed(self):
        raise OSError('fixture disk full')
    monkeypatch.setattr(fixture.module.ImageJournal, 'save', failed)
    with pytest.raises(SystemExit):
        fixture.script.run()
    assert not fixture.target.writes


@pytest.mark.parametrize('version', [1, 2])
def test_backend_requires_durable_image_runtime_version(tmp_path, version):
    import server, yaml
    helpers = tmp_path / 'framework/helpers'; helpers.mkdir(parents=True)
    (helpers / 'existing_entities.py').write_text('POLICY_VERSION = 1')
    (helpers / 'pc_image_guard.py').write_text('IMAGE_POLICY_VERSION = ' + str(version))
    targets = [('pc/upload/pc_image_upload.py', 'pc_image_guard', 'CheckedPcImages'),
        ('pe/create/create_vm_pe.py', 'existing_entities', 'CheckedPeVms'),
        ('pe/create/create_pe_subnets.py', 'existing_entities', 'CheckedPeSubnets'),
        ('pe/create/create_container_pe.py', 'existing_entities', 'CheckedContainers'),
        ('pc/create/create_pc_vms.py', 'existing_entities', 'CheckedPcVms'),
        ('pc/create/create_pc_subnets.py', 'existing_entities', 'CheckedPcSubnets')]
    for path, helper, mixin in targets:
        file = tmp_path / 'framework/scripts/python' / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text('from framework.helpers.' + helper + ' import ' + mixin)
    config = tmp_path / 'fixture.yml'; config.write_text(yaml.safe_dump(INTENT))
    if version == 1:
        with pytest.raises(ValueError, match='PC image runtime'):
            server._checked_ztf_main_arg(tmp_path, config, 'PcImageUpload')
    else:
        before = config.read_bytes()
        assert server._checked_ztf_main_arg(tmp_path, config, 'PcImageUpload') == server._ztf_main_arg(tmp_path)
        assert config.read_bytes() == before
