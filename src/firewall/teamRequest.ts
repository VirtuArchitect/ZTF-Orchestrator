import { ROLES, csvCell, splitAddresses, type Endpoint, type GeneratedRule, type PlanInput, type PlanResult } from './engine'
import { replyHandlingSummary } from './replyHandling'

// C:R input region of the supplied E2E request layout. Organisational policy,
// historic approvals, contacts and real addresses are deliberately not copied.
export const TEAM_COLUMNS = ['Index', 'Action', 'Source - Host or network name', 'Source - Host IP or subnet', 'Source - NAT IP', 'Source - Location', 'Source - Segment type', 'Destination - Host or network name', 'Destination - Host IP or subnet', 'Destination - NAT IP', 'Destination - Location', 'Destination - Segment type', 'Protocol', 'Port', 'Purpose', 'Comment']
type Metadata = { addresses: string[]; names: string[]; nat: string[]; location: string; segment: string }
function metadataFor(address: string, zone: string, input: PlanInput, dhcpScope = false): Omit<Metadata, 'addresses' | 'names' | 'nat'> & { name: string; nat: string } {
  if (dhcpScope && ['0.0.0.0/32', '255.255.255.255/32'].includes(address)) {
    const roles = [input.bootstrapMode === 'separate' ? 'bootstrap' : 'cvms', ...(input.details?.dhcpClients.includes('host') ? ['hosts'] : []), ...(input.details?.dhcpClients.includes('bmc') ? ['bmc'] : [])] as const
    const metadata = roles.map(role => input.endpoints[role as keyof typeof input.endpoints]).filter(e => e.addresses.trim() && e.zone.trim() === zone)
    const unique = new Set(metadata.map(e => JSON.stringify([e.location || '', e.segment || ''])))
    if (unique.size === 1) return { name: address === '0.0.0.0/32' ? 'DHCP client before address assignment (interface scoped)' : 'DHCP limited broadcast (interface scoped)', nat: '', location: metadata[0].location || '', segment: metadata[0].segment || '' }
  }
  for (const e of Object.values(input.endpoints) as Endpoint[]) {
    if (e.zone.trim() !== zone) continue
    const ordered = e.addresses.split(/[\s,;]+/).filter(Boolean)
    const index = ordered.findIndex(a => splitAddresses(a)[0] === address)
    if (index < 0) continue
    const names = (e.names || '').split(/[\r\n]+/).map(x => x.trim()).filter(Boolean)
    const nat = (e.nat || '').split(/[\s,;]+/).filter(Boolean)
    return { name: names.length === 1 ? names[0] : names[index] || '', nat: nat.length === ordered.length ? nat[index] : nat.join('; '), location: e.location || '', segment: e.segment || '' }
  }
  return { name: '', nat: '', location: '', segment: '' }
}
function buckets(addresses: string[], zone: string, input: PlanInput, dhcpScope = false): Metadata[] {
  const groups = new Map<string, Metadata>()
  for (const address of addresses) {
    const metadata = metadataFor(address, zone, input, dhcpScope)
    const key = JSON.stringify([metadata.location, metadata.segment, metadata.nat])
    const group = groups.get(key) || { addresses: [], names: [], nat: metadata.nat ? [metadata.nat] : [], location: metadata.location, segment: metadata.segment }
    group.addresses.push(address); if (metadata.name && !group.names.includes(metadata.name)) group.names.push(metadata.name)
    groups.set(key, group)
  }
  return [...groups.values()]
}
export function teamRequestRows(plan: PlanResult, input: PlanInput): string[][] {
  const result: string[][] = []
  for (const rule of plan.rules) {
    const scopedDhcp = !!rule.networkScope && rule.references.includes('csv-0357')
    for (const source of buckets(rule.sources, rule.sourceZone, input, scopedDhcp)) for (const destination of buckets(rule.destinations, rule.destinationZone, input, scopedDhcp)) {
      if (!source.addresses.some(a => destination.addresses.some(b => a !== b))) continue
      result.push([String(result.length + 1), 'ADD', source.names.join('\n'), source.addresses.join('\n'), source.nat.join('\n'), source.location, source.segment,
        destination.names.join('\n'), destination.addresses.join('\n'), destination.nat.join('\n'), destination.location, destination.segment,
        rule.protocol, rule.port, rule.purposes.join(' | '),
        `${plan.ready ? 'Ready for firewall-team review' : 'DRAFT - incomplete'}; ${replyHandlingSummary(input)}; ${rule.sourcePort ? `fixed source port: ${rule.sourcePort}; ` : ''}${rule.networkScope ? `REQUIRED interface/VLAN scope: ${rule.networkScope}; ` : ''}service: ${input.request?.service || input.name}; requester: ${input.request?.requester || rule.owner}; email: ${input.request?.email || 'not supplied'}; phone: ${input.request?.phone || 'not supplied'}; source zone: ${rule.sourceZone}; destination zone: ${rule.destinationZone}; ${rule.phase}; owner: ${rule.owner}; expiry: ${rule.expiry}; refs: ${rule.references.join(', ')}; remove self-pairs. Proposed ADD; existing firewall implementation has not been verified.`])
    }
  }
  return result
}
export function exportTeamCsv(plan: PlanResult, input: PlanInput, final = false): string {
  if (final && (!plan.ready || !input.request?.templateMetadata)) throw new Error('Complete the team format metadata and all rule reviews before final export')
  return '\uFEFF' + [TEAM_COLUMNS, ...teamRequestRows(plan, input)].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
export function exportWordTableCsv(plan: PlanResult, input: PlanInput): string {
  const rows = teamRequestRows(plan, input).map(row => {
    const columns = row.slice(1, 15)
    columns[13] = `${columns[13]} | ${row[15]}`
    return columns
  })
  return '\uFEFF' + [TEAM_COLUMNS.slice(1, 15), ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
