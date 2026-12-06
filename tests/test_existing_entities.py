"""Safe-rerun contracts. All inventories, credentials and mutations are fixtures."""
from copy import deepcopy
import importlib.util
import logging
from pathlib import Path
import sys
from types import ModuleType, SimpleNamespace
from urllib.parse import urlparse, parse_qs

import pytest

ROOT = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / (name + '.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def pc_row(name='web', uuid='vm-1', cluster='cluster-1', **props):
    return {'metadata': {'uuid': uuid}, 'status': {'name': name, 'state': 'COMPLETE',
            'cluster_reference': {'uuid': cluster}, 'resources': props}}


class Session:
    def __init__(self):
        self.rows = {k: [] for k in ('vms', 'networks', 'containers', 'subnets', 'images')}
        self.rows['clusters'] = [pc_row('cluster', 'cluster-1')]
        self.calls = []
        self.failure = None
        self.identity = 'cluster-1'

    def get(self, uri, **kwargs):
        self.calls.append(('get', uri))
        if self.failure:
            raise RuntimeError('never-print-this-secret')
        path = urlparse(uri).path.rstrip('/')
        kind = path.split('/')[-1]
        if kind == 'cluster':
            return {'uuid': self.identity, 'name': 'cluster'}
        return self.page(kind, int(parse_qs(urlparse(uri).query).get('offset', [0])[0]))

    def post(self, uri, data, **kwargs):
        assert uri.endswith('/list'), 'Only read-only list requests are permitted in the guard'
        self.calls.append(('list', uri))
        if self.failure:
            raise RuntimeError('never-print-this-secret')
        return self.page(uri.split('/')[-2], data['offset'], pc=True)

    def page(self, kind, offset=0, pc=False):
        rows = self.rows[kind]
        return {'entities': deepcopy(rows[offset:offset+500]),
                'metadata': {'total_matches' if pc else 'total_entities': len(rows)}}


@pytest.fixture
def fixture(monkeypatch):
    m = load('ztf_existing_entities')
    postconfig = load('ztf_pe_postconfig')
    monkeypatch.setitem(sys.modules, 'framework.helpers.pe_postconfig', postconfig)
    session = Session()
    creates = []

    class Base:
        def __init__(self, desired, *, pc=False, targets=None):
            details = {'pe_session': session, 'cluster_info': {'name': 'cluster', 'uuid': 'cluster-1'}, self.config_key: desired}
            self.pe_clusters = targets or {'192.0.2.10': details}
            self.data = {'existing_entity_policy': m.POLICY, 'clusters': self.pe_clusters, 'pc_session': session}
            self.logger = logging.getLogger('existing-entities-test')
            self.exceptions = []
            self.results = {}
            self.no_readback = False
            self.execution_failure = False

        def run(self, **kwargs):
            self.execute(**kwargs)
            self.verify(**kwargs)
            return self.results

        def execute(self, **kwargs):
            for details in self.pe_clusters.values():
                for item in details[self.config_key]:
                    creates.append(deepcopy(item))
                    if self.execution_failure:
                        self.exceptions.append('Mutation result uncertain')
                    if self.no_readback:
                        continue
                    if self.pc:
                        props = {'num_sockets': item.get('num_vcpus', 1), 'memory_size_mib': item.get('memory_mb', 1024)} if self.kind == 'vms' else {'vlan_id': item['vlan_id']}
                        if 'hardware_clock_timezone' in item:
                            props['hardware_clock_timezone'] = item['hardware_clock_timezone']
                        session.rows[self.kind].append(pc_row(item['name'], 'created-'+item['name'], **props))
                    else:
                        row = {**item, 'uuid': 'created-'+item['name']}
                        session.rows[self.kind].append(row)

        def verify(self, **kwargs):
            self.results['legacy'] = True

    classes = {}
    for key in ('CheckedPeVms', 'CheckedPcVms', 'CheckedPeSubnets', 'CheckedPcSubnets', 'CheckedContainers'):
        classes[key] = type(key, (getattr(m, key), Base), {})
    return SimpleNamespace(module=m, session=session, creates=creates, classes=classes)


@pytest.mark.parametrize('which', ['CheckedPeVms', 'CheckedPcVms', 'CheckedPeSubnets', 'CheckedPcSubnets', 'CheckedContainers'])
def test_absent_create_and_exact_rerun_does_not_create_twice(fixture, which):
    desired = {'name': 'web'}
    if 'Subnets' in which:
        desired['vlan_id'] = 100
    elif 'Vms' in which:
        desired['memory_mb'] = 4096
    else:
        desired['compression_enabled'] = True
    cls = fixture.classes[which]
    if which == 'CheckedContainers':
        # Container readback uses API camelCase, not the creation input shape.
        desired = {'name': 'web'}
    first = cls([desired]); first.run()
    second = cls([desired]); second.run()
    assert len(fixture.creates) == 1
    assert second.results['clusters']['192.0.2.10']['Existing_entity_check']['web'] == 'ALREADY_CONFIGURED'


@pytest.mark.parametrize('which', ['CheckedPeVms', 'CheckedPcVms', 'CheckedPeSubnets', 'CheckedPcSubnets', 'CheckedContainers'])
def test_ambiguous_names_stop_without_mutation(fixture, which):
    script = fixture.classes[which]([{'name': 'web'}])
    fixture.session.rows[script.kind] = [pc_row(uuid='a'), pc_row(uuid='b')] if script.pc else [{'name': 'web', 'uuid': 'a'}, {'name': 'web', 'uuid': 'b'}]
    with pytest.raises(SystemExit):
        script.run()
    assert fixture.creates == []


@pytest.mark.parametrize('row', [
    {'name': 'web', 'uuid': 'one', 'memory_mb': 1024},
    {'name': 'web', 'uuid': 'one'},
    {'name': 'web', 'uuid': 'one', 'memory_mb': True},
])
def test_difference_or_missing_evidence_stops_entire_batch(fixture, row, caplog):
    fixture.session.rows['vms'] = [row]
    script = fixture.classes['CheckedPeVms']([{'name': 'absent'}, {'name': 'web', 'memory_mb': 4096}])
    with pytest.raises(SystemExit):
        script.run()
    assert fixture.creates == []
    assert 'memory_mb' in caplog.text


def test_subnet_vlan_collision_with_another_name_is_not_a_skip_or_create(fixture):
    fixture.session.rows['networks'] = [{'name': 'different', 'uuid': 'net', 'vlan_id': 100}]
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPeSubnets']([{'name': 'web', 'vlan_id': 100}]).run()
    assert fixture.creates == []


def test_pc_matching_is_cluster_scoped(fixture):
    fixture.session.rows['vms'] = [pc_row(cluster='different-cluster', memory_size_mib=1)]
    fixture.classes['CheckedPcVms']([{'name': 'web', 'memory_mb': 4096}]).run()
    assert len(fixture.creates) == 1


def test_pc_unscoped_inventory_cannot_mean_absent(fixture):
    row = pc_row(); row['status'].pop('cluster_reference')
    fixture.session.rows['vms'] = [row]
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPcVms']([{'name': 'web'}]).run()
    assert fixture.creates == []


@pytest.mark.parametrize('pc', [False, True])
def test_cluster_identity_mismatch_stops(fixture, pc):
    if pc:
        fixture.session.rows['clusters'][0]['metadata']['uuid'] = 'another'
    else:
        fixture.session.identity = 'another'
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPcVms' if pc else 'CheckedPeVms']([{'name': 'web'}]).run()
    assert fixture.creates == []


@pytest.mark.parametrize('property', ['guest_customization', 'boot_disk', 'vm_disks'])
def test_unreadable_existing_creation_inputs_cannot_be_called_a_match(fixture, property, caplog):
    fixture.session.rows['vms'] = [{'name': 'web', 'uuid': 'vm'}]
    desired = {'name': 'web', property: [] if property == 'vm_disks' else {'secret': 'never-print-this-secret'}}
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPeVms']([desired]).run()
    assert fixture.creates == []
    assert 'never-print-this-secret' not in caplog.text


@pytest.mark.parametrize('mode', ['overwrite', False, None, {}])
def test_policy_is_explicit_and_never_accepts_override(fixture, mode):
    script = fixture.classes['CheckedPeVms']([{'name': 'web'}]); script.data['existing_entity_policy'] = mode
    with pytest.raises(SystemExit):
        script.run()
    assert fixture.creates == [] and fixture.session.calls == []


def test_no_policy_keeps_legacy_execution(fixture):
    script = fixture.classes['CheckedPeVms']([{'name': 'web'}]); script.data.pop('existing_entity_policy')
    script.run()
    assert len(fixture.creates) == 1 and fixture.session.calls == [] and script.results['legacy']


def test_pc_wizard_utc_intent_creates_once_then_verifies_existing_vm(fixture):
    desired = [{'name': 'web', 'memory_mb': 4096, 'hardware_clock_timezone': 'UTC'}]
    cls = fixture.classes['CheckedPcVms']
    for outcome in ('CREATED_AND_VERIFIED', 'ALREADY_CONFIGURED'):
        script = cls(deepcopy(desired))
        script.run()
        assert script.results['clusters']['192.0.2.10']['Existing_entity_check']['web'] == outcome
    assert len(fixture.creates) == 1


@pytest.mark.parametrize('observed', ['Europe/Berlin', None, False])
def test_pc_timezone_mismatch_or_missing_readback_stops_without_writes(fixture, observed):
    row = pc_row(memory_size_mib=4096, hardware_clock_timezone=observed)
    if observed is None:
        del row['status']['resources']['hardware_clock_timezone']
    fixture.session.rows['vms'] = [row]
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPcVms']([{'name': 'web', 'hardware_clock_timezone': 'UTC'}]).run()
    assert fixture.creates == []


@pytest.mark.parametrize('value', ['Europe/Berlin', 'utc', '', None, False, [], {'secret': 'never-print-this-secret'}])
def test_unsupported_pc_timezone_stops_before_creation(fixture, value, caplog):
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPcVms']([{'name': 'web', 'hardware_clock_timezone': value}]).run()
    assert fixture.creates == []
    assert 'never-print-this-secret' not in caplog.text


@pytest.mark.parametrize('desired', [[{'name': 'same'}, {'name': 'same'}], [{'name': 'web', 'typo': 1}], [{'name': 'web', 'memory_mb': True}], [{'name': 'web\nsecret'}]])
def test_invalid_intent_stops_before_writes(fixture, desired):
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPeVms'](desired).run()
    assert fixture.creates == []


def test_failed_inventory_is_redacted_and_never_treated_as_empty(fixture, caplog):
    fixture.session.failure = True
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPeVms']([{'name': 'web'}]).run()
    assert fixture.creates == [] and 'never-print-this-secret' not in caplog.text


@pytest.mark.parametrize('failure', ['missing-readback', 'uncertain-task'])
def test_creation_failure_stops_downstream_without_resubmit(fixture, failure):
    script = fixture.classes['CheckedPeVms']([{'name': 'web'}])
    script.no_readback = failure == 'missing-readback'; script.execution_failure = failure == 'uncertain-task'
    downstream = []
    with pytest.raises(SystemExit):
        script.run()
        downstream.append('must not execute')
    assert len(fixture.creates) == 1 and downstream == []


@pytest.mark.parametrize('bad', [{'entities': []}, {'entities': [], 'metadata': {'total_entities': 1}}, {'entities': [], 'metadata': {'total_entities': True}}])
def test_inventory_must_prove_completeness(fixture, monkeypatch, bad):
    monkeypatch.setattr(fixture.session, 'get', lambda *a, **k: bad)
    with pytest.raises(fixture.module.ExistingEntityError):
        fixture.module.inventory(fixture.session, 'vms')


def test_complete_pagination_and_repeated_pages(fixture, monkeypatch):
    fixture.session.rows['vms'] = [{'name': str(i), 'uuid': str(i)} for i in range(501)]
    assert len(fixture.module.inventory(fixture.session, 'vms')) == 501
    original = fixture.session.get
    monkeypatch.setattr(fixture.session, 'get', lambda uri, **kw: original(uri.split('?')[0], **kw))
    with pytest.raises(fixture.module.ExistingEntityError):
        fixture.module.inventory(fixture.session, 'vms')


def test_same_cluster_aliases_cannot_create_duplicate_names(fixture):
    details = {'pe_session': fixture.session, 'cluster_info': {'uuid': 'cluster-1'}, 'vms': [{'name': 'web'}]}
    script = fixture.classes['CheckedPeVms']([], targets={'192.0.2.1': details, '192.0.2.2': details})
    with pytest.raises(SystemExit):
        script.run()
    assert fixture.creates == []


def test_all_targets_are_preflighted_before_any_create(fixture):
    other = Session()
    other.identity = 'cluster-2'
    other.rows['vms'] = [{'name': 'web', 'uuid': 'second-vm', 'memory_mb': 512}]
    script = fixture.classes['CheckedPeVms']([], targets={
        '192.0.2.10': {'pe_session': fixture.session, 'vms': [{'name': 'new'}]},
        '192.0.2.11': {'pe_session': other, 'vms': [{'name': 'web', 'memory_mb': 4096}]},
    })
    with pytest.raises(SystemExit):
        script.run()
    assert fixture.creates == []


def test_pc_image_and_network_intent_requires_current_references(fixture):
    fixture.session.rows['images'] = [pc_row('linux-image', 'image-1')]
    fixture.session.rows['subnets'] = [pc_row('vlan110', 'net-1')]
    vm = pc_row(memory_size_mib=4096, nic_list=[{'subnet_reference': {'uuid': 'net-1'}}],
                disk_list=[{'device_properties': {'device_type': 'DISK'}, 'data_source_reference': {'uuid': 'image-1'}}])
    fixture.session.rows['vms'] = [vm]
    desired = [{'name': 'web', 'memory_mb': 4096, 'network': 'vlan110', 'image_list': ['linux-image']}]
    fixture.classes['CheckedPcVms'](desired).run()
    vm['status']['resources']['disk_list'][0]['data_source_reference']['uuid'] = 'another-image'
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPcVms'](desired).run()
    assert fixture.creates == []


def test_pe_vlan_dhcp_normalization_and_missing_evidence(fixture):
    desired = {'name': 'web', 'subnet_type': 'VLAN', 'vlan_id': 110,
               'ip_config': {'network_ip': '192.0.2.0', 'network_prefix': 24,
                             'dhcp_options': {'domain_name_server_list': ['192.0.2.53']}}}
    fixture.session.rows['networks'] = [{'uuid': 'network-1', 'name': 'web', 'vlan_id': 110,
        'ip_config': {'network_address': '192.0.2.0', 'prefix_length': 24,
                      'dhcp_options': {'domain_name_servers': '192.0.2.53'}}}]
    fixture.classes['CheckedPeSubnets']([desired]).run()
    fixture.session.rows['networks'][0]['ip_config'].pop('dhcp_options')
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPeSubnets']([desired]).run()
    assert fixture.creates == []


def test_inventory_read_disables_cached_client(fixture):
    from contextlib import contextmanager
    active = []

    @contextmanager
    def disabled():
        active.append(True)
        try:
            yield
        finally:
            active.pop()

    class CachedSession:
        _RestAPIUtil__session = SimpleNamespace(cache_disabled=disabled)

        def get(self, uri, **kwargs):
            assert active and kwargs['timeout'] == (5, 30)
            return {'entities': [], 'metadata': {'total_entities': 0}}

    assert fixture.module.inventory(CachedSession(), 'vms') == []
    assert active == []


def test_cross_process_lock_stops_overlapping_checked_run(fixture):
    import os
    import subprocess
    code = ('import runpy; m=runpy.run_path(' + repr(str(ROOT / 'scripts/ztf_existing_entities.py')) + '); '
            'lock=m["creation_lock"](); lock.__enter__()')
    with fixture.module.creation_lock():
        result = subprocess.run([sys.executable, '-c', code], capture_output=True, text=True, env=os.environ.copy())
    assert result.returncode != 0 and 'Another checked creation' in result.stderr


def test_replaced_identity_after_matching_readback_stops(fixture, monkeypatch):
    fixture.session.rows['vms'] = [{'name': 'web', 'uuid': 'first', 'memory_mb': 4096}]
    original = fixture.session.get
    reads = []

    def changing(uri, **kwargs):
        if '/vms/' in uri:
            reads.append(uri)
            if len(reads) == 2:
                fixture.session.rows['vms'][0]['uuid'] = 'replacement'
        return original(uri, **kwargs)

    monkeypatch.setattr(fixture.session, 'get', changing)
    with pytest.raises(SystemExit):
        fixture.classes['CheckedPeVms']([{'name': 'web', 'memory_mb': 4096}]).run()
    assert fixture.creates == []


def test_api_launch_guard_refuses_unpatched_runtime_and_unknown_actions(tmp_path):
    import server
    config = tmp_path / 'intent.yml'; config.write_text('existing_entity_policy: verify-or-create\n')
    with pytest.raises(ValueError, match='updated patched'):
        server._checked_ztf_main_arg(tmp_path, config, 'CreateVmPe')
    with pytest.raises(ValueError, match='not supported'):
        server._checked_ztf_main_arg(tmp_path, config, 'calm-vm-workloads')
    helper = tmp_path / 'framework/helpers/existing_entities.py'; helper.parent.mkdir(parents=True); helper.write_text('POLICY_VERSION = 1\n')
    with pytest.raises(ValueError, match='all supported'):
        server._checked_ztf_main_arg(tmp_path, config, 'CreateVmPe')
    for path, mixin in [('pe/create/create_vm_pe.py', 'CheckedPeVms'), ('pe/create/create_pe_subnets.py', 'CheckedPeSubnets'),
                        ('pe/create/create_container_pe.py', 'CheckedContainers'), ('pc/create/create_pc_vms.py', 'CheckedPcVms'),
                        ('pc/create/create_pc_subnets.py', 'CheckedPcSubnets')]:
        file = tmp_path / 'framework/scripts/python' / path; file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text('from framework.helpers.existing_entities import ' + mixin)
    assert server._checked_ztf_main_arg(tmp_path, config, 'CreateVmPe') == server._ztf_main_arg(tmp_path)
    assert server._checked_ztf_main_arg(tmp_path, config, 'CreateVmPe,CreateContainerPe') == server._ztf_main_arg(tmp_path)
    with pytest.raises(ValueError, match='not supported'):
        server._checked_ztf_main_arg(tmp_path, config, 'CreateVmPe,DeleteVmPe')
    with pytest.raises(ValueError, match='sequencing'):
        server._checked_ztf_main_arg(tmp_path, config, 'config-cluster')


def test_patcher_preserves_original_pc_methods_and_reapplies(tmp_path, monkeypatch):
    patcher = load('patch_ztf_runtime'); monkeypatch.setattr(patcher, 'RUNTIME_ROOT', tmp_path)
    monkeypatch.setattr(patcher, 'patch_checked_pc_workflows', lambda: None)  # Additional adapters have their own patcher contract test.
    (tmp_path / 'framework/helpers').mkdir(parents=True)
    targets = [('pe/create/create_vm_pe.py', 'CreateVmPe', 'ClusterScript'),
               ('pe/create/create_pe_subnets.py', 'CreateSubnetPe', 'ClusterScript'),
               ('pe/create/create_container_pe.py', 'CreateContainerPe', 'VerifiedContainers, ClusterScript'),
               ('pc/create/create_pc_vms.py', 'CreateVmsPc', 'PcScript'),
               ('pc/create/create_pc_subnets.py', 'CreateSubnetsPc', 'Script'),
               ('pc/create/create_pc_categories.py', 'CreateCategoryPc', 'PcScript'),
               ('pc/upload/pc_image_upload.py', 'PcImageUpload', 'Script')]
    for path, name, bases in targets:
        file = tmp_path / 'framework/scripts/python' / path; file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(f'class {name}({bases}):\n    def execute(self, **kwargs):\n        return "preserved"\n    def verify(self, **kwargs):\n        return True\n')
    workflow = tmp_path / 'framework/scripts/python/pe/configure_cluster.py'
    workflow.write_text('main_cluster_batch_scripts = BatchScript(parallel=True)\n')
    patcher.patch_existing_entity_checks()
    first = [(tmp_path / 'framework/scripts/python' / p).read_text() for p, _, _ in targets]
    patcher.patch_existing_entity_checks()
    assert first == [(tmp_path / 'framework/scripts/python' / p).read_text() for p, _, _ in targets]
    assert all('_existing_entities_original_execute' in s and 'return "preserved"' in s for s in first)
    assert 'BatchScript(parallel="existing_entity_policy" not in self.data)' in workflow.read_text()
