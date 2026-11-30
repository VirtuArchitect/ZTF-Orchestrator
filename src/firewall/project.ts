import { catalogue, emptyPlan, inputKey, reviewKey, ROLES, FEATURES, type PlanInput, type Decisions, type Decision, type Role } from './engine'
import { emptyGuidedAnswers } from './guidance'
import { detailDefaults, detailChoices } from './deployment'
import { emptyZtfPaths, ZTF_PATHS, type ZtfPathId } from './ztfPaths'
import { emptyLcm } from './lcm'

// Explicitly copy whitelisted fields. Imported project files cannot inject
// unknown object properties or cause network requests, HTML or code execution.
export function readProject(text: string): { input: PlanInput; decisions: Decisions } {
  if (text.length > 2_000_000) throw new Error('Project exceeds the 2 MB limit')
  const root = JSON.parse(text)
  if (!root || root.schemaVersion !== 1 || !root.input || root.catalogueSource?.sha256 !== catalogue.source.sha256 || root.securityGuide?.sha256 !== catalogue.securityGuide.sha256) throw new Error('Unsupported project or catalogue source mismatch')
  const p = emptyPlan(), source = root.input
  if (source.lcm !== undefined) {
    const raw = source.lcm
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid LCM settings')
    const config = emptyLcm()
    for (const key of Object.keys(config) as (keyof typeof config)[]) {
      const value = raw[key]
      if (typeof value !== 'string' || value.length > (['cvms', 'pcNodes'].includes(key) ? 16000 : 2000)) throw new Error('Invalid LCM configuration')
      ;(config as unknown as Record<string, string>)[key] = value
    }
    if (!['review', 'connected', 'darksite', 'direct-upload'].includes(config.mode) || !['review', 'local', 'filtered'].includes(config.hardwarePath) || !['yes', 'no', 'review'].includes(config.cluster) || !['yes', 'no', 'review'].includes(config.pc)) throw new Error('Invalid LCM choices')
    p.lcm = config
  }
  if (source.ztfPaths !== undefined) {
    if (!source.ztfPaths || typeof source.ztfPaths !== 'object' || Array.isArray(source.ztfPaths)) throw new Error('Invalid ZTF paths')
    const paths = emptyZtfPaths()
    for (const id of Object.keys(ZTF_PATHS) as ZtfPathId[]) {
      const value = source.ztfPaths[id]
      if (value === undefined) continue
      if (!value || typeof value !== 'object' || Array.isArray(value) || !['review', 'yes', 'no'].includes(value.use) || !['review', 'Deployment', 'Operation', 'Support'].includes(value.phase)) throw new Error('Invalid ZTF path selection')
      for (const key of ['sourceRole', 'destinationRole'] as const) if (!Object.prototype.hasOwnProperty.call(ROLES, value[key])) throw new Error('Invalid ZTF path role')
      paths[id] = { use: value.use, phase: value.phase, sourceRole: value.sourceRole, destinationRole: value.destinationRole, sources: '', destinations: '', port: '', evidence: '' }
      for (const key of ['sources', 'destinations', 'port', 'evidence'] as const) {
        if (typeof value[key] !== 'string' || value[key].length > (key === 'port' ? 5 : key === 'evidence' ? 2000 : 16000)) throw new Error('Invalid ZTF path configuration')
        paths[id][key] = value[key]
      }
    }
    p.ztfPaths = paths
  }
  if (source.details !== undefined) {
    if (!source.details || typeof source.details !== 'object' || Array.isArray(source.details)) throw new Error('Invalid deployment details')
    for (const key of Object.keys(detailDefaults) as (keyof typeof detailDefaults)[]) {
      const value = source.details[key]
      if (value === undefined) continue
      if (typeof value !== 'string' || value.length > 2000 || (detailChoices[key] && !detailChoices[key]!.includes(value))) throw new Error(`Invalid deployment detail ${key}`)
      p.details![key] = value
    }
  }
  if (source.guidedAnswers !== undefined) {
    const g = source.guidedAnswers
    if (!g || typeof g !== 'object' || Array.isArray(g)) throw new Error('Invalid guided answers')
    const answers = emptyGuidedAnswers()
    for (const key of ['bgp', 'smsp', 'cmsp', 'policyEngine', 'securityDownloads'] as const) {
      if (!['yes', 'no', 'review'].includes(g[key])) throw new Error(`Invalid guided answer ${key}`)
      answers[key] = g[key]
    }
    if (!['review', 'local', 'routed'].includes(g.cmspPath) || !['review', 'direct', 'proxy', 'offline'].includes(g.updateMode)) throw new Error('Invalid guided network path')
    answers.cmspPath = g.cmspPath; answers.updateMode = g.updateMode
    for (const key of ['cmspEvidence', 'updateEvidence', 'updatePort'] as const) {
      if (typeof g[key] !== 'string' || g[key].length > (key === 'updatePort' ? 120 : 2000)) throw new Error('Invalid guided evidence')
      answers[key] = g[key]
    }
    p.guidedAnswers = answers
  }
  const copy = (key: keyof PlanInput, max = 4000) => {
    if (typeof source[key] !== 'string' || source[key].length > max) throw new Error(`Invalid ${key}`)
    ;(p as unknown as Record<string, unknown>)[key] = source[key]
  }
  for (const key of ['name', 'aosVersion', 'ahvVersion', 'pcVersion', 'foundationVersion', 'smtpPort', 'syslogPort', 'clusterBmcReason', 'clusterBmcPort', 'ztfUiPort', 'networkNotes', 'owner', 'expiry', 'externalZone'] as const) copy(key)
  const enums = { foundation: ['none', ...catalogue.sections.filter(s => s.startsWith('Foundation'))], hardware: ['review', 'NX', 'Dell', 'HPE', 'Cisco', 'Other'], hypervisor: ['AHV', 'ESXi', 'Hyper-V'], internetMode: ['review', 'connected', 'airgap'], directoryPort: ['none', '389', '636', '3268', '3269', 'review'], syslogProtocol: ['TCP', 'UDP', 'review'], bootstrapMode: ['review', 'final', 'separate'], clusterBmc: ['review', 'local', 'network'], clusterBmcClient: ['hosts', 'cvms'], clusterBmcProtocol: ['TCP', 'UDP'] }
  for (const [key, allowed] of Object.entries(enums)) {
    if (!allowed.includes(source[key])) throw new Error(`Invalid ${key}`)
    ;(p as unknown as Record<string, unknown>)[key] = source[key]
  }
  if (typeof source.segmented !== 'boolean') throw new Error('Invalid segmentation setting')
  p.segmented = source.segmented
  for (const role of Object.keys(ROLES) as Role[]) {
    const endpoint = source.endpoints?.[role]
    if (!endpoint && ['smsp', 'cmsp', 'policyEngine', 'securityUpdates', 'dhcpRelay', 'pcBackplane', 'pcHardwareService', 'lcmRepository'].includes(role)) continue
    if (!endpoint || typeof endpoint.addresses !== 'string' || endpoint.addresses.length > 16000 || typeof endpoint.zone !== 'string' || endpoint.zone.length > 120) throw new Error(`Invalid endpoint group ${role}`)
    p.endpoints[role] = { addresses: endpoint.addresses, zone: endpoint.zone }
    for (const key of ['names', 'location', 'segment', 'nat'] as const) if (endpoint[key] !== undefined) {
      if (typeof endpoint[key] !== 'string' || endpoint[key].length > (key === 'names' ? 16000 : 4000)) throw new Error(`Invalid ${role} request metadata`)
      p.endpoints[role][key] = endpoint[key]
    }
  }
  if (source.request !== undefined) {
    if (!source.request || typeof source.request.templateMetadata !== 'boolean') throw new Error('Invalid request format')
    for (const key of ['service', 'requester', 'email', 'phone']) if (typeof source.request[key] !== 'string' || source.request[key].length > 500) throw new Error('Invalid requester metadata')
    p.request = { service: source.request.service, requester: source.request.requester, email: source.request.email, phone: source.request.phone, templateMetadata: source.request.templateMetadata }
  }
  for (const f of Object.keys(FEATURES) as (keyof typeof FEATURES)[]) {
    if (!['yes', 'no', 'review'].includes(source.features?.[f])) throw new Error(`Invalid feature ${f}`)
    p.features[f] = source.features[f]
  }
  if (!Array.isArray(source.products) || source.products.length > 77 || source.products.some((x: unknown) => typeof x !== 'string' || !catalogue.sections.includes(x))) throw new Error('Invalid product selection')
  p.products = [...new Set<string>(source.products)]
  if (!Array.isArray(source.customRules) || source.customRules.length > 100) throw new Error('Invalid site-defined requirements')
  const customIds = new Set<string>()
  for (const r of source.customRules) {
    if (!r || typeof r.id !== 'string' || !/^site-[a-z0-9-]{1,50}$/.test(r.id) || customIds.has(r.id)) throw new Error('Invalid site rule ID')
    customIds.add(r.id)
    if (!['source', 'destination'].every(k => Object.prototype.hasOwnProperty.call(ROLES, r[k]))) throw new Error('Invalid site rule roles')
    if (!['TCP', 'UDP', 'TCP/UDP', 'ICMP'].includes(r.protocol) || !['Deployment', 'Operation', 'Support'].includes(r.phase)) throw new Error('Invalid site rule transport or phase')
    if (!['name', 'ports', 'purpose', 'reference'].every(k => typeof r[k] === 'string' && r[k].length <= 2000)) throw new Error('Invalid site rule evidence')
    p.customRules.push({ id: r.id, name: r.name, source: r.source, destination: r.destination, protocol: r.protocol, ports: r.ports, phase: r.phase, purpose: r.purpose, reference: r.reference })
  }
  for (const key of Object.keys(p.confirmations) as (keyof PlanInput['confirmations'])[]) {
    if (typeof source.confirmations?.[key] !== 'boolean') throw new Error('Invalid review confirmations')
    p.confirmations[key] = source.confirmations[key]
  }
  const decisions: Decisions = {}
  if (root.evaluationVersion !== 11) {
    p.confirmations = { inventory: false, versions: false, topology: false, sourceReview: false, template: false }
    return { input: p, decisions }
  }
  // Restore decisions only when their complete input binding still matches.
  if (root.reviewInputKey !== inputKey(p)) return { input: p, decisions }
  if (!root.decisions || typeof root.decisions !== 'object' || Array.isArray(root.decisions) || Object.keys(root.decisions).length > 1600) throw new Error('Invalid review decisions')
  const allowedIds = new Set([...catalogue.records.map(r => r.id), ...p.customRules.map(r => r.id), 'ztf-pe-api', 'ztf-pc-api', 'ztf-foundation-api', 'ztf-cvm-ssh', 'ztf-bmc-redfish', 'ztf-ui', 'cluster-bmc'])
  for (const [id, value] of Object.entries(root.decisions)) {
    const d = value as Decision
    if (!allowedIds.has(id) || !d || !['include', 'exclude'].includes(d.action) || typeof d.reason !== 'string' || d.reason.length < 12 || d.reason.length > 2000) throw new Error('Invalid rule decision')
    if (d.scope !== undefined && !['profile', 'deployment'].includes(d.scope)) throw new Error('Invalid review scope')
    const decision: Decision = { action: d.action, reason: d.reason, scope: d.scope, inputKey: reviewKey(p, d.scope) }
    for (const key of ['sourceRoles', 'destinationRoles'] as const) {
      if (d[key] !== undefined) {
        if (!Array.isArray(d[key]) || d[key]!.length > Object.keys(ROLES).length || d[key]!.some(role => !Object.prototype.hasOwnProperty.call(ROLES, role))) throw new Error('Invalid rule role mapping')
        decision[key] = [...d[key]!]
      }
    }
    for (const key of ['ports', 'protocol'] as const) if (d[key] !== undefined) {
      if (typeof d[key] !== 'string' || d[key]!.length > 120) throw new Error('Invalid reviewed transport')
      decision[key] = d[key]
    }
    if (d.direction !== undefined && !['forward', 'both'].includes(d.direction)) throw new Error('Invalid direction')
    if (d.phase !== undefined && !['Deployment', 'Operation', 'Support'].includes(d.phase)) throw new Error('Invalid phase')
    decision.direction = d.direction; decision.phase = d.phase
    if (d.evidenceKind !== undefined && !['configuration', 'vendor'].includes(d.evidenceKind)) throw new Error('Invalid evidence kind')
    if (d.evidenceReference !== undefined && (typeof d.evidenceReference !== 'string' || d.evidenceReference.length > 2000)) throw new Error('Invalid evidence reference')
    decision.evidenceKind = d.evidenceKind; decision.evidenceReference = d.evidenceReference
    decisions[id] = decision
  }
  return { input: p, decisions }
}
