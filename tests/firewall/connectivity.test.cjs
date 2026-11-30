const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), ts = require('typescript')
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText, file)
const e = require('../../src/firewall/engine.ts')
const c = require('../../src/firewall/connectivity.ts')
const { readProject } = require('../../src/firewall/project.ts')
const { lcmProblems } = require('../../src/firewall/lcm.ts')
const sample = () => c.connectivityExample()
const record = (plan, id) => plan.assessments.find(a => a.record.id === id)

test('unconfirmed reply-handling checklist includes both documented TCP 2106 initiating paths',()=>{
  const p=sample(),plan=c.calculateConnectivity(p)
  const note=require('../../src/firewall/replyHandling.ts').buildReplyHandlingNote(p,plan)
  assert.ok(note.includes('Separately documented reverse initiation: cvms:'))
  assert.ok(note.includes('Confirm reply tracking for BOTH initiating paths.'))
  p.pcVersion='2024.3'
  assert.ok(!require('../../src/firewall/replyHandling.ts').buildReplyHandlingNote(p,c.calculateConnectivity(p)).includes('Separately documented reverse initiation:'))
})

test('PC semantic releases keep documented proxy listeners instead of treating 7.x as older than 2024.x',()=>{
  const p=sample();p.details.firewallReturnMode='stateful';p.details.firewallReturnEvidence='TEST scoped device policies and TCP/ICMP reply evidence; reviewer/date'
  for(const version of ['7.3','pc.7.5.0.1','7.6']){
    p.pcVersion=version
    for(const id of ['csv-1294','csv-1295','csv-1296'])assert.equal(record(c.calculateConnectivity(p),id).status,'included',`${version}: ${id}`)
  }
  p.pcVersion='2024.2'
  for(const id of ['csv-1294','csv-1295','csv-1296'])assert.equal(record(c.calculateConnectivity(p),id).status,'excluded')
  p.pcVersion='7.0'
  for(const id of ['csv-1294','csv-1295','csv-1296'])assert.equal(record(c.calculateConnectivity(p),id).status,'unresolved')
})

test('TCP 2106 exact duplicate rows reconcile by release without inventing reverse sessions', () => {
  const { directionResolution } = require('../../src/firewall/sourceClarifications.ts')
  const p=sample()
  let plan=c.calculateConnectivity(p)
  assert.equal(record(plan,'csv-1299').status,'unresolved')
  assert.ok(record(plan,'csv-1299').reasons.every(s=>!/published direction conflict/.test(s)))
  p.details.firewallReturnMode='stateful'
  p.details.firewallReturnEvidence='TEST ONLY scoped device/policy review; TCP and IPv4 Echo tracking; reviewer/date'
  plan=c.calculateConnectivity(p)
  const paths=plan.rules.filter(r=>r.protocol==='TCP' && r.port==='2106')
  assert.equal(paths.length,2)
  assert.ok(paths.some(r=>r.sources.includes('192.0.2.21')&&r.destinations.includes('198.51.100.11')))
  assert.ok(paths.some(r=>r.sources.includes('198.51.100.11')&&r.destinations.includes('192.0.2.21')))
  assert.ok(paths.every(r=>r.references.includes('csv-0399')&&r.references.includes('csv-1299')&&r.references.includes('csv-0038')))
  const raw=record(plan,'csv-1299').record
  assert.equal(raw.bidirectional,true)
  assert.equal(directionResolution({...raw,description:raw.description+' Changed.'}),undefined)
  assert.equal(directionResolution({...raw,service:'Different service'}),undefined)
  p.pcVersion='7.3'
  plan=c.calculateConnectivity(p)
  const modern=plan.rules.filter(r=>r.protocol==='TCP'&&r.port==='2106')
  assert.equal(modern.length,2)
  assert.ok(modern.some(r=>r.sources.includes('198.51.100.11')&&r.destinations.includes('192.0.2.21')))
  assert.ok(modern.every(r=>r.purposes.join().includes('https://portal.nutanix.com/kb/000020680')))
  p.aosVersion='7.0.1.6'
  assert.equal(record(c.calculateConnectivity(p),'csv-1299').status,'unresolved')
  p.aosVersion='7.6'; p.pcVersion='unknown'
  assert.equal(record(c.calculateConnectivity(p),'csv-1299').status,'unresolved')
  p.pcVersion='2024.3'
  assert.equal(record(c.calculateConnectivity(p),'csv-1299').status,'unresolved')
  p.pcVersion='2024.30'
  assert.equal(record(c.calculateConnectivity(p),'csv-1299').status,'unresolved')
})

