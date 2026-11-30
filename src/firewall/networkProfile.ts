import { type Endpoint, type PlanInput, type Role } from './engine'

export const PROFILE_ROLES = ['dns', 'ntp', 'directory', 'jump'] as const
export interface NetworkProfile {
  schemaVersion: 1; kind: 'cluster-network-profile'; name: string; owner: string; scope: string; reference: string
  endpoints: Partial<Record<Role, Endpoint>>
  directoryPort: PlanInput['directoryPort']
  returnMode: 'review' | 'stateful' | 'stateless'; returnEvidence: string
}
export function readNetworkProfile(text: string): NetworkProfile {
  if (text.length > 100_000) throw new Error('Network profile exceeds the 100 KB limit.')
  const raw = JSON.parse(text)
  if (!raw || raw.schemaVersion !== 1 || raw.kind !== 'cluster-network-profile') throw new Error('Choose a Cluster Firewall Request network profile.')
  const string = (value: unknown, max: number, required = false) => {
    if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error('Invalid or missing network profile details.')
    return value
  }
  if (!['review', 'none', '389', '636', '3268', '3269'].includes(raw.directoryPort) || !['review', 'stateful', 'stateless'].includes(raw.returnMode)) throw new Error('Invalid network profile choices.')
  const endpoints: NetworkProfile['endpoints'] = {}
  for (const role of PROFILE_ROLES) {
    const source = raw.endpoints?.[role]
    if (!source || typeof source !== 'object' || Array.isArray(source)) throw new Error('Invalid shared service inventory.')
    const endpoint: Endpoint = { addresses: '', zone: '' }
    for (const key of ['addresses', 'zone', 'names', 'location', 'segment', 'nat'] as const) endpoint[key] = string(source[key] ?? '', key === 'addresses' || key === 'names' ? 16000 : key === 'zone' ? 120 : 4000)
    endpoints[role] = endpoint
  }
  const profile: NetworkProfile = { schemaVersion: 1, kind: 'cluster-network-profile', name: string(raw.name, 120, true), owner: string(raw.owner, 200, true), scope: string(raw.scope, 1000, true), reference: string(raw.reference, 500, true), endpoints, directoryPort: raw.directoryPort, returnMode: raw.returnMode, returnEvidence: string(raw.returnEvidence, 1000) }
  if (profile.returnMode === 'stateful' && profile.returnEvidence.trim().length < 12) throw new Error('Stateful profiles require a firewall-team confirmation reference and scope.')
  if (`Network profile: ${profile.name}; owner: ${profile.owner}; scope: ${profile.scope}; reference: ${profile.reference}. ${profile.returnEvidence}`.length > 2000) throw new Error('Shorten profile details so the full confirmation reference can be retained (2,000 characters).')
  return profile
}
export function applyNetworkProfile(input: PlanInput, profile: NetworkProfile): PlanInput {
  // Revalidate even profiles constructed by the setup form. Never inherit a
  // prior cluster inventory, rule override, workflow or request approval.
  const p = readNetworkProfile(JSON.stringify(profile))
  const reference = `Network profile: ${p.name}; owner: ${p.owner}; scope: ${p.scope}; reference: ${p.reference}.`
  return { ...input, endpoints: { ...input.endpoints, ...p.endpoints }, directoryPort: p.directoryPort,
    details: { ...input.details!, firewallReturnMode: p.returnMode, firewallReturnEvidence: p.returnEvidence ? `${reference} ${p.returnEvidence}` : '', sharedServicesEvidence: reference },
    confirmations: { inventory: false, versions: false, topology: false, sourceReview: false, template: false } }
}
