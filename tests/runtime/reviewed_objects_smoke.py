"""Disposable Docker source-overlay smoke. No network or production data mounts."""
import contextlib
from copy import deepcopy
import io
import json
import logging
from pathlib import Path
import time

logging.disable(logging.CRITICAL)
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
    import server
import reviewed_objects as ops
import reviewed_object_routes as routes

import reviewed_pc_v3_corrections as v3
from scripts.ztf_pc_v3_checks import KINDS
PC='00000000-0000-4000-8000-000000000001'
ID='00000000-0000-4000-8000-000000000002'
TASK='00000000-0000-4000-8000-000000000003'
INTENT={'pc_endpoint':'https://pc.example.com:9440','pc_credential':'fixture_ref','expected_pc_uuid':PC,'entity_type':'vms','entity_uuid':ID,'expected_name':'test','acknowledge_pc_wide':True,'verify_tls':True}
def row(spec,resource):
    return {'metadata':{'kind':KINDS[resource],'uuid':ID,'spec_version':1},'spec':deepcopy(spec),'status':{'state':'COMPLETE',**deepcopy(spec)}}
CORRECTION_CLUSTER = '00000000-0000-4000-8000-000000000004'
OWNER = '00000000-0000-4000-8000-000000000005'


def correction_intent(operation=v3.RENAME, resource='vms'):
    value = {k: v for k, v in INTENT.items() if k != 'description'}
    value.update(operation=operation, entity_type=resource)
    if operation == v3.RENAME:
        value.update(new_name='reviewed-name', acknowledge_name_references=True)
    else:
        value.update(cluster_uuid=CORRECTION_CLUSTER, num_sockets=1, num_cores_per_socket=2,
                     memory_size_mib=4096, acknowledge_guest_requirements=True)
    return value


def source(resource='vms'):
    resources = dict(power_state='OFF', hypervisor_type='AHV', is_agent_vm=False,
                     hardware_virtualization_enabled=False, is_vcpu_hard_pinned=False,
                     memory_overcommit_enabled=False, num_threads_per_core=1,
                     vnuma_config={'num_vnuma_nodes': 1}, gpu_list=[],
                     vtpm_config={'vtpm_enabled': False}, protection_type='UNPROTECTED',
                     num_sockets=2, num_vcpus_per_socket=2, memory_size_mib=8192,
                     disk_list=[{'uuid': TASK}], nic_list=[{'uuid': OWNER}]) if resource == 'vms' else {'untouched': True}
    result = row({'name': 'test', 'description': 'preserved', 'resources': resources,
                  'cluster_reference': {'uuid': CORRECTION_CLUSTER}}, resource)
    result['metadata']['owner_reference'] = {'uuid': OWNER, 'kind': 'user'}
    return result


class CorrectionTarget(v3.Client):
    def __init__(self, value):
        self.config = ops.intent(value)
        self.current = source(value['entity_type'])
        self.writes = []
        self.calls = []
        self.extra = []
        self.state = 'SUCCEEDED'
        self.lost = False
        self.drift = False

    def check_pc(self):
        self.calls.append('pc')

    def inventory(self, resource):
        assert resource == self.config['entity_type']
        self.calls.append('inventory')
        return [deepcopy(self.current), *deepcopy(self.extra)]

    def request(self, method, path, body=None, request_id=None):
        assert path.endswith('/' + self.config['entity_type'] + '/' + ID)
        self.calls.append(method)
        if method == 'GET':
            return deepcopy(self.current)
        assert method == 'PUT' and request_id
        self.writes.append(deepcopy(body))
        self.current.update(spec=deepcopy(body['spec']))
        self.current['metadata']['spec_version'] += 1
        self.current['status'] = {'state': 'COMPLETE', **deepcopy(body['spec'])}
        if self.drift:
            self.current['metadata']['owner_reference']['uuid'] = PC
        if self.lost:
            raise ops.ReviewError('Acknowledgement lost; reconcile without replay.')
        return {'task_uuid': TASK}

    def task(self, task):
        assert task == TASK
        return self.state



PC, CLUSTER, VM = [f'00000000-0000-4000-8000-{i:012d}' for i in (1, 2, 3)]
selected = {'pc_endpoint': 'https://pc.example.com:9440', 'pc_credential': 'fixture_ref',
            'expected_pc_uuid': PC, 'cluster_uuid': CLUSTER, 'vm_uuid': VM,
            'expected_name': 'example-vm', 'description': 'Reviewed description'}


