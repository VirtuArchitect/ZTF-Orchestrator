import imported from './catalogue.json'
import { DOCUMENTATION_RECONCILIATIONS, NARSIL_2121_VERIFICATION, PORT_REQUIREMENT_RESOLUTIONS, DIRECTION_ICMP_RESOLUTIONS, LCM_2106_VERIFICATION, lcm2106Profile, directionResolution, resolvedPortEntry } from './sourceClarifications'
import { emptyZtfPaths, ztfPathState, ZTF_PATHS, type ZtfPaths, type ZtfPathId } from './ztfPaths'
import { emptyGuidedAnswers, missingGuidedInformation, type GuidedAnswers } from './guidance'
import { detailDefaults, type DeploymentDetails } from './deployment'
import { directionNeedsReview, hasVendorEvidence, reviewQueues, vendorQuestions } from './reviewNeeds'
import { replyHandlingProblems, replyHandlingSummary } from './replyHandling'
import { assessLcm, emptyLcm, lcmProblems, lcmRecords, type LcmConfig } from './lcm'

export interface CatalogueRecord {
  id: string; section: string; ordinal: number; line: number; endLine: number
  ports: string; protocol: string; source: string; destination: string
  bidirectional: boolean; service: string; description: string
}
export const catalogue = imported as typeof imported & { records: CatalogueRecord[] }
export const ROLES = {
  hosts: 'Hypervisor hosts', cvms: 'Controller VMs', peVip: 'Prism Element VIP',
  pcNodes: 'Prism Central nodes', pcVip: 'Prism Central VIP',
  bmc: 'BMC / iDRAC / IPMI', foundation: 'Foundation VM / appliance',
  bootstrap: 'DiscoveryOS / Phoenix / bootstrap pool', jump: 'Approved jump servers',
  ztf: 'Actual ZTF execution hosts', ztfUi: 'ZTF published UI endpoint',
  dns: 'DNS servers', ntp: 'NTP servers', directory: 'Directory servers',
  imageHost: 'Image hosting servers', dhcp: 'DHCP servers / relays',
  lcmRepository: 'LCM Darksite repository',
  syslog: 'Syslog collectors', smtp: 'SMTP servers', snmp: 'SNMP clients / targets',
  kms: 'Key management servers', hardwareProvider: 'Hardware provider endpoints',
  fabric: 'Cisco fabric interconnects', vcenter: 'VMware vCenter', bgp: 'BGP peers',
  networkController: 'Network controllers', guests: 'Guest / workload endpoints',
  dataServices: 'Data Services IPs', hostBackplane: 'Host backplane addresses',
  cvmBackplane: 'CVM backplane addresses', extra: 'Other explicitly scoped endpoints',
  smsp: 'Service Microservices Platform (SMSP)', cmsp: 'PC microservices service endpoints (CMSP)',
  policyEngine: 'Policy Engine VM', securityUpdates: 'Security update destination / proxy', dhcpRelay: 'DHCP relay interfaces',
  pcBackplane: 'Prism Central peer backplane interfaces', pcHardwareService: 'Platforms Hardware Service endpoints',
} as const
export type Role = keyof typeof ROLES
export type Choice = 'yes' | 'no' | 'review'
export const FEATURES = {
  ssh: 'Jump-server SSH', diagnostics: 'ICMP diagnostics', sftp: 'CVM SFTP uploads',
  syslog: 'Syslog', smtp: 'SMTP alerts', snmp: 'SNMP', kms: 'External key manager',
  flow: 'Flow / VPC / network controller', ngt: 'Nutanix Guest Tools',
  calm: 'External Self-Service / Calm integrations', dr: 'DR / replication / VM restore',
  files: 'Files integration', lcm: 'Lifecycle Manager', pulse: 'Pulse',
  remoteSupport: 'Remote support tunnels', logCollection: 'Remote SSH log collection',
  troubleshooting: 'Appliance troubleshooting SSH', console: 'BMC console / virtual media',
  httpsBoot: 'BMC requires HTTPS boot media', cisco: 'Cisco UCS / Intersight integration',
  pcDeployment: 'New Prism Central deployment', cac: 'CAC smart-card login',
  ipfix: 'IPFIX export', powerMonitor: 'PC BMC power monitoring', licensing: 'Seamless licensing / Internet licensing',
  ztfApi: 'ZTF PE / PC API workflows', ztfFoundation: 'ZTF Foundation workflow',
  ztfSsh: 'ZTF CVM SSH workflow', ztfBmc: 'ZTF Redfish / BMC workflow', ztfUi: 'Jump-server access to ZTF UI',
} as const
export type Feature = keyof typeof FEATURES
export interface Endpoint { addresses: string; zone: string; names?: string; location?: string; segment?: string; nat?: string }
export interface SiteRule {
  id: string; name: string; source: Role; destination: Role; protocol: string; ports: string
  phase: 'Deployment' | 'Operation' | 'Support'; purpose: string; reference: string
}
export interface PlanInput {
  lcm?: LcmConfig
  name: string; aosVersion: string; ahvVersion: string; pcVersion: string; foundationVersion: string
  foundation: 'none' | 'Foundation' | 'Foundation Central' | 'Foundation Central Appliance 1.10' | 'Foundation Central Appliance 2.0' | 'Foundation Central Appliance 2.1'
  hardware: 'review' | 'NX' | 'Dell' | 'HPE' | 'Cisco' | 'Other'
  hypervisor: 'AHV' | 'ESXi' | 'Hyper-V'; internetMode: 'review' | 'connected' | 'airgap'; externalZone: string
  endpoints: Record<Role, Endpoint>; features: Record<Feature, Choice>; products: string[]
  directoryPort: 'none' | '389' | '636' | '3268' | '3269' | 'review'
  smtpPort: string; syslogPort: string; syslogProtocol: 'TCP' | 'UDP' | 'review'
  bootstrapMode: 'review' | 'final' | 'separate'; segmented: boolean
  clusterBmc: 'review' | 'local' | 'network'; clusterBmcReason: string
  clusterBmcClient: 'hosts' | 'cvms'; clusterBmcPort: string; clusterBmcProtocol: 'TCP' | 'UDP'
  ztfUiPort: string; networkNotes: string; owner: string; expiry: string
  customRules: SiteRule[]
  guidedAnswers?: GuidedAnswers
  details?: DeploymentDetails
  ztfPaths?: ZtfPaths
  request?: { service: string; requester: string; email: string; phone: string; templateMetadata: boolean }
  confirmations: { inventory: boolean; versions: boolean; topology: boolean; sourceReview: boolean; template: boolean }
}
export type Decision = {
  action: 'include' | 'exclude'; reason: string; inputKey: string
  scope?: 'deployment' | 'profile'
  sourceRoles?: Role[]; destinationRoles?: Role[]; ports?: string; protocol?: string
  direction?: 'forward' | 'both'; phase?: 'Deployment' | 'Operation' | 'Support'
  evidenceKind?: 'configuration' | 'vendor'; evidenceReference?: string
}
export type Decisions = Record<string, Decision>
export type Status = 'included' | 'unresolved' | 'excluded'
export interface Assessment {
  record: CatalogueRecord; status: Status; reasons: string[]; phase: 'Deployment' | 'Operation' | 'Support'
  sourceRoles: Role[]; destinationRoles: Role[]; rules: GeneratedRule[]; reviewed: boolean
}
export interface GeneratedRule {
  sources: string[]; destinations: string[]; sourceZone: string; destinationZone: string
  protocol: string; port: string; phase: string; references: string[]; purposes: string[]
  direction: string; owner: string; expiry: string
  sourcePort?: string; networkScope?: string
}
export interface PlanResult {
  assessments: Assessment[]; rules: GeneratedRule[]; issues: string[]; ready: boolean
  counts: Record<Status, number>; sourceCount: number; supplementalCount: number
}
const normalize = (s: string) => s.replace(/\u00a0/g, ' ').trim().toLowerCase()
function canonicalAddress(value: string): string {
  if (value.includes(':') && !value.includes('/')) {
    try { return new URL(`http://[${value}]/`).hostname.replace(/^\[|\]$/g, '').toLowerCase() } catch { return value }
  }
  return value.toLowerCase()
}
export const splitAddresses = (value: string) => [...new Set(value.split(/[\s,;]+/).filter(Boolean).map(canonicalAddress))].sort()
export function inputKey(input: PlanInput): string {
  // Confirmations attest to a plan; checking them does not change its topology.
  const { confirmations: _confirmations, ...content } = input
  return JSON.stringify(content, (_key, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))) : value)
}
export function reviewKey(input: PlanInput, scope: Decision['scope'] = 'deployment'): string {
  if (scope !== 'profile') return inputKey(input)
  const { name: _name, endpoints, owner: _owner, expiry: _expiry, networkNotes: _networkNotes, confirmations: _confirmations, ...profile } = input
  const { request: _request, ...definition } = profile
  return JSON.stringify({ sourceSha256: catalogue.source.sha256, securityGuideSha256: catalogue.securityGuide.sha256, evaluatorVersion: 11, profile: definition,
    endpointMembership: Object.fromEntries(Object.entries(endpoints).map(([role, e]) => [role, splitAddresses(e.addresses).length])) },
  (_key, value) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))) : value)
}
export function emptyPlan(): PlanInput {
  return {
    name: '', aosVersion: '', ahvVersion: '', pcVersion: '', foundationVersion: '',
    foundation: 'Foundation', hardware: 'review', hypervisor: 'AHV', internetMode: 'review', externalZone: '',
    endpoints: Object.fromEntries(Object.keys(ROLES).map(k => [k, { addresses: '', zone: '' }])) as PlanInput['endpoints'],
    features: Object.fromEntries(Object.keys(FEATURES).map(k => [k, 'review'])) as PlanInput['features'], products: [],
    directoryPort: 'review', smtpPort: '587', syslogPort: '6514', syslogProtocol: 'TCP',
    bootstrapMode: 'review', segmented: false, clusterBmc: 'review', clusterBmcReason: '',
    clusterBmcClient: 'cvms', clusterBmcPort: '', clusterBmcProtocol: 'UDP', ztfUiPort: '',
    networkNotes: '', owner: '', expiry: '', customRules: [], guidedAnswers: emptyGuidedAnswers(), details: { ...detailDefaults }, ztfPaths: emptyZtfPaths(),
    request: { service: '', requester: '', email: '', phone: '', templateMetadata: false },
    confirmations: { inventory: false, versions: false, topology: false, sourceReview: false, template: false },
  }
}
export function examplePlan(): PlanInput {
  const p = emptyPlan()
  Object.assign(p, { name: 'Example-AHV-01', aosVersion: '7.6', ahvVersion: '11.0', pcVersion: '2024.3', foundationVersion: '5.8', hardware: 'Dell', directoryPort: '636', bootstrapMode: 'final', owner: 'Platform operations', expiry: 'After cluster acceptance' })
  p.internetMode = 'connected'; p.externalZone = 'Approved Internet egress'
  for (const f of Object.keys(FEATURES) as Feature[]) p.features[f] = 'no'
  for (const f of ['ssh', 'diagnostics', 'pcDeployment', 'ztfApi', 'ztfFoundation', 'ztfUi'] as Feature[]) p.features[f] = 'yes'
  const assign = (role: Role, addresses: string, zone: string) => { p.endpoints[role] = { addresses, zone } }
  assign('hosts', '198.51.100.21\n198.51.100.22\n198.51.100.23', 'Site management')
  assign('cvms', '198.51.100.11\n198.51.100.12\n198.51.100.13', 'Site management')
  assign('peVip', '198.51.100.10', 'Site management')
  assign('pcNodes', '192.0.2.21\n192.0.2.22\n192.0.2.23', 'Central management')
  assign('pcVip', '192.0.2.20', 'Central management')
  assign('bmc', '203.0.113.31\n203.0.113.32\n203.0.113.33', 'BMC management')
  assign('foundation', '192.0.2.30', 'Deployment services')
  assign('dns', '192.0.2.53\n192.0.2.54', 'Shared services')
  assign('ntp', '192.0.2.123', 'Shared services')
  assign('directory', '192.0.2.60\n192.0.2.61', 'Identity')
  assign('jump', '192.0.2.70', 'Approved administration')
  assign('ztf', '192.0.2.50', 'Deployment services')
  assign('ztfUi', '192.0.2.51', 'Deployment services')
  assign('imageHost', '192.0.2.40', 'Deployment services')
  p.ztfUiPort = '443'
  p.request = { service: 'Example platform service', requester: 'Platform team', email: 'platform@example.invalid', phone: '', templateMetadata: false }
  for (const [role, endpoint] of Object.entries(p.endpoints)) {
    if (!endpoint.addresses) continue
    const members = splitAddresses(endpoint.addresses)
    endpoint.names = members.map((_, i) => `${role}-${i + 1}.example.invalid`).join('\n')
    endpoint.location = endpoint.zone.includes('Site') || endpoint.zone.includes('BMC') ? 'Example deployment site' : 'Example central site'
    endpoint.segment = endpoint.zone
    endpoint.nat = ''
  }
  return p
}

