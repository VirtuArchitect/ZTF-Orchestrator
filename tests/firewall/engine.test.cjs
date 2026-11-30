const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
// Development-only loader: use the repository's existing TypeScript compiler.
require.extensions['.ts'] = (module, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } })
  module._compile(output.outputText, filename)
}
const e = require('../../src/firewall/engine.ts')
const { readProject } = require('../../src/firewall/project.ts')
const { exportTeamCsv, exportWordTableCsv, teamRequestRows, TEAM_COLUMNS } = require('../../src/firewall/teamRequest.ts')
const find = (p, predicate) => e.generatePlan(p).assessments.find(a => predicate(a.record))
const sample = () => { const p = e.examplePlan(); Object.assign(p.details, { firewallReturnMode: 'stateful', firewallReturnEvidence: 'Unit fixture NET-CHANGE: reviewed device/policy scope, TCP and ICMP session evidence, firewall team and date', adminDiagnostics: 'ping', adminDiagnosticsEvidence: 'Unit fixture approved IPv4 ping-only diagnostic runbook' }); return p }
const review = (p, extra = {}) => ({ action: 'include', reason: 'Verified against the approved network design', inputKey: e.inputKey(p), ...extra })
const raw = extra => ({ id: 'test-rule', section: 'AHV', ordinal: 1, line: 1, endLine: 1, source: 'AHV host', destination: 'Controller VM', ports: '443', protocol: 'TCP', service: 'Test service', description: 'Management communication', bidirectional: false, ...extra })

test('operator Foundation Central example retains only the real unanswered reply-handling question', () => {
  const { foundationCentralExample } = require('../../src/firewall/operationalExample.ts')
  const p = foundationCentralExample(), plan = e.generatePlan(p)
  assert.equal(p.foundation, 'Foundation Central')
  assert.equal(p.details.firewallReturnMode, 'review')
  assert.equal(p.details.firewallReturnEvidence, '')
  assert.ok(Object.values(p.confirmations).every(v => v === false))
  assert.equal(plan.ready, false)
  assert.deepEqual(require('../../src/firewall/guidance.ts').guidedQuestions(p).filter(q => q.missing.length).map(q => q.id), ['returnTraffic'])
  assert.equal(plan.counts.unresolved, 10)
  assert.ok(Object.values(p.ztfPaths).every(path => path.use === 'yes'))
  p.name = 'Changed copy'
  assert.equal(foundationCentralExample().name, 'EXAMPLE-FC-ZTF-CLUSTER-04')
})

test('network profiles copy shared facts without inheriting cluster inventory or approval', () => {
  const { readNetworkProfile, applyNetworkProfile, PROFILE_ROLES } = require('../../src/firewall/networkProfile.ts')
  const p = sample(), originalHosts = structuredClone(p.endpoints.hosts)
  for (const key of Object.keys(p.confirmations)) p.confirmations[key] = true
  const profile = readNetworkProfile(JSON.stringify({ schemaVersion: 1, kind: 'cluster-network-profile', name: 'TEST shared settings', owner: 'TEST network team', scope: 'TEST site and management path', reference: 'TEST change and reviewer/date', endpoints: { ...Object.fromEntries(PROFILE_ROLES.map(r => [r, { addresses: '192.0.2.53', zone: 'TEST-SERVICES' }])), hosts: { addresses: '203.0.113.99', zone: 'DO-NOT-COPY' } }, directoryPort: '636', returnMode: 'review', returnEvidence: '', confirmations: p.confirmations }))
  const applied = applyNetworkProfile(p, profile)
  assert.deepEqual(applied.endpoints.hosts, originalHosts)
  assert.equal(applied.endpoints.dns.addresses, '192.0.2.53')
  assert.equal(applied.details.firewallReturnMode, 'review')
  assert.equal(applied.details.firewallReturnEvidence, '')
  assert.ok(Object.values(applied.confirmations).every(v => v === false))
  assert.equal(e.generatePlan(applied).ready, false)
  assert.ok(applied.details.sharedServicesEvidence.includes(profile.scope))
  assert.throws(() => readNetworkProfile(JSON.stringify({ ...profile, returnMode: 'stateful', returnEvidence: '' })), /confirmation reference/)
  assert.throws(() => readNetworkProfile('x'.repeat(100001)), /100 KB/)
  assert.throws(() => readNetworkProfile(JSON.stringify({ ...profile, returnMode: 'allow-all' })), /Invalid network profile choices/)
  const stateful = applyNetworkProfile(p, { ...profile, returnMode: 'stateful', returnEvidence: 'TEST supplied reviewer/date, policy IDs and TCP/ICMP evidence' })
  assert.ok(stateful.details.firewallReturnEvidence.includes(profile.reference))
  assert.equal(readProject(e.exportAssessment(stateful, {}, e.generatePlan(stateful))).input.details.firewallReturnEvidence, stateful.details.firewallReturnEvidence)
})

test('stateful selection needs a recorded firewall-team reference and preserves it in every export', () => {
  const p = sample(); p.details.firewallReturnEvidence = ''
  assert.equal(find(p, r => r.id === 'csv-0054').status, 'unresolved')
  assert.ok(require('../../src/firewall/guidance.ts').guidedQuestions(p).find(q => q.id === 'returnTraffic').missing.length)
  for (const key of Object.keys(p.confirmations)) p.confirmations[key] = true
  assert.equal(e.generatePlan(p).ready, false)
  p.details.firewallReturnEvidence = 'NET-TEST-FIXTURE: reviewer/date, policy IDs, all relevant paths and TCP/ICMP evidence'
  const plan = e.generatePlan(p)
  assert.equal(find(p, r => r.id === 'csv-0054').status, 'included')
  assert.ok(teamRequestRows(plan, p).every(row => row[15].includes(p.details.firewallReturnEvidence)))
  assert.ok(e.exportRulesCsv(plan, p).includes(p.details.firewallReturnEvidence))
  assert.ok(exportWordTableCsv(plan, p).includes(p.details.firewallReturnEvidence))
  const saved = e.exportAssessment(p, {}, plan)
  assert.equal(readProject(saved).input.details.firewallReturnEvidence, p.details.firewallReturnEvidence)
  const malformed = JSON.parse(saved); malformed.input.details.firewallReturnEvidence = 'x'.repeat(2001)
  assert.throws(() => readProject(JSON.stringify(malformed)), /Invalid deployment detail/)
})

test('firewall-team note contains current scope and unanswered response fields without claiming approval', () => {
  const { buildReplyHandlingNote } = require('../../src/firewall/replyHandling.ts')
  const p = sample(); p.details.firewallReturnMode = 'review'; p.details.firewallReturnEvidence = ''
  const note = buildReplyHandlingNote(p, e.generatePlan(p))
  assert.ok(note.includes(p.name) && note.includes('198.51.100.11') && note.includes('192.0.2.21'))
  assert.ok(note.includes('csv-0054') && note.includes('9300'))
  assert.ok(note.includes('TCP connection tracking and matching return traffic: YES / NO / NOT CONFIRMED'))
  assert.ok(note.includes('IPv4 ICMP Echo request/reply tracking: YES / NO / NOT CONFIRMED'))
  assert.ok(note.includes('same client source port') && note.includes('type 8/code 0') && note.includes('type 0/code 0'))
  assert.ok(note.includes('stateless') && note.includes('NAT') && note.includes('HA'))
  assert.ok(note.includes('not an implementation approval'))
  assert.ok(note.includes('firewall-team confirmation: not supplied / not confirmed'))
})

