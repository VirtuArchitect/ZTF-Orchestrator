import { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import { Link } from '../router'
import { apiFetch } from '../utils/api'
import { useStore } from '../store'
import { toYaml } from '../utils/yaml'

type Intent = { pc_endpoint: string; pc_credential: string; expected_pc_uuid: string; cluster_uuid: string;
  source_job_id: string; vm_uuid: string; expected_name: string; description: string; verify_tls: boolean; tls_bypass_reason: string }
type Plan = { actor: string; id: string; state: string; expiresAt: number; approvalId: string; jobId: string | null;
  plan: { objectUuid: string; decision: string; impact: string; etag: string; approvalRequired: boolean;
    before: { description: string }; after: { description: string }; intent: Intent } }
type Catalogue = { unsupportedCreationActions: string[]; approvalRequired: boolean; coverage: Array<{ entity: string; check: string; update: string }>; plans: Plan[] }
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
    setIntent(current => ({ ...current, [key]: value })); setPlan(null); setConfirmation(''); setMessage('')
  }
  const exportYaml = (value: object, filename: string) => {
    const url = URL.createObjectURL(new Blob([toYaml(value)], { type: 'text/yaml' }))
    const link = document.createElement('a'); link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url)
  }
  const usable = plan?.actor === username && plan?.state === 'review' && plan.expiresAt * 1000 > Date.now()
  const approvalRequired = Boolean(plan?.plan.approvalRequired || catalogue?.approvalRequired)
  const exact = plan ? `UPDATE DESCRIPTION ${plan.plan.objectUuid}` : ''
  return <Layout title="Review Existing Objects" subtitle="Preview differences and apply a separately reviewed, limited update">
    <div className="max-w-6xl space-y-5">
      <p className="card">Existing creation checks and saved pipelines are unchanged. This standalone workflow updates only a PC AHV VM description through v4.0 with ETag protection. It never replaces an object or replays completed pipeline steps.</p>
      {message && <p className="card text-amber-500" role="status">{message}</p>}
      <section className="card space-y-4">
        <h2 className="section-title">1. Select the exact object and requested description</h2>
        <p className="text-sm text-gray-400">Use the PC and cluster UUIDs plus the VM UUID and expected name. A name alone never selects a target. <Link className="text-accent" to="/global-config">Manage credential references</Link></p>
        <div className="grid md:grid-cols-2 gap-4">
          <label>PC HTTPS endpoint<input className="input mt-1" value={intent.pc_endpoint} placeholder="https://pc.example.com:9440" onChange={e => edit('pc_endpoint', e.target.value)} /></label>
          <label>PC credential reference<select className="input mt-1" value={intent.pc_credential} onChange={e => edit('pc_credential', e.target.value)}><option value="">Select a saved reference</option>{references.map(row => <option key={row.reference} value={row.reference}>{row.reference} — {row.username || 'username not declared'}</option>)}</select></label>
          {([['expected_pc_uuid', 'Expected PC UUID'], ['cluster_uuid', 'Cluster UUID'], ['vm_uuid', 'VM UUID'], ['expected_name', 'Expected VM name']] as const).map(([key, label]) => <label key={key}>{label}<input className="input mt-1" value={intent[key]} onChange={e => edit(key, e.target.value)} /></label>)}
        </div>
        <label className="block">Earlier job ID (optional reference)<input className="input mt-1" value={intent.source_job_id} onChange={e => edit('source_job_id', e.target.value)} /><span className="text-sm text-gray-400">Links this correction to a terminal job without restarting it, reusing its approval or changing its completed work.</span></label>
        <label className="block">Requested description<input className="input mt-1" value={intent.description} maxLength={1024} onChange={e => edit('description', e.target.value)} /></label>
        <label className="flex gap-2"><input type="checkbox" checked={intent.verify_tls} onChange={e => edit('verify_tls', e.target.checked)} />Verify PC TLS certificate</label>
        {!intent.verify_tls && <div className="space-y-2"><p className="text-amber-500">HTTPS remains encrypted, but server certificate identity is not verified. The exception and reason are included in this exact plan.</p><label>Per-run TLS exception reason<input className="input mt-1" value={intent.tls_bypass_reason} maxLength={200} onChange={e => edit('tls_bypass_reason', e.target.value)} /></label></div>}
        <div className="flex gap-3"><button className="btn-primary" disabled={busy} onClick={() => void act(async () => {
          setPlan(null); setConfirmation('')
          const result = await request<Plan>('/api/reviewed-objects/plan', { intent }); setPlan(result); await refresh()
        })}>Preview changes (read-only)</button><button className="btn-secondary" onClick={() => exportYaml(intent, 'reviewed-object-intent.yml')}>Download intent YAML</button></div>
      </section>
      {plan && <section className="card space-y-4">
        <h2 className="section-title">2. Review exact differences</h2>
        <p>{plan.plan.impact}</p><p>Decision: <strong>{plan.plan.decision}</strong> · Plan state: {plan.state} · Expires: {new Date(plan.expiresAt * 1000).toLocaleString()}</p>
        <table className="w-full text-left"><thead><tr><th>Property</th><th>Current</th><th>Requested</th></tr></thead><tbody><tr><td>Description</td><td className="break-all">{plan.plan.before.description || '(empty)'}</td><td className="break-all">{plan.plan.after.description || '(empty)'}</td></tr></tbody></table>
        <p className="text-sm break-all">VM: {plan.plan.objectUuid} · ETag: {plan.plan.etag}</p>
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
        })}>Apply reviewed description</button>
        {plan.jobId && <p>Job: {plan.jobId} · <Link className="text-accent" to="/jobs">Open Jobs / Queue</Link></p>}
      </section>}
      <section className="card space-y-3"><h2 className="section-title">Recorded plans and reconciliation</h2>
        <button className="btn-secondary" disabled={busy} onClick={() => void act(refresh)}>Refresh plans and status</button>
        {catalogue?.plans.slice().reverse().map(row => <div key={row.id} className="border-t border-border pt-3 flex flex-wrap gap-3"><span className="break-all">{row.plan.intent.expected_name} · {row.actor} · {row.state} · {row.jobId ? `Job ${row.jobId}` : 'Not submitted'}</span><button className="btn-secondary" onClick={() => { setIntent({ ...empty, ...row.plan.intent }); setPlan(row); setConfirmation('') }}>View plan</button>{['queued', 'running', 'uncertain'].includes(row.state) && <button className="btn-secondary" disabled={busy} onClick={() => void act(async () => { const result = await request<{ state: string; message?: string }>('/api/reviewed-objects/reconcile', { planId: row.id }); await refresh(); setMessage(result.message || `Reconciliation recorded: ${result.state}. No update was resubmitted.`) })}>Reconcile task (read-only)</button>}</div>)}
      </section>
      <section className="card space-y-3"><h2 className="section-title">Current supported scope</h2><table className="w-full text-left"><thead><tr><th>Entity</th><th>Creation checks</th><th>Reviewed updates</th></tr></thead><tbody>{catalogue?.coverage.map(row => <tr key={row.entity}><td>{row.entity}</td><td>{row.check}</td><td>{row.update}</td></tr>)}</tbody></table><p className="text-sm text-gray-400">Other properties remain blocked. An uncertain result requires reconciliation; no automatic retry, rollback or destructive replacement is performed.</p><details><summary>Actions outside existing-object creation checks</summary><p className="text-sm break-words mt-2">{catalogue?.unsupportedCreationActions.join(', ')}</p></details></section>
    </div>
  </Layout>
}