export function validateAddress(value: string, source = false): string | null {
  if (value.length > 253 || /[\s"'<>\\@?#]/.test(value)) return 'Invalid address or hostname'
  if (/^(?:any|all|\*|0\.0\.0\.0(?:\/0)?|::(?:\/0)?)$/i.test(value)) return 'Unrestricted addresses are forbidden'
  if (value.includes('/')) {
    const parts = value.split('/')
    if (parts.length !== 2 || !/^\d+$/.test(parts[1])) return 'Invalid CIDR'
    const [address, prefix] = parts
    const error = validateAddress(address, source)
    const max = address.includes(':') ? 128 : 32
    if (error || Number(prefix) < 1 || Number(prefix) > max) return 'Invalid or unrestricted CIDR'
    return null
  }
  if (/^\d+(?:\.\d+){3}$/.test(value)) {
    if (value.split('.').some(x => Number(x) > 255 || (x.length > 1 && x.startsWith('0')))) return 'Invalid IPv4'
    if (value === '255.255.255.255') return 'Broadcast address needs a reviewed DHCP/relay design'
    return null
  }
  if (/^[\d.]+$/.test(value)) return 'Invalid IPv4'
  if (value.includes(':')) {
    try { const url = new URL(`http://[${value}]/`); if (!url.hostname) return 'Invalid IPv6'; return null } catch { return 'Invalid IPv6' }
  }
  if (value.includes('*')) return 'Replace wildcard domains with explicitly approved firewall objects'
  if (!value.includes('.') || !value.split('.').every(x => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(x))) return 'Use an IP address or fully qualified hostname'
  return null
}

const alias: Record<string, Role[]> = {}
function aliases(labels: string[], roles: Role[]) { for (const label of labels) alias[normalize(label)] = roles }
aliases(['AHV', 'AHV host', 'Hypervisor Host'], ['hosts'])
aliases(['CVM', 'All CVM', 'CVM IP', 'CVM IP addresses (all nodes in the cluster)', 'Controller VM', 'Cassandra Node', 'Prism Element (CVM)', 'Prism Element Controller VM', 'Prism Element Nodes (CVMs)', 'Prism Element data service and Controller VM'], ['cvms'])
aliases(['Prism Element', 'AOS'], ['cvms'])
aliases(['Prism Element IP Address or virtual IP Address'], ['cvms', 'peVip'])
aliases(['Prism Element Virtual IP address'], ['peVip'])
aliases(['Prism Central', 'Prism Central VM', 'Prism Central VM IP Address', 'Prism Central (Controller VM)', 'Prism Central (PCVMs)', 'Prism Central Nodes'], ['pcNodes'])
aliases(['Prism Central (Platforms Hardware Service)'], ['pcHardwareService'])
aliases(['All CVM and PC', 'Controller VM and Prism Central VM', 'Controller VM or Prism Central VM', 'Controller VM or Prism Central', 'Prism Central IPs and CVM IPs', 'Prism Central and Prism Element', 'Prism Element and Prism Central'], ['cvms', 'pcNodes'])
aliases(['BMC', 'BMC IP', 'BMC (Out Of Band)', 'IPMI interface'], ['bmc'])
aliases(['Administrator', 'User', 'Any admin system (IP address of the computer that connects to the Nutanix block)', 'External clients(Browser/UI)'], ['jump'])
aliases(['Foundation', 'Foundation Central Appliance'], ['foundation'])
aliases(['DNS', 'DNS Server'], ['dns']); aliases(['NTP'], ['ntp'])
aliases(['Active Directory', 'Active Directory or Prism Element OpenLDAP Servers'], ['directory'])
aliases(['Syslog', 'Remote Syslog', 'Remote Syslog Server'], ['syslog'])
aliases(['SMTP server'], ['smtp']); aliases(['SNMP client', 'SNMP Target'], ['snmp'])
aliases(['Key Management Server'], ['kms']); aliases(['Image Hosting Filer'], ['imageHost'])
aliases(['Hardware Provider', 'Intersight SaaS, CVA, PVA'], ['hardwareProvider'])
aliases(['Fabric Interconnect', 'Fabric Interconnects'], ['fabric']); aliases(['DHCP'], ['dhcp'])
aliases(['vCenter Server', 'VMware vCenter Server'], ['vcenter']); aliases(['Remote BGP Peer'], ['bgp'])
aliases(['Guest VMs', 'User VM', 'Calm Managed Target Linux VM'], ['guests'])
aliases(['Network Controller'], ['networkController']); aliases(['iSCSI Data Services IP Address'], ['dataServices'])

function rolesFor(label: string, p: PlanInput): Role[] {
  const n = normalize(label)
  if (label.startsWith('Role: ') && Object.prototype.hasOwnProperty.call(ROLES, label.slice(6))) return [label.slice(6) as Role]
  const boot: Role[] = p.bootstrapMode === 'final' ? ['cvms'] : ['bootstrap']
  if (n === 'foundation central') return p.foundation === 'Foundation Central' ? ['pcNodes', 'pcVip'] : ['foundation']
  if (['controller vm or discoveryos', 'phoenix or cvm ip', 'remote node (cvm/phoenix)'].includes(n)) return [...new Set<Role>(['cvms', ...boot])]
  if (n === 'remote node (cvm/phoenix/hypervisor)') return [...new Set<Role>(['cvms', 'hosts', ...boot])]
  if (n === 'user or remote node(cvm/phoenix/hypervisor)') return [...new Set<Role>(['jump', 'cvms', 'hosts', ...boot])]
  if (n === 'prism element or foundation') return ['cvms', ...(p.foundation === 'Foundation Central' ? ['pcNodes'] as Role[] : p.foundation !== 'none' ? ['foundation'] as Role[] : [])]
  if (n === 'cvm, prism central, any external test util (for testing)') return ['cvms', 'pcNodes'] // External test utilities are not automatically trusted.
  if (n === 'prism element or flow controller worker vms' && p.features.flow === 'no') return ['cvms']
  if (n === 'prism element or service microservices platform (smsp)') {
    if (p.guidedAnswers?.smsp === 'no') return ['cvms']
    if (p.guidedAnswers?.smsp === 'yes') return ['cvms', 'smsp']
  }
  if (n === 'cmsp' || n === 'cmsp - service pod') return ['cmsp']
  if (n === 'policy engine vm') return ['policyEngine']
  return alias[n] || []
}

export function parseTransport(protocol: string, ports: string, service = ''): { protocols: string[]; ports: string[]; error?: string } {
  const proto = protocol.toUpperCase().replace(/\s+/g, '')
  if (/ICMP/i.test(service) || /^ICMP/i.test(ports)) {
    const m = ports.match(/^ICMP Type (\d+)$/i)
    return m && Number(m[1]) <= 255 ? { protocols: ['ICMP'], ports: [`type ${m[1]}`] } : { protocols: [], ports: [], error: 'ICMP needs an explicit reviewed type, not port 0' }
  }
  const protocols = proto === 'TCP' || proto === 'UDP' ? [proto] : ['TCP/UDP', 'TCPANDUDP', 'TCP,UDP'].includes(proto) ? ['TCP', 'UDP'] : []
  if (!protocols.length) return { protocols: [], ports: [], error: `Ambiguous transport: ${protocol || '(empty)'}` }
  const parsed = ports.split(',').map(s => s.trim().replace(/\s+to\s+/i, '-'))
  for (const token of parsed) {
    if (!/^\d+(?:-\d+)?$/.test(token)) return { protocols, ports: [], error: 'An explicit destination port or range is required' }
    const [low, high = low] = token.split('-').map(Number)
    if (low < 1 || high > 65535 || high < low) return { protocols, ports: [], error: 'Port or range must be within 1-65535' }
  }
  return { protocols, ports: [...new Set(parsed.map(t => t.split('-').map(Number).join('-')))] }
}
function compareVersion(actual: string, required: string): number | null {
  if (!/^(?:pc\.)?\d+(?:\.\d+){1,3}$/i.test(actual)) return null
  const a = actual.replace(/^pc\./i, '').split('.').map(Number), b = required.split('.').map(Number)
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0) ? 1 : -1
  return 0
}
function sectionEnabled(r: CatalogueRecord, p: PlanInput) {
  if (r.section === 'AOS') return true
  if (r.section === 'AHV') return p.hypervisor === 'AHV'
  if (r.section === 'Prism Central') return !!p.endpoints.pcNodes.addresses.trim()
  if (r.section.startsWith('Foundation')) return r.section === p.foundation
  if (r.section === 'IPMI (NX Series Hardware)') return p.hardware === 'NX'
  if (r.section === 'LCM') return p.features.lcm !== 'no'
  if (['ZTF-Orchestrator workflow profile', 'Cluster-to-BMC site profile', 'Site-defined requirements'].includes(r.section)) return true
  return p.products.includes(r.section)
}

function retiredNarsil(r: CatalogueRecord, p: PlanInput): boolean {
  const version = compareVersion(p.aosVersion, '7.5')
  return ['csv-0043', 'csv-0045', 'csv-1302'].includes(r.id) && ['AOS', 'Prism Central'].includes(r.section)
    && r.protocol === 'TCP' && r.ports === '2121' && normalize(r.service) === 'narsil'
    && version !== null && version >= 0
}

function conditions(r: CatalogueRecord, p: PlanInput): { exclude?: string; review: string[]; phase: Assessment['phase'] } {
  if (r.section === 'Site-defined requirements') return { review: [], phase: p.customRules.find(rule => rule.id === r.id)?.phase || 'Operation' }
  const text = normalize(`${r.source} ${r.destination} ${r.service} ${r.description}`)
  let phase: Assessment['phase'] = r.section.startsWith('Foundation') || /during prism central deployment|pc cluster creation|shut down once the cluster|bootstrap|orchestrate cluster creation/.test(text) ? 'Deployment' : 'Operation'
  const review: string[] = []
  let exclude: string | undefined
  const lcm = { ...emptyLcm(), ...p.lcm }
  if (r.section === 'LCM' && p.features.lcm !== 'no') {
    if (lcm.mode === 'review') review.push('Choose the LCM connectivity mode for this deployment')
    if (['csv-0396', 'csv-0397', 'csv-0400'].includes(r.id) && ['darksite', 'direct-upload'].includes(lcm.mode)) exclude = `LCM ${lcm.mode}: public repository access is not used; local repository paths are evaluated separately`
    if (r.id === 'csv-0398') {
      if (lcm.hardwarePath === 'local' && lcm.hardwareEvidence.trim().length >= 12) exclude = `Hardware link-local path has no remote firewall enforcement: ${lcm.hardwareEvidence}`
      else review.push('Bind the LCM hardware link-local path to its actual interface/filter; a routed /16 permission is not inferred')
    }
  }
  const flag = (f: Feature) => { if (p.features[f] === 'no') exclude ||= `${FEATURES[f]} is disabled`; else if (p.features[f] === 'review') review.push(`Decide whether ${FEATURES[f]} is enabled`) }
  const guided = { ...emptyGuidedAnswers(), ...p.guidedAnswers }
  const details = { ...detailDefaults, ...p.details }
  if (directionResolution(r) === 'admin-icmp' && details.adminDiagnostics === 'none') exclude = 'Deployment answer: no generic administrator ICMP diagnostic access is required; PC health monitoring is separate'
  const conditional = (ids: string[], key: 'migrationSsh' | 'nodeUi' | 'clusterCreation2200' | 'hardwareService') => {
    if (!ids.includes(r.id)) return
    if (details[key] === 'no') exclude = `Deployment answer: ${key} is not used`
    else if (details[key] === 'review') review.push(`Answer the deployment question: ${key}`)
  }
  conditional(['csv-0005'], 'migrationSsh'); conditional(['csv-0358'], 'nodeUi')
  conditional(['csv-1329'], 'clusterCreation2200'); conditional(['csv-1370', 'csv-1371'], 'hardwareService')
  if (r.id === 'csv-1355' && splitAddresses(p.endpoints.pcNodes.addresses).length === 1) exclude = 'Single PC node: no peer backplane network connection'
  if (['csv-0355', 'csv-0356'].includes(r.id)) {
    if (details.imageProtocol === 'review') review.push('Choose the actual image download protocol')
    if (r.id === 'csv-0356' && details.imageProtocol === 'https') exclude = 'HTTPS-only image design: HTTP image download is not applicable'
    if (r.id === 'csv-0355' && details.imageProtocol === 'http') exclude = 'HTTP-only image design: HTTPS image entry is not applicable'
  }
  if (r.id === 'csv-0357' && details.dhcpPath === 'same-l2' && details.dhcpEvidence.trim().length >= 12) exclude = `No DHCP firewall/ACL enforcement in the declared layer-2 path: ${details.dhcpEvidence}`
  if (r.id === 'csv-1255') {
    if (details.pcTimeSource === 'external') exclude = 'Configured PC time source is external, not the PE VIP; review external PC time requirements separately'
    else if (details.pcTimeSource === 'review' || details.pcTimeEvidence.trim().length < 12) review.push('Enter the PC time-source configuration and evidence')
  }
  if (r.id === 'csv-0016') {
    if (guided.bgp === 'no') exclude = 'Guided answer: AHV BGP peering is not used'
    else if (guided.bgp === 'review') review.push('Answer whether AHV BGP peering is used')
  }
  if (['csv-1294', 'csv-1295', 'csv-1296'].includes(r.id) && guided.smsp === 'review') review.push('Answer whether a separate SMSP is deployed')
  if (['csv-1311', 'csv-1312', 'csv-1313', 'csv-1314', 'csv-1315', 'csv-1317'].includes(r.id)) {
    if (guided.cmsp === 'no') exclude = 'Guided answer: PC microservices are not deployed'
    else if (guided.cmsp === 'review') review.push('Answer whether PC microservices are deployed')
    else if (guided.cmspPath === 'local' && guided.cmspEvidence.trim().length >= 12) exclude = `Guided design: no routed firewall path for these internal CMSP services. ${guided.cmspEvidence}`
    else {
      if (guided.cmspPath !== 'routed') review.push('Select the CMSP network path')
      if (guided.cmspEvidence.trim().length < 12) review.push('Record the CMSP topology evidence')
    }
  }
  if (r.id === 'csv-1318') {
    if (guided.policyEngine === 'no') exclude = 'Guided answer: Policy Engine integration is not deployed'
    else if (guided.policyEngine === 'review') review.push('Answer whether a Policy Engine VM is deployed')
  }
  if (r.id === 'csv-1288') {
    if (guided.securityDownloads === 'no') exclude = 'Guided answer: Security Dashboard bundle downloads are not used'
    else if (guided.securityDownloads === 'review') review.push('Answer whether Security Dashboard bundle downloads are used')
    else if (guided.updateMode === 'offline' && guided.updateEvidence.trim().length >= 12) exclude = `Guided design: offline Security Dashboard update process. ${guided.updateEvidence}`
    else {
      if (!['direct', 'proxy'].includes(guided.updateMode)) review.push('Choose the Security Dashboard update delivery method')
      if (p.internetMode !== 'connected') review.push('Direct/proxy Security Dashboard downloads require declared connected operation')
      if (guided.updateEvidence.trim().length < 12) review.push('Record the approved update/egress design')
      if (guided.updateMode === 'proxy') review.push('Verify that the application uses this proxy, including its port and permitted URL; review the source rule')
    }
  }
  if (/\bhyper-v\b|\bhyperv\b/.test(text) && p.hypervisor !== 'Hyper-V') exclude = 'Hyper-V-only requirement; another hypervisor was selected'
  if (/\bvmware\b|\bvcenter\b|\besxi\b/.test(text) && p.hypervisor !== 'ESXi' && !p.endpoints.vcenter.addresses.trim()) exclude = 'VMware integration is not selected and no vCenter is configured'
  if (/\bahv(?: host)?\b/.test(normalize(`${r.source} ${r.destination}`)) && p.hypervisor !== 'AHV') exclude = 'AHV host requirement; another hypervisor was selected'
  if (r.section === 'AOS' && /ldap/i.test(r.service)) {
    if (p.directoryPort === 'review') review.push('Select directory integration and port')
    else if (r.ports !== p.directoryPort) exclude ||= 'Directory mode selects a different port or no directory integration'
  }
  if (/scale-out|scale out/.test(text)) {
    const nodes = splitAddresses(p.endpoints.pcNodes.addresses).length
    if (nodes === 1) exclude ||= 'Single-node Prism Central; scale-out-only entry'
    else if (!nodes) review.push('Enter Prism Central node membership')
  }
  if (/below 5\.15\.4/.test(text)) {
    const cmp = compareVersion(p.aosVersion, '5.15.4')
    if (cmp === null) review.push('Enter exact AOS version'); else if (cmp >= 0) exclude ||= 'Entry only applies below AOS 5.15.4'
  }
  if (/5\.15\.4 and above/.test(text)) {
    const cmp = compareVersion(p.aosVersion, '5.15.4')
    if (cmp === null) review.push('Enter exact AOS version'); else if (cmp < 0) exclude ||= 'Entry applies from AOS 5.15.4'
  }
  const upper = text.match(/not required for aos (\d+(?:\.\d+)+) and later/)
  if (upper) {
    const cmp = compareVersion(p.aosVersion, upper[1])
    if (cmp === null) review.push('Enter exact AOS version'); else if (cmp >= 0) exclude ||= `Retired from AOS ${upper[1]}`
  }
  if (r.section === 'AOS' && r.ports === '2121' && !upper) {
    if (retiredNarsil(r, p)) exclude ||= `Not required from AOS 7.5: explicit vendor version restriction supersedes the generic Narsil row. Verified ${NARSIL_2121_VERIFICATION.verifiedOn}; ${NARSIL_2121_VERIFICATION.references[0]}`
    else review.push('Reconcile the unversioned TCP 2121 entry against the exact AOS version; the verified exemption starts at AOS 7.5')
  }
  if (/pc\.2024\.3/.test(text)) {
    const version = p.pcVersion.replace(/^pc\./i, '')
    const major = Number(version.split('.')[0])
    const cmp = compareVersion(p.pcVersion, major >= 7 && major < 100 ? '7.3' : '2024.3')
    if (cmp === null) review.push('Enter exact PC version')
    else if (major >= 7 && major < 100 && cmp < 0) review.push('Confirm Ikat proxy availability for this PC release; the documented semantic-version profile starts at PC 7.3')
    else if (cmp < 0) exclude ||= 'Requires pc.2024.3 or later'
  }
  if (/running on 7\.3 or later/.test(text)) {
    const cmp = compareVersion(p.aosVersion, '7.3')
    if (cmp === null) review.push('Enter exact AOS version'); else if (cmp < 0) exclude ||= 'Requires AOS 7.3 or later'
  }
  if (/syslog/.test(text)) {
    flag('syslog')
    if (r.ports !== 'Configurable' && r.ports !== p.syslogPort) exclude ||= 'Different syslog port selected'
  }
  if (/smtp/.test(text)) { flag('smtp'); if (r.ports !== p.smtpPort) exclude ||= 'Different SMTP port selected' }
  if (/snmp/.test(text)) flag('snmp')
  if (/key management|key vault|mantle|encryption keys|encryption key/.test(text)) flag('kms')
  if (/pulse|insights\.nutanix/.test(text)) flag('pulse')
  if (/remote support tunnel/.test(text)) { flag('remoteSupport'); phase = 'Support' }
  if (/\blcm\b/.test(text) || r.section === 'LCM') flag('lcm')
  if (/vpc|\bovn\b|network controller|network gateway|flow network|fns policy|identity-based security|vdi policies/.test(text)) flag('flow')
  if (/ipfix|ip actions/.test(text)) flag('ipfix')
  if (/\bngt\b|nutanix guest/.test(text)) flag('ngt')
  if (/calm managed|target windows|\bcalm\b/.test(normalize(`${r.source} ${r.destination}`))) flag('calm')
  if (/files manager|files storage/.test(text)) flag('files')
  if (/cross.cluster vm migration|replication site|primary site|recovery point|vm restore|backup pc config|restore pc config|aws s3/.test(text)) flag('dr')
  if (/power monitor/.test(text)) flag('powerMonitor')
  if (/seamless licensing|licensing-api\.nutanix/.test(text)) flag('licensing')
  if (/smart-card|\bcac\b/.test(text)) flag('cac')
  if (/cisco|ucs manager|intersight|fabric interconnect/.test(text) && !/dhcp/i.test(r.service)) { flag('cisco'); if (p.hardware !== 'Cisco' && /only for imaging cisco|cisco platforms/.test(text)) exclude ||= 'Cisco-only imaging rule' }
  if (/dhcp/i.test(r.service) && p.hardware === 'Cisco') review.push('Verify the Cisco Intersight Standalone Mode DHCP exception for this deployment')
  if (/https.*mounting.*phoenix|bmc requires https|hpe gen12/.test(text)) flag('httpsBoot')
  if (/log collection|only for log/.test(text) && r.ports === '22') { flag('logCollection'); phase = 'Support'; if (/between cvms/.test(text)) review.push('Description also requires intra-cluster SSH; split this combined requirement using a reviewed rule') }
  if (/troubleshooting/.test(text)) { flag('troubleshooting'); phase = 'Support' }
  if (/remote console|ikvm|smash|ws-man|ssdp|remote file sharing/.test(text)) flag('console')
  if (normalize(r.source) === 'administrator' && r.ports === '22') flag('ssh')
  if (normalize(r.source) === 'administrator' && r.ports === '2222') flag('sftp')
  if (normalize(r.source) === 'administrator' && /icmp/i.test(r.service)) flag('diagnostics')
  if (/password reset during prism central|prism central cluster creation|during prism central deployment/.test(text)) flag('pcDeployment')
  if (r.section.startsWith('Foundation') && /bootstrap|phoenix|remote node|discoveryos/.test(text) && p.bootstrapMode === 'review') review.push('Confirm bootstrap IPs: final addresses or a separately supplied pool')
  if (r.section === 'Foundation' && r.ports === '443' && normalize(r.destination) === 'image hosting filer') {
    if (details.imageProtocol === 'review') review.push('Confirm image hosting URL protocol')
    else if (details.imageProtocol === 'http') exclude = 'HTTP-only image design: HTTPS image entry is not applicable'
  }
  if (p.segmented && /cvm|prism element|hypervisor|ahv/.test(text) && normalize(r.source) === normalize(r.destination)) review.push('Bind the correct management/backplane addresses for this segmented intra-cluster service')
  if (/only|optional|disabled by default|not enabled by default|required when|starting|version|requires|platform/.test(text) && !/^AOS$|^AHV$|^Prism Central$|^Foundation/.test(r.section)) review.push('Review product-specific conditions against the selected version')
  if (p.products.includes(r.section) && !['LCM', 'IPMI (NX Series Hardware)'].includes(r.section)) review.push('Additional product profile: confirm the complete entry applies to this deployment')
  return { exclude, review, phase }
}

function supplement(p: PlanInput): CatalogueRecord[] {
  const rules: CatalogueRecord[] = [...lcmRecords()]
  const add = (id: string, feature: Feature, source: string, destination: string, ports: string, service: string, description: string) => {
    rules.push({ id, section: 'ZTF-Orchestrator workflow profile', ordinal: 0, line: 0, endLine: 0, source, destination, ports, protocol: 'TCP', bidirectional: false, service, description: `${feature}: ${description}` })
  }
  add('ztf-pe-api', 'ztfApi', 'ZTF execution hosts', 'Prism Element', '9440', 'ZTF API', 'Configured PE API access; verify selected workflow and actual execution source. Repository src/utils/api.ts and workflow connection configuration; local profile, not a vendor CSV entry.')
  add('ztf-pc-api', 'ztfApi', 'ZTF execution hosts', 'Prism Central', '9440', 'ZTF API', 'Configured PC API access; verify the endpoint port for this deployment. Local profile.')
  add('ztf-foundation-api', 'ztfFoundation', 'ZTF execution hosts', p.foundation === 'Foundation Central' ? 'Prism Central' : 'Foundation', p.foundation === 'Foundation' ? '8000' : '9440', 'ZTF Foundation API', 'Selected Foundation API path; verify any custom endpoint port. Local profile.')
  add('ztf-cvm-ssh', 'ztfSsh', 'ZTF execution hosts', 'Controller VM', '22', 'ZTF SSH', 'Explicitly selected CVM SSH workflow. Local profile; not enabled for generic API workflows.')
  add('ztf-bmc-redfish', 'ztfBmc', 'ZTF execution hosts', 'BMC', '443', 'ZTF Redfish', 'Explicitly selected HTTPS BMC workflow. Local profile.')
  add('ztf-ui', 'ztfUi', 'Administrator', 'ZTF published UI', p.ztfUiPort, 'ZTF UI', 'Configured published UI port. Do not expose container or loopback-only ports as a default. Repository docker-compose.yml; local profile.')
  rules.push({ id: 'cluster-bmc', section: 'Cluster-to-BMC site profile', ordinal: 0, line: 0, endLine: 0, source: p.clusterBmcClient === 'hosts' ? 'AHV host' : 'CVM', destination: 'BMC', ports: p.clusterBmcPort, protocol: p.clusterBmcProtocol, bidirectional: false, service: 'Site BMC management', description: 'Hardware/workflow-specific cluster-to-BMC communication. Local access does not imply a routed firewall rule. Operator-supplied profile; not an inferred Nutanix requirement.' })
  for (const custom of p.customRules) rules.push({ id: custom.id, section: 'Site-defined requirements', ordinal: 0, line: 0, endLine: 0,
    source: `Role: ${custom.source}`, destination: `Role: ${custom.destination}`, protocol: custom.protocol, ports: custom.ports,
    bidirectional: false, service: custom.name, description: `${custom.purpose}\nEvidence: ${custom.reference}` })
  return rules
}
aliases(['LCM web server'], ['lcmRepository']);
aliases(['ZTF execution hosts'], ['ztf']); aliases(['ZTF published UI'], ['ztfUi'])

type Target = { address: string; zone: string }
function resolve(label: string, roles: Role[], p: PlanInput, source: boolean, problems: string[]): Target[] {
  if (!roles.length) {
    if (!source && splitAddresses(label).every(x => !validateAddress(x))) {
      if (p.internetMode !== 'connected') problems.push('Literal external catalogue endpoint: confirm connected egress or map an approved internal mirror/proxy')
      if (!p.externalZone.trim()) problems.push('Set the firewall zone for literal external catalogue destinations')
      return splitAddresses(label).map(address => ({ address, zone: p.externalZone.trim() }))
    }
    problems.push(`Map ${source ? 'source' : 'destination'} role: ${label}`)
    return []
  }
  const targets: Target[] = []
  for (const role of roles) {
    const endpoint = p.endpoints[role]
    if (!endpoint) { problems.push(`Unknown role ${role}`); continue }
    const addresses = splitAddresses(endpoint.addresses)
    if (!addresses.length && ['peVip', 'pcVip'].includes(role)) continue // An optional VIP does not replace required nodes.
    if (!addresses.length) problems.push(`Missing ${ROLES[role]} addresses`)
    if (addresses.length > 256) { problems.push(`${ROLES[role]} exceeds 256 addresses`); continue }
    if (addresses.length && !endpoint.zone.trim()) problems.push(`Missing ${ROLES[role]} network zone`)
    if (endpoint.zone.length > 120) problems.push(`${ROLES[role]} zone is too long`)
    for (const address of addresses) {
      const error = validateAddress(address, source)
      if (error) problems.push(`${ROLES[role]}: ${address}: ${error}`)
      else targets.push({ address, zone: endpoint.zone.trim() })
    }
  }
  return targets
}
function groupTargets(targets: Target[]): [string, string[]][] {
  const groups = new Map<string, Set<string>>()
  for (const t of targets) { const set = groups.get(t.zone) || new Set<string>(); set.add(t.address); groups.set(t.zone, set) }
  return [...groups].map(([zone, set]) => [zone, [...set].sort()])
}

function foundationDhcp(record: CatalogueRecord, input: PlanInput, base: Assessment): Assessment {
  const d = { ...detailDefaults, ...input.details }, problems: string[] = [], rules: GeneratedRule[] = []
  if (d.dhcpPath === 'review') problems.push('Choose the DHCP network path for this cluster')
  if (d.dhcpEvidence.trim().length < 12) problems.push('Enter the DHCP server, relay and enforcement design evidence')
  if (d.dhcpPath === 'cisco-intersight') {
    if (input.hardware !== 'Cisco') problems.push('The DHCP exception applies to Cisco UCS managed by Intersight only')
    return problems.length ? { ...base, reasons: problems } : { ...base, status: 'excluded', reasons: ['Nutanix Foundation Central 1.11 p.5: DHCP is not required for Cisco UCS managed by Intersight; deployment mode explicitly selected.'] }
  }
  if (d.dhcpPath === 'same-l2') return problems.length ? { ...base, reasons: problems } : { ...base, status: 'excluded', reasons: [`Documented UDP DHCP path has no firewall or ACL enforcement: ${d.dhcpEvidence}`] }
  if (!['relay', 'routed'].includes(d.dhcpPath)) return { ...base, reasons: problems }
  const servers = resolve('DHCP server', ['dhcp'], input, false, problems)
  const relays = d.dhcpPath === 'relay' ? resolve('DHCP relay', ['dhcpRelay'], input, true, problems) : []
  if (d.dhcpPath === 'relay' && d.dhcpClientFiltering === 'review') problems.push('Answer whether the DHCP client-to-relay segment is filtered')
  const filtered = d.dhcpPath === 'routed' || d.dhcpClientFiltering === 'yes'
  if (filtered && d.dhcpClientScope.trim().length < 12) problems.push('Enter the exact client VLAN/interface enforcement scope for each client zone')
  if (d.dhcpClients === 'review') problems.push('Choose which node interfaces use DHCP')
  if (input.bootstrapMode === 'review') problems.push('Choose the bootstrap address pool')
  const roles: Role[] = [input.bootstrapMode === 'separate' ? 'bootstrap' : 'cvms', ...(d.dhcpClients.includes('host') ? ['hosts' as Role] : []), ...(d.dhcpClients.includes('bmc') ? ['bmc' as Role] : [])]
  const clients = resolve('DHCP client scopes', roles, input, true, problems)
  if (problems.length) return { ...base, reasons: [...new Set(problems)] }
  const add = (src: Target[], dst: Target[], sourcePort: string, port: string, purpose: string, networkScope?: string) => {
    for (const [sourceZone, sources] of groupTargets(src)) for (const [destinationZone, destinations] of groupTargets(dst)) rules.push({ sources, destinations, sourceZone, destinationZone, protocol: 'UDP', sourcePort, port, phase: 'Deployment', references: [record.id], purposes: [purpose, 'Nutanix FC 1.2 p.4 Figure 1 + FC 1.11 pp.5-8; RFC 2131 section 4.1. Original TCP label retained in source evidence.', d.dhcpEvidence], direction: 'Documented DHCP message direction', owner: input.owner, expiry: input.expiry, ...(networkScope ? { networkScope } : {}) })
  }
  if (relays.length) {
    add(relays, servers, '67', '67', 'DHCP relay to DHCP server.')
    add(servers, relays, '67', '67', 'DHCP server to relay; giaddr relay handling uses destination UDP 67.')
  }
  add(clients, servers, '68', '67', 'DHCP client unicast renewal/request to its DHCP server, including renewal after discovery through a relay.')
  add(servers, clients, '67', '68', 'DHCP server unicast reply to an addressed client; initial relay-delivered replies are separate.')
  if (filtered) {
    const peers = relays.length ? relays : servers
    for (const [zone, addresses] of groupTargets(clients)) {
      const clientTargets = addresses.map(address => ({ address, zone }))
      // These exact /32 packet addresses exist only in this interface-scoped
      // DHCP compiler. General address inputs still reject unrestricted/broadcast values.
      const initial = { address: '0.0.0.0/32', zone }, broadcast = { address: '255.255.255.255/32', zone }
      add([initial, ...clientTargets], [broadcast], '68', '67', 'DHCP client discovery/request broadcast before or after address assignment. Enforce only on the stated client VLAN/interface.', d.dhcpClientScope)
      add(peers, [broadcast, ...clientTargets], '67', '68', 'DHCP server/relay offers and acknowledgements to clients, including broadcast delivery.', d.dhcpClientScope)
    }
  }
  return { ...base, status: 'included', rules, reasons: ['Documented reconciliation: DHCPv4 uses UDP; directional client/server/relay legs calculated from the supplied network path. No user transport override is required.'] }
}

export function assessRecord(record: CatalogueRecord, input: PlanInput, decisions: Decisions = {}): Assessment {
  if (record.id.startsWith('lcm-darksite-')) return assessLcm(record, input)
  if (Object.prototype.hasOwnProperty.call(ZTF_PATHS, record.id)) {
    const { answer, missing, excluded, reason } = ztfPathState(input, record.id as ZtfPathId)
    const phase = answer.phase === 'review' ? 'Deployment' : answer.phase
    const base: Assessment = { record, status: 'unresolved', reasons: missing, phase, sourceRoles: [answer.sourceRole], destinationRoles: [answer.destinationRole], rules: [], reviewed: false }
    if (excluded) return { ...base, status: 'excluded', reasons: [reason] }
    if (missing.length) return base
    const sources = splitAddresses(answer.sources), destinations = splitAddresses(answer.destinations)
    if (!sources.some(s => destinations.some(d => d !== s))) return { ...base, status: 'excluded', reasons: ['Configured path is self-only.'] }
    const purpose = `${ZTF_PATHS[record.id as ZtfPathId].title}. Supplied configuration (${input.details?.ztfVersion || 'build not supplied'}): ${answer.evidence}. Exact caller/target subset; TCP ${Number(answer.port)} supplied by requester, not a vendor default.`
    return { ...base, status: 'included', reasons: ['Calculated from the per-path configuration answers; no illustrative review decision used.'], rules: [{ sources, destinations, sourceZone: input.endpoints[answer.sourceRole].zone, destinationZone: input.endpoints[answer.destinationRole].zone, protocol: 'TCP', port: String(Number(answer.port)), phase, references: [record.id], purposes: [purpose], direction: !replyHandlingProblems(input).length ? 'Configured caller → configured target; stateful return traffic' : 'Configured caller → configured target; firewall reply handling still requires confirmation', owner: input.owner, expiry: phase === 'Operation' ? 'Ongoing; review with service lifecycle' : input.expiry }] }
  }
  const documentedDirection = directionResolution(record)
  const lcm2106 = LCM_2106_VERIFICATION.records.includes(record.id) && documentedDirection === 'tcp-forward'
  const lcmProfile = lcm2106 ? lcm2106Profile(input.pcVersion, input.aosVersion) : undefined
  const supplied = decisions[record.id]
  const decision = supplied && supplied.inputKey === reviewKey(input, supplied.scope) && supplied.reason.trim().length >= 12 ? supplied : undefined
  const reviewed = !!decision
  const cond = conditions(record, input)
  const mappedSource = documentedDirection === 'pc-echo' ? ['pcNodes'] as Role[] : record.id === 'csv-1355' ? ['pcBackplane'] as Role[] : rolesFor(record.source, input)
  let mappedDestination = record.id === 'csv-1355' ? ['pcBackplane'] as Role[] : record.id === 'csv-1329' ? [input.bootstrapMode === 'separate' ? 'bootstrap' : 'cvms'] as Role[] : rolesFor(record.destination, input)
  // VIPs are access endpoints, not an alias for every node listener or source.
  if (record.ports === '9440' && normalize(record.destination) === 'prism element') mappedDestination = ['cvms', 'peVip']
  if (record.ports === '9440' && normalize(record.destination) === 'prism central') mappedDestination = ['pcNodes', 'pcVip']
  if (record.id === 'csv-1288' && ['direct', 'proxy'].includes(input.guidedAnswers?.updateMode || '')) mappedDestination = ['securityUpdates']
  if (documentedDirection === 'pc-echo') mappedDestination = ['peVip', 'hosts']
  const sourceRoles = decision?.sourceRoles?.length ? decision.sourceRoles : mappedSource
  const destinationRoles = decision?.destinationRoles?.length ? decision.destinationRoles : mappedDestination
  const custom = input.customRules.find(r => r.id === record.id)
  const phase = decision?.phase || custom?.phase || (record.id === 'ztf-foundation-api' ? 'Deployment' : cond.phase)
  const base: Assessment = { record, status: 'unresolved', reasons: [], phase, sourceRoles, destinationRoles, rules: [], reviewed }
  if (decision?.action === 'include' && retiredNarsil(record, input)) return { ...base, reasons: ['Saved inclusion conflicts with the verified AOS 7.5+ Narsil exemption. Re-review this entry as an exclusion; an independently justified site-specific requirement must be recorded separately.'] }
  if (decision?.action === 'exclude') return { ...base, status: 'excluded', reasons: [`Reviewed exclusion: ${decision.reason}`] }
  if (!decision && !sectionEnabled(record, input)) return { ...base, status: 'excluded', reasons: ['Product or Foundation profile is not selected'] }
  if (!decision && cond.exclude) return { ...base, status: 'excluded', reasons: [cond.exclude] }
  if (resolvedPortEntry(record) === 'fc-dhcp') return foundationDhcp(record, input, base)
  const problems = decision ? [] : [...cond.review]
  const details = { ...detailDefaults, ...input.details }
  if (lcmProfile === 'review' && !(hasVendorEvidence(decision) && decision?.direction)) problems.push('TCP 2106 vendor clarification: the automatic direction resolution requires actual PC >= 7.3 with AOS >= 7.3 (KB 20680). Older or unrecognised builds require release-specific Nutanix initiation evidence; the LCM diagram alone does not prove reverse initiation is unnecessary. Enter your actual builds; do not change versions merely to clear this gap.')
  if (['tcp-forward', 'pc-echo', 'admin-icmp'].includes(documentedDirection || '')) problems.push(...replyHandlingProblems(input))
  if (documentedDirection === 'tcp-forward' && decision && !hasVendorEvidence(decision)) {
    const allowedSources: Role[] = ['csv-1294', 'csv-1295', 'csv-1296'].includes(record.id) ? ['cvms', 'smsp'] : mappedSource
    if ((decision.direction === 'both' && lcmProfile !== 'modern') || (lcmProfile === 'modern' && decision.direction === 'forward') || sourceRoles.some(r => !allowedSources.includes(r)) || destinationRoles.some(r => !mappedDestination.includes(r)) || (decision.protocol && decision.protocol !== 'TCP') || (decision.ports && decision.ports.replace(/\s/g, '') !== record.ports.replace(/\s/g, ''))) problems.push('This override contradicts the documented TCP initiator, listener or port. Specific vendor evidence is required; ordinary response traffic or a general configuration acknowledgement is not sufficient')
  }
  if (documentedDirection === 'admin-icmp') {
    if (details.adminDiagnostics !== 'ping') problems.push('Choose no generic administrator ICMP or explicitly select IPv4 ping only; other diagnostic tools need evidenced site-defined rules')
    if (details.adminDiagnosticsEvidence.trim().length < 12) problems.push('Enter the diagnostic tool or approved runbook reference for the selected ping-only access')
    if (decision?.ports && decision.ports !== 'ICMP Type 8') problems.push('The ping-only path cannot be overridden with other ICMP types; add separately evidenced diagnostic requirements as site rules')
    if (decision?.direction === 'both' || (decision?.protocol && decision.protocol !== 'ICMP')) problems.push('The selected ping-only workflow initiates IPv4 ICMP Echo requests from the administrator; its matching reply is statefully tracked')
  }
  const vendor = vendorQuestions(record)
  if (vendor.length && !hasVendorEvidence(decision)) problems.push(...vendor)
  if (directionNeedsReview(record, sourceRoles, destinationRoles) && !documentedDirection && resolvedPortEntry(record) !== 'prism-peer' && !decision?.direction) problems.push('Confirm which endpoint initiates new connections; a two-way arrow alone does not establish independent reverse initiation')
  if (record.id === 'csv-1288' && input.guidedAnswers?.securityDownloads === 'yes' && ['direct', 'proxy'].includes(input.guidedAnswers.updateMode) && input.internetMode !== 'connected') problems.push('Direct/proxy Security Dashboard downloads conflict with disconnected operation')
  if (custom && (custom.reference.trim().length < 12 || custom.purpose.trim().length < 12)) problems.push('Site-defined rule needs a purpose and evidence reference of at least 12 characters')
  if (!decision && input.segmented && sourceRoles.some(r => ['cvms', 'hosts'].includes(r)) && destinationRoles.some(r => ['cvms', 'hosts'].includes(r))) problems.push('Verify the management/backplane interface bindings for this segmented cluster path')
  if (record.section === 'ZTF-Orchestrator workflow profile') {
    const feature = record.description.split(':')[0] as Feature
    if (!decision && input.features[feature] === 'no') return { ...base, status: 'excluded', reasons: ['Workflow is disabled'] }
    if (!decision) {
      if (input.features[feature] !== 'yes') problems.push(`Select whether ${FEATURES[feature]} is used`)
      problems.push('Confirm this local workflow profile, actual endpoint port and execution path')
    }
    if (record.id === 'ztf-foundation-api' && input.foundation === 'none') problems.push('No Foundation deployment path selected')
  }
  if (record.id === 'cluster-bmc') {
    if (!decision && input.clusterBmc === 'local' && input.clusterBmcReason.trim().length >= 12) return { ...base, status: 'excluded', reasons: [`Reviewed local/no routed BMC path: ${input.clusterBmcReason}`] }
    if (input.clusterBmc !== 'network') problems.push('Declare the hardware-specific cluster-to-BMC path, or explain why it is local/not routed')
    if (!input.clusterBmcReason.trim()) problems.push('Record the hardware/workflow evidence for cluster-to-BMC access')
  }
  if (record.id === 'ztf-pc-api' && !input.endpoints.pcNodes.addresses.trim()) return { ...base, status: 'excluded', reasons: ['No Prism Central endpoint selected'] }
  const protocols = decision?.protocol || (record.ports === 'Configurable' && /syslog/i.test(record.description + record.destination) ? input.syslogProtocol : record.protocol)
  let ports = decision?.ports || (record.ports === 'Configurable' && /syslog/i.test(record.description + record.destination) ? input.syslogPort : record.ports)
  if (!decision?.ports && ['csv-0355', 'csv-0356'].includes(record.id)) {
    const d = { ...detailDefaults, ...input.details }, expected = record.id === 'csv-0356' ? 'http:' : 'https:'
    const urls = [d.imageUrl, ...(d.imageProtocol === 'both' ? [d.imageRedirectUrl] : [])]
    const match = urls.flatMap(text => { try { const u = new URL(text); return u.protocol === expected && !u.username && !u.password && !u.search && !u.hash ? [u] : [] } catch { return [] } })[0]
    if (match) ports = match.port || (expected === 'http:' ? '80' : '443')
    else problems.push(`Enter the ${expected.slice(0, -1).toUpperCase()} image URL used by this download path`)
  }
  const parsed = documentedDirection === 'admin-icmp' || (!decision?.ports && documentedDirection === 'pc-echo') ? { protocols: ['ICMP'], ports: ['type 8 code 0'] } : parseTransport(protocols, ports, record.service)
  if (parsed.error) problems.push(parsed.error)
  // Known source anomalies are preserved and require an explicit correction.
  if (/dhcp/i.test(record.service) && /TCP/.test(protocols) && !decision?.protocol) problems.push('CSV DHCP transport needs verification; do not silently convert TCP to UDP')
  if (/ssh/i.test(record.service) && parsed.protocols.includes('UDP')) problems.push('CSV lists UDP for SSH; select the verified transport')
  if (/syslog.*tls/i.test(record.service) && parsed.protocols.includes('UDP')) problems.push('CSV lists UDP for TLS syslog; select the verified transport')
  if (/snmp/i.test(record.service) && /traps/i.test(record.description) && ports === '161' && !decision?.ports) problems.push('SNMP trap description uses port 161; verify actual notification port')
  const sources = resolve(record.source, sourceRoles, input, true, problems)
  const destinations = resolve(record.destination, destinationRoles, input, false, problems)
  if ((documentedDirection === 'pc-echo' || documentedDirection === 'admin-icmp') && [...sources, ...destinations].some(t => t.address.includes(':'))) problems.push('This documented ICMP baseline is IPv4; provide IPv4 endpoints or a separately evidenced ICMPv6 requirement.')
  if (problems.length) return { ...base, reasons: [...new Set(problems)] }
  const rules: GeneratedRule[] = []
  const both = decision?.direction ? decision.direction === 'both' : resolvedPortEntry(record) === 'prism-peer' || documentedDirection === 'ndp-datagrams' || lcmProfile === 'modern'
  const directions: [Target[], Target[], string][] = [[sources, destinations, 'Initiated source → destination']]
  if (documentedDirection && !decision) directions[0][2] = documentedDirection === 'ndp-datagrams' ? 'Documented UDP discovery datagram direction' : documentedDirection === 'tcp-forward' ? 'Documented TCP initiator → listener; stateful replies, no reverse service opening' : 'IPv4 Echo Request; matching type 0/code 0 reply is statefully tracked, not a separate ADD'
  if (both) directions.push([destinations, sources, documentedDirection === 'ndp-datagrams' && !decision ? 'Documented reverse UDP discovery datagram direction' : 'Independent reverse initiation (catalogue/review)'])
  if (lcmProfile === 'modern' && !decision) {
    directions[0][2] = 'PC → PE TCP 2106 initiation; matching replies tracked (LCM diagram / KB 20680)'
    directions[1][2] = 'PE → PC TCP 2106 initiation; matching replies tracked (KB 20680, PC >= 7.3)'
  }
  for (const [src, dst, direction] of directions) {
    for (const [sourceZone, sourceSet] of groupTargets(src)) for (const [destinationZone, destinationSet] of groupTargets(dst)) {
      for (const protocol of parsed.protocols) for (const port of parsed.ports) {
        if (!sourceSet.some(a => destinationSet.some(b => a !== b))) continue
        rules.push({ sources: sourceSet, destinations: destinationSet, sourceZone, destinationZone, protocol, port: documentedDirection === 'pc-echo' && !decision && direction.includes('Echo Reply') ? 'type 0 code 0' : port, phase,
          references: [record.id], purposes: [resolvedPortEntry(record) === 'fc-http' ? 'HTTP download of AOS/hypervisor images from the configured image server to deployment nodes. Nutanix FC 1.2 p.4 Figure 1 reconciles the incorrect browser-UI description; original retained in evidence.' : record.description, ...(resolvedPortEntry(record)?.startsWith('prism-') ? ['TCP and UDP 9440 retained as explicitly documented in the current Nutanix port table; not a TCP-only correction.'] : []), ...(decision ? [`Review (${decision.scope === 'profile' ? 'reusable source/profile' : 'deployment'}): ${decision.reason}${decision.evidenceReference ? `; ${decision.evidenceKind}: ${decision.evidenceReference}` : ''}`] : [])], direction,
          owner: input.owner, expiry: phase === 'Operation' ? 'Ongoing; review with service lifecycle' : input.expiry })
        if (documentedDirection && !decision) rules[rules.length - 1].purposes.push(lcm2106 ? `Documentation resolution: ${LCM_2106_VERIFICATION.finding} ${lcmProfile === 'modern' ? LCM_2106_VERIFICATION.modern : ''} ${LCM_2106_VERIFICATION.limitation} Applied profile: ${lcmProfile}; PC ${input.pcVersion}; AOS ${input.aosVersion}. Sources: ${LCM_2106_VERIFICATION.references.join(' ; ')}` : `Documentation resolution: ${documentedDirection === 'pc-echo' ? DIRECTION_ICMP_RESOLUTIONS.pcIcmp : documentedDirection === 'admin-icmp' ? DIRECTION_ICMP_RESOLUTIONS.administratorIcmp + ' Supplied diagnostic requirement: ' + details.adminDiagnosticsEvidence : DIRECTION_ICMP_RESOLUTIONS.direction} Sources: ${DIRECTION_ICMP_RESOLUTIONS.references.join(' ; ')}`)
      }
    }
  }
  if (!rules.length) return { ...base, status: 'excluded', reasons: ['No distinct network endpoints; local/self-only communication'] }
  return { ...base, status: 'included', reasons: [decision ? `Reviewed inclusion: ${decision.reason}` : 'Selected profile, catalogue conditions and endpoint bindings match'], rules }
}

export function generatePlan(input: PlanInput, decisions: Decisions = {}, options: { connectivityOnly?: boolean } = {}): PlanResult {
  const records = [...catalogue.records, ...supplement(input)]
  const assessments = records.map(r => assessRecord(r, input, decisions))
  const counts: PlanResult['counts'] = { included: 0, excluded: 0, unresolved: 0 }
  const merged = new Map<string, GeneratedRule>()
  for (const a of assessments) {
    counts[a.status]++
    for (const r of a.rules) {
      const key = JSON.stringify([r.sources, r.destinations, r.sourceZone, r.destinationZone, r.protocol, r.port, r.phase, r.sourcePort, r.networkScope])
      const old = merged.get(key)
      if (old) { old.references = [...new Set([...old.references, ...r.references])]; old.purposes = [...new Set([...old.purposes, ...r.purposes])] }
      else merged.set(key, { ...r, references: [...r.references], purposes: [...r.purposes] })
    }
  }
  const issues: string[] = []
  if (input.request?.templateMetadata && [...merged.values()].some(r => r.networkScope && r.references.includes('csv-0357'))) {
    const roles: Role[] = [input.bootstrapMode === 'separate' ? 'bootstrap' : 'cvms', ...(input.details?.dhcpClients.includes('host') ? ['hosts' as Role] : []), ...(input.details?.dhcpClients.includes('bmc') ? ['bmc' as Role] : [])]
    const zones = new Map<string, Set<string>>()
    for (const role of roles) { const endpoint = input.endpoints[role]; if (!endpoint.addresses.trim()) continue; const values = zones.get(endpoint.zone.trim()) || new Set<string>(); values.add(JSON.stringify([endpoint.location || '', endpoint.segment || ''])); zones.set(endpoint.zone.trim(), values) }
    for (const [zone, metadata] of zones) if (metadata.size > 1) issues.push(`DHCP interface scope in zone ${zone} has conflicting client site/segment metadata; separate the client zones or correct their metadata before team export`)
  }
  issues.push(...missingGuidedInformation(input, !options.connectivityOnly), ...lcmProblems(input))
  for (const queue of reviewQueues({ assessments })) if (queue.category === 'Vendor ambiguity') for (const entry of queue.entries) {
    issues.push(`Vendor documentation clarification: ${entry.record.id}: ${vendorQuestions(entry.record).join(' ')}`)
  }
  if (!input.name.trim() || input.name.length > 120) issues.push('Enter a cluster name (maximum 120 characters)')
  if (compareVersion(input.aosVersion, '0.0') === null) issues.push('Enter an exact numeric AOS version')
  if (!input.ahvVersion.trim()) issues.push('Enter the AHV release/build')
  if (input.endpoints.pcNodes.addresses.trim() && compareVersion(input.pcVersion, '0.0') === null) issues.push('Enter the PC version')
  if (input.foundation !== 'none' && !input.foundationVersion.trim()) issues.push('Enter the Foundation release/build')
  if (input.hardware === 'review') issues.push('Select hardware platform')
  if (input.hypervisor !== 'AHV') issues.push(`The supplied CSV has no complete ${input.hypervisor} host profile. Add and independently review the hypervisor vendor requirements; this release cannot certify that host coverage.`)
  if (input.internetMode === 'review') issues.push('Declare connected or air-gapped operation')
  if (input.bootstrapMode === 'review' && input.foundation !== 'none') issues.push('Confirm initial imaging / discovery addresses')
  for (const role of ['hosts', 'cvms', 'peVip', 'dns', 'ntp', 'jump', 'bmc'] as Role[]) {
    if (!input.endpoints[role].addresses.trim()) issues.push(`Enter ${ROLES[role]} addresses`)
  }
  const hostCount = splitAddresses(input.endpoints.hosts.addresses).length
  if (hostCount !== splitAddresses(input.endpoints.cvms.addresses).length || hostCount !== splitAddresses(input.endpoints.bmc.addresses).length) issues.push('Host, CVM and BMC node counts must match')
  const occupied = new Map<string, Role>()
  for (const role of Object.keys(ROLES) as Role[]) {
    const metadata = input.endpoints[role]
    const addressMembers = metadata.addresses.split(/[\s,;]+/).filter(Boolean)
    if (addressMembers.length !== splitAddresses(metadata.addresses).length) issues.push(`${ROLES[role]} contains duplicate addresses; check the node/service inventory`)
    const names = (metadata.names || '').split(/[\r\n]+/).map(x => x.trim()).filter(Boolean)
    if (names.length > 1 && names.length !== addressMembers.length) issues.push(`${ROLES[role]}: ${names.length} names for ${addressMembers.length} addresses; label every node and VIP separately`)
    for (const address of splitAddresses(metadata.nat || '')) if (validateAddress(address)) issues.push(`${ROLES[role]}: invalid NAT metadata address`)
    if (input.request?.templateMetadata && addressMembers.length) {
      for (const field of ['names', 'location', 'segment'] as const) if (!metadata[field]?.trim()) issues.push(`${ROLES[role]}: enter ${field} for the team request format`)
    }
    for (const address of splitAddresses(input.endpoints[role].addresses)) {
      if (['hosts', 'cvms', 'bmc', 'peVip', 'pcNodes', 'pcVip'].includes(role)) {
        if (address.includes('/')) issues.push(`${ROLES[role]} must enumerate individual node/VIP addresses; CIDRs do not establish complete node membership`)
        if (occupied.has(address)) issues.push(`Address ${address} is assigned to both ${occupied.get(address)} and ${role}`)
        occupied.set(address, role)
      }
      const error = validateAddress(address)
      if (error) issues.push(`${ROLES[role]}: ${address}: ${error}`)
    }
  }
  if (!options.connectivityOnly && !input.owner.trim()) issues.push('Assign a firewall request owner')
  if (!options.connectivityOnly && !input.expiry.trim()) issues.push('Define deployment/support access expiry or removal milestone')
  if (!input.networkNotes.trim()) issues.push('Document topology, NAT and same-zone/segmentation assumptions')
  if (input.request?.templateMetadata) {
    if (!input.request.service.trim() || !input.request.requester.trim()) issues.push('Enter service and requester details for the team request format')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.request.email)) issues.push('Enter a valid requester email for the team request format')
  }
  const confirmations: Record<keyof PlanInput['confirmations'], string> = {
    inventory: 'Confirm complete product/feature inventory and all enabled integrations',
    versions: 'Review the catalogue against the exact installed/target versions',
    topology: 'Review firewall-visible source addresses, NAT, backplane and same-zone paths',
    sourceReview: 'Review vendor source ambiguities, missing requirements and local workflow profiles',
    template: 'Confirm firewall-team submission format and acceptance criteria',
  }
  if (!options.connectivityOnly) for (const k of Object.keys(confirmations) as (keyof PlanInput['confirmations'])[]) if (!input.confirmations[k]) issues.push(confirmations[k])
  if (counts.unresolved) issues.push(`${counts.unresolved} catalogue/profile entries remain unresolved`)
  return { assessments, rules: [...merged.values()], issues: [...new Set(issues)], ready: !issues.length && merged.size > 0, counts, sourceCount: catalogue.records.length, supplementalCount: records.length - catalogue.records.length }
}