test('all eleven scoped direction/ICMP records calculate without illustrative decisions', () => {
  const { DIRECTION_ICMP_RESOLUTIONS, directionResolution } = require('../../src/firewall/sourceClarifications.ts')
  const p = sample(); p.foundation = 'Foundation Central'; p.details.clusterCreation2200 = 'yes'; p.guidedAnswers.smsp = 'no'
  for (const id of DIRECTION_ICMP_RESOLUTIONS.records) {
    const a = find(p, r => r.id === id)
    assert.equal(a.status, 'included', `${id}: ${a.reasons}`)
    assert.equal(a.reviewed, false)
    assert.ok(a.rules.every(r => r.purposes.join().includes('Documentation resolution:')), id)
    if (id === 'csv-0046') assert.ok(a.rules.some(r => r.direction.includes('reverse UDP')), id)
    else assert.ok(a.rules.every(r => !r.direction.includes('reverse initiation')), id)
    assert.equal(directionResolution({ ...a.record, ports: '54321' }), undefined, 'changed source shape must not inherit a resolution')
  }
  const icmp = find(p, r => r.id === 'csv-1285')
  assert.ok(icmp.rules.some(r => r.port === 'type 8 code 0' && r.sources.includes('192.0.2.21') && r.destinations.includes('198.51.100.10') && r.destinations.includes('198.51.100.21')))
  assert.equal(icmp.rules.length, 1); assert.ok(icmp.rules[0].direction.includes('statefully tracked'))
  assert.ok(icmp.rules.every(r => !r.destinations.includes('198.51.100.11') && !r.sources.includes('198.51.100.11')))
  p.endpoints.hosts.addresses = '2001:db8::21'
  assert.equal(find(p, r => r.id === 'csv-1285').status, 'unresolved')
})

test('documented TCP listeners do not create reverse service-port openings', () => {
  const p = sample(); p.details.clusterCreation2200 = 'yes'; p.guidedAnswers.smsp = 'no'
  for (const id of ['csv-0054', 'csv-0055', 'csv-1275', 'csv-1294', 'csv-1295', 'csv-1296']) {
    const a = find(p, r => r.id === id)
    assert.equal(a.status, 'included', id)
    assert.ok(a.rules.every(r => r.sources.every(s => s.startsWith('198.51.100.1')) && r.destinations.every(d => d.startsWith('192.0.2.2'))), id)
    assert.ok(a.rules.every(r => r.direction.includes('stateful replies')), id)
    assert.ok(a.rules.every(r => r.purposes.join().includes('https://portal.nutanix.com/kb/000012044')), id)
  }
  const atlas = find(p, r => r.id === 'csv-1321')
  assert.ok(atlas.rules.every(r => r.destinations.every(d => d.startsWith('192.0.2.2'))))
  const gateway = find(p, r => r.id === 'csv-1329')
  assert.ok(gateway.rules.every(r => r.sources.every(s => s.startsWith('192.0.2.2')) && r.port === '2200' && r.phase === 'Deployment'))
  const mercury = find(p, r => r.id === 'csv-0054').record
  assert.equal(e.assessRecord(mercury, p, { [mercury.id]: review(p, { direction: 'both' }) }).status, 'unresolved')
  assert.equal(e.assessRecord(mercury, p, { [mercury.id]: review(p, { sourceRoles: ['pcNodes'], destinationRoles: ['cvms'] }) }).status, 'unresolved')
  p.details.firewallReturnMode = 'review'
  assert.equal(find(p, r => r.id === 'csv-0054').status, 'unresolved')
  p.details.firewallReturnMode = 'stateless'
  assert.equal(find(p, r => r.id === 'csv-0054').status, 'unresolved')
  assert.ok(e.generatePlan(p).issues.some(s => s.includes('stateless')))
})

test('administrator ICMP is a declared ping workflow, not an inferred all-types vendor rule', () => {
  const p = sample(), original = e.catalogue.records.find(r => r.id === 'csv-0035')
  p.details.adminDiagnostics = 'review'
  assert.equal(e.assessRecord(original, p).status, 'unresolved')
  p.details.adminDiagnostics = 'none'
  assert.equal(e.assessRecord(original, p).status, 'excluded')
  assert.equal(find(p, r => r.id === 'csv-1285').status, 'included', 'PC health monitoring is independent')
  p.details.adminDiagnostics = 'ping'; p.details.adminDiagnosticsEvidence = ''
  assert.equal(e.assessRecord(original, p).status, 'unresolved')
  p.details.adminDiagnosticsEvidence = 'Unit fixture approved ping-only runbook'
  const ping = e.assessRecord(original, p)
  assert.equal(ping.status, 'included'); assert.equal(ping.rules.length, 1)
  assert.equal(ping.rules[0].protocol, 'ICMP'); assert.equal(ping.rules[0].port, 'type 8 code 0')
  assert.deepEqual(ping.rules[0].sources, ['192.0.2.70'])
  assert.ok(ping.rules[0].direction.includes('type 0/code 0'))
  assert.ok(ping.rules[0].purposes.join().includes('Unit fixture approved ping-only runbook'))
  assert.equal(e.assessRecord(original, p, { [original.id]: review(p, { protocol: 'ICMP', ports: 'ICMP Type 3' }) }).status, 'unresolved')
  p.details.adminDiagnostics = 'other'
  assert.equal(e.assessRecord(original, p).status, 'unresolved')
  assert.ok(require('../../src/firewall/guidance.ts').guidedQuestions(p).find(q => q.id === 'adminDiagnostics').missing.length > 0)
})

test('new transport/diagnostic answers round-trip, reject malformed choices and clear v6 approvals', () => {
  const p = sample(), saved = JSON.parse(e.exportAssessment(p, {}, e.generatePlan(p)))
  assert.equal(readProject(JSON.stringify(saved)).input.details.firewallReturnMode, 'stateful')
  saved.input.details.adminDiagnostics = 'all-types'
  assert.throws(() => readProject(JSON.stringify(saved)), /Invalid deployment detail/)
  saved.input.details.adminDiagnostics = 'ping'; saved.evaluationVersion = 7
  for (const k of Object.keys(saved.input.confirmations)) saved.input.confirmations[k] = true
  delete saved.input.details.adminDiagnostics; delete saved.input.details.firewallReturnMode
  const legacy = readProject(JSON.stringify(saved))
  assert.equal(legacy.input.details.adminDiagnostics, 'review'); assert.equal(legacy.input.details.firewallReturnMode, 'review')
  assert.ok(Object.values(legacy.input.confirmations).every(v => !v)); assert.deepEqual(legacy.decisions, {})
})

test('six ZTF path answers generate only configured endpoint subsets, ports and lifetimes', () => {
  const { ZTF_PATHS } = require('../../src/firewall/ztfPaths.ts')
  const p = sample(); p.foundation = 'Foundation Central'
  for (const [id, def] of Object.entries(ZTF_PATHS)) {
    p.features[def.feature] = 'yes'
    const path = p.ztfPaths[id]
    Object.assign(path, { use: 'yes', destinationRole: def.destinations[0], sources: p.endpoints[path.sourceRole].addresses.split('\n')[0], destinations: p.endpoints[def.destinations[0]].addresses.split('\n')[0], port: id === 'ztf-ui' ? '443' : '8443', phase: 'Deployment', evidence: 'Unit fixture installed workflow configuration reference' })
    const a = find(p, r => r.id === id)
    assert.equal(a.status, 'included', `${id}: ${a.reasons}`)
    assert.deepEqual(a.rules[0].destinations, [path.destinations]); assert.deepEqual(a.rules[0].sources, [path.sources])
    assert.equal(a.rules[0].port, path.port); assert.equal(a.rules[0].expiry, p.expiry)
    path.destinations = '192.0.2.199'; assert.equal(find(p, r => r.id === id).status, 'unresolved')
    path.use = 'no'; assert.equal(find(p, r => r.id === id).status, 'excluded')
    path.use = 'review'; assert.equal(find(p, r => r.id === id).status, 'unresolved')
  }
})

test('ZTF confirmations and legacy illustrative decisions cannot replace missing path answers', () => {
  const p = sample(); for (const k of Object.keys(p.confirmations)) p.confirmations[k] = true
  const plan = e.generatePlan(p, { 'ztf-pe-api': review(p) })
  assert.equal(plan.assessments.find(a => a.record.id === 'ztf-pe-api').status, 'unresolved')
  assert.equal(plan.ready, false)
  const saved = JSON.parse(e.exportAssessment(p, {}, plan)); saved.input.ztfPaths['ztf-pe-api'].sourceRole = '__proto__'
  assert.throws(() => readProject(JSON.stringify(saved)), /ZTF path role/)
  saved.input.ztfPaths = p.ztfPaths; saved.input.ztfPaths['ztf-pe-api'].evidence = 'x'.repeat(2001)
  assert.throws(() => readProject(JSON.stringify(saved)), /ZTF path configuration/)
  saved.input.ztfPaths = undefined; saved.evaluationVersion = 7
  const legacy = readProject(JSON.stringify(saved))
  assert.equal(legacy.input.ztfPaths['ztf-pe-api'].use, 'review'); assert.deepEqual(legacy.decisions, {})
  assert.ok(Object.values(legacy.input.confirmations).every(v => !v))
})

