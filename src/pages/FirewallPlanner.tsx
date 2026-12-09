import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowRight, CheckCircle, Download, FileText, Network, Search, ShieldCheck, Upload, X } from 'lucide-react'
import Layout from '../components/Layout'
import FirewallHelp from '../components/FirewallHelp'
import FirewallQuestions, { FirewallChecklist } from '../components/FirewallQuestions'
import OperationalFirewallRequest from '../components/OperationalFirewallRequest'
import { FIELD_HELP, ROLE_HELP, SECTION_HELP } from '../firewall/help'
import { exportTeamCsv, exportWordTableCsv } from '../firewall/teamRequest'
import { REQUEST_REVIEW_FINDINGS } from '../firewall/requestReview'
import { catalogue, emptyPlan, examplePlan, exportAssessment, exportRulesCsv, generatePlan, inputKey, reviewKey, ROLES, FEATURES, splitAddresses, type Assessment, type Decision, type Decisions, type Feature, type PlanInput, type Role, type Status, type SiteRule } from '../firewall/engine'
import { readProject } from '../firewall/project'
import { foundationCentralExample } from '../firewall/operationalExample'
import { ZTF_PATHS } from '../firewall/ztfPaths'
import { documentationReference, hasVendorEvidence, vendorQuestions } from '../firewall/reviewNeeds'
import './FirewallPlanner.css'

