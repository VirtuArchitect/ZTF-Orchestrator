import { splitAddresses, validateAddress, type Assessment, type CatalogueRecord, type PlanInput, type Role } from './engine'

export interface LcmConfig {
  mode: 'review' | 'connected' | 'darksite' | 'direct-upload'
  version: string; url: string; redirectUrl: string
  cluster: 'review' | 'yes' | 'no'; pc: 'review' | 'yes' | 'no'
  cvms: string; pcNodes: string; evidence: string
  hardwarePath: 'review' | 'local' | 'filtered'; hardwareEvidence: string
}
export const emptyLcm = (): LcmConfig => ({ mode: 'review', version: '', url: '', redirectUrl: '', cluster: 'review', pc: 'review', cvms: '', pcNodes: '', evidence: '', hardwarePath: 'review', hardwareEvidence: '' })
export const LCM_SOURCES = [
  'https://www.nutanix.com/products/life-cycle-manager/lcm-faq',
  'https://www.nutanix.dev/2024/09/02/nutanix-lcm-v4-apis-and-ncm-self-service-integration-update/',
  'https://www.nutanix.com/content/dam/nutanix/documents/certifications/prism-central-infrastructure.pdf',
] as const
export function repositoryUrl(value: string) {
  try {
    const u = new URL(value)
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.search || u.hash || validateAddress(u.hostname.replace(/^\[|\]$/g, ''))) return null
    return { host: u.hostname.replace(/^\[|\]$/g, '').toLowerCase(), port: u.port || (u.protocol === 'https:' ? '443' : '80') }
  } catch { return null }
}
export function lcmProblems(p: PlanInput, includeHardware = true): string[] {
  if (p.features.lcm === 'no') return []
  const c = { ...emptyLcm(), ...p.lcm }, problems: string[] = []
  if (p.features.lcm === 'review') problems.push('Choose whether Lifecycle Manager is used.')
  if (c.mode === 'review') problems.push('Choose connected, Darksite web server or direct-upload LCM.')
  if (!/^\d+(?:\.\d+){1,3}$/.test(c.version)) problems.push('Enter the installed LCM version.')
  if (c.mode === 'connected' && p.internetMode !== 'connected') problems.push('Connected LCM needs connected operation and an external destination zone.')
  if (c.mode === 'darksite') {
    const urls = [c.url, ...(c.redirectUrl.trim() ? [c.redirectUrl] : [])]
    if (urls.some(u => !repositoryUrl(u))) problems.push('Enter HTTP/HTTPS repository and redirect URLs without credentials, query strings or fragments.')
    const endpoint = p.endpoints.lcmRepository
    if (!endpoint?.zone.trim()) problems.push('Enter the LCM repository firewall zone.')
    const configured = splitAddresses(endpoint?.addresses || '')
    if (urls.some(u => { const parsed = repositoryUrl(u); return parsed && !configured.includes(parsed.host) })) problems.push('List each repository URL hostname/IP in the LCM repository inventory; do not substitute an unverified DNS-to-IP mapping.')
    if (c.evidence.trim().length < 12) problems.push('Record the actual LCM source configuration and downloader-interface reference.')
    for (const [choice, role] of [['cluster', 'cvms'], ['pc', 'pcNodes']] as const) {
      if (c[choice] === 'review') problems.push(`Choose whether ${role === 'cvms' ? 'cluster CVMs' : 'PC nodes'} download from Darksite.`)
      if (c[choice] === 'yes') {
        const sources = splitAddresses(c[role]), inventory = splitAddresses(p.endpoints[role].addresses)
        if (!sources.length || sources.some(a => validateAddress(a, true) || a.includes('/') || !inventory.includes(a))) problems.push(`Enter exact ${role} downloader addresses from that inventory group.`)
        if (!p.endpoints[role].zone.trim()) problems.push(`Enter the ${role} downloader firewall zone.`)
      }
    }
    if (c.cluster === 'no' && c.pc === 'no') problems.push('Select at least one configured Darksite downloader group or choose another LCM mode.')
  }
  if (includeHardware && c.hardwarePath === 'review') problems.push('Identify whether LCM hardware link-local traffic crosses a filter.')
  if (includeHardware && c.hardwarePath !== 'review' && c.hardwareEvidence.trim().length < 12) problems.push('Record the LCM hardware channel and enforcement scope.')
  if (includeHardware && c.hardwarePath === 'filtered') problems.push('Supply an interface-scoped hardware link-local rule design; do not open all of 169.254.0.0/16 across routed firewalls.')
  return problems
}
export function lcmRecords(): CatalogueRecord[] {
  return (['cvms', 'pcNodes'] as const).map((role, ordinal) => ({ id: `lcm-darksite-${role}`, section: 'LCM Darksite configuration', ordinal, line: 0, endLine: 0, ports: 'Configured URL', protocol: 'TCP', source: role === 'cvms' ? 'Cluster CVM downloaders' : 'Prism Central node downloaders', destination: 'LCM repository', bidirectional: false, service: 'LCM Darksite downloads', description: 'Local repository transport from actual URLs and exact configured downloader interfaces. Vendor architecture plus deployment configuration; not an inferred reverse or VIP source rule.' }))
}
export function assessLcm(record: CatalogueRecord, p: PlanInput): Assessment {
  const role: Role = record.id.endsWith('pcNodes') ? 'pcNodes' : 'cvms', c = { ...emptyLcm(), ...p.lcm }
  const base: Assessment = { record, status: 'unresolved', reasons: [], phase: 'Operation', sourceRoles: [role], destinationRoles: ['lcmRepository'], rules: [], reviewed: false }
  if (p.features.lcm === 'no') return { ...base, status: 'excluded', reasons: ['Lifecycle Manager is not used.'] }
  if (p.features.lcm === 'yes' && ['connected', 'direct-upload'].includes(c.mode)) return { ...base, status: 'excluded', reasons: [`LCM ${c.mode} does not use a local repository download path.`] }
  if (p.features.lcm === 'yes' && c.mode === 'darksite' && c[role === 'cvms' ? 'cluster' : 'pc'] === 'no') return { ...base, status: 'excluded', reasons: ['This downloader group is explicitly not configured to use the repository.'] }
  const problems = lcmProblems(p, false)
  if (problems.length) return { ...base, reasons: problems }
  const targets = [c.url, ...(c.redirectUrl.trim() ? [c.redirectUrl] : [])].map(u => repositoryUrl(u)!)
  const unique = [...new Map(targets.map(t => [`${t.host}:${t.port}`, t])).values()]
  return { ...base, status: 'included', reasons: ['Exact configured downloader subset initiates HTTP/HTTPS repository downloads; only URL listener ports are included.'], rules: unique.map(t => ({ sources: splitAddresses(c[role as 'cvms' | 'pcNodes']), destinations: [t.host], sourceZone: p.endpoints[role].zone, destinationZone: p.endpoints.lcmRepository.zone, protocol: 'TCP', port: t.port, phase: 'Operation', references: [record.id], purposes: [`LCM ${c.version} local repository download. Configuration: ${c.evidence}`, ...LCM_SOURCES], direction: 'Configured downloader → repository listener; matching TCP response handling follows the network design', owner: '', expiry: 'Ongoing LCM service' })) }
}
