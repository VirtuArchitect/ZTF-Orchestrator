import { expect, test } from '@playwright/test'
for (const required of [false,true]) test(`PC v3 description governance=${required}`, async ({page}) => {
  const id='00000000-0000-4000-8000-000000000003'
  await page.addInitScript(() => {sessionStorage.setItem('ztf-ui-store',JSON.stringify({state:{sessionToken:'fixture-only',user:{username:'example-admin',role:'admin'},sidebarOpen:false,sidebarPreferenceInitialized:true,settings:{}},version:0}));localStorage.setItem('ztf-theme-mode','light')})
  let plan:any=null, approved=false
  const calls:string[]=[]
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/api/reviewed-objects')return route.fulfill({json:{approvalRequired:required,plans:plan?[plan]:[],unsupportedCreationActions:[],coverage:[]}})
    if(path==='/api/ahv-uplink-migration/credentials')return route.fulfill({json:{references:[{reference:'pc_admin',username:'admin'}]}})
    if(path==='/api/reviewed-objects/plan') {
      const intent=route.request().postDataJSON().intent
      expect(intent).toEqual({operation:'pc-v3-description',pc_endpoint:'https://pc.example.com:9440',pc_credential:'pc_admin',expected_pc_uuid:'00000000-0000-4000-8000-000000000001',entity_uuid:id,entity_type:'vpcs',expected_name:'example-vpc',description:'Reviewed description',acknowledge_pc_wide:true,verify_tls:true})
      calls.push('preview');plan={actor:'example-admin',id:'fixture-plan',state:'review',expiresAt:Date.now()/1000+900,approvalId:'',jobId:null,plan:{version:6,objectUuid:id,etag:'1',approvalRequired:required,intent,impact:'Fixture v3 description only.',decision:'UPDATE',before:{description:'before'},after:{description:'Reviewed description'}}}
      return route.fulfill({status:201,json:plan})
    }
    if(path==='/api/reviewed-objects/approval'){calls.push('approval');plan.approvalId='fixture-approval';return route.fulfill({status:201,json:{id:plan.approvalId}})}
    if(path==='/api/reviewed-objects/apply'){
      expect(route.request().postDataJSON()).toEqual({planId:plan.id,confirmation:`UPDATE PC V3 DESCRIPTION ${id}`})
      if(required&&!approved)return route.fulfill({status:409,json:{error:'A current independent approval is required.'}})
      calls.push('apply');plan.state='queued';plan.jobId='fixture-job';return route.fulfill({status:202,json:{id:plan.jobId}})
    }
    return route.fulfill({json:path==='/api/system/check'?{ztfInstalled:true,checks:[]}:[]})
  })
  await page.goto('/configure/existing-objects')
  await page.getByLabel('Update operation',{exact:true}).selectOption('pc-v3-description')
  await page.getByLabel('Entity type',{exact:true}).selectOption('vpcs')
  await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
  await page.getByLabel('PC credential reference').selectOption('pc_admin')
  await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
  await page.getByLabel('Object UUID',{exact:true}).fill(id)
  await page.getByLabel('Expected object name').fill('example-vpc')
  await page.getByLabel('Requested description',{exact:true}).fill('Reviewed description')
  await page.getByLabel('I understand this v3 description review targets one exact PC-wide object').check()
  await expect(page.getByLabel('Cluster UUID',{exact:true})).toHaveCount(0)
  await page.getByRole('button',{name:'Preview changes (read-only)',exact:true}).click()
  const apply=page.getByRole('button',{name:'Apply reviewed description',exact:true})
  await expect(apply).toBeDisabled()
  if(required)await page.getByRole('button',{name:'Request exact-plan approval'}).click()
  await page.getByLabel(`Type UPDATE PC V3 DESCRIPTION ${id}`,{exact:true}).fill(`UPDATE PC V3 DESCRIPTION ${id}`)
  if(required){await apply.click();await expect(page.getByRole('status')).toContainText('independent approval');approved=true}
  await apply.click();await expect(page.getByRole('status')).toContainText('Submitted job fixture-job')
  await expect(apply).toBeDisabled();expect(calls).toEqual(required?['preview','approval','apply']:['preview','apply'])
})