const foundationOptions = ['none', ...catalogue.sections.filter(s => s.startsWith('Foundation'))] as PlanInput['foundation'][]
const coreSections = new Set(['AOS', 'AHV', 'Prism Central', 'LCM', 'IPMI (NX Series Hardware)', ...foundationOptions])
const endpointGroups: { title: string; roles: Role[] }[] = [
  { title: 'Cluster and hardware', roles: ['hosts', 'cvms', 'peVip', 'bmc', 'dataServices', 'hostBackplane', 'cvmBackplane'] },
  { title: 'Deployment and management', roles: ['pcNodes', 'pcVip', 'pcBackplane', 'pcHardwareService', 'foundation', 'bootstrap', 'jump', 'ztf', 'ztfUi', 'imageHost', 'dhcp'] },
  { title: 'Shared and optional services', roles: ['dns', 'ntp', 'directory', 'syslog', 'smtp', 'snmp', 'kms', 'hardwareProvider', 'fabric', 'vcenter', 'bgp', 'networkController', 'guests', 'smsp', 'cmsp', 'policyEngine', 'securityUpdates', 'dhcpRelay', 'extra'] },
]
const featureGroups: { title: string; keys: Feature[] }[] = [
  { title: 'Operations and shared services', keys: ['ssh', 'diagnostics', 'sftp', 'syslog', 'smtp', 'snmp', 'kms', 'lcm', 'pulse', 'licensing', 'remoteSupport', 'logCollection', 'troubleshooting'] },
  { title: 'Enabled products and hardware capabilities', keys: ['flow', 'ngt', 'calm', 'dr', 'files', 'console', 'httpsBoot', 'cisco', 'pcDeployment', 'cac', 'ipfix', 'powerMonitor'] },
  { title: 'ZTF-Orchestrator workflows', keys: ['ztfApi', 'ztfFoundation', 'ztfSsh', 'ztfBmc', 'ztfUi'] },
]
function download(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const statusNames = { included: 'Calculated', unresolved: 'Needs review', excluded: 'Excluded' }

export default function FirewallPlanner() {
  const [technical, setTechnical] = useState(false)
  const [operationalStep, setOperationalStep] = useState(0)
  const [input, setInput] = useState<PlanInput>(emptyPlan)
  const [decisions, setDecisions] = useState<Decisions>({})
  const [tab, setTab] = useState<'inputs' | 'rules' | 'submission'>('inputs')
  const [filter, setFilter] = useState<Status | 'all'>('included')
  const [search, setSearch] = useState('')
  const [product, setProduct] = useState('all')
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Assessment | null>(null)
  const [notice, setNotice] = useState('')
  const [sample, setSample] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const [locate, setLocate] = useState('')
  useEffect(() => {
    if (!locate || tab !== 'inputs') return
    const element = document.getElementById(locate)
    if (element) {
      let parent: HTMLElement | null = element
      while (parent) { if (parent instanceof HTMLDetailsElement) parent.open = true; parent = parent.parentElement }
      element.scrollIntoView({ block: 'start' })
      ;(element.querySelector<HTMLElement>('input, select, textarea') || element.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true })
    }
    setLocate('')
  }, [locate, tab, technical])
  useEffect(() => { if (!locate) containerRef.current?.closest('main')?.scrollTo({ top: 0 }) }, [tab])
  const [siteRule, setSiteRule] = useState<Omit<SiteRule, 'id'>>({ name: '', source: 'cvms', destination: 'extra', protocol: 'TCP', ports: '', phase: 'Operation', purpose: '', reference: '' })
  const importRef = useRef<HTMLInputElement>(null)
  const plan = useMemo(() => generatePlan(input, decisions), [input, decisions])
  const visible = useMemo(() => plan.assessments.filter(a => (filter === 'all' || a.status === filter) && (product === 'all' || a.record.section === product) && (!search || `${a.record.id} ${a.record.source} ${a.record.destination} ${a.record.ports} ${a.record.service} ${a.record.description} ${a.reasons.join(' ')}`.toLowerCase().includes(search.toLowerCase()))), [plan, filter, product, search])
  const pageRows = visible.slice(page * 25, page * 25 + 25)
  function change(next: PlanInput) {
    setInput({ ...next, confirmations: { inventory: false, versions: false, topology: false, sourceReview: false, template: false } })
    const retained = Object.fromEntries(Object.entries(decisions).filter(([, d]) => d.scope === 'profile' && d.inputKey === reviewKey(next, 'profile')))
    setDecisions(retained); setEditing(null); setPage(0)
    setNotice(Object.keys(retained).length ? `Inputs changed. Reapplied ${Object.keys(retained).length} matching source/profile clarifications to the new inventory. Deployment approvals and readiness confirmations were cleared.`
      : Object.keys(decisions).length ? 'Inputs changed. Previous rule reviews and readiness confirmations were cleared.' : '')
  }
  function field<K extends keyof PlanInput>(key: K, value: PlanInput[K]) { change({ ...input, [key]: value }) }
  function endpoint(role: Role, key: 'addresses' | 'zone' | 'names' | 'location' | 'segment' | 'nat', value: string) { field('endpoints', { ...input.endpoints, [role]: { ...input.endpoints[role], [key]: value } }) }
  async function importProject(file?: File) {
    if (!file) return
    try {
      if (file.size > 2_000_000) throw new Error('Project exceeds the 2 MB limit')
      const loaded = readProject(await file.text())
      setInput(loaded.input); setDecisions(loaded.decisions); setEditing(null); setSample(false); setPage(0)
      setNotice('Project loaded locally. Review its source, endpoint and version assumptions before submission.')
    } catch (e) { setNotice(e instanceof Error ? e.message : 'Unable to load project') }
    if (importRef.current) importRef.current.value = ''
  }
  function inspect(a: Assessment) {
    setTechnical(true)
    if (Object.prototype.hasOwnProperty.call(ZTF_PATHS, a.record.id)) { setTab('inputs'); setLocate(`fw-question-${a.record.id}`); setNotice('Supply this path’s configuration answers; a manual review cannot replace them.'); return }
    setEditing(a); setNotice('')
  }
  const textField = (key: 'name' | 'aosVersion' | 'ahvVersion' | 'pcVersion' | 'foundationVersion' | 'owner' | 'expiry' | 'smtpPort' | 'syslogPort' | 'ztfUiPort' | 'clusterBmcPort' | 'externalZone', title: string, placeholder = '') => <div className="fw-field"><label><span>{title}</span><input aria-label={title} value={input[key]} maxLength={key === 'name' ? 120 : 500} placeholder={placeholder} onChange={e => field(key, e.target.value)} /></label>{FIELD_HELP[key] && <FirewallHelp label={title}>{FIELD_HELP[key]}</FirewallHelp>}</div>
  function selectField<K extends keyof PlanInput>(key: K, title: string, values: { value: string; label: string }[]) {
    return <div className="fw-field"><label><span>{title}</span><select aria-label={title} value={String(input[key])} onChange={e => field(key, e.target.value as PlanInput[K])}>{values.map(v => <option key={v.value} value={v.value}>{v.label}</option>)}</select></label>{FIELD_HELP[key] && <FirewallHelp label={title}>{FIELD_HELP[key]}</FirewallHelp>}</div>
  }
  if (!technical) return <Layout title="Firewall Request" subtitle="Prepare the network access for a new cluster">
    <OperationalFirewallRequest step={operationalStep} onStep={setOperationalStep} input={input} plan={plan} notice={notice} onChange={change}
      onConfirm={(key, value) => setInput(p => ({ ...p, confirmations: { ...p.confirmations, [key]: value } }))}
      onTechnical={id => { setTechnical(true); if (id) { setTab('inputs'); setLocate(id) } }} onReview={inspect}
      onLoad={() => importRef.current?.click()}
      onNew={() => { if ((input.name || Object.values(input.endpoints).some(e => e.addresses.trim())) && !window.confirm('Start a new request? Save progress first to keep the current request.')) return; setInput(emptyPlan()); setDecisions({}); setNotice('New request. No answers or approvals were carried over.'); setSample(false); setOperationalStep(0) }}
      onExample={() => { if ((input.name || Object.values(input.endpoints).some(e => e.addresses.trim())) && !window.confirm('Replace this request with example data? Save progress first to keep your work.')) return; setInput(foundationCentralExample()); setDecisions({}); setOperationalStep(0); setSample(true); setNotice('EXAMPLE ONLY - reserved addresses. This example still needs deployment answers and is not approved for implementation.') }}
      onSave={() => download(exportAssessment(input, decisions, plan), 'firewall-project.json', 'application/json')}
      onExport={final => download(exportTeamCsv(plan, input, final), final ? 'firewall-team-request.csv' : 'firewall-team-request-draft.csv', 'text/csv;charset=utf-8')} />
    <input ref={importRef} type="file" accept=".json,application/json" className="hidden" aria-label="Load firewall project" onChange={e => void importProject(e.target.files?.[0])} />
  </Layout>
  return <Layout title="Firewall Request" subtitle="Technical review and source evidence">
    <div ref={containerRef} className="firewall-planner">
      <button className="btn-secondary fw-spaced" onClick={() => setTechnical(false)}>Back to cluster request</button>
      <div className="fw-heading"><div><div className="fw-eyebrow">TECHNICAL REVIEW</div><h1>Cluster firewall planner</h1><p>Source-by-source calculation, specialist settings and evidence.</p></div><div className="fw-actions">
        <button className="btn-secondary" onClick={() => { if ((input.name || Object.values(input.endpoints).some(e => e.addresses.trim())) && !window.confirm('Start a new cluster request? Save the current project first if you need to keep it.')) return; setInput(emptyPlan()); setDecisions({}); setSample(false); setEditing(null); setTab('inputs'); setPage(0); setNotice('New cluster request. No answers or approvals were carried over.'); setLocate('fw-question-request') }}>New cluster request</button>
        <button className="btn-secondary" onClick={() => importRef.current?.click()}><Upload size={15} />Load project</button>
        <button className="btn-secondary" onClick={() => { setInput(examplePlan()); setDecisions({}); setSample(true); setEditing(null); setNotice('Loaded documentation addresses. These are not your actual deployment values.'); setPage(0) }}>Load example</button>
        <input ref={importRef} type="file" accept=".json,application/json" className="hidden" aria-label="Load firewall project" onChange={e => void importProject(e.target.files?.[0])} />
      </div></div>
      <div className="fw-source-strip"><ShieldCheck size={17} /><span><strong>{catalogue.source.recordCount.toLocaleString()} source entries</strong> across {catalogue.source.sectionCount} products · Security Guide 7.6 · Source hashes retained</span><span className="fw-local">Local planning only</span></div>
      {notice && <div role="status" aria-label="Planner message" className="fw-notice">{notice}<button aria-label="Dismiss message" onClick={() => setNotice('')}><X size={15} /></button></div>}
      {sample && <div className="fw-small-note">Example inventory uses reserved documentation addresses. Calculation is real; the environment is illustrative.</div>}
      <nav className="fw-tabs" aria-label="Firewall planning steps">{(['inputs', 'rules', 'submission'] as const).map((t, i) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}><span>{i + 1}</span>{t === 'inputs' ? 'Deployment inputs' : t === 'rules' ? 'Calculated rules' : 'Submission & evidence'}</button>)}</nav>
      <FirewallChecklist input={input} plan={plan} onLocate={id => { setTab('inputs'); setLocate(id) }} onReview={inspect} />
      {tab === 'inputs' && <section aria-label="Deployment inputs">
        <FirewallQuestions input={input} plan={plan} onChange={change} onLocate={id => { setTab('inputs'); setLocate(id) }} onReview={inspect} />
        <div className="fw-two-col"><div className="card" id="fw-profile"><h2><Network size={18} />Deployment profile<FirewallHelp label="Deployment profile">{SECTION_HELP.profile}</FirewallHelp></h2><div className="fw-fields">
          {textField('name', 'Cluster name', 'New cluster name')}{selectField('hardware', 'Hardware platform', ['review', 'NX', 'Dell', 'HPE', 'Cisco', 'Other'].map(value => ({ value, label: value === 'review' ? 'Select platform' : value })))}
          {selectField('hypervisor', 'Hypervisor profile', [{ value: 'AHV', label: 'AHV' }, { value: 'ESXi', label: 'ESXi - host coverage incomplete in supplied CSV' }, { value: 'Hyper-V', label: 'Hyper-V - host coverage incomplete in supplied CSV' }])}
          {selectField('internetMode', 'Deployment connectivity', [{ value: 'review', label: 'Needs confirmation' }, { value: 'connected', label: 'Connected / approved egress' }, { value: 'airgap', label: 'Air-gapped / internal services only' }])}
          {textField('aosVersion', 'AOS version', 'e.g. 7.6')}{textField('ahvVersion', 'AHV release / build')}
          {textField('pcVersion', 'Prism Central version', 'e.g. pc.2024.3')}{textField('foundationVersion', 'Foundation release / build')}
          <div className="fw-full">{selectField('foundation', 'Foundation deployment method', foundationOptions.map(value => ({ value, label: value === 'none' ? 'No Foundation path' : value === 'Foundation' ? 'Foundation VM' : value })))}</div>
          {selectField('bootstrapMode', 'Initial node addressing', [{ value: 'review', label: 'Needs confirmation' }, { value: 'final', label: 'Same as final CVM addresses' }, { value: 'separate', label: 'Separate bootstrap / DHCP pool' }])}
          {selectField('directoryPort', 'Directory integration', [{ value: 'review', label: 'Select directory mode' }, { value: 'none', label: 'No directory integration' }, { value: '636', label: 'LDAPS / TCP 636' }, { value: '389', label: 'LDAP / TCP 389' }, { value: '3269', label: 'Global catalogue TLS / TCP 3269' }, { value: '3268', label: 'Global catalogue / TCP 3268' }])}
          {textField('owner', 'Request owner')}{textField('expiry', 'Deployment / support access expiry', 'Date or removal milestone')}
          {textField('externalZone', 'Zone for external catalogue destinations', 'Required when external services are selected')}
        </div></div>
        <div className="card" id="fw-hardware-path"><h2><ShieldCheck size={18} />Network and hardware assumptions<FirewallHelp label="Network and hardware assumptions">{SECTION_HELP.assumptions}</FirewallHelp></h2><label className="fw-checkbox"><input type="checkbox" checked={input.segmented} onChange={e => field('segmented', e.target.checked)} />Separate backplane / service networks</label><p className="fw-muted">Segmented services require reviewed interface bindings. Same-zone traffic stays visible for ACL and host-firewall review.</p><div className="fw-fields fw-spaced">
          <div className="fw-full">{selectField('clusterBmc', 'Cluster → BMC path', [{ value: 'review', label: 'Needs hardware / workflow review' }, { value: 'local', label: 'Local / no routed cluster-to-BMC access' }, { value: 'network', label: 'Explicit network path required' }])}</div>
          {input.clusterBmc === 'network' && <>{selectField('clusterBmcClient', 'BMC client', [{ value: 'hosts', label: 'AHV hosts' }, { value: 'cvms', label: 'CVMs' }])}{selectField('clusterBmcProtocol', 'BMC transport', [{ value: 'UDP', label: 'UDP' }, { value: 'TCP', label: 'TCP' }])}{textField('clusterBmcPort', 'Verified BMC destination port')}</>}
          <label className="fw-full"><span>BMC hardware / workflow evidence</span><textarea value={input.clusterBmcReason} maxLength={2000} onChange={e => field('clusterBmcReason', e.target.value)} placeholder="Explain the verified local or network path; a port is not inferred from the platform name." /></label>
          <label className="fw-full"><span>Topology, NAT and segmentation notes</span><textarea value={input.networkNotes} maxLength={4000} onChange={e => field('networkNotes', e.target.value)} placeholder="Use firewall-visible addresses below. Document NAT, route boundaries, same-zone ACLs and any management/backplane mapping." /></label>
        </div></div></div>
        <div className="fw-section-heading"><h2>Endpoint inventory<FirewallHelp label="Endpoint inventory">{SECTION_HELP.inventory}</FirewallHelp></h2><p>Every node, VIP and service endpoint. Use IP addresses, approved CIDRs or FQDNs; no unrestricted objects.</p></div>
        {endpointGroups.map((g, i) => <details className="card fw-inventory" key={g.title} open={i < 2}>
          <summary>{g.title}<span>{g.roles.reduce((n, r) => n + splitAddresses(input.endpoints[r].addresses).length, 0)} addresses</span></summary>
          <div className="fw-section-help"><FirewallHelp label={g.title}>{SECTION_HELP[['cluster', 'management', 'shared'][i]]}</FirewallHelp><span>What belongs in this section?</span></div>
          <div className="fw-endpoints">{g.roles.map(role => <div className="fw-endpoint" id={`fw-endpoint-${role}`} key={role}>
            <div className="fw-field"><label><span>{ROLES[role]}</span><textarea aria-label={`${ROLES[role]} addresses`} placeholder="One address per line" value={input.endpoints[role].addresses} maxLength={16000} onChange={e => endpoint(role, 'addresses', e.target.value)} /></label><FirewallHelp label={ROLES[role]}>{ROLE_HELP[role]}</FirewallHelp></div>
            <label><span>Firewall zone</span><input aria-label={`${ROLES[role]} zone`} value={input.endpoints[role].zone} maxLength={120} placeholder="Named network zone" onChange={e => endpoint(role, 'zone', e.target.value)} /></label>
            <details className="fw-endpoint-metadata"><summary>Request names, location, segment and NAT</summary><div className="fw-section-help"><FirewallHelp label={`${ROLES[role]} request details`}>{SECTION_HELP.endpointDetails}</FirewallHelp><span>Match the team request fields</span></div><div className="fw-fields">
              <label className="fw-full"><span>Names in address order, or one approved group name</span><textarea aria-label={`${ROLES[role]} names`} maxLength={16000} value={input.endpoints[role].names || ''} onChange={e => endpoint(role, 'names', e.target.value)} /></label>
              {(['location', 'segment', 'nat'] as const).map(key => <label key={key}><span>{key === 'location' ? 'Site / IP location' : key === 'segment' ? 'Segment type' : 'NAT metadata (if applicable)'}</span><input aria-label={`${ROLES[role]} ${key}`} value={input.endpoints[role][key] || ''} maxLength={4000} onChange={e => endpoint(role, key, e.target.value)} /></label>)}
            </div></details>
          </div>)}</div>
        </details>)}
        <div className="fw-section-heading"><h2>Applicability and enabled services<FirewallHelp label="Applicability and enabled services">{SECTION_HELP.applicability}</FirewallHelp></h2><p>Choose Enabled, Not used or Needs review. Unknown choices remain unresolved.</p></div>
        {featureGroups.map((g, i) => <details className="card fw-features" key={g.title} open><summary>{g.title}</summary><div className="fw-section-help"><FirewallHelp label={g.title}>{SECTION_HELP[['operations', 'capabilities', 'ztf'][i]]}</FirewallHelp><span>How to choose these options</span></div><div className="fw-feature-grid">{g.keys.map(f => <label key={f}><span>{FEATURES[f]}</span><select value={input.features[f]} onChange={e => field('features', { ...input.features, [f]: e.target.value })}><option value="review">Needs review</option><option value="yes">Enabled</option><option value="no">Not used</option></select></label>)}</div></details>)}
        <div className="card fw-spaced"><h2>Configured service ports<FirewallHelp label="Configured service ports">{SECTION_HELP.ports}</FirewallHelp></h2><div className="fw-fields">{textField('smtpPort', 'SMTP destination port')}{textField('syslogPort', 'Syslog destination port')}{selectField('syslogProtocol', 'Syslog transport', [{ value: 'TCP', label: 'TCP' }, { value: 'UDP', label: 'UDP' }, { value: 'review', label: 'Needs review' }])}{textField('ztfUiPort', 'ZTF published UI port', 'Actual reverse-proxy / published port')}</div></div>
        <div className="card fw-spaced"><h2>Team request format<FirewallHelp label="Team request format">{SECTION_HELP.request}</FirewallHelp></h2>
          <p className="fw-muted">Uses the input column order from your examples with English-only headings. Historical approvals, contacts and policy tables are not inherited.</p>
          <label className="fw-checkbox fw-spaced"><input type="checkbox" checked={input.request?.templateMetadata || false} onChange={e => field('request', { service: '', requester: '', email: '', phone: '', ...input.request, templateMetadata: e.target.checked })} />Require complete names, locations and segment types for the team request</label>
          <div className="fw-fields fw-spaced">{(['service', 'requester', 'email', 'phone'] as const).map(key => <label key={key}><span>{key === 'service' ? 'Customer / service' : key === 'requester' ? 'Requester name / team' : key === 'email' ? 'Requester email' : 'Requester phone (if required)'}</span><input aria-label={`Request ${key}`} maxLength={500} value={input.request?.[key] || ''} onChange={e => field('request', { service: '', requester: '', email: '', phone: '', templateMetadata: false, ...input.request, [key]: e.target.value })} /></label>)}</div>
        </div>
        <details className="card fw-spaced"><summary>Site-specific requirements and source gaps</summary><div className="fw-section-help"><FirewallHelp label="Site-specific requirements and source gaps">{SECTION_HELP.site}</FirewallHelp><span>When to add a requirement</span></div><p className="fw-muted fw-spaced">Add requirements from your approved design or other vendor guides, including management VM service dependencies that are absent from this export. They remain clearly identified as site-defined rules.</p><div className="fw-fields fw-spaced"><label><span>Rule name</span><input aria-label="Site rule name" value={siteRule.name} maxLength={120} onChange={e => setSiteRule(r => ({ ...r, name: e.target.value }))} /></label><label><span>Phase</span><select value={siteRule.phase} onChange={e => setSiteRule(r => ({ ...r, phase: e.target.value as SiteRule['phase'] }))}><option>Operation</option><option>Deployment</option><option>Support</option></select></label>{(['source', 'destination'] as const).map(key => <label key={key}><span>{key === 'source' ? 'Initiating source role' : 'Destination role'}</span><select aria-label={`Site rule ${key}`} value={siteRule[key]} onChange={e => setSiteRule(r => ({ ...r, [key]: e.target.value as Role }))}>{Object.entries(ROLES).map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label>)}<label><span>Transport</span><select value={siteRule.protocol} onChange={e => setSiteRule(r => ({ ...r, protocol: e.target.value }))}><option>TCP</option><option>UDP</option><option>TCP/UDP</option><option>ICMP</option></select></label><label><span>Port / range / ICMP type</span><input aria-label="Site rule port" value={siteRule.ports} maxLength={120} onChange={e => setSiteRule(r => ({ ...r, ports: e.target.value }))} /></label><label><span>Purpose</span><textarea aria-label="Site rule purpose" value={siteRule.purpose} maxLength={2000} onChange={e => setSiteRule(r => ({ ...r, purpose: e.target.value }))} /></label><label><span>Approved design / vendor evidence</span><textarea aria-label="Site rule evidence" value={siteRule.reference} maxLength={2000} onChange={e => setSiteRule(r => ({ ...r, reference: e.target.value }))} /></label></div><div className="fw-footer"><span className="fw-muted">Explicit one-way initiation. Add a separate reverse requirement only when needed.</span><button className="btn-secondary" disabled={input.customRules.length >= 100 || !siteRule.name.trim() || siteRule.purpose.trim().length < 12 || siteRule.reference.trim().length < 12} onClick={() => { field('customRules', [...input.customRules, { ...siteRule, id: `site-${crypto.randomUUID()}` }]); setSiteRule(r => ({ ...r, name: '', purpose: '', reference: '', ports: '' })) }}>Add site requirement</button></div>{input.customRules.map(r => <div className="fw-site-rule" key={r.id}><div><strong>{r.name}</strong><p>{ROLES[r.source]} → {ROLES[r.destination]} · {r.protocol} {r.ports}</p><small>{r.reference}</small></div><button className="btn-ghost" aria-label={`Remove site rule ${r.name}`} onClick={() => field('customRules', input.customRules.filter(x => x.id !== r.id))}><X size={16} /></button></div>)}</details>
        <details className="card fw-spaced"><summary>Additional products from the full catalogue</summary><div className="fw-section-help"><FirewallHelp label="Additional products from the full catalogue">{SECTION_HELP.products}</FirewallHelp><span>Choose only deployed products</span></div><p className="fw-muted fw-spaced">Enable every deployed integration. Other product sections remain accounted for as excluded; no records are discarded.</p><div className="fw-products">{catalogue.sections.filter(s => !coreSections.has(s)).map(s => <label key={s} className="fw-checkbox"><input type="checkbox" checked={input.products.includes(s)} onChange={e => field('products', e.target.checked ? [...input.products, s] : input.products.filter(x => x !== s))} />{s}</label>)}</div></details>
        <div className="fw-footer"><span className="fw-muted">Inputs stay in this page's memory. Save a project to retain your work.</span><button className="btn-primary" onClick={() => { setTab('rules'); setFilter('included'); setPage(0) }}>Calculate all applicable rules<ArrowRight size={16} /></button></div>
      </section>}
      {tab === 'rules' && <section aria-label="Calculated firewall rules"><div className="fw-section-heading"><h2>Calculated firewall rules<FirewallHelp label="Calculated firewall rules">{SECTION_HELP.rules}</FirewallHelp><FirewallHelp label="Catalogue coverage">{SECTION_HELP.coverage}</FirewallHelp></h2></div><div className="fw-metrics">
        <button className="card" onClick={() => { setFilter('all'); setPage(0) }}><span>Catalogue coverage</span><strong>{plan.sourceCount.toLocaleString()} / {catalogue.source.recordCount.toLocaleString()}</strong><small>Plus {plan.supplementalCount} local workflow profiles</small></button>
        <button className="card" onClick={() => { setFilter('included'); setPage(0) }}><span>Calculated rule groups</span><strong>{plan.rules.length.toLocaleString()}</strong><small>{plan.counts.included} applicable source / profile entries</small></button>
        <button className="card fw-attention" onClick={() => { setFilter('unresolved'); setPage(0) }}><span>Needs review</span><strong>{plan.counts.unresolved}</strong><small>Unresolved entries block ready status</small></button>
        <button className="card" onClick={() => { setFilter('excluded'); setPage(0) }}><span>Excluded entries</span><strong>{plan.counts.excluded.toLocaleString()}</strong><small>Reason retained for every entry</small></button>
      </div>
      <div className="fw-rule-toolbar"><label className="fw-search"><Search size={16} /><input aria-label="Search firewall rules" placeholder="Search endpoints, ports, services or source IDs" value={search} onChange={e => { setSearch(e.target.value); setPage(0) }} /></label><select aria-label="Rule status" value={filter} onChange={e => { setFilter(e.target.value as Status | 'all'); setPage(0) }}><option value="included">Calculated</option><option value="unresolved">Needs review</option><option value="excluded">Excluded</option><option value="all">All entries</option></select><select aria-label="Product filter" value={product} onChange={e => { setProduct(e.target.value); setPage(0) }}><option value="all">All products / profiles</option>{[...catalogue.sections, 'ZTF-Orchestrator workflow profile', 'Cluster-to-BMC site profile', 'Site-defined requirements'].map(s => <option key={s}>{s}</option>)}</select></div>
      <div className="fw-table-container"><table><thead><tr><th>Source → destination permission</th><th>Transport / port</th><th>State / phase</th><th>Evidence / action</th></tr></thead><tbody>{pageRows.map(a => <tr key={a.record.id}><td><strong>{a.record.source} → {a.record.destination}</strong><div className="fw-muted">Original source labels; calculated addresses and permission legs below</div><div className="fw-muted">{a.record.section} · {a.record.service || 'Service not labelled'}</div>{a.status === 'included' && <div className="fw-addresses">{[...new Set(a.rules.map(r => `${r.sources.join(', ')} → ${r.destinations.join(', ')}`))].slice(0, a.record.id === 'csv-0357' ? undefined : 3).map((s, i) => <div key={i}>{s}</div>)}</div>}{a.status === 'included' && <div className="fw-muted">{[...new Set(a.rules.map(r => r.direction))].join(' · ')}</div>}<div className="fw-reason">{a.reasons.join(' · ')}</div></td><td>{a.status === 'included' ? [...new Set(a.rules.map(r => `${r.protocol} ${r.sourcePort ? `source ${r.sourcePort} → destination ` : ""}${r.port}${r.networkScope ? `; scope: ${r.networkScope}` : ""}`))].join(', ') : `${a.record.protocol || 'Unspecified'} ${a.record.ports}`}<div className="fw-muted">{a.record.bidirectional ? 'Catalogue: bidirectional' : 'Catalogue: one-way'}</div></td><td><span className={`fw-badge fw-${a.status}`}>{statusNames[a.status]}</span><div className="fw-muted">{a.phase}{a.reviewed ? ' · reviewed' : ''}</div></td><td><code>{a.record.id}</code><div className="fw-muted">{a.record.line ? `CSV lines ${a.record.line}–${a.record.endLine}` : 'Local workflow profile'}</div><button className="btn-ghost" onClick={() => { inspect(a) }}>Inspect / resolve</button></td></tr>)}</tbody></table>{!pageRows.length && <p className="fw-empty">No entries match this selection. Check the filters or complete endpoint inputs.</p>}</div>
      <div className="fw-pagination"><span>{visible.length ? page * 25 + 1 : 0}–{Math.min((page + 1) * 25, visible.length)} of {visible.length} entries</span><button className="btn-secondary" disabled={page === 0} onClick={() => setPage(n => n - 1)}>Previous</button><button className="btn-secondary" disabled={(page + 1) * 25 >= visible.length} onClick={() => setPage(n => n + 1)}>Next</button></div>
      <div className="fw-warning"><AlertTriangle size={18} /><span>All selected records are evaluated. Ambiguous transports, version conflicts, missing endpoints and unverified local workflows remain unresolved. This plan does not test connectivity.</span></div>
      <div className="fw-footer"><button className="btn-secondary" onClick={() => setTab('inputs')}>Back to inputs</button><button className="btn-primary" onClick={() => setTab('submission')}>Review request & evidence<ArrowRight size={16} /></button></div>
      </section>}
      {tab === 'submission' && <section aria-label="Submission and evidence"><div className="fw-two-col"><div className="card"><h2>{plan.ready ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}{plan.ready ? 'Ready for firewall-team review' : 'Draft - outstanding requirements'}<FirewallHelp label="Submission package">{SECTION_HELP.submission}</FirewallHelp></h2><p className="fw-muted">{plan.rules.length} deduplicated address-set rule groups. Vendor permission baselines, configured initiation and response traffic are labelled separately. Exports retain all contributing source IDs.</p><ul className="fw-issues">{plan.issues.map(issue => <li key={issue}>{issue}</li>)}</ul><div className="fw-export-actions"><button className="btn-secondary" onClick={() => download(exportWordTableCsv(plan, input), 'firewall-word-table-draft.csv', 'text/csv;charset=utf-8')}><Download size={15} />Export Word-table draft</button><button className="btn-secondary" onClick={() => download(exportTeamCsv(plan, input), 'firewall-team-request-draft.csv', 'text/csv;charset=utf-8')}><Download size={15} />Export team-format draft</button><button className="btn-primary" disabled={!plan.ready || !input.request?.templateMetadata} onClick={() => download(exportTeamCsv(plan, input, true), 'firewall-team-request.csv', 'text/csv;charset=utf-8')}><Download size={15} />Export team-format request</button><button className="btn-secondary" onClick={() => download(exportRulesCsv(plan, input), 'firewall-rules-draft.csv', 'text/csv;charset=utf-8')}><Download size={15} />Export draft CSV</button><button className="btn-primary" disabled={!plan.ready} onClick={() => download(exportRulesCsv(plan, input, true), 'firewall-request.csv', 'text/csv;charset=utf-8')}><Download size={15} />Export review-ready matrix</button><button className="btn-secondary" onClick={() => download(exportAssessment(input, decisions, plan), 'firewall-project.json', 'application/json')}><FileText size={15} />Save project & full evidence</button></div></div>
      <div className="card"><h2><ShieldCheck size={18} />Required review confirmations<FirewallHelp label="Required review confirmations">{SECTION_HELP.confirmations}</FirewallHelp></h2><p className="fw-muted">Confirmations cannot override unresolved rules. Input changes clear deployment approvals and these confirmations. Explicit source/profile clarifications can be reused only for a matching catalogue, hardware, versions, features and endpoint membership.</p>{([
        ['inventory', 'All products, enabled features, nodes and management components are listed.'],
        ['versions', 'Catalogue requirements have been reviewed against the actual hardware and software versions.'],
        ['topology', 'Firewall-visible addresses, NAT, routes, bootstrap and segmented/same-zone traffic paths are correct.'],
        ['sourceReview', 'Source conflicts, local ZTF/BMC profiles and requirements missing from the supplied sources are resolved.'],
        ['template', 'The firewall team accepts the matrix format and supporting evidence.'],
      ] as const).map(([key, label]) => <label key={key} className="fw-checkbox fw-confirmation"><input type="checkbox" checked={input.confirmations[key]} onChange={e => setInput(p => ({ ...p, confirmations: { ...p.confirmations, [key]: e.target.checked } }))} />{label}</label>)}</div></div>
      <details className="card fw-spaced"><summary>Checks learned from your request examples</summary><div className="fw-section-help"><FirewallHelp label="Historical request examples">{SECTION_HELP.sources}</FirewallHelp><span>Examples are not an approved current baseline</span></div><div className="fw-table-container fw-spaced"><table><thead><tr><th>Review topic</th><th>Observed in examples</th><th>Planner treatment</th></tr></thead><tbody>{REQUEST_REVIEW_FINDINGS.map(f => <tr key={f.title}><td><strong>{f.title}</strong></td><td>{f.finding}</td><td>{f.handling}</td></tr>)}</tbody></table></div></details><details className="card fw-spaced" open><summary>Sources and security basis</summary><div className="fw-section-help"><FirewallHelp label="Sources and security basis">{SECTION_HELP.sources}</FirewallHelp><span>What the evidence can establish</span></div><div className="fw-source-details"><div><strong>{catalogue.source.name}</strong><p>{catalogue.source.recordCount} original entries · {catalogue.source.sectionCount} sections</p><code>{catalogue.source.sha256}</code><p>{catalogue.source.versionScope}</p></div><div><strong>{catalogue.securityGuide.title}</strong><p>{catalogue.securityGuide.date} · Guide is referenced, not embedded.</p><code>{catalogue.securityGuide.sha256}</code>{catalogue.securityGuide.principles.map(p => <p key={p.page}>Page {p.page}: {p.text}</p>)}</div></div></details><div className="fw-warning"><ShieldCheck size={18} /><span>Browser-local calculation. No secrets are requested, endpoints are not contacted, and no firewall or cluster changes are performed. Saved projects and CSVs contain network inventory; store them in your approved location.</span></div></section>}
      {editing && <RuleEditor key={`${editing.record.id}-${inputKey(input)}`} assessment={editing} input={input} previous={decisions[editing.record.id]} close={() => setEditing(null)} save={d => { setDecisions(p => ({ ...p, [editing.record.id]: d })); setEditing(null); setNotice(`Saved review for ${editing.record.id}. The complete plan was recalculated.`) }} />}
    </div>
  </Layout>
}

