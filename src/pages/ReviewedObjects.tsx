import { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import { Link } from '../router'
import { apiFetch } from '../utils/api'
import { useStore } from '../store'
import { toYaml } from '../utils/yaml'

type Intent = { entity_uuid?: string; entity_type?: string; operation?: 'pc-v3-rename' | 'pc-v3-vm-resize' | 'pc-v3-description' | 'pc-vm-description' | 'pc-vm-sizing' | 'pc-vlan-description' | 'pc-category-description' | 'pc-image-description' | 'pc-vm-resize' | 'pc-vm-rename' | 'pc-vlan-rename' | 'pc-image-rename'; new_name?: string; acknowledge_name_references?: boolean; acknowledge_guest_requirements?: boolean; image_uuid?: string; category_uuid?: string; expected_key?: string; expected_value?: string; acknowledge_pc_wide?: boolean; subnet_uuid?: string; num_sockets?: number; num_cores_per_socket?: number; memory_size_mib?: number; pc_endpoint: string; pc_credential: string; expected_pc_uuid: string; cluster_uuid: string;
  source_job_id: string; vm_uuid: string; expected_name: string; description: string; verify_tls: boolean; tls_bypass_reason: string }
type Plan = { actor: string; id: string; state: string; expiresAt: number; approvalId: string; jobId: string | null;
  plan: { objectUuid: string; decision: string; impact: string; etag: string; approvalRequired: boolean;
    before: Record<string, string | number | null>; after: Record<string, string | number | null>; intent: Intent } }
type Catalogue = { creationReadbackLimits?: Array<{ property: string; handling: string }>; unsupportedCreationActions: string[]; approvalRequired: boolean; coverage: Array<{ entity: string; check: string; update: string }>; plans: Plan[] }
const empty: Intent = { source_job_id: '', pc_endpoint: '', pc_credential: '', expected_pc_uuid: '', cluster_uuid: '', vm_uuid: '',
  expected_name: '', description: '', verify_tls: true, tls_bypass_reason: '' }

export default function ReviewedObjects() {
  const username = useStore(s => s.user?.username)
  const [intent, setIntent] = useState<Intent>(empty)
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null)
  const [references, setReferences] = useState<Array<{ reference: string; username: string }>>([])
  const [plan, setPlan] = useState<Plan | null>(null)
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const request = async <T,>(path: string, value?: object): Promise<T> => {
    const response = await apiFetch(path, value ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) } : undefined)
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || `Request failed (HTTP ${response.status})`)
    return data as T
  }
  const refresh = async () => {
    const data = await request<Catalogue>('/api/reviewed-objects')
    setCatalogue(data)
    setPlan(current => current ? data.plans.find(row => row.id === current.id) || current : null)
  }
  const act = async (action: () => Promise<void>) => {
    setBusy(true); setMessage('')
    try { await action() } catch (error) { setMessage(error instanceof Error ? error.message : 'Request failed') }
    finally { setBusy(false) }
  }
  useEffect(() => {
    void act(async () => {
      await refresh()
      const data = await request<{ references: Array<{ reference: string; username: string }> }>('/api/ahv-uplink-migration/credentials')
      setReferences(data.references)
    })
  }, [])
  const edit = <K extends keyof Intent>(key: K, value: Intent[K]) => {
    setIntent(current => ({ ...current, ...(key === 'operation' ? { acknowledge_name_references: false, acknowledge_guest_requirements: false, new_name: '' } : {}), [key]: value })); setPlan(null); setConfirmation(''); setMessage('')
  }
  const exportYaml = (value: object, filename: string) => {
    const url = URL.createObjectURL(new Blob([toYaml(value)], { type: 'text/yaml' }))
    const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url)
  }
  const usable = plan?.actor === username && plan?.state === 'review' && plan.expiresAt * 1000 > Date.now()
  const approvalRequired = Boolean(plan?.plan.approvalRequired || catalogue?.approvalRequired)
  const selectedOperation = intent.operation || 'pc-vm-description'
  const v3Rename = selectedOperation === 'pc-v3-rename'
  const v3Sizing = selectedOperation === 'pc-v3-vm-resize'
  const v3 = ['pc-v3-description', 'pc-v3-rename', 'pc-v3-vm-resize'].includes(selectedOperation)
  const subnet = selectedOperation === 'pc-vlan-description' || selectedOperation === 'pc-vlan-rename'
  const resizing = v3Sizing || selectedOperation === 'pc-vm-resize'
  const renaming = v3Rename || ['pc-vm-rename', 'pc-vlan-rename', 'pc-image-rename'].includes(selectedOperation)
  const sizing = selectedOperation === 'pc-vm-sizing' || resizing
  const image = selectedOperation === 'pc-image-description' || selectedOperation === 'pc-image-rename'
  const category = selectedOperation === 'pc-category-description'
  const exact = plan ? `${({ 'pc-v3-rename': 'RENAME PC V3 OBJECT', 'pc-v3-vm-resize': 'RESIZE PC V3 POWERED-OFF VM', 'pc-v3-description': 'UPDATE PC V3 DESCRIPTION', 'pc-vm-description': 'UPDATE DESCRIPTION', 'pc-vm-sizing': 'INCREASE VM RESOURCES', 'pc-vlan-description': 'UPDATE SUBNET DESCRIPTION', 'pc-category-description': 'UPDATE PC CATEGORY DESCRIPTION', 'pc-image-description': 'UPDATE PC IMAGE DESCRIPTION', 'pc-vm-resize': 'RESIZE POWERED-OFF VM', 'pc-vm-rename': 'RENAME PC VM', 'pc-vlan-rename': 'RENAME PC VLAN SUBNET', 'pc-image-rename': 'RENAME PC IMAGE' })[plan.plan.intent.operation || 'pc-vm-description']} ${plan.plan.objectUuid}` : ''
  const selectedIntent = () => {
    if (v3) return { operation: selectedOperation, pc_endpoint: intent.pc_endpoint, pc_credential: intent.pc_credential, expected_pc_uuid: intent.expected_pc_uuid, entity_uuid: intent.entity_uuid || '', entity_type: v3Sizing ? 'vms' : intent.entity_type || 'vms', expected_name: intent.expected_name, acknowledge_pc_wide: Boolean(intent.acknowledge_pc_wide), verify_tls: intent.verify_tls, ...(!intent.verify_tls ? { tls_bypass_reason: intent.tls_bypass_reason } : {}), ...(intent.source_job_id ? { source_job_id: intent.source_job_id } : {}), ...(v3Rename ? { new_name: intent.new_name || '', acknowledge_name_references: Boolean(intent.acknowledge_name_references) } : v3Sizing ? { cluster_uuid: intent.cluster_uuid, num_sockets: intent.num_sockets, num_cores_per_socket: intent.num_cores_per_socket, memory_size_mib: intent.memory_size_mib, acknowledge_guest_requirements: Boolean(intent.acknowledge_guest_requirements) } : { description: intent.description }) }
    const value = { ...intent }
    if (!renaming) { delete value.new_name; delete value.acknowledge_name_references }
    else delete (value as Partial<Intent>).description
    if (!resizing) delete value.acknowledge_guest_requirements
    if (category) { delete (value as Partial<Intent>).cluster_uuid; delete (value as Partial<Intent>).vm_uuid; delete (value as Partial<Intent>).expected_name }
    else { delete value.category_uuid; delete value.expected_key; delete value.expected_value; if (!image) delete value.acknowledge_pc_wide }
    if (image) { delete (value as Partial<Intent>).cluster_uuid; delete (value as Partial<Intent>).vm_uuid }
    else delete value.image_uuid
    if (!subnet) delete value.subnet_uuid
    else delete (value as Partial<Intent>).vm_uuid
    if (!sizing) { delete value.num_sockets; delete value.num_cores_per_socket; delete value.memory_size_mib }
    else delete (value as Partial<Intent>).description
    return value
  }
  return <Layout title="Review Existing Objects" subtitle="Preview differences and apply a separately reviewed, limited update">
    <div className="max-w-6xl space-y-5">
      <p className="card">Safely modify an existing object without rerunning its deployment. Select the exact object, preview a supported change, approve where required, then apply and verify. Existing pipelines and completed work are preserved.</p>
      <p className="text-sm text-gray-500">Workflow 1.x baseline: PC 2024.2.0.5+. Select the explicit v3 contract for checked creation and versioned description, name and powered-off VM resource corrections on this baseline. Existing v4.0 reviews retain their API requirements. NCM Self-Service/Calm is a separate scope. No whole-pipeline replay or generic overwrite.</p>
      {message && <p className="card text-amber-500" role="status">{message}</p>}
      <section className="card space-y-4">
        <h2 className="section-title">1. Select the exact object and requested changes</h2>
        <p className="text-sm text-gray-400">Use exact PC/object UUIDs and the expected identity. Cluster-scoped objects also require a cluster UUID; categories require their exact key/value. Images and categories require PC-wide acknowledgement. A name alone never selects a target. <Link className="text-accent" to="/global-config">Manage credential references</Link></p>
        <label className="block">Update operation<select aria-label="Update operation" className="input mt-1" value={selectedOperation} onChange={e => { setIntent({ ...empty, operation: e.target.value as Intent['operation'], num_sockets: 1, num_cores_per_socket: 1, memory_size_mib: 4096, category_uuid: '', image_uuid: '', expected_key: '', expected_value: '', acknowledge_pc_wide: false }); setPlan(null); setConfirmation(''); setMessage('') }}><option value="pc-v3-rename">PC 2024.2.0.5+ name (v3)</option><option value="pc-v3-vm-resize">PC 2024.2.0.5+ powered-off VM CPU / memory (v3)</option><option value="pc-v3-description">PC 2024.2.0.5+ description (v3)</option><option value="pc-vm-description">PC AHV VM description</option><option value="pc-vm-sizing">Powered-off PC AHV VM CPU / memory increase</option><option value="pc-vlan-description">PC cluster VLAN subnet description</option><option value="pc-category-description">PC-wide user-category description</option><option value="pc-image-description">PC-wide image description</option><option value="pc-vm-resize">Powered-off PC AHV VM resize (including reductions)</option><option value="pc-vm-rename">PC AHV VM name</option><option value="pc-vlan-rename">PC VLAN subnet name</option><option value="pc-image-rename">PC-wide image name</option></select></label>
        {category && <p className="text-amber-500">Categories belong to Prism Central across clusters. Only a USER category description can be changed. Key, value, owner and entity/policy associations stay unchanged. System/internal categories, category creation and Nutanix Central asynchronous updates are unsupported.</p>}
        {image && !renaming && <p className="text-amber-500">Image metadata belongs to Prism Central across clusters. Only the description of an existing disk or ISO image changes. Content, checksum, owner, categories and locations must remain unchanged. No upload, import, replacement or duplicate-image guard is performed. Requires readable checksum, ownership, categories, locations and v4.0 ETag.</p>}
        {sizing && <p className="text-amber-500">Ordinary powered-off VMs only. {resizing ? 'Reductions require explicit guest/application requirements acknowledgement. The VM remains powered off.' : 'Increases only.'} Standard CPU topology, no agent VM, protection, passthrough, pinning, GPU, vTPM or migration. The workflow never powers off a VM. Review capacity before applying.</p>}
        {renaming && <p className="text-amber-500">Name only, selected by exact UUID. Complete PC-wide collision checks reject conflicting or unreadable names. External name-based references are not rewritten; review them separately. No object is replaced and no image source is replayed.</p>}
        <div className="grid md:grid-cols-2 gap-4">
          <label>PC HTTPS endpoint<input className="input mt-1" value={intent.pc_endpoint} placeholder="https://pc.example.com:9440" onChange={e => edit('pc_endpoint', e.target.value)} /></label>
          <label>PC credential reference<select className="input mt-1" value={intent.pc_credential} onChange={e => edit('pc_credential', e.target.value)}><option value="">Select a saved reference</option>{references.map(row => <option key={row.reference} value={row.reference}>{row.reference} — {row.username || 'username not declared'}</option>)}</select></label>
          {([['expected_pc_uuid', 'Expected PC UUID'], ...(v3 ? [['entity_uuid', 'Object UUID'], ['expected_name', 'Expected object name'], ...(v3Sizing ? [['cluster_uuid', 'Cluster UUID']] as const : [])] as const : category ? [['category_uuid', 'Category UUID'], ['expected_key', 'Expected category key'], ['expected_value', 'Expected category value']] as const : image ? [['image_uuid', 'Image UUID'], ['expected_name', 'Expected image name']] as const : [['cluster_uuid', 'Cluster UUID'], [subnet ? 'subnet_uuid' : 'vm_uuid', subnet ? 'Subnet UUID' : 'VM UUID'], ['expected_name', subnet ? 'Expected subnet name' : 'Expected VM name']] as const)] as const).map(([key, label]) => <label key={key}>{label}<input className="input mt-1" value={intent[key] ?? ''} onChange={e => edit(key, e.target.value)} /></label>)}
        </div>
        {v3 && <><p className="text-sm">{v3Rename ? 'Name only' : v3Sizing ? 'CPU and memory only' : 'Description only'} through the versioned v3 contract. Exact PC/object identity, PC 2024.2.0.5+ evidence, complete state and spec_version are required. {v3Sizing ? 'Disks, NICs, ownership, topology and power state are preserved. Missing safety evidence blocks this operation.' : 'No resource, policy rule, routing, retention or workload changes.'}</p><label className="block">Entity type<select aria-label="Entity type" disabled={v3Sizing} className="input mt-1" value={intent.entity_type || 'vms'} onChange={e => edit('entity_type', e.target.value)}>{[['vms','VM'],['subnets','Subnet'],['images','Image'],['vpcs','VPC'],['network_security_rules','Security policy'],['protection_rules','Protection policy'],['recovery_plans','Recovery plan']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="flex gap-2"><input type="checkbox" checked={Boolean(intent.acknowledge_pc_wide)} onChange={e => edit('acknowledge_pc_wide', e.target.checked)} />{selectedOperation === 'pc-v3-description' ? 'I understand this v3 description review targets one exact PC-wide object' : 'I understand this v3 correction targets one exact PC-wide object'}</label></>}
        {category && <label className="flex gap-2"><input type="checkbox" checked={Boolean(intent.acknowledge_pc_wide)} onChange={e => edit('acknowledge_pc_wide', e.target.checked)} />I understand this category description is PC-wide</label>}
        {image && <label className="flex gap-2"><input type="checkbox" checked={Boolean(intent.acknowledge_pc_wide)} onChange={e => edit('acknowledge_pc_wide', e.target.checked)} />I understand this image {renaming ? 'name change' : 'description'} is PC-wide</label>}
        <label className="block">Earlier job ID (optional reference)<input className="input mt-1" value={intent.source_job_id} onChange={e => edit('source_job_id', e.target.value)} /><span className="text-sm text-gray-400">Links this correction to a terminal job without restarting it, reusing its approval or changing its completed work.</span></label>
        {!sizing && !renaming && <label className="block">Requested description<input className="input mt-1" value={intent.description} maxLength={v3 || subnet || image ? 1000 : 1024} onChange={e => edit('description', e.target.value)} /></label>}
        {sizing && <div className="grid md:grid-cols-3 gap-4">{([['num_sockets', 'CPU sockets'], ['num_cores_per_socket', 'Cores per socket'], ['memory_size_mib', 'Memory (MiB, whole GiB)']] as const).map(([key, label]) => <label key={key}>{label}<input className="input mt-1" type="number" min={1} value={intent[key] ?? ''} onChange={e => edit(key, Number(e.target.value))} /></label>)}</div>}
        {renaming && <><label className="block">Requested new name<input className="input mt-1" value={intent.new_name ?? ''} maxLength={subnet ? 128 : 256} onChange={e => edit('new_name', e.target.value)} /></label><label className="flex gap-2"><input type="checkbox" checked={Boolean(intent.acknowledge_name_references)} onChange={e => edit('acknowledge_name_references', e.target.checked)} />I have reviewed external name-based references</label></>}
        {resizing && <label className="flex gap-2"><input type="checkbox" checked={Boolean(intent.acknowledge_guest_requirements)} onChange={e => edit('acknowledge_guest_requirements', e.target.checked)} />The requested resources meet guest and application requirements</label>}
        <label className="flex gap-2"><input type="checkbox" checked={intent.verify_tls} onChange={e => edit('verify_tls', e.target.checked)} />Verify PC TLS certificate</label>
        {!intent.verify_tls && <div className="space-y-2"><p className="text-amber-500">HTTPS remains encrypted, but server certificate identity is not verified. The exception and reason are included in this exact plan.</p><label>Per-run TLS exception reason<input className="input mt-1" value={intent.tls_bypass_reason} maxLength={200} onChange={e => edit('tls_bypass_reason', e.target.value)} /></label></div>}
        <div className="flex gap-3"><button className="btn-primary" disabled={busy} onClick={() => void act(async () => {
          setPlan(null); setConfirmation('')
          const result = await request<Plan>('/api/reviewed-objects/plan', { intent: selectedIntent() }); setPlan(result); await refresh()
        })}>Preview changes (read-only)</button><button className="btn-secondary" onClick={() => exportYaml(selectedIntent(), 'reviewed-object-intent.yml')}>Download intent YAML</button></div>
      </section>
      {plan && <section className="card space-y-4">
        <h2 className="section-title">2. Review exact differences</h2>
        <p>{plan.plan.impact}</p>{plan.plan.intent.operation === 'pc-category-description' && <p>PC-wide category: <strong>{plan.plan.intent.expected_key}:{plan.plan.intent.expected_value}</strong></p>}<p>Decision: <strong>{plan.plan.decision}</strong> · Plan state: {plan.state} · Expires: {new Date(plan.expiresAt * 1000).toLocaleString()}</p>
        <table className="w-full text-left"><thead><tr><th>Property</th><th>Current</th><th>Requested</th></tr></thead><tbody>{Object.entries(plan.plan.after).map(([key, value]) => <tr key={key}><td>{key}</td><td className="break-all">{plan.plan.before[key] === null ? '(not set)' : String(plan.plan.before[key]) || '(empty)'}</td><td className="break-all">{value === null ? '(not set)' : String(value) || '(empty)'}</td></tr>)}</tbody></table>
        <p className="text-sm break-all">Object: {plan.plan.objectUuid} · ETag: {plan.plan.etag}</p>
        <button className="btn-secondary" onClick={() => exportYaml(plan, 'reviewed-object-plan-evidence.yml')}>Download reviewed plan evidence</button>
        <h2 className="section-title">3. Approve where required, confirm and execute</h2>
        <p>{approvalRequired ? 'Governance requires a different administrator to approve this exact plan.' : 'Governance does not require approval for this workflow. Exact confirmation and single-use execution still apply.'}</p>
        {approvalRequired && <button className="btn-secondary" disabled={busy || !usable || Boolean(plan.approvalId)} onClick={() => void act(async () => {
          const result = await request<{ id: string }>('/api/reviewed-objects/approval', { planId: plan.id }); setMessage(`Approval requested: ${result.id}`); await refresh()
        })}>Request exact-plan approval</button>}
        {plan.approvalId && <p>Approval: {plan.approvalId} · <Link className="text-accent" to="/approvals">Open Approvals</Link></p>}
        <label className="block">Type <code>{exact}</code><input className="input mt-1" value={confirmation} onChange={e => setConfirmation(e.target.value)} /></label>
        <button className="btn-primary" disabled={busy || !usable || confirmation !== exact || (approvalRequired && !plan.approvalId)} onClick={() => void act(async () => {
          const result = await request<{ id: string }>('/api/reviewed-objects/apply', { planId: plan.id, confirmation }); setMessage(`Submitted job ${result.id}. Monitor Jobs / Queue; do not repeat an uncertain update.`); await refresh()
        })}>{['pc-v3-rename', 'pc-vm-rename', 'pc-vlan-rename', 'pc-image-rename'].includes(plan.plan.intent.operation || '') ? 'Apply reviewed name change' : ['pc-v3-vm-resize', 'pc-vm-resize'].includes(plan.plan.intent.operation || '') ? 'Apply reviewed resource resize' : plan.plan.intent.operation === 'pc-image-description' ? 'Apply reviewed image description' : plan.plan.intent.operation === 'pc-category-description' ? 'Apply reviewed category description' : plan.plan.intent.operation === 'pc-vm-sizing' ? 'Apply reviewed resource increase' : plan.plan.intent.operation === 'pc-vlan-description' ? 'Apply reviewed subnet description' : 'Apply reviewed description'}</button>
        {plan.jobId && <p>Job: {plan.jobId} · <Link className="text-accent" to="/jobs">Open Jobs / Queue</Link></p>}
      </section>}
      <section className="card space-y-3"><h2 className="section-title">Recorded plans and reconciliation</h2>
        <button className="btn-secondary" disabled={busy} onClick={() => void act(refresh)}>Refresh plans and status</button>
        {catalogue?.plans.slice().reverse().map(row => <div key={row.id} className="border-t border-border pt-3 flex flex-wrap gap-3"><span className="break-all">{row.plan.intent.operation === 'pc-category-description' ? `${row.plan.intent.expected_key}:${row.plan.intent.expected_value} (PC-wide)` : row.plan.intent.expected_name} · {row.actor} · {row.state} · {row.jobId ? `Job ${row.jobId}` : 'Not submitted'}</span><button className="btn-secondary" onClick={() => { setIntent({ ...empty, ...row.plan.intent }); setPlan(row); setConfirmation('') }}>View plan</button>{['queued', 'running', 'uncertain'].includes(row.state) && <button className="btn-secondary" disabled={busy} onClick={() => void act(async () => { const result = await request<{ state: string; message?: string }>('/api/reviewed-objects/reconcile', { planId: row.id }); await refresh(); setMessage(result.message || `Reconciliation recorded: ${result.state}. No update was resubmitted.`) })}>{row.plan.intent.operation === 'pc-category-description' ? 'Reconcile readback (read-only)' : 'Reconcile task (read-only)'}</button>}</div>)}
      </section>
      <section className="card space-y-3"><h2 className="section-title">Current supported scope</h2><table className="w-full text-left"><thead><tr><th>Entity</th><th>Creation checks</th><th>Reviewed updates</th></tr></thead><tbody>{catalogue?.coverage.map(row => <tr key={row.entity}><td>{row.entity}</td><td>{row.check}</td><td>{row.update}</td></tr>)}</tbody></table><p className="text-sm text-gray-400">Other properties remain blocked. An uncertain result requires reconciliation; no automatic retry, rollback or destructive replacement is performed.</p><details><summary>Creation-only inputs and manual reconciliation</summary>{catalogue?.creationReadbackLimits?.map(row => <p className="text-sm mt-2" key={row.property}><strong>{row.property}:</strong> {row.handling}</p>)}</details><details><summary>Actions outside existing-object creation checks</summary><p className="text-sm break-words mt-2">{catalogue?.unsupportedCreationActions.join(', ')}</p></details></section>
    </div>
  </Layout>
}
