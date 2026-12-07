"""Version-7 PC v3 name and cold-VM resource corrections. No legacy-plan conversion."""
from copy import deepcopy
import re

import reviewed_pc_v3 as base
from scripts.ztf_pc_v3_checks import Client as Transport, ROOT, identity, CheckError

RENAME = 'pc-v3-rename'
RESIZE = 'pc-v3-vm-resize'
OPERATIONS = {RENAME, RESIZE}
SIZING = {'num_sockets': 'num_sockets', 'num_cores_per_socket': 'num_vcpus_per_socket',
          'memory_size_mib': 'memory_size_mib'}
COMMON = {'operation', 'pc_endpoint', 'pc_credential', 'expected_pc_uuid', 'entity_uuid',
          'entity_type', 'expected_name', 'acknowledge_pc_wide', 'verify_tls',
          'tls_bypass_reason', 'source_job_id'}


def description_intent(value):
    result = {k: v for k, v in value.items() if k in COMMON}
    result.update(operation=base.OPERATION, description='')
    return result


def intent(value):
    import reviewed_objects as ops
    operation = value.get('operation')
    fields = {'new_name', 'acknowledge_name_references'} if operation == RENAME else {
        'cluster_uuid', *SIZING, 'acknowledge_guest_requirements'}
    if operation not in OPERATIONS or set(value) - COMMON - fields or not fields <= set(value):
        raise ops.ReviewError('Provide only the fields required by this v3 correction.')
    result = base.intent(description_intent(value))
    result.pop('description')
    result.update(operation=operation, **{k: deepcopy(value[k]) for k in fields})
    if operation == RENAME:
        name = value['new_name']
        if (value['acknowledge_name_references'] is not True or not isinstance(name, str)
                or not name.strip() or name != name.strip() or len(name) > 256 or any(ord(c) < 32 or ord(c) == 127 for c in name)):
            raise ops.ReviewError('Provide a bounded new name and acknowledge external name-based references.')
        if value['entity_type'] == 'vms' and re.search(r'(^|[-_])(cvm|pcvm|prism)([-_]|$)', name, re.I):
            raise ops.ReviewError('Infrastructure-reserved VM names require manual administration.')
    else:
        try:
            identity(value['cluster_uuid'])
        except CheckError:
            raise ops.ReviewError('Provide the exact VM cluster UUID.') from None
        if value['entity_type'] != 'vms' or value['acknowledge_guest_requirements'] is not True:
            raise ops.ReviewError('Cold VM resource changes require an ordinary VM and guest/application acknowledgement.')
        for field, maximum in [('num_sockets', 64), ('num_cores_per_socket', 64), ('memory_size_mib', 4194304)]:
            if type(value[field]) is not int or not 1 <= value[field] <= maximum:
                raise ops.ReviewError('CPU and memory values must be positive bounded integers.')
        if value['num_sockets'] * value['num_cores_per_socket'] > 256 or value['memory_size_mib'] % 1024:
            raise ops.ReviewError('Use at most 256 vCPUs and whole GiB memory increments.')
    return result


def desired(value):
    return {'name': value['new_name']} if value['operation'] == RENAME else {
        target: value[field] for field, target in SIZING.items()}


def _no_creation_replay(value, resources):
    import reviewed_objects as ops
    if value['entity_type'] not in {'vms', 'images'}:
        return
    def unsafe(item):
        if isinstance(item, dict):
            return any((key in {'guest_customization', 'source_uri', 'data_source_reference',
                               'power_state_mechanism'} and val not in (None, '', {}, [])) or unsafe(val)
                       for key, val in item.items())
        return isinstance(item, list) and any(unsafe(val) for val in item)
    if unsafe(resources):
        raise ops.ReviewError('Creation-only source, guest or power-transition inputs require manual reconciliation; no replay is permitted.')


def _cold_vm(value, row):
    import reviewed_objects as ops
    spec, status = row['spec'], row['status']
    resources = status['resources']
    try:
        if any(identity(part.get('cluster_reference', {}).get('uuid')) != value['cluster_uuid'] for part in (spec, status)):
            raise CheckError('Cluster mismatch')
    except (CheckError, AttributeError):
        raise ops.ReviewError('The VM cluster identity does not match the reviewed cluster.') from None
    numa_config, vtpm = resources.get('vnuma_config'), resources.get('vtpm_config')
    numa = numa_config.get('num_vnuma_nodes') if isinstance(numa_config, dict) else None
    if (resources.get('power_state') != 'OFF' or spec['resources'].get('power_state') != 'OFF'
            or resources.get('hypervisor_type') != 'AHV' or resources.get('is_agent_vm') is not False
            or resources.get('hardware_virtualization_enabled') is not False
            or resources.get('is_vcpu_hard_pinned') is not False
            or resources.get('memory_overcommit_enabled') is not False
            or type(resources.get('num_threads_per_core')) is not int or resources['num_threads_per_core'] != 1
            or type(numa) is not int or numa not in {0, 1}
            or resources.get('gpu_list') != []
            or not isinstance(vtpm, dict) or vtpm.get('vtpm_enabled') is not False
            or resources.get('protection_type') != 'UNPROTECTED'
            or re.search(r'(^|[-_])(cvm|pcvm|prism)([-_]|$)', value['expected_name'], re.I)):
        raise ops.ReviewError('Require a complete powered-off, unprotected AHV VM with readable standard CPU, NUMA, agent, GPU, vTPM and memory-overcommit evidence. No power action is performed.')
    for field in SIZING.values():
        if any(type(part.get(field)) is not int or part[field] <= 0 for part in (spec['resources'], resources)):
            raise ops.ReviewError('Current CPU and memory values are unreadable.')
    for collection in ('disk_list', 'nic_list'):
        for part in (spec['resources'], resources):
            rows = part.get(collection)
            if not isinstance(rows, list):
                raise ops.ReviewError('Readable existing disk and NIC identities are required.')
            try:
                ids = [identity(item.get('uuid')) for item in rows]
            except (CheckError, AttributeError):
                raise ops.ReviewError('Every existing disk and NIC requires a canonical UUID.') from None
            if len(set(ids)) != len(ids):
                raise ops.ReviewError('Existing disk or NIC identities are ambiguous.')