test('internal PC and PE services use node addresses without VIP alias expansion', () => {
  const p = sample()
  for (const id of ['csv-0050', 'csv-0059', 'csv-1282', 'csv-1333']) {
    const a = find(p, r => r.id === id)
    assert.equal(a.status, 'included', id)
    assert.ok(a.rules.every(r => !r.sources.includes('192.0.2.20') && !r.sources.includes('198.51.100.10') && !r.destinations.includes('192.0.2.20') && !r.destinations.includes('198.51.100.10')), id)
  }
  assert.ok(find(p, r => r.id === 'csv-0025').rules.some(r => r.destinations.includes('198.51.100.10')))
})
test('actual image protocol selects the documented node-to-image-server path automatically', () => {
  const p = sample(); p.foundation = 'Foundation Central'; p.details.imageProtocol = 'https'
  p.details.imageUrl = 'https://images.example.invalid/aos.iso'
  assert.equal(find(p, r => r.id === 'csv-0356').status, 'excluded')
  assert.equal(find(p, r => r.id === 'csv-0355').status, 'included')
  p.details.imageProtocol = 'http'
  p.details.imageUrl = 'http://images.example.invalid/aos.iso'
  assert.equal(find(p, r => r.id === 'csv-0355').status, 'excluded')
  const http = find(p, r => r.id === 'csv-0356')
  assert.equal(http.status, 'included')
  assert.ok(http.rules.every(r => r.port === '80' && r.destinations.includes('192.0.2.40') && !r.sources.includes('192.0.2.70')))
  assert.match(http.rules[0].purposes.join(), /HTTP download/)
  assert.match(http.record.description, /browser/)
})

test('FC image ports come from the configured URLs, including opposite-protocol redirects', () => {
  const p = sample(); p.foundation = 'Foundation Central'
  Object.assign(p.details, { imageProtocol: 'http', imageUrl: 'http://images.example.invalid:8080/aos.iso' })
  assert.ok(find(p, r => r.id === 'csv-0356').rules.every(r => r.port === '8080'))
  p.details.imageProtocol = 'both'; p.details.imageRedirectUrl = 'https://images.example.invalid:8443/aos.iso'
  assert.ok(find(p, r => r.id === 'csv-0355').rules.every(r => r.port === '8443'))
  p.details.imageRedirectUrl = ''
  assert.equal(find(p, r => r.id === 'csv-0355').status, 'unresolved')
})
test('vendor ambiguities cannot be included by a general acknowledgement or local evidence', () => {
  const p = sample(), r = e.catalogue.records.find(r => r.id === 'csv-0174')
  assert.equal(e.assessRecord(r, p, { [r.id]: review(p) }).status, 'unresolved')
  assert.equal(e.assessRecord(r, p, { [r.id]: review(p, { evidenceKind: 'configuration', evidenceReference: 'Local design document' }) }).status, 'unresolved')
  const decision = review(p, { protocol: 'TCP', sourceRoles: ['cvms'], destinationRoles: ['cvms'], evidenceKind: 'vendor', evidenceReference: 'Nutanix case: UNIT-FIXTURE-NOT-REAL' })
  const a = e.assessRecord(r, p, { [r.id]: decision })
  assert.equal(a.status, 'included'); assert.deepEqual(a.rules.map(x => x.protocol), ['TCP'])
  assert.match(a.rules[0].purposes.join(), /UNIT-FIXTURE-NOT-REAL/)
})
test('PC backplane, hardware service and node-creation paths use distinct deployment roles', () => {
  const p = sample(); p.endpoints.pcNodes.addresses = '192.0.2.21\n192.0.2.22'; p.details.hardwareService = 'yes'
  const backplane = find(p, r => r.id === 'csv-1355')
  assert.equal(backplane.status, 'unresolved'); assert.deepEqual(backplane.sourceRoles, ['pcBackplane'])
  p.endpoints.pcBackplane = { addresses: '192.0.2.121\n192.0.2.122', zone: 'Peer network' }
  assert.ok(find(p, r => r.id === 'csv-1355').rules.every(r => r.sources.every(x => x.startsWith('192.0.2.12'))))
  assert.deepEqual(find(p, r => r.id === 'csv-1370').destinationRoles, ['pcHardwareService'])
  p.bootstrapMode = 'separate'; p.details.clusterCreation2200 = 'yes'; p.endpoints.bootstrap = { addresses: '198.51.100.41', zone: 'Bootstrap' }
  const create = find(p, r => r.id === 'csv-1329')
  assert.deepEqual(create.destinationRoles, ['bootstrap']); assert.equal(create.phase, 'Deployment')
  p.details.clusterCreation2200 = 'no'; assert.equal(find(p, r => r.id === 'csv-1329').status, 'excluded')
})
test('local DHCP exclusion needs topology evidence and relay paths require cluster inputs', () => {
  const p = sample(); p.foundation = 'Foundation Central'; p.details.dhcpPath = 'same-l2'
  assert.equal(find(p, r => r.id === 'csv-0357').status, 'unresolved')
  p.details.dhcpEvidence = 'Unit fixture: no firewall or ACL on this DHCP broadcast path'
  assert.equal(find(p, r => r.id === 'csv-0357').status, 'excluded')
  p.details.dhcpPath = 'relay'; assert.equal(find(p, r => r.id === 'csv-0357').status, 'unresolved')
})
test('deployment answers round-trip with strict validation and legacy approvals are invalidated', () => {
  const p = sample(); p.details.imageProtocol = 'https'; p.details.imageUrl = 'https://images.example.invalid/aos.iso'
  const saved = JSON.parse(e.exportAssessment(p, {}, e.generatePlan(p)))
  assert.deepEqual(readProject(JSON.stringify(saved)).input.details, p.details)
  saved.input.details.dhcpPath = 'arbitrary'; assert.throws(() => readProject(JSON.stringify(saved)), /deployment detail/)
  saved.input.details.dhcpPath = 'review'; delete saved.evaluationVersion; delete saved.input.details
  for (const key of Object.keys(saved.input.confirmations)) saved.input.confirmations[key] = true
  const legacy = readProject(JSON.stringify(saved))
  assert.equal(legacy.input.details.imageProtocol, 'review'); assert.ok(Object.values(legacy.input.confirmations).every(v => !v)); assert.deepEqual(legacy.decisions, {})
})
test('checklist separates required inputs, vendor ambiguities and local workflow verification', () => {
  const { reviewQueues } = require('../../src/firewall/reviewNeeds.ts')
  const p = sample(), queues = reviewQueues(e.generatePlan(p))
  assert.ok(!queues.find(q => q.category === 'Vendor ambiguity').entries.some(a => ['csv-1284', 'csv-0356', 'csv-0357'].includes(a.record.id)))
  assert.ok(queues.find(q => q.category === 'Required deployment input').entries.some(a => a.record.id === 'ztf-pe-api'))
  const { guidedQuestions } = require('../../src/firewall/guidance.ts')
  assert.ok(guidedQuestions(p).find(q => q.id === 'buildEvidence').missing.length)
  p.details.imageUrl = 'https://user:secret@images.example.invalid/aos.iso?token=secret'
  assert.ok(guidedQuestions(p).find(q => q.id === 'imagingEvidence').missing.some(s => s.includes('without credentials')))
  assert.equal(e.generatePlan(p).ready, false)
})