export function RuleEditor({ assessment: a, input, previous, close, save }: { assessment: Assessment; input: PlanInput; previous?: Decision; close: () => void; save: (d: Decision) => void }) {
  const dialog = useRef<HTMLElement>(null)
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const element = dialog.current
    element?.querySelector<HTMLElement>('button, select, input, textarea')?.focus()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close() }
      if (event.key !== 'Tab' || !element) return
      const controls = [...element.querySelectorAll<HTMLElement>('button:not(:disabled), select, input, textarea')].filter(e => e.offsetParent !== null)
      const first = controls[0], last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('keydown', handleKey); previousFocus?.focus() }
  }, [])
  const [draft, setDraft] = useState<Decision>(previous || { action: a.status === 'excluded' ? 'exclude' : 'include', reason: '', inputKey: inputKey(input), sourceRoles: a.sourceRoles, destinationRoles: a.destinationRoles, protocol: a.record.protocol, ports: a.record.ports, direction: 'forward', phase: a.phase, evidenceKind: 'configuration', evidenceReference: '' })
  const vendor = vendorQuestions(a.record)
  const evidenceMissing = draft.action === 'include' && vendor.length > 0 && !hasVendorEvidence(draft)
  const [checked, setChecked] = useState(false)
  const roleSelect = (key: 'sourceRoles' | 'destinationRoles', label: string) => <label><span>{label}</span><select aria-label={label} multiple size={5} value={draft[key] || []} onChange={e => setDraft(d => ({ ...d, [key]: [...e.target.selectedOptions].map(o => o.value as Role) }))}>{(Object.entries(ROLES) as [Role, string][]).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select><small>Use Ctrl/Cmd to select multiple roles. Empty keeps an available catalogue binding or literal destination.</small></label>
  return <div className="fw-editor-backdrop"><section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="fw-review-title" className="card fw-editor">
    <div className="fw-editor-heading"><h2 id="fw-review-title">Review {a.record.id}<FirewallHelp label="Rule review">{SECTION_HELP.review}</FirewallHelp><FirewallHelp label="Access phases">{SECTION_HELP.phases}</FirewallHelp></h2><button className="btn-ghost" aria-label="Close rule review" onClick={close}><X size={18} /></button></div>
    <p className="fw-muted">{a.record.section} · {a.record.source} → {a.record.destination}</p>
    <blockquote>{a.record.description}</blockquote><p className="fw-reason">{a.reasons.join(' · ')}</p>
    {vendor.length > 0 && <div className="fw-warning"><div><strong>Vendor ambiguity - separate from deployment inputs</strong><ul>{vendor.map(v => <li key={v}>{v}</li>)}</ul><a href={documentationReference(a.record)} target="_blank" rel="noreferrer">Open the Nutanix source table</a><p>Exclusion must explain why this path is not used. Inclusion requires a Nutanix document or support-case reference. A citation records evidence supplied by the reviewer; the app does not authenticate a support case.</p></div></div>}
    <div className="fw-fields">
      <label><span>Decision</span><select aria-label="Rule decision" value={draft.action} onChange={e => setDraft(d => ({ ...d, action: e.target.value as Decision['action'] }))}><option value="include">Include with verified requirements</option><option value="exclude">Exclude with justification</option></select></label>
      <label><span>Review binding</span><select aria-label="Review binding" value={draft.scope || 'deployment'} onChange={e => { setDraft(d => ({ ...d, scope: e.target.value as Decision['scope'] })); setChecked(false) }}><option value="deployment">This deployment and these addresses only</option><option value="profile">Reusable source / profile clarification</option></select></label>
      <label><span>Evidence type</span><select aria-label="Evidence type" value={draft.evidenceKind || 'configuration'} onChange={e => { setDraft(d => ({ ...d, evidenceKind: e.target.value as Decision['evidenceKind'] })); setChecked(false) }}><option value="configuration">Deployment / local configuration</option><option value="vendor">Nutanix documentation / support clarification</option></select></label>
      <label className="fw-full"><span>Document URL or Nutanix case / KB reference</span><input aria-label="Evidence reference" maxLength={2000} value={draft.evidenceReference || ''} onChange={e => { setDraft(d => ({ ...d, evidenceReference: e.target.value })); setChecked(false) }} placeholder="https://portal.nutanix.com/... or Nutanix case: ..." /></label>
      <label><span>Initiation</span><select value={draft.direction} onChange={e => setDraft(d => ({ ...d, direction: e.target.value as Decision['direction'] }))}><option value="forward">Source → destination only</option><option value="both">Independent initiation both directions</option></select></label>
      {draft.action === 'include' && <>
        {roleSelect('sourceRoles', 'Verified source roles')}{roleSelect('destinationRoles', 'Verified destination roles')}
        <label><span>Verified transport</span><select value={draft.protocol} onChange={e => setDraft(d => ({ ...d, protocol: e.target.value }))}>{[...new Set([a.record.protocol, 'TCP', 'UDP', 'TCP/UDP', 'ICMP'])].map(p => <option key={p} value={p}>{p || 'Unspecified'}</option>)}</select></label>
        <label><span>Destination port / range / ICMP type</span><input value={draft.ports} maxLength={120} onChange={e => setDraft(d => ({ ...d, ports: e.target.value }))} placeholder="443 or 49152-49215 or ICMP Type 8" /></label>
        <label><span>Access phase</span><select value={draft.phase} onChange={e => setDraft(d => ({ ...d, phase: e.target.value as Decision['phase'] }))}><option>Deployment</option><option>Operation</option><option>Support</option></select></label>
      </>}
      <label className="fw-full"><span>Evidence and justification (minimum 12 characters)</span><textarea value={draft.reason} maxLength={2000} onChange={e => setDraft(d => ({ ...d, reason: e.target.value }))} placeholder="Reference the approved design, vendor clarification or verified workflow; explain corrections or exclusions." /></label>
    </div>
    <label className="fw-checkbox fw-spaced"><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} />{draft.scope === 'profile'
      ? 'I verified this as a reusable source/profile fact, independent of specific addresses. Future deployments still require fresh address, topology and submission review.'
      : "I have verified this entry's applicability, direction, endpoints and service requirements for this deployment."}</label>
    {evidenceMissing && <p className="fw-issues">Nutanix evidence is required to include this disputed vendor entry.</p>}
    <div className="fw-footer"><button className="btn-secondary" onClick={close}>Cancel</button><button className="btn-primary" disabled={!checked || draft.reason.trim().length < 12 || evidenceMissing} onClick={() => save({ ...draft, inputKey: reviewKey(input, draft.scope) })}>Save review & recalculate</button></div>
  </section></div>
}
