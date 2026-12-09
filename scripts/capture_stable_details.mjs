// Capture the standard console with synthetic API data and no public-site navigation.
import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
const output=path.resolve('docs/assets/console-captures/2026-12-08');
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:1600,height:1050},deviceScaleFactor:1,colorScheme:'light',locale:'en-GB'});
const errors=[];const fallback=[];
await context.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(!['127.0.0.1','localhost'].includes(u.hostname))return route.abort();
 if(u.port==='18791'&&(u.pathname.startsWith('/api/')||u.pathname==='/health')){
  fallback.push(u.pathname);return route.fulfill({status:404,contentType:'application/json',body:JSON.stringify({error:'No synthetic fixture configured'})});
 }
 return route.continue();
});
const fixture=await context.newPage();
await fixture.clock.setFixedTime(new Date('2026-11-02T09:30:00Z'));
await fixture.goto('http://127.0.0.1:18791/overview');
await fixture.getByRole('heading',{name:'Overview',exact:true}).waitFor();

await fixture.evaluate(async()=>{
 const groups=[{id:'north-a',name:'Cluster A',datacenter:'DC North',kind:'cluster'},{id:'north-b',name:'Cluster B',datacenter:'DC North',kind:'cluster'},{id:'south-c',name:'Cluster C',datacenter:'DC South',kind:'cluster'}];
 await fetch('/api/credential-organization',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:1,revision:0,groups,assignments:{pe_user:{groupId:'north-a',purpose:'PE administrator'}}})});
 await fetch('/api/config-organization',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:1,revision:0,assignments:{'cluster-baseline-demo.yml':{groupId:'north-a',purpose:'Post-configuration'}}})});
});
const store=await fixture.evaluate(()=>sessionStorage.getItem('ztf-ui-store'));
if(!store)throw new Error('Synthetic session unavailable');
const page=await context.newPage();
await page.clock.setFixedTime(new Date('2026-11-02T09:30:00Z'));
page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(({store})=>{sessionStorage.setItem('ztf-ui-store',store.replaceAll('demo-admin','example-admin'));localStorage.setItem('ztf-theme-mode','light')},{store});
await page.route('**/*',async route=>{
 const req=route.request(); const u=new URL(req.url());
 
  if(u.pathname==='/api/access/admin')return route.fulfill({json:{policy:{version:1,revision:0,scopes:[],assignments:{},bindings:[]},users:[{id:'op',username:'example-operator',role:'operator'},{id:'view',username:'example-viewer',role:'viewer'}],pipelines:[],requests:[],drafts:[]}});
  if(u.pathname==='/api/access/admin/bulk')return route.fulfill({json:{document:{version:1,revision:0,profiles:[{id:'viewer',name:'Viewer',role:'viewer',capabilities:['clusters.view','history.view']},{id:'operator',name:'Operator',role:'operator',capabilities:['clusters.view','history.view','pipeline.execute','requests.create']}],assignments:{}},clusters:[{id:'a',name:'Cluster A',datacenter:'DC North',datacenterId:'north',executionReady:true},{id:'b',name:'Cluster B',datacenter:'DC North',datacenterId:'north',executionReady:true},{id:'c',name:'Cluster C',datacenter:'DC South',datacenterId:'south',executionReady:false}],catalogueFingerprint:'synthetic-fixture'}});
if(u.pathname.startsWith('/api/')||u.pathname==='/health'){
  const response=await fixture.evaluate(async args=>{
   const r=await fetch(new URL(args.path,'http://127.0.0.1:18791'),{method:args.method,headers:{'Content-Type':'application/json'},...(args.body?{body:args.body}:{})});
   return {status:r.status,body:await r.text(),contentType:r.headers.get('content-type')||'application/json'};
  },{path:u.pathname+u.search,method:req.method(),body:req.postData()});
  response.body=response.body.replace(/(?<![0-9.])10\.(?:[0-9]{1,3}\.){2}([0-9]{1,3})(?![0-9.])/g,'192.0.2.$1').replaceAll('DEV_LAB','Cluster A').replaceAll('demo-admin','example-admin');return route.fulfill(response);
 }
 return route.fallback();
});
const targets=[["mtu", "/scripts/change-virtual-switch-mtu", "MTU"], ["create-switch", "/configure/create-virtual-switch", "Virtual Switch"], ["storage", "/workflows/cluster-storage-standard", "Storage"], ["unregister", "/workflows/unregister-pe-from-pc", "Unregister"], ["initial-passwords", "/workflows/initial-host-cvm-password-setup", "Password"], ["native-foundation", "/workflows/native-foundation-deploy", "Foundation"], ["evidence", "/validation-evidence", "Evidence"], ["audit", "/audit-log", "Audit"], ["drift", "/drift", "Drift"], ["setup", "/setup", "Setup"], ["foundation-central", "/workflows/cluster-create", "Cluster"], ["fca", "/workflows/cluster-create-standalone-fca", "Cluster"], ["governance", "/settings", "Settings"], ["about", "/settings", "Settings"], ["backups", "/settings", "Settings"], ["first-boot", "/appliance", "Appliance"], ["ztf-modes", "/appliance", "Appliance"], ["global-yaml", "/global-config", "Global"], ["studio-validation", "/yaml-studio", "YAML"], ["pipeline-editor", "/pipelines", "Pipelines"], ["uplink-credentials", "/configure/ahv-uplink-migration", "Uplink"], ["bulk-access", "/access-control", "Access"], ["foundation-images", "/workflows/cluster-create-foundation-vm", "Cluster"], ["sessions", "/users", "Users"]];
const captures=[]; const diagnostics=[];
for(const [name,url,title] of targets){
 await page.goto('http://127.0.0.1:18790'+url);await page.locator('h1').first().waitFor();
 if(name==='appliance-updates')await page.getByRole('button',{name:'Updates',exact:true}).click();
 
 const tabs={governance:'Governance',about:'About',backups:'Storage','first-boot':'First Boot','ztf-modes':'ZTF Modes','global-yaml':'YAML Preview'};
 if(tabs[name]) await page.getByRole('button',{name:tabs[name],exact:true}).click();
 if(name==='pipeline-editor')await page.getByRole('button',{name:'Edit pipeline'}).first().click();
 if(name==='bulk-access'){await page.getByLabel('Permission profile',{exact:true}).selectOption('operator');await page.getByText('3. Datacentres and clusters',{exact:true}).scrollIntoViewIfNeeded().catch(()=>{});}
 if(name==='uplink-credentials')await page.getByText('PE credential reference',{exact:true}).scrollIntoViewIfNeeded();
 if(name==='foundation-images')await page.getByText('AHV ISO Checksum',{exact:true}).first().scrollIntoViewIfNeeded();
 if(name==='sessions')await page.getByTestId('sessions-panel').scrollIntoViewIfNeeded();

 await page.waitForTimeout(700);
 await page.evaluate(()=>{document.querySelectorAll('aside nav').forEach(e=>e.scrollTop=0)});
 if(await page.locator('[data-public-navigation]').count())throw new Error('Public website navigation leaked');
 if(await page.locator('.demo-banner').count())throw new Error('Expected standard console frontend');
 const visibleText=await page.locator('body').innerText(); diagnostics.push({name,headings:await page.locator('h1').allTextContents(),errors:visibleText.split('\n').filter(x=>/failed|unavailable|not found/i.test(x)).slice(0,8)}); const headings=await page.locator('h1').allTextContents();
 if(!headings.some(h=>h.includes(title)))console.log('Heading differs',name,headings);
 const screenshot=path.join(output,name+'.png');await page.screenshot({path:screenshot,animations:'disabled'});
 const header=await page.locator('header').first().boundingBox();
 captures.push({name,route:url,title:headings.join(' '),file:name+'.png',publicWebsiteNavigationCount:0,headerTop:header?.y,viewport:{width:1600,height:1050}});
 console.log('Captured',name,headings.join(' '));
}
await fs.writeFile(path.join(output,'detail-capture-provenance.json'),JSON.stringify({captureDate:'2026-12-08',sourceCommit:'3f280710941a11c015dc724138caeba756259a7c',frontend:'unmodified standard console frontend with demo mode disabled',browserClock:'2026-11-02T09:30:00Z fixed to match the documentation dataset',data:'synthetic responses from repository demo fixtures in a separate page',liveInfrastructureConnected:false,externalRequestsBlocked:true,imagesRetouched:false,captures,pageErrors:errors,unhandledFixtureRequests:[...new Set(fallback)]},null,2)+'\n');
await fs.writeFile(path.join(output,'detail-screen-diagnostics.json'),JSON.stringify(diagnostics,null,2)); console.log(JSON.stringify({pageErrors:errors,unhandledFixtureRequests:[...new Set(fallback)]}));
await browser.close();
