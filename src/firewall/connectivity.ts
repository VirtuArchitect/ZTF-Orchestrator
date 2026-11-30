import { replyHandlingSummary } from './replyHandling'
import { catalogue, csvCell, emptyPlan, exportAssessment, generatePlan, type Decisions, type PlanInput, type PlanResult } from './engine'
import { foundationCentralExample } from './operationalExample'
import { emptyLcm } from './lcm'

export function connectivityInput(p: PlanInput): PlanInput {
  return { ...p, owner: '', request: { service: '', requester: '', email: '', phone: '', templateMetadata: false }, confirmations: { inventory: false, versions: false, topology: false, sourceReview: false, template: false } }
}
export function emptyConnectivity() { return connectivityInput(emptyPlan()) }
export function calculateConnectivity(input: PlanInput, decisions: Decisions = {}) { return generatePlan(connectivityInput(input), decisions, { connectivityOnly: true }) }
export function connectivityExample(): PlanInput {
  const p = connectivityInput(foundationCentralExample())
  p.pcVersion = '7.3' // Simulated KB 20680 direction profile; not a compatibility certification.
  p.features.lcm = 'yes'
  p.endpoints.lcmRepository = { addresses: '192.0.2.80', zone: 'Internal repositories' }
  p.lcm = { ...emptyLcm(), mode: 'darksite', version: '3.0', url: 'http://192.0.2.80/release', cluster: 'yes', pc: 'yes', cvms: p.endpoints.cvms.addresses, pcNodes: p.endpoints.pcNodes.addresses, evidence: 'SIMULATED LCM source configuration: all listed CVMs and PC node interfaces download from this HTTP repository; no VIP caller or reverse initiation configured.', hardwarePath: 'local', hardwareEvidence: 'SIMULATED hardware design: local host/BMC link-local channel with no routed firewall or host ACL enforcement on that channel.' }
  return p
}
export function connectivityCsv(plan: PlanResult, input: PlanInput): string {
  const rows = [['Calculation status', 'Cluster', 'Initiating source addresses', 'Source zone', 'Destination addresses', 'Destination zone', 'Protocol', 'Destination port / ICMP', 'Fixed source port', 'Required interface scope', 'Access phase', 'Direction', 'Source IDs', 'Requirement basis', 'Reply handling basis'], ...plan.rules.map(r => [plan.ready ? 'Complete for declared scope' : 'Incomplete - see gaps and source coverage', input.name, r.sources.join('; '), r.sourceZone, r.destinations.join('; '), r.destinationZone, r.protocol, r.port, r.sourcePort || '', r.networkScope || '', r.phase, r.direction, r.references.join('; '), r.purposes.join(' | '), replyHandlingSummary(input)])]
  return '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
export function coverageCsv(plan: PlanResult): string {
  return '\uFEFF' + [['Source ID', 'Product', 'Classification', 'Reason', 'Original source', 'Original destination', 'Original protocol', 'Original ports', 'Service', 'Original description'], ...plan.assessments.map(a => [a.record.id, a.record.section, a.status, a.reasons.join(' | '), a.record.source, a.record.destination, a.record.protocol, a.record.ports, a.record.service, a.record.description])].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
export function connectivityProject(p: PlanInput, decisions: Decisions, plan: PlanResult): string {
  const data = JSON.parse(exportAssessment(connectivityInput(p), decisions, plan))
  return JSON.stringify({ ...data, state: plan.ready ? 'Connectivity complete for declared scope' : 'Connectivity incomplete', purpose: 'Connectivity calculation only. External request and approval processes are outside this application.', catalogueEntriesEvaluated: catalogue.records.length }, null, 2)
}