test('all 1484 original records and 77 sections survive the import', () => {
  assert.equal(e.catalogue.records.length, 1484); assert.equal(e.catalogue.sections.length, 77)
  assert.equal(new Set(e.catalogue.records.map(r => r.id)).size, 1484)
  assert.equal(e.catalogue.records.filter(r => r.section === 'Prism Central').length, 117)
  assert.equal(e.catalogue.records.filter(r => r.section === 'Foundation').length, 22)
  assert.match(e.catalogue.source.sha256, /^[a-f0-9]{64}$/)
  assert.ok(e.catalogue.records.some(r => r.endLine > r.line))
})
test('complete coverage accounting is exhaustive and mutually exclusive', () => {
  const p = e.generatePlan(sample())
  assert.equal(p.assessments.length, 1493)
  assert.equal(Object.values(p.counts).reduce((a, b) => a + b), 1493)
  assert.ok(p.counts.included > 20); assert.ok(p.counts.unresolved > 0)
  assert.equal(p.ready, false)
})
test('empty inventory cannot produce a ready plan', () => {
  const p = e.generatePlan(e.emptyPlan())
  assert.equal(p.ready, false); assert.equal(p.rules.length, 0)
  assert.ok(p.issues.some(i => i.includes('DNS')))
})
test('DNS uses every host and both TCP and UDP, without reverse initiation', () => {
  const p = sample(), a = find(p, r => r.section === 'AHV' && r.ports === '53')
  assert.equal(a.status, 'included'); assert.equal(a.rules.length, 2)
  assert.deepEqual(a.rules.map(r => r.protocol).sort(), ['TCP', 'UDP'])
  for (const r of a.rules) { assert.equal(r.sources.length, 3); assert.equal(r.destinations.length, 2); assert.equal(r.sourceZone, 'Site management'); assert.equal(r.destinationZone, 'Shared services') }
})
test('NTP host and CVM roles remain separate; no broad cluster subnet substitution', () => {
  const p = e.generatePlan(sample())
  const rules = p.rules.filter(r => r.port === '123' && r.destinations.includes('192.0.2.123'))
  assert.ok(rules.some(r => r.sources.includes('198.51.100.21')))
  assert.ok(rules.some(r => r.sources.includes('198.51.100.11')))
  assert.ok(rules.every(r => r.protocol === 'UDP' && !r.sources.some(s => s.includes('/'))))
})
test('LDAPS selects 636 for PE, excludes other directory modes and Hyper-V rules', () => {
  const p = sample()
  const ldap = e.generatePlan(p).assessments.filter(a => a.record.section === 'AOS' && /ldap/i.test(a.record.service))
  assert.equal(ldap.filter(a => a.status === 'included').length, 1)
  assert.equal(ldap.find(a => a.status === 'included').record.ports, '636')
  assert.ok(ldap.find(a => a.status === 'included').rules.every(r => !r.sources.includes('198.51.100.21')))
  assert.equal(find(p, r => r.service === 'Hyper-V').status, 'excluded')
})
test('all five Foundation profiles select their complete own sections', () => {
  for (const section of e.catalogue.sections.filter(s => s.startsWith('Foundation'))) {
    const p = sample(); p.foundation = section
    const plan = e.generatePlan(p)
    const selected = plan.assessments.filter(a => a.record.section === section)
    assert.equal(selected.length, e.catalogue.records.filter(r => r.section === section).length)
    assert.ok(selected.some(a => a.status !== 'excluded'))
    assert.ok(plan.assessments.filter(a => a.record.section.startsWith('Foundation') && a.record.section !== section).every(a => a.status === 'excluded'))
  }
})
test('callbacks originate at the host or BMC, not Foundation', () => {
  const a = find(sample(), r => r.section === 'Foundation' && r.ports === '8000' && r.source === 'Hypervisor Host')
  assert.equal(a.status, 'included')
  assert.deepEqual(a.rules[0].sources, ['198.51.100.21', '198.51.100.22', '198.51.100.23'])
  assert.deepEqual(a.rules[0].destinations, ['192.0.2.30'])
})
test('HTTPS boot is conditional; FCA 2.1 BMC media paths are calculated', () => {
  const p = sample()
  assert.equal(find(p, r => r.section === 'Foundation' && r.ports === '8001').status, 'excluded')
  p.features.httpsBoot = 'yes'
  assert.equal(find(p, r => r.section === 'Foundation' && r.ports === '8001').status, 'included')
  p.foundation = 'Foundation Central Appliance 2.1'
  const a = find(p, r => r.section === p.foundation && r.source === 'BMC')
  assert.equal(a.status, 'included'); assert.equal(a.rules[0].port, '9440')
  assert.equal(a.rules[0].sources.length, 3)
})
test('separate bootstrap inventory is required when selected', () => {
  const p = sample(); p.bootstrapMode = 'separate'
  const a = find(p, r => r.section === 'Foundation' && r.destination === 'Controller VM or DiscoveryOS' && r.ports === '22')
  assert.equal(a.status, 'unresolved'); assert.ok(a.reasons.some(s => s.includes('bootstrap')))
})
test('bidirectional initiation expands explicitly; stateful responses alone do not', () => {
  const p = sample()
  assert.equal(e.assessRecord(raw({ bidirectional: false }), p).rules.length, 1)
  const a = e.assessRecord(raw({ bidirectional: true }), p)
  assert.equal(a.status, 'unresolved')
  const resolved = e.assessRecord(a.record, p, { 'test-rule': review(p, { direction: 'both' }) })
  assert.equal(resolved.rules.length, 2)
  assert.ok(resolved.rules[1].sources.includes('198.51.100.11'))
})
test('same-zone paths stay in the plan and local/self-only paths produce no network rule', () => {
  const p = sample(), a = e.assessRecord(raw({}), p)
  assert.equal(a.status, 'included'); assert.equal(a.rules[0].sourceZone, a.rules[0].destinationZone)
  p.endpoints.hosts.addresses = '198.51.100.21'
  assert.equal(e.assessRecord(raw({ destination: 'AHV host' }), p).rules.length, 0)
})
test('verified vendor version restriction reconciles the generic Narsil entry for AOS 7.5+', () => {
  const p = sample()
  const retired = find(p, r => r.section === 'AOS' && r.ports === '2121' && r.description.includes('7.5'))
  assert.equal(retired.status, 'excluded')
  const unversioned = find(p, r => r.section === 'AOS' && r.ports === '2121' && !r.description.includes('7.5'))
  assert.equal(unversioned.status, 'excluded')
  assert.match(unversioned.reasons.join(' '), /explicit vendor version restriction/)
  assert.equal(unversioned.record.description, 'The port is used for VM management RPC.')
  p.aosVersion = '7.4'; assert.equal(find(p, r => r.id === retired.record.id).status, 'included')
  assert.equal(find(p, r => r.id === unversioned.record.id).status, 'unresolved')
})

test('Narsil exemption has version boundaries, rejects stale inclusions and does not remove other 2121 profiles', () => {
  const p = sample(), r = e.catalogue.records.find(r => r.id === 'csv-0043')
  for (const version of ['7.5', '7.5.0.1', '7.6']) {
    p.aosVersion = version
    assert.equal(e.assessRecord(r, p).status, 'excluded')
    assert.equal(e.assessRecord(r, p, { [r.id]: review(p) }).status, 'unresolved')
    assert.equal(e.assessRecord(r, p, { [r.id]: review(p, { action: 'exclude' }) }).status, 'excluded')
  }
  p.aosVersion = ''
  assert.equal(e.assessRecord(r, p).status, 'unresolved')
  p.aosVersion = '7.6'; p.products.push('DR - Disaster Recovery (formerly Leap)'); p.features.dr = 'yes'
  for (const id of ['csv-0166', 'csv-0167']) {
    const dr = e.catalogue.records.find(r => r.id === id)
    assert.notEqual(e.assessRecord(dr, p).status, 'excluded')
    assert.equal(e.assessRecord(dr, p, { [id]: review(p, { direction: 'forward' }) }).status, 'included')
  }
  const evidence = JSON.parse(e.exportAssessment(p, {}, e.generatePlan(p)))
  assert.equal(evidence.sourceClarifications[0].id, 'nutanix-narsil-2121-aos-7-5')
})
test('PC scale-out and pc.2024.3 guards use node membership and versions', () => {
  const p = sample(); p.endpoints.pcNodes.addresses = '192.0.2.21'
  assert.equal(find(p, r => r.section === 'Prism Central' && r.ports === '2888').status, 'excluded')
  p.pcVersion = '2024.2'
  assert.equal(find(p, r => r.section === 'Prism Central' && r.ports === '9463').status, 'excluded')
})
test('DHCP is resolved to UDP from documentation; users supply topology, not transport decisions', () => {
  const p = sample(); p.foundation = 'Foundation Central'; p.endpoints.dhcp = { addresses: '192.0.2.67', zone: 'Services' }
  const a = find(p, r => r.section === 'Foundation Central' && r.service === 'DHCP')
  assert.equal(a.status, 'unresolved'); assert.ok(a.reasons.some(s => s.includes('DHCP network path')))
  Object.assign(p.details, { dhcpPath: 'routed', dhcpClients: 'node', dhcpEvidence: 'Unit fixture: filtered shared client/server layer-2 segment', dhcpClientScope: 'EXAMPLE VLAN 120 / client interface; Site management zone only' })
  const result = e.assessRecord(a.record, p)
  assert.equal(result.status, 'included'); assert.ok(result.rules.every(r => r.protocol === 'UDP'))
  assert.ok(result.rules.some(r => r.sourcePort === '68' && r.port === '67'))
  assert.ok(result.rules.some(r => r.sourcePort === '67' && r.port === '68'))
  for (const r of result.rules.filter(r => r.sources.includes('0.0.0.0/32') || r.destinations.includes('255.255.255.255/32'))) assert.match(r.networkScope, /VLAN 120/)
  assert.equal(result.record.protocol, 'TCP')
})

