"""Run from the patched pinned runtime with its Python. No live APIs are used."""
from copy import deepcopy
import json
from pathlib import Path
import sys
from urllib.parse import urlparse, parse_qs
from unittest.mock import patch

from framework.scripts.python.pe.create.create_vm_pe import CreateVmPe
from framework.scripts.python.pe.create.create_pe_subnets import CreateSubnetPe
from framework.scripts.python.pe.create.create_container_pe import CreateContainerPe
from framework.scripts.python.pc.create import create_pc_vms, create_pc_subnets
from framework.scripts.python.pe import configure_cluster
from framework.scripts.python.helpers.v3.vm import VM as NativeVm
from framework.scripts.python.helpers.v3.network import Network as NativeNetwork


class Session:
    def __deepcopy__(self, memo):
        return self

    def __init__(self):
        self.rows = {k: [] for k in ['vms', 'networks', 'containers', 'subnets', 'images']}
        self.rows['clusters'] = [{'metadata': {'uuid': 'cluster-1'}, 'status': {'name': 'fixture-cluster'}}]
        self.mutations = 0

    def get(self, uri, **kwargs):
        kind = urlparse(uri).path.rstrip('/').split('/')[-1]
        if kind == 'cluster':
            return {'uuid': 'cluster-1', 'name': 'fixture-cluster'}
        offset = int(parse_qs(urlparse(uri).query).get('offset', [0])[0])
        return {'entities': deepcopy(self.rows[kind][offset:offset+500]), 'metadata': {'total_entities': len(self.rows[kind])}}

    def post(self, uri, data=None, **kwargs):
        if uri.endswith('/list'):
            kind = uri.split('/')[-2]
            return {'entities': deepcopy(self.rows[kind][data.get('offset', 0):]), 'metadata': {'total_matches': len(self.rows[kind])}}
        kind = uri.rstrip('/').split('/')[-1]
        assert kind in ('vms', 'networks', 'containers'), uri
        self.mutations += 1
        self.rows[kind].append({**deepcopy(data), 'uuid': 'created-1', 'containerUuid': 'created-1'})
        return {'task_uuid': 'fixture-task', 'network_uuid': 'created-1', 'value': True}


class Monitor:
    def __init__(self, *args, **kwargs):
        pass

    def monitor(self):
        return {}, True


class PcVm(NativeVm):
    def batch_create_vm(self, payloads):
        for p in payloads:
            self.session.mutations += 1
            self.session.rows['vms'].append({'metadata': {'uuid': 'created-1'},
                'status': {**deepcopy(p['spec']), 'state': 'COMPLETE'}})
        return ['fixture-task']


class PcNetwork(NativeNetwork):
    def batch_create_network(self, payloads):
        for p in payloads:
            self.session.mutations += 1
            self.session.rows['subnets'].append({'metadata': {'uuid': 'created-1'},
                'status': {**deepcopy(p['spec']), 'state': 'COMPLETE'}})
        return ['fixture-task']


cases = [
    (CreateVmPe, 'vms', {'name': 'fixture-vm', 'memory_mb': 4096, 'num_vcpus': 2}),
    (CreateSubnetPe, 'networks', {'name': 'fixture-vlan', 'subnet_type': 'VLAN', 'vlan_id': 110}),
    (CreateContainerPe, 'containers', {'name': 'fixture-data', 'storage_pool_uuid': 'pool-1', 'replication_factor': 2}),
    (create_pc_vms.CreateVmsPc, 'vms', {'name': 'fixture-vm', 'memory_mb': 4096, 'num_vcpus': 2, 'hardware_clock_timezone': 'UTC'}),
    (create_pc_subnets.CreateSubnetsPc, 'networks', {'name': 'fixture-vlan', 'vlan_id': 110}),
]
if len(sys.argv) > 1:
    wizard = json.loads(Path(sys.argv[1]).read_text())
    assert wizard['existing_entity_policy'] == 'verify-or-create'
    desired = next(iter(wizard['clusters'].values()))['vms'][0]
    cases.append((create_pc_vms.CreateVmsPc, 'vms', desired))