class Target:
    puts = 0
    row = {'extId': VM, 'name': 'example-vm', 'description': 'Original description',
           'cluster': {'extId': CLUSTER}, '$objectType': 'vmm.v4.ahv.config.Vm', 'memorySizeBytes': 2147483648}

    def snapshot(self, readback=False):
        return deepcopy(self.row), '"2"' if self.puts else '"1"'

    def check_name(self, readback=False):
        return None

    def update(self, row, etag, request_id):
        assert etag == '"1"' and request_id
        self.puts += 1
        self.row.update(ops.desired(selected))
        return None if ops.operation(selected) == ops.CATEGORY else 'fixture-task'

    def task(self, identity):
        assert identity == 'fixture-task'
        return 'SUCCEEDED'


target = Target()
ops.Client = lambda *a: target
server._save_users([{'id': 'fixture-account', 'username': 'fixture-admin', 'role': 'admin', 'password_hash': 'not-used'}])
headers = {'Authorization': 'Bearer ' + server._create_session('fixture-admin', 'admin')}
server._require_engines()
server._workflow_requires_approval = lambda _: False
server.limiter.enabled = False  # Fixture repetition only; deployed rate limits remain unchanged.
originals = {'pipelines.json': [{'id': 'preserve-pipeline', 'steps': [{'workflow': 'config-cluster'}]}],
             'approvals.json': [{'id': 'preserve-approval', 'status': 'approved'}],
             'recovery_runs.json': [{'id': 'preserve-recovery', 'completed': ['01', '07'], 'retry': '08'}]}
for name, value in originals.items():
    server._storage.write_json(server.CONFIG_DIR / name, value)