test('documented 9440 baseline retains UDP and TCP without a vendor decision and scopes the reconciliation', () => {
  const { vendorQuestions } = require('../../src/firewall/reviewNeeds.ts')
  const p = sample()
  for (const id of ['csv-0053', 'csv-1273', 'csv-1284']) {
    const a = find(p, r => r.id === id)
    assert.equal(a.status, 'included'); assert.deepEqual(vendorQuestions(a.record), [])
    assert.deepEqual([...new Set(a.rules.map(r => r.protocol))].sort(), ['TCP', 'UDP'])
    if (id === 'csv-1284') assert.ok(a.rules.every(r => r.sources.includes('192.0.2.70')))
    else assert.ok(a.rules.some(r => r.direction.includes('reverse')))
  }
  const other = { ...e.catalogue.records.find(r => r.id === 'csv-1284'), id: 'csv-unrelated', section: 'Other' }
  assert.ok(vendorQuestions(other).length)
})

test('DHCP relay generation includes relay 67/67 and direct lease renewals without broadcast leakage', () => {
  const p = sample(); p.foundation = 'Foundation Central'
  p.endpoints.dhcp = { addresses: '192.0.2.67', zone: 'DHCP services' }; p.endpoints.dhcpRelay = { addresses: '198.51.100.1', zone: 'Relay network' }
  Object.assign(p.details, { dhcpPath: 'relay', dhcpClientFiltering: 'no', dhcpClients: 'node', dhcpEvidence: 'EXAMPLE relay topology; client segment unfiltered' })
  const a = find(p, r => r.id === 'csv-0357')
  assert.equal(a.status, 'included'); assert.equal(a.rules.length, 4)
  assert.equal(a.rules.filter(r => r.sourcePort === '67' && r.port === '67').length, 2)
  assert.ok(a.rules.some(r => r.sourcePort === '68' && r.port === '67' && r.destinations.includes('192.0.2.67')))
  assert.ok(a.rules.every(r => !r.sources.includes('0.0.0.0/32') && !r.destinations.includes('255.255.255.255/32')))
  p.details.dhcpClientFiltering = 'yes'
  assert.equal(find(p, r => r.id === 'csv-0357').status, 'unresolved')
  p.details.dhcpClientScope = 'EXAMPLE interface VLAN120 / Site management; enforce only on this interface'
  const plan = e.generatePlan(p), filtered = plan.assessments.find(x => x.record.id === 'csv-0357')
  assert.equal(filtered.status, 'included'); assert.equal(filtered.rules.length, 6)
  assert.ok(filtered.rules.filter(r => r.destinations.includes('255.255.255.255/32')).every(r => !!r.networkScope))
  assert.ok(e.validateAddress('0.0.0.0/32', true)); assert.ok(e.validateAddress('255.255.255.255/32'))
  assert.match(e.exportRulesCsv(plan, p), /Fixed source port/)
  assert.match(exportTeamCsv(plan, p), /REQUIRED interface\/VLAN scope: EXAMPLE interface VLAN120/)
  const exported = JSON.parse(e.exportAssessment(p, {}, plan))
  assert.equal(exported.coverage.find(x => x.id === 'csv-0357').original.protocol, 'TCP')
  assert.ok(exported.sourceClarifications.some(x => x.id === 'prism-9440-fc-http-dhcp'))
})

test('Cisco Intersight exception and missing relay addresses are deployment inputs, not protocol ambiguity', () => {
  const p = sample(); p.foundation = 'Foundation Central'; p.details.dhcpPath = 'cisco-intersight'; p.details.dhcpEvidence = 'EXAMPLE Cisco UCS managed by Intersight'
  assert.equal(find(p, r => r.id === 'csv-0357').status, 'unresolved')
  p.hardware = 'Cisco'; assert.equal(find(p, r => r.id === 'csv-0357').status, 'excluded')
  p.details.dhcpPath = 'relay'; p.details.dhcpClientFiltering = 'no'; p.details.dhcpClients = 'node'
  const a = find(p, r => r.id === 'csv-0357')
  assert.equal(a.status, 'unresolved'); assert.match(a.reasons.join(), /DHCP relay/)
  const { vendorQuestions } = require('../../src/firewall/reviewNeeds.ts'); assert.deepEqual(vendorQuestions(a.record), [])
})