def properties(value, row):
    import reviewed_objects as ops
    if (not isinstance(row, dict) or any(not isinstance(row.get(key), dict) for key in ('metadata', 'spec', 'status'))
            or any(not isinstance(row[key].get('resources'), dict) for key in ('spec', 'status'))):
        raise ops.ReviewError('The complete object metadata, specification and status must be readable.')
    base.properties(description_intent(value), row)
    _no_creation_replay(value, row['spec']['resources'])
    try:
        identity(row['metadata'].get('owner_reference', {}).get('uuid'))
    except (CheckError, AttributeError):
        raise ops.ReviewError('Readable existing ownership is required; ownership must not default to the caller.') from None
    if row['metadata'].get('system_defined') is True or row['spec']['resources'].get('is_system_defined') is True:
        raise ops.ReviewError('System-defined objects require manual administration.')
    wanted = desired(value)
    if value['operation'] == RENAME:
        if value['entity_type'] == 'vms' and (row['status']['resources'].get('is_agent_vm') is not False
                or re.search(r'(^|[-_])(cvm|pcvm|prism)([-_]|$)', value['expected_name'], re.I)):
            raise ops.ReviewError('Agent and infrastructure VM names require manual administration.')
        return {'name': row['spec']['name']}, wanted
    _cold_vm(value, row)
    return {field: row['spec']['resources'][field] for field in wanted}, wanted


def protected(value, row):
    result = base.protected(row)
    # Description is protected by all new corrections; v6 omitted it intentionally.
    if 'description' in row['spec']:
        result['spec']['description'] = row['spec']['description']
    if value['operation'] == RENAME:
        result['spec'].pop('name', None)
    else:
        for field in SIZING.values():
            result['spec']['resources'].pop(field, None)
        status = row['status']['resources']
        result['statusSafety'] = {field: deepcopy(status[field]) for field in (
            'power_state', 'hypervisor_type', 'is_agent_vm', 'hardware_virtualization_enabled',
            'is_vcpu_hard_pinned', 'memory_overcommit_enabled', 'num_threads_per_core',
            'vnuma_config', 'gpu_list', 'vtpm_config', 'protection_type')}
    return result


class Client(base.Client):
    def __init__(self, value, resolver):
        import reviewed_objects as ops
        self.config = intent(value)
        try:
            Transport.__init__(self, self.config, credentials=resolver(self.config['pc_credential']), endpoint=self.config['pc_endpoint'])
        except Exception:
            raise ops.ReviewError('The selected PC credential or HTTPS connection settings could not be resolved.') from None
        self.reviewed_update = True

    def snapshot(self, readback=False):
        import reviewed_objects as ops
        selected = self.config
        if readback:
            if selected['operation'] != RENAME:
                raise ops.ReviewError('Readback name switching requires an explicit rename plan.')
            selected = dict(selected, expected_name=selected['new_name'])
        try:
            self.check_pc()
        except CheckError as error:
            raise ops.ReviewError(str(error)) from None
        row = self.request('GET', ROOT + selected['entity_type'] + '/' + selected['entity_uuid'])
        properties(selected, row)
        return row, str(row['metadata']['spec_version'])

    def check_name(self, readback=False):
        import reviewed_objects as ops
        if self.config['operation'] != RENAME:
            raise ops.ReviewError('Name checks require an explicit rename plan.')
        try:
            rows = self.inventory(self.config['entity_type'])
        except CheckError as error:
            raise ops.ReviewError(str(error)) from None
        selected = []
        for row in rows:
            metadata, spec, status = row.get('metadata', {}), row.get('spec', {}), row.get('status', {})
            name = spec.get('name')
            if (not isinstance(name, str) or not name.strip() or status.get('name') != name
                    or status.get('state') != 'COMPLETE'):
                raise ops.ReviewError('The complete PC-wide name inventory is not readable and settled.')
            if metadata.get('uuid') == self.config['entity_uuid']:
                selected.append(row)
            elif name.casefold() in {self.config['new_name'].casefold(), self.config['expected_name'].casefold()}:
                raise ops.ReviewError('The requested name conflicts with another object; no update was submitted.')
        expected = self.config['new_name'] if readback else self.config['expected_name']
        if len(selected) != 1 or selected[0]['spec']['name'] != expected:
            raise ops.ReviewError('The selected object identity/name changed in the PC-wide inventory.')

    def update(self, row, version, request_id):
        import reviewed_objects as ops
        properties(self.config, row)
        if str(row['metadata']['spec_version']) != version:
            raise ops.ReviewError('The v3 concurrency token changed; generate a new plan.')
        spec = deepcopy(row['spec'])
        (spec if self.config['operation'] == RENAME else spec['resources']).update(desired(self.config))
        body = {'metadata': deepcopy(row['metadata']), 'spec': spec}
        if 'api_version' in row:
            body['api_version'] = row['api_version']
        response = self.request('PUT', ROOT + self.config['entity_type'] + '/' + self.config['entity_uuid'], body, request_id)
        try:
            return identity(response.get('status', {}).get('execution_context', {}).get('task_uuid') or response.get('task_uuid'))
        except CheckError:
            raise ops.ReviewError('Update acknowledgement has no verifiable task; reconcile without replay.') from None
