import json,logging
from copy import deepcopy
from types import SimpleNamespace
from framework.helpers import pc_v3_checks as checks
from framework.scripts.python.pc.create.create_vpc_pc import CreateVPC
from framework.scripts.python.pc.create.create_address_groups_pc import CreateAddressGroups
from framework.scripts.python.pc.create.create_service_groups_pc import CreateServiceGroups
PC='00000000-0000-4000-8000-000000000001';ID='00000000-0000-4000-8000-000000000002';TASK='00000000-0000-4000-8000-000000000003'
class Target:
 pc=PC
 rows=[];writes=[]
 def __init__(self,data):pass
 def inventory(self,resource):return deepcopy(self.rows)
 def request(self,method,path,body,request_id):
  self.writes.append(deepcopy(body));resource=path.rsplit('/',1)[1]
  spec=deepcopy(body['spec']) if 'spec' in body else {'name':body['name'],'description':body.get('description'),'resources':{k:v for k,v in body.items() if k not in {'name','description'}}}
  self.rows.append({'metadata':{'uuid':ID,'kind':checks.KINDS[resource],'spec_version':1},'spec':spec,'status':{'state':'COMPLETE',**deepcopy(spec)}})
  return {'task_uuid':TASK} if 'spec' in body else {'kind':checks.KINDS[resource],'name':body['name'],'uuid':ID}
 def wait(self,task):assert task==TASK
checks.Client=Target
logging.disable(logging.CRITICAL)
passed=[]
for cls,key,attr,item in [
 (CreateVPC,'vpcs','vpc_util',{'name':'fixture-vpc','description':'fixture','dns':['192.0.2.53'],'routable_ips':['198.51.100.0/24']}),
 (CreateAddressGroups,'address_groups','address_group_util',{'name':'fixture-address','description':'fixture','subnets':[{'network_ip':'192.0.2.0','network_prefix':24}]}),
 (CreateServiceGroups,'service_groups','service_group_util',{'name':'fixture-service','description':'fixture','service_details':{'tcp':['443']}}),
]:
 Target.rows=[];Target.writes=[]
 data={'existing_entity_policy':'verify-or-create','pc_api_version':'v3','expected_pc_uuid':PC,'acknowledge_pc_wide':True,'pc_ip':'pc.example.com','pc_version':'pc.2024.2.0.5','pc_session':SimpleNamespace(),'v4_api_util':None,key:[item]}
 for iteration in range(2):
  s=cls(data)
  # Replace only the redundant legacy name lookup; the real SDK payload builder,
  # patched batch admission, script run and managed-state verification execute.
  getattr(s,attr).get_name_list=lambda:[r['spec']['name'] for r in Target.rows]
  result=s.run();assert not s.exceptions,s.exceptions
  assert result['Existing_entity_check']=={item['name']:'VERIFIED'}
 assert len(Target.writes)==1
 Target.rows[0]['status']['description']='conflict'
 try:
  s=cls(data);getattr(s,attr).get_name_list=lambda:[item['name']];s.run()
 except SystemExit:pass
 else:raise AssertionError('Conflicting effective state was accepted')
 assert len(Target.writes)==1
 passed.append(cls.__name__)
print(json.dumps({'actualPatchedScripts':passed,'checks':'create, verified skip, drift blocked','writesPerEntity':1,'network':'none','target':'fixture'}))
