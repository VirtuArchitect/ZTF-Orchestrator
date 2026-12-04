"""Opt-in, conservative rerun checks for the pinned ZTF 1.x creation scripts.

No update/delete API is used here. Inventory failures never mean "absent".
Installed as framework.helpers.existing_entities by patch_ztf_runtime.py.
"""
from contextlib import contextmanager, nullcontext
from copy import deepcopy
import os
from pathlib import Path
import tempfile

POLICY_VERSION = 1
POLICY = 'verify-or-create'
PAGE_SIZE = 500
MAX_ENTITIES = 50000


def _read(session, method, uri, **kwargs):
    client = getattr(session, '_RestAPIUtil__session', None)
    disabled = getattr(client, 'cache_disabled', None)
    with disabled() if callable(disabled) else nullcontext():
        return getattr(session, method)(uri, timeout=(5, 30), headers={'Cache-Control': 'no-cache'}, **kwargs)


class ExistingEntityError(ValueError):
    """Only fixed, non-secret messages may be exposed to the job log."""


def fail(message):
    raise ExistingEntityError(message)


def name_of(row, pc=False):
    if not isinstance(row, dict):
        fail('Malformed entity inventory')
    value = row.get('status', {}).get('name') if pc else row.get('name')
    if not isinstance(value, str) or not value.strip() or any(ord(c) < 32 for c in value):
        fail('Missing or invalid entity name')
    return value


def uuid_of(row, pc=False):
    value = row.get('metadata', {}).get('uuid') if pc else row.get('uuid', row.get('containerUuid'))
    if not isinstance(value, str) or not value.strip():
        fail('Missing authoritative entity identity')
    return value


def inventory(session, kind, pc=False):
    """Read every page, rejecting changing totals, repeated IDs and truncation."""
    rows, seen, total = [], set(), None
    while True:
        offset = len(rows)
        if pc:
            response = _read(session, 'post', 'api/nutanix/v3/' + kind + '/list',
                                    data={'kind': {'vms': 'vm', 'subnets': 'subnet',
                                                   'clusters': 'cluster', 'images': 'image'}[kind],
                                          'offset': offset, 'length': PAGE_SIZE})
        else:
            version = 'v1' if kind == 'containers' else 'v2.0'
            uri = f'api/nutanix/{version}/{kind}/?offset={offset}&length={PAGE_SIZE}'
            if kind == 'vms':
                uri += '&include_vm_disk_config=true&include_vm_nic_config=true'
            response = _read(session, 'get', uri)
        if not isinstance(response, dict) or not isinstance(response.get('entities'), list):
            fail('Entity inventory is unavailable or malformed')
        metadata = response.get('metadata')
        if not isinstance(metadata, dict):
            fail('Entity inventory completeness cannot be verified')
        count = metadata.get('total_matches') if pc else metadata.get('total_entities', metadata.get('totalEntities'))
        if type(count) is not int or count < 0 or count > MAX_ENTITIES or total is not None and count != total:
            fail('Entity inventory completeness cannot be verified')
        total = count
        page = response['entities']
        if len(page) > PAGE_SIZE or len(rows) + len(page) > total or not page and len(rows) != total:
            fail('Entity inventory is incomplete')
        for row in page:
            identity = uuid_of(row, pc)
            name_of(row, pc)
            if identity in seen:
                fail('Entity inventory contains repeated identities')
            seen.add(identity)
        rows.extend(page)
        if len(rows) == total:
            return rows


def same(wanted, actual):
    """Compare only managed dictionary properties; explicit lists remain exact."""
    if isinstance(wanted, dict):
        return isinstance(actual, dict) and all(k in actual and same(v, actual[k]) for k, v in wanted.items())
    if isinstance(wanted, list):
        return isinstance(actual, list) and len(wanted) == len(actual) and all(same(a, b) for a, b in zip(wanted, actual))
    if type(wanted) is int:
        return type(actual) is int and wanted == actual
    return type(wanted) is type(actual) and wanted == actual


def _named(rows, name, pc=False):
    matches = [r for r in rows if name_of(r, pc) == name]
    if len(matches) != 1:
        fail('Referenced object is missing or ambiguous')
    return matches[0]