test('DHCP pre-address and broadcast ticket rows inherit scoped client metadata and conflicting sites block export readiness', () => {
  const p = sample(); p.foundation = 'Foundation Central'; p.request.templateMetadata = true
  p.endpoints.dhcp = { addresses: '192.0.2.67', zone: 'DHCP services', names: 'dhcp.example.invalid', location: 'EXAMPLE central site', segment: 'DHCP services' }
  Object.assign(p.details, { dhcpPath: 'routed', dhcpClients: 'node-host', dhcpEvidence: 'EXAMPLE filtered shared client/server segment', dhcpClientScope: 'EXAMPLE VLAN120 interface / Site management zone' })
  const plan = e.generatePlan(p), rows = teamRequestRows(plan, p).filter(r => ['67','68'].includes(r[13]))
  assert.ok(rows.some(r => r[3].includes('0.0.0.0/32') && r[2].includes('before address assignment')))
  assert.ok(rows.some(r => r[8].includes('255.255.255.255/32') && r[7].includes('limited broadcast')))
  for (const row of rows) for (const column of [5,6,10,11]) assert.ok(row[column], `missing DHCP metadata column ${column}`)
  assert.ok(rows.every(r => r[15].includes('VLAN120') || !r[3].includes('0.0.0.0/32')))
  p.endpoints.hosts.location = 'EXAMPLE different site in same claimed zone'
  assert.ok(e.generatePlan(p).issues.some(s => s.includes('conflicting client site/segment metadata')))
})
test('ICMP port zero is never emitted as a TCP/UDP firewall rule', () => {
  const p = sample(), a = find(p, r => r.section === 'AOS' && r.service === 'ICMP')
  assert.equal(a.status, 'included')
  assert.equal(a.rules[0].port, 'type 8 code 0')
  const d = review(p, { protocol: 'ICMP', ports: 'ICMP Type 8' })
  const corrected = e.assessRecord(a.record, p, { [a.record.id]: d })
  assert.equal(corrected.status, 'included'); assert.equal(corrected.rules[0].protocol, 'ICMP'); assert.equal(corrected.rules[0].port, 'type 8 code 0')
})
test('configurable ports, optional transports and invalid ranges are not guessed', () => {
  for (const port of ['0', '65536', '100-99', 'Configurable', '22 or 443', '443;22']) assert.ok(e.parseTransport('TCP', port).error)
  assert.ok(e.parseTransport('TCP or UDP', '443').error)
  assert.ok(e.parseTransport('HTTPS', '443').error)
  assert.deepEqual(e.parseTransport('TCP and UDP', '111, 2049').ports, ['111', '2049'])
  assert.deepEqual(e.parseTransport('TCP', '49152 to 49215').ports, ['49152-49215'])
})
test('unrestricted sources, wildcards, malformed IPs and injection-like addresses are rejected', () => {
  for (const value of ['Any', '*', '0.0.0.0/0', '::/0', '*.example.com', '300.1.1.1', '1.2.3', 'https://a.example.com', 'x.example.com<script>']) assert.ok(e.validateAddress(value, true), value)
  for (const value of ['192.0.2.1', '192.0.2.0/24', 'host.example.com', '2001:db8::1', '2001:db8::/64']) assert.equal(e.validateAddress(value, true), null, value)
})
test('missing addresses or zones and incorrect node counts block readiness', () => {
  const p = sample(); p.endpoints.hosts.zone = ''
  assert.equal(find(p, r => r.section === 'AHV' && r.ports === '53').status, 'unresolved')
  p.endpoints.bmc.addresses = '203.0.113.31'
  assert.ok(e.generatePlan(p).issues.some(s => s.includes('node counts')))
})
test('additional selected products retain every record for explicit applicability review', () => {
  const p = sample(); p.products.push('Files')
  const rows = e.generatePlan(p).assessments.filter(a => a.record.section === 'Files')
  assert.equal(rows.length, 47); assert.ok(rows.some(a => a.status === 'unresolved'))
})
test('ZTF paths are explicit local profiles and cannot infer cluster-initiated callbacks', () => {
  const p = sample(), plan = e.generatePlan(p)
  assert.equal(plan.assessments.find(a => a.record.id === 'ztf-pe-api').status, 'unresolved')
  assert.equal(plan.assessments.find(a => a.record.id === 'ztf-cvm-ssh').status, 'excluded')
  assert.ok(!plan.assessments.some(a => a.record.destination === 'ZTF execution hosts'))
})
test('cluster-to-BMC must be specified or excluded with meaningful hardware evidence', () => {
  const p = sample()
  assert.equal(e.generatePlan(p).assessments.find(a => a.record.id === 'cluster-bmc').status, 'unresolved')
  p.clusterBmc = 'local'; p.clusterBmcReason = 'Verified local in-band BMC design; no routed connection'
  assert.equal(e.generatePlan(p).assessments.find(a => a.record.id === 'cluster-bmc').status, 'excluded')
  p.clusterBmc = 'network'; p.clusterBmcPort = '623'
  const a = e.generatePlan(p).assessments.find(a => a.record.id === 'cluster-bmc')
  assert.equal(a.status, 'included'); assert.equal(a.rules[0].protocol, 'UDP')
})
test('review decisions are bound to deployment input and survive only confirmation changes', () => {
  const p = sample(), r = e.generatePlan(p).assessments.find(a => a.record.id === 'csv-1294').record
  const decisions = { [r.id]: review(p, { sourceRoles: ['cvms'], destinationRoles: ['pcNodes'] }) }
  assert.equal(e.assessRecord(r, p, decisions).status, 'included')
  p.confirmations.inventory = true; assert.equal(e.assessRecord(r, p, decisions).status, 'included')
  p.endpoints.cvms.addresses = '198.51.100.99'; assert.equal(e.assessRecord(r, p, decisions).status, 'unresolved')
})
test('readiness requires resolution and confirmations; draft exports never claim readiness', () => {
  const p = sample(), plan = e.generatePlan(p)
  assert.throws(() => e.exportRulesCsv(plan, p, true), /Resolve/)
  assert.match(e.exportRulesCsv(plan, p), /DRAFT - incomplete/)
  const decisions = Object.fromEntries(plan.assessments.filter(a => a.status === 'unresolved').map(a => [a.record.id, review(p, { action: 'exclude', reason: 'Unit fixture: explicit exclusion supported by reviewed design' })]))
  p.networkNotes = 'No NAT; same-zone traffic retained for ACL review'
  Object.assign(p.guidedAnswers, { bgp: 'no', smsp: 'no', cmsp: 'no', policyEngine: 'no', securityDownloads: 'no' })
  p.endpoints.dataServices = { addresses: '198.51.100.30', zone: 'Site management' }
  p.clusterBmc = 'local'; p.clusterBmcReason = 'Unit fixture: reviewed local hardware channel; no routed BMC access'
  Object.assign(p.details, { hardwareModel: 'Unit fixture server', bmcFirmware: 'Unit fixture firmware', compatibilityEvidence: 'Unit fixture compatibility design', networkEvidence: 'Unit fixture approved network design', sharedServicesEvidence: 'Unit fixture reviewed shared service coverage', imageUrl: 'https://images.example.invalid/aos.iso', imageProtocol: 'https', imageEvidence: 'Unit fixture HTTPS without redirects', nodeUi: 'no', migrationSsh: 'no', pcTimeSource: 'external', pcTimeEvidence: 'Unit fixture separate NTP server', clusterCreation2200: 'no', hardwareService: 'no', ztfVersion: 'unit-fixture', ztfEvidence: 'Unit fixture reviewed execution settings' })
  p.endpoints.pcBackplane = { addresses: '192.0.2.121\n192.0.2.122\n192.0.2.123', zone: 'PC backplane' }
  for (const path of Object.values(p.ztfPaths)) path.use = 'no'
  // Resolve newly gated direction/transport entries explicitly in this fixture.
  for (const a of e.generatePlan(p).assessments.filter(a => a.status === 'unresolved')) decisions[a.record.id] = review(p, { action: 'exclude', reason: 'Unit fixture: verified not part of this test deployment' })
  // Notes are material input: bind reviews to this final fixture input.
  for (const d of Object.values(decisions)) d.inputKey = e.inputKey(p)
  for (const key of Object.keys(p.confirmations)) p.confirmations[key] = true
  const resolved = e.generatePlan(p, decisions)
  assert.equal(resolved.ready, true)
  assert.match(e.exportRulesCsv(resolved, p, true), /Ready for firewall-team review/)
  assert.ok(resolved.rules.length > 0)
})
test('duplicate generated rules retain all contributing catalogue IDs', () => {
  const plan = e.generatePlan(sample())
  assert.ok(plan.rules.some(r => r.references.length > 1))
  const keys = plan.rules.map(r => JSON.stringify([r.sources, r.destinations, r.sourceZone, r.destinationZone, r.protocol, r.port, r.phase]))
  assert.equal(new Set(keys).size, keys.length)
})
test('CSV export neutralises formula injection and quotes delimiters', () => {
  for (const text of ['=HYPERLINK("x")', '+cmd', '-1+2', '@SUM(A1)', ' \t=1']) assert.ok(e.csvCell(text).startsWith('"\''))
  assert.equal(e.csvCell('plain,"quoted"'), '"plain,""quoted"""')
})
test('project round-trip retains full coverage, actual inputs and review bindings', () => {
  const p = sample(), decisions = { 'ztf-pe-api': review(p) }, plan = e.generatePlan(p, decisions)
  const json = e.exportAssessment(p, decisions, plan), loaded = readProject(json)
  assert.deepEqual(loaded.input, p)
  assert.equal(loaded.decisions['ztf-pe-api'].inputKey, e.inputKey(p))
  assert.equal(e.generatePlan(loaded.input, loaded.decisions).counts.included, plan.counts.included)
  assert.equal(JSON.parse(json).coverage.length, 1493)
})
test('imports reject source substitution, oversized content, unknown roles and malformed choices', () => {
  const p = sample(), json = e.exportAssessment(p, { 'ztf-pe-api': review(p) }, e.generatePlan(p))
  let doc = JSON.parse(json); doc.catalogueSource.sha256 = 'other'; assert.throws(() => readProject(JSON.stringify(doc)), /mismatch/)
  assert.throws(() => readProject(' '.repeat(2_000_001)), /limit/)
  doc = JSON.parse(json); doc.decisions['ztf-pe-api'].sourceRoles = ['__proto__']; assert.throws(() => readProject(JSON.stringify(doc)), /role/)
  doc = JSON.parse(json); doc.input.features.ssh = 'maybe'; assert.throws(() => readProject(JSON.stringify(doc)), /feature/)
})
test('imported stale decisions are dropped after an input edit', () => {
  const p = sample(), doc = JSON.parse(e.exportAssessment(p, { 'ztf-pe-api': review(p) }, e.generatePlan(p)))
  doc.input.name = 'Changed cluster'; assert.deepEqual(readProject(JSON.stringify(doc)).decisions, {})
})
test('Internet licensing is optional and air-gapped requests cannot silently retain Internet destinations', () => {
  const p = sample()
  const predicate = r => r.section === 'Prism Central' && r.destination === 'licensing-api.nutanix.com'
  assert.equal(find(p, predicate).status, 'excluded')
  p.features.licensing = 'yes'
  assert.equal(find(p, predicate).status, 'included')
  p.internetMode = 'airgap'
  const a = find(p, predicate)
  assert.equal(a.status, 'unresolved'); assert.ok(a.reasons.some(s => s.includes('internal mirror')))
  p.internetMode = 'connected'; p.externalZone = ''
  assert.equal(find(p, predicate).status, 'unresolved')
})
test('non-AHV host coverage cannot claim ready status from an incomplete vendor profile', () => {
  const p = sample(); p.hypervisor = 'ESXi'
  const plan = e.generatePlan(p)
  assert.ok(plan.assessments.filter(a => a.record.section === 'AHV').every(a => a.status === 'excluded'))
  assert.ok(plan.issues.some(s => s.includes('no complete ESXi host profile')))
  assert.equal(plan.ready, false)
})
test('site-defined requirements generate actual rules, preserve evidence and round-trip safely', () => {
  const p = sample()
  p.customRules.push({ id: 'site-management-dns', name: 'PC DNS baseline', source: 'pcNodes', destination: 'dns', protocol: 'TCP/UDP', ports: '53', phase: 'Operation', purpose: 'Resolve service names from the approved PC nodes', reference: 'Approved site network design section 5.2' })
  const plan = e.generatePlan(p), row = plan.assessments.find(a => a.record.id === 'site-management-dns')
  assert.equal(row.status, 'included'); assert.equal(row.rules.length, 2)
  assert.ok(row.rules.every(r => r.sources.length === 3 && r.destinations.length === 2))
  const doc = e.exportAssessment(p, {}, plan), loaded = readProject(doc)
  assert.deepEqual(loaded.input.customRules, p.customRules)
  assert.equal(JSON.parse(doc).coverage.length, 1494)
  p.customRules[0].reference = ''
  assert.equal(e.generatePlan(p).assessments.find(a => a.record.id === 'site-management-dns').status, 'unresolved')
})
test('custom site-rule imports reject duplicate IDs and prototype role names', () => {
  const p = sample()
  p.customRules.push({ id: 'site-dns', name: 'DNS', source: 'pcNodes', destination: 'dns', protocol: 'TCP', ports: '53', phase: 'Operation', purpose: 'DNS for management node resolution', reference: 'Approved design document section 5' })
  const doc = JSON.parse(e.exportAssessment(p, {}, e.generatePlan(p)))
  doc.input.customRules.push(doc.input.customRules[0]); assert.throws(() => readProject(JSON.stringify(doc)), /site rule ID/)
  doc.input.customRules.pop(); doc.input.customRules[0].source = '__proto__'; assert.throws(() => readProject(JSON.stringify(doc)), /site rule roles/)
})
test('node membership cannot be replaced with a CIDR and equivalent IPv6 duplicates are detected', () => {
  const p = sample(); p.endpoints.hosts.addresses = '198.51.100.0/24'
  assert.ok(e.generatePlan(p).issues.some(s => s.includes('individual node/VIP')))
  p.endpoints.hosts.addresses = '2001:db8::1'; p.endpoints.cvms.addresses = '2001:0db8:0:0:0:0:0:1'
  assert.ok(e.generatePlan(p).issues.some(s => s.includes('assigned to both')))
  assert.deepEqual(e.splitAddresses('DNS.EXAMPLE.COM dns.example.com'), ['dns.example.com'])
  p.endpoints.hosts.addresses = '198.51.100.21\n198.51.100.21'
  assert.ok(e.generatePlan(p).issues.some(s => s.includes('contains duplicate addresses')))
})
test('explicit reusable source clarifications recalculate new addresses and invalidate on profile changes', () => {
  const p = sample(), record = e.generatePlan(p).assessments.find(a => a.record.id === 'csv-1294').record
  const d = review(p, { evidenceKind: 'vendor', evidenceReference: 'Nutanix case: UNIT-REVIEW-BINDING-FIXTURE-NOT-REAL', sourceRoles: ['pcNodes'], destinationRoles: ['cvms'], scope: 'profile', inputKey: e.reviewKey(p, 'profile') }), decisions = { [record.id]: d }
  assert.equal(e.assessRecord(record, p, decisions).status, 'included')
  p.name = 'Next cluster'; p.endpoints.cvms.addresses = '198.51.100.41 198.51.100.42 198.51.100.43'
  const updated = e.assessRecord(record, p, decisions)
  assert.equal(updated.status, 'included'); assert.ok(updated.rules[0].destinations.includes('198.51.100.41'))
  assert.ok(!updated.rules[0].destinations.includes('198.51.100.11'))
  p.aosVersion = '7.5'; assert.equal(e.assessRecord(record, p, decisions).status, 'unresolved')
  p.aosVersion = '7.6'; p.endpoints.pcNodes.addresses += ' 192.0.2.24'
  assert.equal(e.assessRecord(record, p, decisions).status, 'unresolved')
})
test('project evidence preserves reusable review scope and its source-bound profile key', () => {
  const p = sample(), decisions = { 'csv-1294': review(p, { sourceRoles: ['cvms'], destinationRoles: ['pcNodes'], scope: 'profile', inputKey: e.reviewKey(p, 'profile') }) }
  const loaded = readProject(e.exportAssessment(p, decisions, e.generatePlan(p, decisions)))
  assert.equal(loaded.decisions['csv-1294'].scope, 'profile')
  assert.equal(loaded.decisions['csv-1294'].inputKey, e.reviewKey(p, 'profile'))
  assert.ok(e.reviewKey(p, 'profile').includes(e.catalogue.source.sha256))
  assert.equal(e.generatePlan(loaded.input, loaded.decisions).assessments.find(a => a.record.id === 'csv-1294').status, 'included')
})
test('team request export follows the 16 input columns and proposes ADD without inferred removals', () => {
  const p = sample(), rows = teamRequestRows(e.generatePlan(p), p)
  assert.equal(TEAM_COLUMNS.length, 16); assert.ok(rows.length > 30)
  assert.ok(rows.every(row => row.length === 16 && row[1] === 'ADD'))
  assert.ok(rows.some(row => row[2].includes('hosts-1.example.invalid') && row[3].includes('198.51.100.21') && row[12] === 'UDP' && row[13] === '123'))
  assert.ok(rows.every(row => row[14] && row[15].includes('existing firewall implementation has not been verified')))
  assert.match(exportTeamCsv(e.generatePlan(p), p), /DRAFT - incomplete/)
  assert.throws(() => exportTeamCsv(e.generatePlan(p), p, true), /Complete/)
})
test('team format preserves name/address ordering and does not mix different site metadata', () => {
  const p = sample()
  p.endpoints.hosts.addresses = '198.51.100.23\n198.51.100.21\n198.51.100.22'
  p.endpoints.hosts.names = 'host-c\nhost-a\nhost-b'
  const dns = e.generatePlan(p).rules.filter(r => r.sources.includes('198.51.100.21') && r.port === '53')
  const rows = teamRequestRows({ ...e.generatePlan(p), rules: dns }, p)
  assert.deepEqual(rows[0][2].split('\n'), ['host-a', 'host-b', 'host-c'])
  p.endpoints.hosts.nat = '192.0.2.83\n192.0.2.81\n192.0.2.82'
  const withNat = teamRequestRows({ ...e.generatePlan(p), rules: dns }, p)
  assert.ok(withNat.some(r => r[3] === '198.51.100.21' && r[4] === '192.0.2.81' && r[2] === 'host-a'))
})
test('template metadata validation catches unlabelled extra addresses and missing site details', () => {
  const p = sample(); p.endpoints.cvms.names = 'node-a\nnode-b'
  assert.ok(e.generatePlan(p).issues.some(s => s.includes('2 names for 3 addresses')))
  p.endpoints.cvms.names = ''; p.request.templateMetadata = true
  assert.ok(e.generatePlan(p).issues.some(s => s.includes('enter names for the team request')))
  p.endpoints.cvms.names = 'approved-cvm-object'; p.endpoints.cvms.location = ''
  assert.ok(e.generatePlan(p).issues.some(s => s.includes('enter location')))
})
test('both source fingerprints and whitelisted template metadata survive project import', () => {
  const p = sample(), plan = e.generatePlan(p), text = e.exportAssessment(p, {}, plan)
  assert.deepEqual(readProject(text).input.request, p.request)
  assert.deepEqual(readProject(text).input.endpoints.cvms, p.endpoints.cvms)
  const doc = JSON.parse(text); doc.securityGuide.sha256 = 'changed-guide'
  assert.throws(() => readProject(JSON.stringify(doc)), /mismatch/)
  doc.securityGuide.sha256 = e.catalogue.securityGuide.sha256; doc.input.endpoints.cvms.names = 123
  assert.throws(() => readProject(JSON.stringify(doc)), /metadata/)
})
test('every visible planner section has a plain-language help definition', () => {
  const { SECTION_HELP, ROLE_HELP, FIELD_HELP } = require('../../src/firewall/help.ts')
  for (const role of Object.keys(e.ROLES)) assert.ok(ROLE_HELP[role]?.length >= 60, role)
  for (const section of ['profile', 'assumptions', 'inventory', 'cluster', 'management', 'shared', 'applicability', 'operations', 'capabilities', 'ztf', 'ports', 'site', 'products', 'rules', 'request', 'endpointDetails', 'submission', 'confirmations', 'sources', 'review']) assert.ok(SECTION_HELP[section]?.length >= 100, section)
  assert.ok(FIELD_HELP.foundation.includes('different ports'))
})
test('Word-table export keeps the 14 historical input columns and includes draft/provenance information', () => {
  const p = sample(), text = exportWordTableCsv(e.generatePlan(p), p)
  assert.ok(text.startsWith('\uFEFF"Action"'))
  assert.equal(TEAM_COLUMNS.slice(1, 15).length, 14)
  assert.match(text, /DRAFT - incomplete/); assert.match(text, /refs: csv-/)
  assert.ok(!text.includes('"REMOVE"'))
})

