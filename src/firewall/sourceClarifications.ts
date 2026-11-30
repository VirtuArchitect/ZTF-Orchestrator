// Paraphrased from authenticated vendor documentation; no account/session data.
export const NARSIL_2121_VERIFICATION = {
  id: 'nutanix-narsil-2121-aos-7-5', verifiedOn: '2026-11-29',
  references: [
    'https://portal.nutanix.com/page/documents/ports-and-protocols?productType=AOS',
    'https://portal.nutanix.com/page/documents/ports-and-protocols?productType=Prism%20Central',
  ],
  finding: 'The AOS and Prism Central tables explicitly exempt AOS 7.5 and later from the TCP 2121 Narsil VM-management requirement for PCVM and CVM sources to CVMs.',
  reconciliation: 'Apply the explicit version restriction to the duplicate unversioned AOS CVM-to-CVM Narsil row. Preserve the original row and this explanation in the assessment. This is a reconciliation of the published rows, not a vendor edit to the generic row.',
  scope: 'Imported AOS/Prism Central Narsil entries csv-0043, csv-0045 and csv-1302 only. Other TCP 2121 services and DR profiles are not automatically exempted.',
} as const

export const DOCUMENTATION_RECONCILIATIONS = {
  id: 'node-interface-and-applicability-bindings', reviewedOn: '2026-11-29',
  references: ['AOS', 'AHV', 'Prism Central', 'Foundation Central'].map(product => `https://portal.nutanix.com/page/documents/ports-and-protocols?productType=${encodeURIComponent(product)}`),
  basis: 'All 94 vendor source entries behind the audited example matched the authenticated current portal table text. These tables span releases; presence is not compatibility validation for a specific build combination.',
  corrections: [
    'Generic node/CVM labels bind to node addresses. Shared VIPs are not implicitly added as initiating sources or internal service destinations. Explicit VIP labels and generic management API destinations retain separately enumerated VIP access.',
    'PC peer backplane service csv-1355 uses separately supplied backplane interfaces; Platforms Hardware Service csv-1370/csv-1371 uses dedicated service endpoints.',
    'Scoped TCP initiation resolutions use listener descriptions and KB 13514/12044/20541, rather than generating reverse TCP openings from two-way traffic arrows. Stateful replies do not create a second initiation rule.',
    'Actual image protocol, DHCP enforcement path, PC time source, SSH migration, node UI and node-creation choices determine applicability. An unused path is excluded with its deployment reason, not declared a corrected vendor entry.',
  ],
  remainingVendorAmbiguities: 'The three scoped Prism/FC entries are reconciled by PORT_REQUIREMENT_RESOLUTIONS. Other transport/service or SNMP-trap conflicts still require reviewer-supplied Nutanix evidence for inclusion.',
} as const

// Exact source shapes only: a changed catalogue must be rechecked, not silently
// inherit a resolution by ordinal alone. Descriptions remain in every export.
export const LCM_2106_VERIFICATION = {
  reviewedOn: '2026-11-30', records: ['csv-0038', 'csv-0399', 'csv-1299'] as readonly string[],
  references: ['https://portal.nutanix.com/page/documents/ports-and-protocols?productType=LCM', 'https://portal.nutanix.com/page/documents/ports-and-protocols?productType=Prism%20Central', 'https://portal.nutanix.com/kb/000020680'],
  finding: 'The authenticated LCM table and Ports Diagram show PC to PE TCP 2106. The duplicate PC table marks traffic two-way without distinguishing new TCP sessions from replies. The diagram alone does not prove that independent reverse initiation is unnecessary on older releases; those releases retain a vendor clarification.',
  modern: 'KB 20680 (Prism Central >= 7.3, reviewed 2026-11-30) describes Mercury/Envoy workflows, explicitly tests PE CVMs to PCVM TCP 2106 and calls for bidirectional firewall permission. With AOS >= 7.3 and PC >= 7.3, retain both initiating legs; a stateful reply does not replace the separately documented reverse path. The KB also warns that a 2106 netcat connection may be refused despite network permission.',
  limitation: 'Do not extend KB 20680 to an older or unrecognised PC release. Exact source shapes only; raw rows remain unchanged. This verifies port/direction documentation, not the compatibility of the selected AOS/PC builds or live network reachability.',
} as const

export function lcm2106Profile(pcVersion: string, aosVersion: string): 'modern' | 'review' {
  const pc = pcVersion.trim().replace(/^pc[.\s-]*/i, '')
  const p = /^(\d+)\.(\d+)(?:\.\d+)*(?:$|[-+])/.exec(pc)
  const a = /^(\d+)\.(\d+)(?:\.\d+)*(?:$|[-+])/.exec(aosVersion.trim())
  if (p && Number(p[1]) >= 7 && Number(p[1]) < 100 && (Number(p[1]) > 7 || Number(p[2]) >= 3) && a && (Number(a[1]) > 7 || Number(a[1]) === 7 && Number(a[2]) >= 3)) return 'modern'
  return 'review'
}