def _validate_request(items, allowed):
    if not isinstance(items, list):
        fail('Creation intent must be a list')
    names = []
    for item in items:
        name = name_of(item)
        if set(item) - allowed:
            fail('Unsupported requested property for existing-entity checks')
        # The pinned PC payload builder uses UTC. Never silently accept a
        # different timezone that it would ignore when creating a VM.
        if 'hardware_clock_timezone' in item and item['hardware_clock_timezone'] != 'UTC':
            fail('Checked PC VM creation supports hardware_clock_timezone: UTC only')
        for key in ('memory_mb', 'num_vcpus', 'num_vcpus_per_socket', 'num_cores_per_vcpu'):
            if key in item and (type(item[key]) is not int or item[key] <= 0):
                fail('VM sizing must use positive integers')
        if 'vlan_id' in item and (type(item['vlan_id']) is not int or not 0 <= item['vlan_id'] <= 4094):
            fail('VLAN must be an integer from 0 to 4094')
        for key in ('image_list', 'vm_nics', 'ip_endpoint_list', 'vm_disks'):
            if key in item and not isinstance(item[key], list):
                fail('Invalid requested list property')
        names.append(name)
    if len(names) != len(set(names)):
        fail('Duplicate names in creation intent')


VM_PE_FIELDS = {'name', 'description', 'memory_mb', 'num_vcpus', 'num_cores_per_vcpu',
                'hypervisor_type', 'machine_type', 'timezone', 'boot_type', 'agent_vm',
                'vm_nics', 'boot_disk', 'vm_disks', 'guest_customization'}
VM_PC_FIELDS = {'name', 'include_cdrom', 'num_vcpus', 'num_vcpus_per_socket', 'memory_mb',
                'power_state', 'image_list', 'network', 'boot_type',
                'hardware_virtualization_enabled', 'hardware_clock_timezone', 'ip_endpoint_list', 'guest_customization'}
NETWORK_FIELDS = {'name', 'vlan_id', 'ip_config', 'virtual_switch', 'subnet_type', 'is_external', 'enable_nat'}