test('guided choices distinguish unknown from absent and recalculate BGP and PE/SMSP rules', () => {
  const p = sample()
  assert.equal(find(p, r => r.id === 'csv-0016').status, 'unresolved')
  p.guidedAnswers.bgp = 'no'
  assert.equal(find(p, r => r.id === 'csv-0016').status, 'excluded')
  p.guidedAnswers.bgp = 'yes'; p.endpoints.bgp = { addresses: '192.0.2.179', zone: 'Routers' }
  assert.equal(find(p, r => r.id === 'csv-0016').status, 'included')
  p.guidedAnswers.smsp = 'no'
  const peer = find(p, r => r.id === 'csv-1294')
  assert.equal(peer.status, 'included'); assert.deepEqual(peer.sourceRoles, ['cvms'])
  p.guidedAnswers.smsp = 'yes'
  assert.equal(find(p, r => r.id === 'csv-1294').status, 'unresolved')
  p.endpoints.smsp = { addresses: '192.0.2.90', zone: 'SMSP' }
  const withSmsp = find(p, r => r.id === 'csv-1294')
  assert.ok(e.assessRecord(withSmsp.record, p, { 'csv-1294': review(p, { direction: 'forward' }) }).rules.some(r => r.sources.includes('192.0.2.90')))
})