const directionShapes: Record<string, [string, string, string, string, string, boolean]> = {
  'csv-0038': ['AOS', 'Prism Central', 'Prism Element', '2106', 'TCP', false],
  'csv-0399': ['LCM', 'Prism Central', 'Prism Element', '2106', 'TCP', false],
  'csv-1299': ['Prism Central', 'Prism Central', 'Prism Element', '2106', 'TCP', true],
  'csv-0035': ['AOS', 'Administrator', 'Controller VM', '0', '', false],
  'csv-0046': ['AOS', 'Prism Element or Foundation', 'Prism Element', '13000', 'UDP', true],
  'csv-0054': ['AOS', 'Prism Element', 'Prism Central', '9300', 'TCP', true],
  'csv-0055': ['AOS', 'Prism Element', 'Prism Central', '9301', 'TCP', true],
  'csv-1275': ['Prism Central', 'Prism Element', 'Prism Central', '9300, 9301', 'TCP', true],
  'csv-1285': ['Prism Central', 'Prism Element', 'Prism Central', '0', '', true],
  'csv-1294': ['Prism Central', 'Prism Element or Service Microservices Platform (SMSP)', 'Prism Central', '9361', 'TCP', true],
  'csv-1295': ['Prism Central', 'Prism Element or Service Microservices Platform (SMSP)', 'Prism Central', '9362', 'TCP', true],
  'csv-1296': ['Prism Central', 'Prism Element or Service Microservices Platform (SMSP)', 'Prism Central', '9463', 'TCP', true],
  'csv-1321': ['Prism Central', 'Prism Central and Prism Element', 'Prism Central', '2060', 'TCP', true],
  'csv-1329': ['Prism Central', 'Prism Central (PCVMs)', 'Prism Element Nodes (CVMs)', '2200', 'TCP', true],
}
export const DIRECTION_ICMP_RESOLUTIONS = {
  id: 'documented-initiation-and-selected-diagnostics', reviewedOn: '2026-11-29', records: Object.keys(directionShapes).filter(id => !LCM_2106_VERIFICATION.records.includes(id)),
  references: ['https://portal.nutanix.com/page/documents/ports-and-protocols?productType=AOS', 'https://portal.nutanix.com/page/documents/ports-and-protocols?productType=Prism%20Central', 'https://www.rfc-editor.org/rfc/rfc792.html', 'https://portal.nutanix.com/kb/000013514', 'https://portal.nutanix.com/kb/000012044', 'https://portal.nutanix.com/kb/20541'],
  direction: 'Mercury: KB 13514 explicitly establishes TCP 9300/9301 from PE to PC. KB 12044 tests these listeners and CCTCP 9361/9362/9463 from PE CVMs to PC; KB 20541 confirms the PC-side 9463 listener even when the VM operation starts in PC. The current port table places Ikat listeners on PC, Atlas gRPC on PC (callers PE and PC peers), and Genesis Gateway on unconfigured nodes (caller PC, temporary TCP 2200). Generate those initiating legs only with stateful return handling confirmed. Keep UDP NDP 13000 two-way datagrams; do not apply TCP session semantics to UDP.',
  administratorIcmp: 'The AOS table describes administrator latency diagnostics but does not specify ICMP types/codes. It does not prove all types are necessary. Ask which diagnostic tool is actually required: no administrator ICMP, IPv4 ping only, or another tool with separately specified exact types/codes. For an explicitly selected ping-only workflow, RFC 792 defines Echo Request type 8/code 0 and matching Echo Reply type 0/code 0. The type restriction is a supplied operational requirement, not a Nutanix erratum. Never infer Echo Reply from the port-zero placeholder.',
  pcIcmp: 'The PC entry explicitly says PC sends type 8 Echo to PE cluster VIP and PE host IPs, and PE returns type 0 Echo Reply; RFC 792 specifies code 0. Bind host IPs to hypervisor hosts and the separate PE VIP. With confirmed stateful ICMP reply tracking, request only type 8/code 0 initiation and describe type 0/code 0 as a tracked response, not another ADD.',
  limitation: 'The TCP findings identify connection initiation, not a claim that application requests travel only one way. KB 13514 was modified July 16, 2026; KB 12044 August 16, 2026; KB 20541 March 12, 2026. CCTCP release/applicability notes in these KBs are retained as context and do not override separate build/compatibility review. IPv4 rules do not establish ICMPv6 requirements. Stateless filtering needs an evidenced reply/ephemeral-port design and is not silently compiled as stateful.',
} as const
export function directionResolution(r: { id: string; section: string; source: string; destination: string; ports: string; protocol: string; bidirectional: boolean; service: string; description: string }) {
  const shape = directionShapes[r.id]
  if (!shape || JSON.stringify(shape) !== JSON.stringify([r.section, r.source, r.destination, r.ports, r.protocol, r.bidirectional])) return undefined
  if (LCM_2106_VERIFICATION.records.includes(r.id)) return r.service === 'LCM' && r.description === 'Internal Communication between Prism Central LCM and Prism Element LCM.' ? 'tcp-forward' : undefined
  if (r.id === 'csv-1285') return r.service === 'ICMP' && /ICMP type 8 \(Echo\)/.test(r.description) && /type 0 \(Echo Reply\)/.test(r.description) ? 'pc-echo' : undefined
  if (r.id === 'csv-0035') return r.service === 'ICMP' ? 'admin-icmp' : undefined
  if (r.id === 'csv-0046') return 'ndp-datagrams'
  return 'tcp-forward'
}