def expectations(session, kind, item, pc=False, fresh=False):
    """Return readable managed properties. Creation-only inputs never prove a rerun match."""
    if kind == 'containers':
        from framework.helpers.pe_postconfig import container_expectations
        return container_expectations(item)
    opaque = {'guest_customization'} if pc else {'guest_customization', 'boot_disk', 'vm_disks'}
    if kind in ('networks', 'subnets'):
        opaque = {'virtual_switch'}
    if not fresh and opaque.intersection(item):
        fail('Requested creation-only properties cannot be verified on an existing object: '
             + ', '.join(sorted(opaque.intersection(item)))
             + '. Reconcile manually; do not remove intent to force a skip or replay creation.')
    expected = {}
    if kind == 'vms':
        if pc:
            for source, target in [('num_vcpus', 'num_sockets'), ('num_vcpus_per_socket', 'num_vcpus_per_socket'),
                                   ('memory_mb', 'memory_size_mib'), ('power_state', 'power_state'),
                                   ('hardware_clock_timezone', 'hardware_clock_timezone'),
                                   ('hardware_virtualization_enabled', 'hardware_virtualization_enabled')]:
                if source in item:
                    expected[target] = item[source]
            if 'boot_type' in item:
                expected['boot_config'] = {'boot_type': item['boot_type']}
            if 'network' in item:
                # The caller supplies only the target cluster's subnet rows.
                subnet = _named(session['subnets'], item['network'], True)
                nic = {'subnet_reference': {'uuid': uuid_of(subnet, True)}}
                if 'ip_endpoint_list' in item:
                    nic['ip_endpoint_list'] = item['ip_endpoint_list']
                expected['nic_list'] = [nic]
            elif 'ip_endpoint_list' in item:
                fail('Requested VM addresses require an explicit network')
            if 'image_list' in item or 'include_cdrom' in item:
                disks = []
                if item.get('include_cdrom'):
                    disks.append({'device_properties': {'device_type': 'CDROM'}})
                for image in item.get('image_list', []):
                    row = _named(session['images'], image, True)
                    disks.append({'device_properties': {'device_type': 'DISK'},
                                  'data_source_reference': {'uuid': uuid_of(row, True)}})
                expected['disk_list'] = disks
        else:
            for key in ('description', 'memory_mb', 'num_vcpus', 'num_cores_per_vcpu', 'hypervisor_type', 'machine_type', 'timezone'):
                if key in item:
                    expected[key] = item[key]
            if 'boot_type' in item:
                expected['boot'] = {'boot_type': item['boot_type']}
            if 'agent_vm' in item:
                expected['vm_features'] = {'agent_vm': item['agent_vm']}
            if 'vm_nics' in item:
                nics = []
                for nic in item['vm_nics']:
                    if not isinstance(nic, dict) or set(nic) - {'network', 'static_ip', 'ip_endpoint_list'}:
                        fail('Unsupported VM network intent')
                    network = _named(session['networks'], nic['network'])
                    value = {'network_uuid': uuid_of(network)}
                    if 'static_ip' in nic:
                        value['requested_ip_address'] = nic['static_ip']
                    if 'ip_endpoint_list' in nic:
                        value['ip_endpoint_list'] = nic['ip_endpoint_list']
                    nics.append(value)
                expected['vm_nics'] = nics
    else:
        if 'vlan_id' not in item:
            fail('Checked VLAN subnet creation requires an explicit VLAN ID')
        if pc and item.get('subnet_type', 'VLAN') != 'VLAN':
            fail('Existing-entity checks currently support cluster-scoped VLAN subnets only')
        if not pc and (set(item) - {'name', 'vlan_id', 'ip_config', 'virtual_switch', 'subnet_type'} or item.get('subnet_type', 'VLAN') != 'VLAN'):
            fail('Unsupported PE subnet property')
        for key in ('vlan_id', 'subnet_type', 'is_external', 'enable_nat'):
            if key in item and (pc or key != 'subnet_type'):
                expected[key] = item[key]
        if 'ip_config' in item:
            ip = deepcopy(item['ip_config'])
            allowed = {'network_ip', 'network_prefix', 'default_gateway_ip', 'dhcp_options', 'pool_list'}
            if not isinstance(ip, dict) or set(ip) - allowed:
                fail('Unsupported subnet IP configuration')
            mapping = {'network_ip': 'subnet_ip' if pc else 'network_address', 'network_prefix': 'prefix_length',
                       'default_gateway_ip': 'default_gateway_ip' if pc else 'default_gateway',
                       'pool_list': 'pool_list' if pc else 'pool', 'dhcp_options': 'dhcp_options'}
            expected['ip_config'] = {mapping[k]: v for k, v in ip.items()}
            if not pc:
                dhcp = expected['ip_config'].get('dhcp_options', {})
                for source, target in [('domain_name_server_list', 'domain_name_servers'), ('domain_search_list', 'domain_search')]:
                    if source in dhcp:
                        if not isinstance(dhcp[source], list) or not all(isinstance(s, str) for s in dhcp[source]):
                            fail('Unsupported subnet DHCP options')
                        dhcp[target] = ','.join(dhcp.pop(source))
    return expected


def _properties_match(expected, row, kind, pc):
    if pc:
        status = row.get('status', {})
        if status.get('state') not in (None, 'COMPLETE'):
            fail('Existing object has an unfinished operation; reconcile before retrying')
        actual = status.get('resources')
    else:
        actual = row
    if not isinstance(actual, dict):
        fail('Current object properties cannot be verified')
    mismatches = []
    for field, value in expected.items():
        if kind == 'containers':
            wanted, normalize = value
            try:
                ok = field in actual and normalize(actual[field]) == wanted
            except (TypeError, ValueError):
                ok = False
        else:
            ok = field in actual and same(value, actual[field])
        if not ok:
            mismatches.append(field)
    if mismatches:
        fail('Existing object differs or lacks evidence in fields: ' + ', '.join(sorted(mismatches)))