try:
    with server.app.test_client() as client:
        assert client.get('/api/reviewed-objects').status_code == 401
        response = client.post('/api/reviewed-objects/plan', json={'intent': selected}, headers=headers)
        assert response.status_code == 201, response.json
        plan = response.json
        assert target.puts == 0
        body = {'planId': plan['id'], 'confirmation': 'UPDATE DESCRIPTION ' + VM}
        response = client.post('/api/reviewed-objects/apply', json=body, headers=headers)
        assert response.status_code == 202, response.json
        job_id = response.json['id']
        for _ in range(100):
            job = server._job_manager.get_job(job_id)
            if job['status'] in server._job_manager.TERMINAL:
                break
            time.sleep(0.1)
        assert job['status'] == 'success', job
        assert target.puts == 1
        assert routes.find(server, plan['id'])[1]['state'] == 'verified'
        assert client.post('/api/reviewed-objects/apply', json=body, headers=headers).json['id'] == job_id
        assert target.puts == 1
        for name, value in originals.items():
            assert server._storage.read_json(server.CONFIG_DIR / name) == value, name
        assert client.get('/configure/existing-objects').status_code == 200
        assert any('Review Existing Objects' in path.read_text() for path in Path('/app/dist/assets').glob('*.js'))
        expanded = []
        for operation in ['pc-vm-sizing', 'pc-vlan-description', ops.CATEGORY, ops.IMAGE]:
            selected['operation'] = operation
            target.puts = 0
            if operation == 'pc-vm-sizing':
                selected.pop('description', None)
                selected.update(num_sockets=2, num_cores_per_socket=2, memory_size_mib=4096)
                target.row = {'extId': VM, 'name': 'example-vm', 'powerState': 'OFF',
                    'numSockets': 1, 'numCoresPerSocket': 1, 'memorySizeBytes': 2147483648,
                    'numThreadsPerCore': 1, 'numNumaNodes': 1, 'isAgentVm': False,
                    'isCpuPassthroughEnabled': False, 'isVcpuHardPinningEnabled': False,
                    'protectionType': 'UNPROTECTED', 'isCrossClusterMigrationInProgress': False}
            elif operation == 'pc-vlan-description':
                for key in ['num_sockets', 'num_cores_per_socket', 'memory_size_mib', 'vm_uuid']:
                    selected.pop(key, None)
                selected.update(subnet_uuid=VM, description='Reviewed subnet description')
                target.row = {'extId': VM, 'name': 'example-vm', 'description': 'Original subnet description'}
            elif operation == ops.CATEGORY:
                for key in ['vm_uuid','subnet_uuid','cluster_uuid','expected_name']:
                    selected.pop(key,None)
                selected.update(category_uuid=VM,expected_key='Environment',expected_value='Production',
                    acknowledge_pc_wide=True,description='Reviewed category description')
                target.row={'$objectType':'prism.v4.config.Category','extId':VM,'key':'Environment',
                    'value':'Production','type':'USER','ownerUuid':PC,'description':'Original category description'}
            else:
                for key in ['category_uuid','expected_key','expected_value']:
                    selected.pop(key,None)
                selected.update(image_uuid=VM,expected_name='example-image',description='Reviewed image description')
                target.row={'$objectType':'vmm.v4.content.Image','extId':VM,'name':'example-image',
                    'type':'DISK_IMAGE','ownerExtId':PC,'description':'Original image description',
                    'sizeBytes':4096,'checksum':{'$objectType':'vmm.v4.content.ImageSha256Checksum','hexDigest':'a'*64},
                    'categoryExtIds':[],'clusterLocationExtIds':[CLUSTER]}
            response = client.post('/api/reviewed-objects/plan', json={'intent': selected}, headers=headers)
            assert response.status_code == 201, response.json
            plan = response.json
            assert not target.puts
            body = {'planId': plan['id'], 'confirmation': ops.confirmation(plan['plan'])}
            response = client.post('/api/reviewed-objects/apply', json=body, headers=headers)
            assert response.status_code == 202, response.json
            identity = response.json['id']
            for _ in range(100):
                job = server._job_manager.get_job(identity)
                if job['status'] in server._job_manager.TERMINAL: break
                time.sleep(0.1)
            assert job['status'] == 'success', job
            assert target.puts == 1 and routes.find(server, plan['id'])[1]['state'] == 'verified'
            assert client.post('/api/reviewed-objects/apply', json=body, headers=headers).json['id'] == identity
            assert target.puts == 1
            for name, value in originals.items():
                assert server._storage.read_json(server.CONFIG_DIR / name) == value, name
            expanded.append(operation)
        for operation in ['pc-vm-resize', 'pc-vm-rename', 'pc-vlan-rename', 'pc-image-rename']:
            selected = {'pc_endpoint':'https://pc.example.com:9440','pc_credential':'fixture_ref',
                        'expected_pc_uuid':PC,'cluster_uuid':CLUSTER,'vm_uuid':VM,'expected_name':'example-vm','operation':operation}
            target.puts = 0
            target.row = {'extId':VM,'name':'example-vm','description':'Original description','cluster':{'extId':CLUSTER},
                '$objectType':'vmm.v4.ahv.config.Vm','memorySizeBytes':4294967296,'powerState':'OFF','numSockets':2,
                'numCoresPerSocket':2,'isAgentVm':False,'isCpuPassthroughEnabled':False,'isVcpuHardPinningEnabled':False,
                'numThreadsPerCore':1,'numNumaNodes':1,'protectionType':'UNPROTECTED','isCrossClusterMigrationInProgress':False}
            if operation == 'pc-vm-resize':
                selected.update(num_sockets=1,num_cores_per_socket=1,memory_size_mib=1024,acknowledge_guest_requirements=True)
            else:
                selected.update(new_name='reviewed-new-name',acknowledge_name_references=True)
            if operation == 'pc-vlan-rename':
                selected.pop('vm_uuid');selected['subnet_uuid']=VM
                target.row={'extId':VM,'name':'example-vm','description':'Original subnet description'}
            elif operation == 'pc-image-rename':
                selected.pop('vm_uuid');selected.pop('cluster_uuid');selected.update(image_uuid=VM,acknowledge_pc_wide=True)
                target.row={'$objectType':'vmm.v4.content.Image','extId':VM,'name':'example-vm','description':'Original image description',
                    'type':'DISK_IMAGE','ownerExtId':PC,'sizeBytes':4096,
                    'checksum':{'$objectType':'vmm.v4.content.ImageSha256Checksum','hexDigest':'a'*64},'categoryExtIds':[],'clusterLocationExtIds':[CLUSTER]}
            response=client.post('/api/reviewed-objects/plan',json={'intent':selected},headers=headers)
            assert response.status_code==201,response.json
            plan=response.json;assert plan['plan']['version']==5 and target.puts==0
            body={'planId':plan['id'],'confirmation':ops.confirmation(plan['plan'])}
            response=client.post('/api/reviewed-objects/apply',json=body,headers=headers)
            assert response.status_code==202,response.json
            identity=response.json['id']
            for _ in range(100):
                job=server._job_manager.get_job(identity)
                if job['status'] in server._job_manager.TERMINAL:break
                time.sleep(.1)
            assert job['status']=='success',job
            assert target.puts==1 and routes.find(server,plan['id'])[1]['state']=='verified'
            assert client.post('/api/reviewed-objects/apply',json=body,headers=headers).json['id']==identity
            assert target.puts==1
            for name,value in originals.items():assert server._storage.read_json(server.CONFIG_DIR/name)==value,name
            expanded.append(operation)
        from scripts.ztf_pc_v3_checks import KINDS
        class V3Target:
            def __init__(self, value):
                self.puts=0
                spec={'name':'example-object','description':'before','resources':{'fixture_setting':1}}
                self.row={'metadata':{'uuid':VM,'kind':KINDS[value['entity_type']],'spec_version':1},
                          'spec':spec,'status':{'state':'COMPLETE',**deepcopy(spec)}}
            def snapshot(self): return deepcopy(self.row),str(self.row['metadata']['spec_version'])
            def update(self, row, version, request_id):
                assert version=='1' and request_id
                self.puts+=1
                self.row['spec']['description']=self.row['status']['description']='after'
                self.row['metadata']['spec_version']+=1
                return 'fixture-task'
            def task(self, identity): return 'SUCCEEDED'
        for resource in ['vms','subnets','images','vpcs','network_security_rules','protection_rules','recovery_plans']:
            selected={'operation':'pc-v3-description','pc_endpoint':'https://pc.example.com:9440',
                      'pc_credential':'fixture_ref','expected_pc_uuid':PC,'entity_uuid':VM,'entity_type':resource,
                      'expected_name':'example-object','description':'after','acknowledge_pc_wide':True}
            target=V3Target(selected)
            response=client.post('/api/reviewed-objects/plan',json={'intent':selected},headers=headers)
            assert response.status_code==201,response.json
            plan=response.json; assert plan['plan']['version']==6 and target.puts==0
            body={'planId':plan['id'],'confirmation':ops.confirmation(plan['plan'])}
            response=client.post('/api/reviewed-objects/apply',json=body,headers=headers)
            assert response.status_code==202,response.json
            identity=response.json['id']
            for _ in range(100):
                job=server._job_manager.get_job(identity)
                if job['status'] in server._job_manager.TERMINAL: break
                time.sleep(.1)
            assert job['status']=='success',job
            assert target.puts==1 and routes.find(server,plan['id'])[1]['state']=='verified'
            assert client.post('/api/reviewed-objects/apply',json=body,headers=headers).json['id']==identity
            assert target.puts==1
            for name,value in originals.items():assert server._storage.read_json(server.CONFIG_DIR/name)==value,name
            expanded.append('pc-v3-description:'+resource)
        import reviewed_pc_v3_corrections as corrections
        for operation, resource in [(corrections.RENAME, r) for r in sorted(corrections.base.RESOURCES)] + [(corrections.RESIZE, 'vms')]:
            selected=correction_intent(operation, resource); selected['pc_credential']='fixture_ref'
            target=CorrectionTarget(selected)
            response=client.post('/api/reviewed-objects/plan',json={'intent':selected},headers=headers)
            assert response.status_code==201,response.json
            plan=response.json; assert plan['plan']['version']==7 and not target.writes
            body={'planId':plan['id'],'confirmation':ops.confirmation(plan['plan'])}
            response=client.post('/api/reviewed-objects/apply',json=body,headers=headers)
            assert response.status_code==202,response.json
            identity=response.json['id']
            for _ in range(100):
                job=server._job_manager.get_job(identity)
                if job['status'] in server._job_manager.TERMINAL: break
                time.sleep(.1)
            assert job['status']=='success',job
            assert len(target.writes)==1 and routes.find(server,plan['id'])[1]['state']=='verified'
            assert client.post('/api/reviewed-objects/apply',json=body,headers=headers).json['id']==identity
            assert len(target.writes)==1
            for name,value in originals.items():assert server._storage.read_json(server.CONFIG_DIR/name)==value,name
            expanded.append(operation+':'+resource)
        print(json.dumps({'expandedOperations': expanded, 'job': 'success', 'previewWrites': 0, 'targetUpdates': 1,
                          'duplicateSubmission': 'original job returned', 'recordedResult': 'verified',
                          'preserved': list(originals), 'unauthenticatedRead': 401,
                          'servedFrontend': 'passed', 'network': 'none', 'testMode': 'disposable image, fixture targets'}))
finally:
    server._job_manager.stop()
    server._recovery_service.shutdown()