with patch('framework.scripts.python.pe.create.create_vm_pe.TaskMonitor', Monitor), \
     patch.object(create_pc_vms, 'VM', PcVm), patch.object(create_pc_vms, 'PcTaskMonitor', Monitor), \
     patch.object(create_pc_subnets, 'Network', PcNetwork), patch.object(create_pc_subnets, 'TaskMonitor', Monitor):
    for cls, key, desired in cases:
        session = Session()
        if cls is create_pc_vms.CreateVmsPc:
            def referenced(name, uuid):
                return {'metadata': {'uuid': uuid}, 'status': {'name': name,
                        'cluster_reference': {'uuid': 'cluster-1'}, 'resources': {}}}
            session.rows['subnets'] = [referenced(desired['network'], 'net-1')] if desired.get('network') else []
            session.rows['images'] = [referenced(name, 'image-' + str(i)) for i, name in enumerate(desired.get('image_list', []))]
        details = {'pe_session': session, 'v4_api_util': object(),
                   'cluster_info': {'uuid': 'cluster-1', 'name': 'fixture-cluster'}, key: [deepcopy(desired)]}
        data = {'existing_entity_policy': 'verify-or-create', 'pc_session': session,
                'pc_version': 'pc.2024.3', 'pc_ip': '192.0.2.20', 'clusters': {'192.0.2.10': details}}
        for i in range(2):
            script = cls(data, parallel=False)
            result = script.run()
            assert session.mutations == 1, (cls.__name__, session.mutations)
            state = result['clusters']['192.0.2.10']['Existing_entity_check'][desired['name']]
            assert state == ('CREATED_AND_VERIFIED' if i == 0 else 'ALREADY_CONFIGURED'), state
        if cls is create_pc_vms.CreateVmsPc:
            resources = session.rows['vms'][0]['status']['resources']
            for observed in ('Europe/Berlin', None):
                resources['hardware_clock_timezone'] = observed
                if observed is None:
                    del resources['hardware_clock_timezone']
                try:
                    cls(data, parallel=False).run()
                except SystemExit as exc:
                    assert exc.code == 1
                else:
                    raise AssertionError('Timezone mismatch or missing evidence was accepted')
                assert session.mutations == 1
            resources['hardware_clock_timezone'] = 'UTC'
        changed = deepcopy(desired)
        changed['memory_mb' if key == 'vms' else 'vlan_id' if key == 'networks' else 'replication_factor'] = 3
        details[key] = [changed]
        try:
            cls(data, parallel=False).run()
        except SystemExit as exc:
            assert exc.code == 1
        else:
            raise AssertionError('Conflicting configuration was accepted')
        assert session.mutations == 1
        print(cls.__name__, 'create, verified skip and conflict stop passed', flush=True)
print('All five patched runtime classes passed; no network or cluster access', flush=True)

# Exercise the real composite workflow: checked creations must run sequentially,
# and a conflicting container must stop later stages rather than becoming success.
from contextlib import ExitStack


class OtherStage:
    calls = []

    def __init__(self, *args, **kwargs):
        pass

    def run(self):
        self.calls.append(True)
        return {}


with ExitStack() as stack:
    stack.enter_context(patch.object(configure_cluster, 'create_pe_objects', lambda *a, **k: None))
    for name in ('ChangeDefaultAdminPasswordPe', 'AcceptEulaPe', 'UpdatePulsePe', 'AddAdServerPe',
                 'OpenRepPort', 'AddNtpServersPe', 'AddNameServersPe', 'HaReservation',
                 'RebuildCapacityReservation', 'UpdateDsip', 'CreateRoleMappingPe'):
        stack.enter_context(patch.object(configure_cluster, name, OtherStage))
    session = Session()
    data = {'existing_entity_policy': 'verify-or-create', 'skip_pc_registration': True,
            'clusters': {'192.0.2.10': {'pe_session': session, 'v4_api_util': object(),
            'cluster_info': {'uuid': 'cluster-1', 'name': 'fixture-cluster'},
            'containers': [{'name': 'fixture-data', 'storage_pool_uuid': 'pool-1', 'replication_factor': 2}],
            'networks': [{'name': 'fixture-vlan', 'subnet_type': 'VLAN', 'vlan_id': 110}]}}}
    for _ in range(2):
        configure_cluster.ClusterConfig(data).run()
        assert session.mutations == 2
    OtherStage.calls.clear()
    session.rows['containers'][0]['replicationFactor'] = 3
    try:
        configure_cluster.ClusterConfig(data).run()
    except SystemExit as exc:
        assert exc.code == 1
    else:
        raise AssertionError('Composite workflow swallowed a checked-creation failure')
    assert len(OtherStage.calls) == 5  # Password + four stages before the container.
    assert session.mutations == 2
print('Configure Cluster checked sequencing and downstream stop passed', flush=True)