test('microservices and Policy Engine questions require topology or explicit absence', () => {
  const p = sample()
  p.guidedAnswers.cmsp = 'yes'; p.guidedAnswers.cmspPath = 'local'
  assert.equal(find(p, r => r.id === 'csv-1311').status, 'unresolved')
  p.guidedAnswers.cmspEvidence = 'Verified private network; these services never cross the routed firewall'
  assert.equal(find(p, r => r.id === 'csv-1311').status, 'excluded')
  p.guidedAnswers.cmspPath = 'routed'; p.endpoints.cmsp = { addresses: '192.0.2.91', zone: 'Service network' }
  assert.equal(find(p, r => r.id === 'csv-1311').status, 'included')
  assert.equal(find(p, r => r.id === 'csv-1313').status, 'unresolved') // HTTP is still not a verified transport.
  p.guidedAnswers.policyEngine = 'no'
  assert.equal(find(p, r => r.id === 'csv-1318').status, 'excluded')
  p.guidedAnswers.policyEngine = 'yes'; p.endpoints.policyEngine = { addresses: '192.0.2.92', zone: 'Security' }
  assert.equal(find(p, r => r.id === 'csv-1318').status, 'included')
})

test('update delivery questions preserve airgap and proxy review boundaries', () => {
  const p = sample(); Object.assign(p.guidedAnswers, { securityDownloads: 'yes', updateMode: 'direct', updateEvidence: 'Approved FQDN-aware egress for Security Dashboard bundle downloads' })
  p.endpoints.securityUpdates = { addresses: 'objects.githubusercontent.com', zone: 'Internet egress' }
  assert.equal(find(p, r => r.id === 'csv-1288').status, 'included')
  p.internetMode = 'airgap'
  assert.equal(find(p, r => r.id === 'csv-1288').status, 'unresolved')
  const a = e.catalogue.records.find(r => r.id === 'csv-1288')
  assert.equal(e.assessRecord(a, p, { [a.id]: review(p) }).status, 'unresolved')
  p.internetMode = 'connected'; p.guidedAnswers.updateMode = 'proxy'; p.guidedAnswers.updatePort = '3128'
  assert.equal(find(p, r => r.id === 'csv-1288').status, 'unresolved')
  p.guidedAnswers.updateMode = 'offline'
  assert.equal(find(p, r => r.id === 'csv-1288').status, 'excluded')
})

test('guided answers round-trip, reject malformed imports and default legacy projects to unknown', () => {
  const p = sample(); p.guidedAnswers.bgp = 'no'
  const serialized = e.exportAssessment(p, {}, e.generatePlan(p))
  assert.deepEqual(readProject(serialized).input.guidedAnswers, p.guidedAnswers)
  const document = JSON.parse(serialized); document.input.guidedAnswers.bgp = 'anything'
  assert.throws(() => readProject(JSON.stringify(document)), /guided/)
  delete document.input.guidedAnswers
  for (const role of ['smsp', 'cmsp', 'policyEngine', 'securityUpdates', 'dhcpRelay']) delete document.input.endpoints[role]
  const legacy = readProject(JSON.stringify(document))
  assert.equal(legacy.input.guidedAnswers.bgp, 'review'); assert.deepEqual(legacy.decisions, {})
})

test('missing-information checklist is conditional and general confirmations cannot bypass answers', () => {
  const { guidedQuestions } = require('../../src/firewall/guidance.ts')
  const p = sample(); p.foundation = 'Foundation Central'
  assert.ok(guidedQuestions(p).find(q => q.id === 'dhcp').missing.some(s => s.includes('DHCP server')))
  const before = e.generatePlan(p)
  const decisions = Object.fromEntries(before.assessments.filter(a => a.status === 'unresolved').map(a => [a.record.id, review(p, { action: 'exclude' })]))
  for (const key of Object.keys(p.confirmations)) p.confirmations[key] = true
  assert.equal(e.generatePlan(p, decisions).ready, false)
  p.endpoints.pcNodes.addresses = ''; p.foundation = 'none'
  assert.ok(!guidedQuestions(p).some(q => ['dataServices', 'dhcp', 'smsp', 'cmsp', 'updates', 'policyEngine'].includes(q.id)))
})