export const PORT_REQUIREMENT_RESOLUTIONS = {
  id: 'prism-9440-fc-http-dhcp', reviewedOn: '2026-11-29',
  scope: 'Exact imported AOS/PC Prism records csv-0053, csv-1273, csv-1284 and embedded Foundation Central records csv-0356, csv-0357. Other services and appliance profiles are not rewritten.',
  udp9440: {
    records: ['csv-0053', 'csv-1273', 'csv-1284'],
    finding: 'Retain TCP AND UDP 9440, exactly as explicitly published in the current AOS/Prism Central port tables. HTTPS wording does not override the transport field. This is not a claim that UDP was proved unused or that Nutanix issued a TCP-only erratum.',
    references: ['https://portal.nutanix.com/page/documents/ports-and-protocols?productType=AOS', 'https://portal.nutanix.com/page/documents/ports-and-protocols?productType=Prism%20Central'],
    direction: 'The Prism Central pc.2024.3 guide p.66 explicitly requires 9440 in both directions between PC and registered cluster CVMs/VIP. Use both for these PC/PE records; administrator access remains initiated by the administrator.',
  },
  foundationHttp: {
    finding: 'Reconcile csv-0356 to node-to-image-webserver HTTP download using its source/destination/port plus Foundation Central 1.2 p.4 Figure 1. The browser-to-PC purpose in the CSV is retained as original evidence, not used as the generated purpose. HTTP uses the configured URL port (default 80); HTTPS uses its URL port (default 443). Both protocols require the actual redirect URL. Do not add browser-to-PC port 80 from this record.',
    reference: 'https://portal.nutanix.com/page/documents/details?targetId=Foundation-Central-v1_2:v12-network-port-requirements-c.html',
    file: 'Foundation-Central-v1_2.pdf', sha256: '9faef6155bbb418defbeefcd0b0dd51b87b6803b99f2c4da62fd6d1430fdb571', page: 4,
  },
  dhcp: {
    finding: 'Foundation Central 1.2 p.4 Figure 1 labels the node-to-DHCP path UDP 67/68. Foundation Central 1.11 pp.5-8 retains standard DHCPv4 discovery/vendor options and the Cisco Intersight exception. Reconcile the TCP-labelled embedded FC entry to UDP. RFC 2131 section 4.1 specifies client-to-server destination 67 and server-to-client destination 68; relay/server exchanges use 67. Generate directional legs from deployment topology, not every port in both directions.',
    references: ['https://portal.nutanix.com/page/documents/details?targetId=Foundation-Central-v1_2:v12-network-port-requirements-c.html', 'https://portal.nutanix.com/page/documents/details?targetId=Foundation-Central-v1_11:Foundation-Central-v1_11', 'https://www.rfc-editor.org/rfc/rfc2131.html#section-4.1'],
    currentGuide: { file: 'Foundation-Central-v1_11.pdf', sha256: '68ff40fa056cd9cc68e75aeb0bf8fbdff38e1c85f7807d806f356b7880acf845', pages: '5-8', release: '1.11.x; July 9, 2026' },
  },
  limitation: 'Source reconciliation of the stated flows, not a vendor erratum or a blanket compatibility guarantee. Current deployed builds, URLs, DHCP servers/relays, client networks and enforcement boundaries still come from each cluster request.',
} as const

export function resolvedPortEntry(r: { id: string; ports: string; protocol: string; section: string; source: string; destination: string }) {
  if (['csv-0053', 'csv-1273'].includes(r.id) && ['AOS', 'Prism Central'].includes(r.section) && r.ports === '9440' && r.protocol === 'TCP/UDP' && r.source === 'Prism Central' && r.destination === 'Prism Element') return 'prism-peer'
  if (r.id === 'csv-1284' && r.section === 'Prism Central' && r.ports === '9440' && r.protocol === 'TCP/UDP' && r.source === 'Administrator' && r.destination === 'Prism Central') return 'prism-admin'
  if (r.id === 'csv-0356' && r.section === 'Foundation Central' && r.ports === '80' && r.protocol === 'TCP' && r.destination === 'Image Hosting Filer') return 'fc-http'
  if (r.id === 'csv-0357' && r.section === 'Foundation Central' && r.ports === '67, 68' && r.protocol === 'TCP' && r.destination === 'DHCP') return 'fc-dhcp'
  return undefined
}