export function csvCell(value: unknown): string {
  let text = String(value ?? '')
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}
export function exportRulesCsv(plan: PlanResult, input: PlanInput, final = false): string {
  if (final && !plan.ready) throw new Error('Resolve all requirements before exporting a submission-ready matrix')
  const header = ['State', 'Cluster', 'Source addresses', 'Source zone', 'Destination addresses', 'Destination zone', 'Protocol', 'Destination port / ICMP type', 'Phase', 'Owner', 'Expiry / removal', 'Source record IDs', 'Purpose / review', 'Security guide reference', 'Self-pair policy', 'Fixed source port', 'Required interface / VLAN scope']
  const rows = plan.rules.map(r => [final ? 'Ready for firewall-team review' : 'DRAFT - incomplete assessment', input.name, r.sources.join('; '), r.sourceZone, r.destinations.join('; '), r.destinationZone, r.protocol, r.port, r.phase, r.owner, r.expiry, r.references.join('; '), [...r.purposes, replyHandlingSummary(input)].join(' | '), 'AOS Security 7.6 pp.182-184,191-192', 'Exclude identical source/destination addresses; retain same-zone paths for review', r.sourcePort || '', r.networkScope || ''])
  return '\uFEFF' + [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
export function exportAssessment(input: PlanInput, decisions: Decisions, plan: PlanResult): string {
  return JSON.stringify({ schemaVersion: 1, state: plan.ready ? 'Ready for firewall-team review' : 'Draft - incomplete',
    sourceClarifications: [NARSIL_2121_VERIFICATION, DOCUMENTATION_RECONCILIATIONS, PORT_REQUIREMENT_RESOLUTIONS, DIRECTION_ICMP_RESOLUTIONS, LCM_2106_VERIFICATION],
    evaluationVersion: 11,
    reviewQueues: reviewQueues(plan).map(q => ({ category: q.category, entries: q.entries.map(a => ({ id: a.record.id, reasons: a.reasons, vendorQuestions: vendorQuestions(a.record) })) })),
    catalogueSource: catalogue.source, securityGuide: catalogue.securityGuide,
    scope: 'AHV cluster planning against supplied catalogue; no live connectivity or vendor-certification claim',
    input, reviewInputKey: inputKey(input),
    decisions: Object.fromEntries(Object.entries(decisions).filter(([, d]) => d.inputKey === reviewKey(input, d.scope)).map(([id, d]) => {
      const { inputKey: _binding, ...review } = d
      return [id, review]
    })), issues: plan.issues,
    coverage: plan.assessments.map(a => ({ id: a.record.id, section: a.record.section, line: a.record.line, status: a.status, reasons: a.reasons, original: a.record })), rules: plan.rules }, null, 2)
}