@contextmanager
def creation_lock():
    """Serialize opted-in creations from this appliance, across worker processes."""
    root = Path(os.environ.get('ZTF_DATA_DIR', Path(tempfile.gettempdir()) / 'ztf-existing-entities'))
    root.mkdir(parents=True, exist_ok=True)
    with (root / '.existing-entities.lock').open('a+b') as handle:
        handle.seek(0, 2)
        if handle.tell() == 0:
            handle.write(b'0'); handle.flush()
        handle.seek(0)
        try:
            if os.name == 'nt':
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            fail('Another checked creation is running; reconcile or wait before retrying')
        try:
            yield
        finally:
            handle.seek(0)
            if os.name == 'nt':
                msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                fcntl.flock(handle.fileno(), fcntl.LOCK_UN)


class CheckedCreates:
    pc = False
    kind = ''
    config_key = ''
    result_key = ''

    def _original_execute(self, **kwargs):
        original = getattr(self, '_existing_entities_original_execute', None)
        return original(**kwargs) if original else super().execute(**kwargs)

    def _original_verify(self, **kwargs):
        original = getattr(self, '_existing_entities_original_verify', None)
        return original(**kwargs) if original else super().verify(**kwargs)

    def run(self, **kwargs):
        policy = self.data.get('existing_entity_policy')
        if 'existing_entity_policy' not in self.data:
            return super().run(**kwargs)
        if policy != POLICY:
            self.logger.error('Unsupported existing-entity policy; no creation submitted')
            raise SystemExit(1)
        self._checked = True
        self._check_failed = False
        try:
            with creation_lock():
                result = super().run(**kwargs)
                if self._check_failed or self.exceptions:
                    raise ExistingEntityError('Creation or verification did not complete; reconcile before retrying')
                return result
        except Exception as exc:
            message = str(exc) if isinstance(exc, ExistingEntityError) else 'Existing-entity check unavailable; no automatic retry'
            self.logger.error(message)
            raise SystemExit(1) from None

    def _plan(self, verifying=False):
        plans = []
        pc_session = self.data.get('pc_session') if self.pc else None
        pc_rows = inventory(pc_session, self.kind, True) if self.pc else None
        clusters = inventory(pc_session, 'clusters', True) if self.pc else None
        requested = set()
        for target, details in self.pe_clusters.items():
            desired = details.get(self.config_key, [])
            allowed = VM_PC_FIELDS if self.pc and self.kind == 'vms' else VM_PE_FIELDS if self.kind == 'vms' else NETWORK_FIELDS
            if self.kind == 'containers':
                from framework.helpers.pe_postconfig import CONTAINER_FIELDS
                allowed = {'name', *CONTAINER_FIELDS}
            _validate_request(desired, allowed)
            if not desired:
                continue
            session = pc_session if self.pc else details['pe_session']
            info = details.get('cluster_info', {})
            if self.pc:
                cluster = _named(clusters, info.get('name'), True)
                cluster_uuid = uuid_of(cluster, True)
                if info.get('uuid') and info['uuid'] != cluster_uuid:
                    fail('Cluster identity differs from the reviewed target')
                for row in pc_rows:
                    status = row.get('status', {})
                    if not status.get('cluster_reference', {}).get('uuid') and not (
                        self.kind == 'subnets' and status.get('resources', {}).get('subnet_type') == 'OVERLAY'
                    ):
                        fail('Entity cluster scope cannot be verified')
                rows = [r for r in pc_rows if r.get('status', {}).get('cluster_reference', {}).get('uuid') == cluster_uuid]
            else:
                cluster = _read(session, 'get', 'api/nutanix/v2.0/cluster')
                cluster_uuid = uuid_of(cluster)
                if info.get('uuid') and info['uuid'] != cluster_uuid:
                    fail('Cluster identity differs from the reviewed target')
                rows = inventory(session, self.kind)
            if verifying and cluster_uuid != self._target_ids[target]:
                fail('Cluster identity changed during creation')
            context = {}
            if self.kind == 'vms':
                if self.pc:
                    context['subnets'] = [r for r in inventory(session, 'subnets', True)
                                          if r.get('status', {}).get('cluster_reference', {}).get('uuid') == cluster_uuid]
                    context['images'] = inventory(session, 'images', True)
                elif any('vm_nics' in i for i in desired):
                    context['networks'] = inventory(session, 'networks')
            missing = []
            decisions = {}
            for item in desired:
                name = item['name']
                key = (cluster_uuid, name)
                if key in requested:
                    fail('Duplicate target identity and name in creation intent')
                requested.add(key)
                matches = [r for r in rows if name_of(r, self.pc) == name]
                if len(matches) > 1:
                    fail('Multiple objects have the requested name in the target cluster')
                if self.kind in ('networks', 'subnets'):
                    vlan_rows = [r for r in rows if (r.get('status', {}).get('resources', {}) if self.pc else r).get('vlan_id') == item.get('vlan_id')]
                    if any(name_of(r, self.pc) != name for r in vlan_rows):
                        fail('Requested VLAN is already assigned to a differently named subnet')
                fresh = verifying and name in self._created_names.get(target, set())
                expected = expectations(context, self.kind, item, self.pc, fresh or not matches)
                if matches:
                    uuid_of(matches[0], self.pc)
                    _properties_match(expected, matches[0], self.kind, self.pc)
                    if verifying and not fresh and uuid_of(matches[0], self.pc) != self._existing_ids[(target, name)]:
                        fail('Existing object identity changed during execution')
                    decisions[name] = 'CREATED_AND_VERIFIED' if fresh else 'ALREADY_CONFIGURED'
                elif verifying:
                    fail('Requested object is missing after creation; reconcile before retrying')
                else:
                    missing.append(item)
                    decisions[name] = 'CREATE'
            plans.append((target, details, cluster_uuid, missing, decisions, rows))
        return plans

    def execute(self, **kwargs):
        if not getattr(self, '_checked', False):
            return self._original_execute(**kwargs)
        self._target_ids, self._created_names, self._existing_ids = {}, {}, {}
        try:
            plans = self._plan()
            filtered = {}
            for target, details, identity, missing, decisions, rows in plans:
                self._target_ids[target] = identity
                self._created_names[target] = {i['name'] for i in missing}
                for name, decision in decisions.items():
                    if decision == 'ALREADY_CONFIGURED':
                        row = _named(rows, name, self.pc)
                        self._existing_ids[(target, name)] = uuid_of(row, self.pc)
                        self.logger.info('Existing entity ALREADY_CONFIGURED; verified managed properties; creation skipped')
                if missing:
                    filtered[target] = {**details, self.config_key: missing}
            original = self.pe_clusters
            self.pe_clusters = filtered
            try:
                if filtered:
                    self._original_execute(**kwargs)
            finally:
                self.pe_clusters = original
        except Exception as exc:
            self._check_failed = True
            self.logger.error(str(exc) if isinstance(exc, ExistingEntityError) else 'Existing-entity preflight failed; check inventory access and supported properties')

    def verify(self, **kwargs):
        if not getattr(self, '_checked', False):
            return self._original_verify(**kwargs)
        if self._check_failed:
            return
        try:
            for target, _, _, _, decisions, _ in self._plan(verifying=True):
                self.results.setdefault('clusters', {}).setdefault(target, {}).update({
                    self.result_key: {name: 'PASS' for name in decisions},
                    'Existing_entity_check': decisions,
                })
        except Exception as exc:
            self._check_failed = True
            self.logger.error(str(exc) if isinstance(exc, ExistingEntityError) else 'Existing-entity readback failed; reconcile before retrying')


class CheckedPeVms(CheckedCreates):
    kind, config_key, result_key = 'vms', 'vms', 'Create_VM'


class CheckedPcVms(CheckedCreates):
    pc = True
    kind, config_key, result_key = 'vms', 'vms', 'Create_VMs'


class CheckedPeSubnets(CheckedCreates):
    kind, config_key, result_key = 'networks', 'networks', 'Create_Network'


class CheckedPcSubnets(CheckedCreates):
    pc = True
    kind, config_key, result_key = 'subnets', 'networks', 'Create_subnets'


class CheckedContainers(CheckedCreates):
    kind, config_key, result_key = 'containers', 'containers', 'Create_container'