test('reply guidance cannot complete the matrix by selecting Stateful or pasting unanswered placeholders',()=>{
  const { REPLY_HANDLING_ENTRY }=require('../../src/firewall/replyHandling.ts')
  const p=sample(); p.details.firewallReturnMode='stateful'
  assert.equal(c.calculateConnectivity(p).ready,false)
  p.details.firewallReturnEvidence=REPLY_HANDLING_ENTRY
  assert.equal(c.calculateConnectivity(p).ready,false)
  p.details.firewallReturnEvidence='TEST ONLY firewall reviewer/date; every scoped policy; TCP and ICMP connection tracking'
  assert.equal(c.calculateConnectivity(p).ready,true)
  p.details.firewallReturnMode='stateless'
  assert.equal(c.calculateConnectivity(p).ready,false)
})
test('connectivity mode evaluates every original entry and has no request or approval gates', () => {
  const p = sample(), plan = c.calculateConnectivity(p)
  assert.equal(plan.sourceCount, 1484)
  assert.equal(plan.assessments.filter(a => a.record.line > 0).length, 1484)
  assert.equal(new Set(plan.assessments.map(a => a.record.id)).size, plan.assessments.length)
  assert.equal(Object.values(plan.counts).reduce((a,b) => a+b), plan.assessments.length)
  assert.ok(plan.rules.length > 100)
  assert.ok(!plan.issues.some(s => /request owner|temporary-access expiry|submission format|requester|complete product\/feature inventory|Confirm firewall-team/.test(s)))
  assert.ok(plan.issues.some(s => /reply tracking|stateful/.test(s)))
  p.details.firewallReturnMode = 'stateful'; p.details.firewallReturnEvidence = 'TEST scoped firewall configuration; TCP and Echo reply tracking, device policies and reviewer/date'
  const withNetworkFacts = c.calculateConnectivity(p)
  assert.deepEqual(withNetworkFacts.assessments.filter(a => a.status === 'unresolved').map(a => a.record.id), [])
  assert.equal(withNetworkFacts.ready, true) // Test-only supplied network facts; no claim about a live firewall.
  assert.ok(Object.values(p.confirmations).every(v => v === false))
})
test('Darksite compiles exact configured downloaders and ports, retaining all LCM source classifications', () => {
  const p = sample(), plan = c.calculateConnectivity(p)
  for (const id of ['csv-0396','csv-0397','csv-0400']) assert.equal(record(plan,id).status,'excluded')
  assert.equal(record(plan,'csv-0399').status,'unresolved')
  assert.equal(record(plan,'csv-0398').status,'excluded')
  assert.equal(record(plan,'lcm-darksite-cvms').status,'included')
  assert.deepEqual(record(plan,'lcm-darksite-cvms').rules[0].sources,e.splitAddresses(p.endpoints.cvms.addresses))
  assert.deepEqual(record(plan,'lcm-darksite-pcNodes').rules[0].sources,e.splitAddresses(p.endpoints.pcNodes.addresses))
  assert.ok(plan.rules.filter(r => r.references.some(id => id.startsWith('lcm-darksite'))).every(r => r.protocol==='TCP' && r.port==='80' && r.destinations[0]==='192.0.2.80'))
  assert.ok(!plan.rules.some(r => r.sources.includes('192.0.2.80')))
  p.lcm.url='https://192.0.2.80:8443/release'; p.lcm.cvms='198.51.100.12'
  const next=c.calculateConnectivity(p)
  assert.deepEqual(record(next,'lcm-darksite-cvms').rules[0].sources,['198.51.100.12'])
  assert.equal(record(next,'lcm-darksite-cvms').rules[0].port,'8443')
  p.lcm.redirectUrl='http://192.0.2.81:8080/release'; p.endpoints.lcmRepository.addresses+='\n192.0.2.81'
  assert.deepEqual(record(c.calculateConnectivity(p),'lcm-darksite-cvms').rules.map(r => r.port),['8443','8080'])
})
test('Darksite rejects missing sources, credentials, unmapped targets and source-group substitution', () => {
  for (const mutation of [p=>p.lcm.cvms='',p=>p.lcm.cvms='192.0.2.70',p=>p.lcm.url='https://user:secret@192.0.2.80/release',p=>p.lcm.url='https://192.0.2.80/release?token=secret',p=>p.lcm.url='http://other.example.invalid/release',p=>p.lcm.cluster='review']) {
    const p=sample(); mutation(p)
    const plan=c.calculateConnectivity(p)
    assert.equal(record(plan,'lcm-darksite-cvms').status,'unresolved')
    assert.ok(!plan.rules.some(r => r.references.includes('lcm-darksite-cvms')))
    assert.ok(lcmProblems(p).length)
  }
})
test('LCM connected, direct upload, disabled and filtered hardware paths remain distinct', () => {
  const p=sample(); p.lcm.mode='connected'; p.internetMode='connected'; p.externalZone='TEST egress'
  let plan=c.calculateConnectivity(p)
  assert.equal(record(plan,'lcm-darksite-cvms').status,'excluded')
  assert.equal(record(plan,'csv-0396').status,'included')
  p.lcm.mode='direct-upload'; plan=c.calculateConnectivity(p)
  assert.equal(record(plan,'csv-0396').status,'excluded'); assert.equal(record(plan,'lcm-darksite-cvms').status,'excluded')
  p.features.lcm='no'; plan=c.calculateConnectivity(p)
  assert.ok(plan.assessments.filter(a=>a.record.section==='LCM').every(a=>a.status==='excluded'))
  p.features.lcm='yes'; p.lcm.mode='darksite'; p.lcm.hardwarePath='filtered'; plan=c.calculateConnectivity(p)
  assert.equal(record(plan,'csv-0398').status,'unresolved')
  assert.equal(record(plan,'lcm-darksite-cvms').status,'included')
  assert.ok(!plan.rules.some(r=>r.destinations.includes('169.254.0.0/16')))
})
test('saved connectivity preserves LCM through strict imports, invalidates legacy decisions and exports exhaustive coverage', () => {
  const p=sample(), plan=c.calculateConnectivity(p)
  const saved=c.connectivityProject(p,{},plan), raw=JSON.parse(saved)
  assert.deepEqual(readProject(saved).input.lcm,p.lcm)
  assert.equal(raw.evaluationVersion,11)
  assert.equal(raw.coverage.length,plan.assessments.length)
  assert.ok(c.coverageCsv(plan).includes('lcm-darksite-cvms'))
  assert.ok(c.connectivityCsv(plan,p).includes('Incomplete - see gaps and source coverage'))
  assert.ok(!c.connectivityCsv(plan,p).includes('Ready for firewall-team review'))
  raw.input.lcm.mode='allow-all'; assert.throws(()=>readProject(JSON.stringify(raw)),/LCM choices/)
  raw.input.lcm=p.lcm; raw.evaluationVersion=9; raw.input.confirmations.inventory=true
  assert.equal(readProject(JSON.stringify(raw)).input.confirmations.inventory,false)
})
