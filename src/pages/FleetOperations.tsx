import { useCallback, useEffect, useRef, useState } from 'react'
import { Building2, RefreshCw, ListChecks } from 'lucide-react'
import Layout from '../components/Layout'
import { Link, useLocation, useNavigate } from '../router'
import { apiFetch } from '../utils/api'
import { httpFailure, pollReadOnly } from '../utils/readOnlyPolling'
import { when } from '../components/ClusterOperations'

type FleetCluster = {
  id: string; name: string; datacenter: string; owner: string; state: string; needsReview: boolean
  activeJobIds: string[]; pendingApprovalIds: string[]; deploymentStatus: string
  pipeline: null | { id: string; name: string; source: string; completedStages: number; totalStages: number }
  recoveryRun: null | { id: string; status: string; completedSteps: number; totalSteps: number }
  evidence: { state: string; ageSeconds: number | null; message: string }
  nextReview: { title: string; detail: string; target: string; recordId: string }
}
type Fleet = { revision: number; collectedAt: string; clusters: FleetCluster[]; summary: { clusters: number; needsReview: number; activeJobs: number; pendingApprovals: number } }
type Check = { id: string; label: string; status: 'pass' | 'review' | 'advisory' | 'not_checked'; detail: string }
type Results = { revision: number; checkedAt: string; scope: string; results: { id: string; name: string; datacenter: string; checks: Check[] }[] }
const labels = { pass: 'Recorded check passed', review: 'Review required', advisory: 'Advisory', not_checked: 'Not checked' }
const colours = { pass: 'text-emerald-500', review: 'text-amber-500', advisory: 'text-amber-500', not_checked: 'text-gray-400' }
const human = (value: string) => value.replace(/_/g, ' ')

export default function FleetOperations() {
  const location = useLocation(), navigate = useNavigate()
  const query = new URLSearchParams(location.search)
  const dc = query.get('dc') || '', search = query.get('q') || '', filter = query.get('view') || 'all'
  const selected = new Set(query.getAll('cluster')), selectionKey = JSON.stringify([...selected].sort())
  const [data, setData] = useState<Fleet | null>(null), [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0), [review, setReview] = useState(false)
  const [results, setResults] = useState<Results | null>(null), [checking, setChecking] = useState(false), [checkError, setCheckError] = useState('')
  const checkAbort = useRef<AbortController | null>(null), generation = useRef(0)
  const revisionRef = useRef<number | null>(null)
  const invalidate = useCallback(() => { generation.current++; checkAbort.current?.abort(); setResults(null); setCheckError(''); setChecking(false) }, [])
  useEffect(() => { invalidate(); setReview(false); return () => { generation.current++; checkAbort.current?.abort() } }, [selectionKey, invalidate])
  useEffect(() => {
    setData(null); setError(''); invalidate()
    return pollReadOnly(async signal => {
      const response = await apiFetch('/api/operations/fleet', { signal })
      if (!response.ok) throw httpFailure(response, 'Fleet records unavailable. Refresh to reload saved records; no operation was submitted.')
      const value = await response.json() as Fleet
      if (!value || !Number.isInteger(value.revision) || !Array.isArray(value.clusters) || !value.summary
        || value.clusters.some(c => !c || typeof c.id !== 'string' || !Array.isArray(c.activeJobIds) || !Array.isArray(c.pendingApprovalIds) || !c.evidence || !c.nextReview)
        || new Set(value.clusters.map(c => c.id)).size !== value.clusters.length) throw new Error('Fleet records could not be verified. No operation was submitted.')
      return value
    }, value => { if (revisionRef.current !== null && revisionRef.current !== value.revision) invalidate(); revisionRef.current = value.revision; setData(value); setError('') }, message => { setError(message); invalidate() })
  }, [refresh, invalidate])
  const available = !!data && !error
  const clusters = available ? data.clusters : []
  const visible = clusters.filter(c => (!dc || (c.datacenter || 'Unassigned') === dc)
    && (filter === 'all' || (filter === 'review' ? c.needsReview : filter === 'active' ? c.activeJobIds.length > 0 : filter === 'approvals' ? c.pendingApprovalIds.length > 0 : false))
    && `${c.name} ${c.owner}`.toLowerCase().includes(search.toLowerCase()))
  const hidden = [...selected].filter(id => !visible.some(c => c.id === id)).length
  const missing = available && [...selected].some(id => !clusters.some(c => c.id === id))
  const allVisible = visible.length > 0 && visible.every(c => selected.has(c.id))
  const canCheck = available && selected.size > 0 && selected.size <= 50 && !missing && !checking
  const current = results && available && results.revision === data.revision
    && JSON.stringify(results.results.map(r => r.id).sort()) === selectionKey ? results : null

  function update(values: Record<string, string>, ids?: Set<string>) {
    const params = new URLSearchParams(location.search)
    for (const [key, value] of Object.entries(values)) { if (value) params.set(key, value); else params.delete(key) }
    if (ids) { params.delete('cluster'); ids.forEach(id => params.append('cluster', id)) }
    navigate('/fleet' + (params.size ? '?' + params : ''), { replace: true })
  }
  async function runChecks() {
    if (!canCheck || !data) return
    invalidate(); const token = generation.current, revision = data.revision, ids = [...selected]
    const controller = new AbortController(); checkAbort.current = controller
    setChecking(true)
    try {
      const response = await apiFetch('/api/operations/fleet/checks', { method: 'POST', signal: controller.signal, body: JSON.stringify({ clusterIds: ids, revision }) })
      if (!response.ok) throw new Error(response.status === 409 || response.status === 404
        ? 'Cluster records changed or became unavailable. Refresh the fleet and review the selection before checking again.'
        : 'Saved record checks unavailable. No infrastructure was contacted and no operation was submitted.')
      const value = await response.json() as Results
      if (value.scope !== 'saved_records_only' || value.revision !== revision || !Array.isArray(value.results)
        || JSON.stringify(value.results.map(r => r.id).sort()) !== JSON.stringify(ids.sort())
        || value.results.some(r => typeof r.name !== 'string' || typeof r.datacenter !== 'string' || !Array.isArray(r.checks) || r.checks.some(c => !Object.prototype.hasOwnProperty.call(labels, c.status) || typeof c.detail !== 'string' || typeof c.label !== 'string'))) throw new Error('Check results could not be verified. Refresh the fleet and retry the saved record checks.')
      if (generation.current === token) { setResults(value); setReview(false) }
    } catch (e) { if (generation.current === token && !controller.signal.aborted) setCheckError(e instanceof Error ? e.message : 'Saved record checks unavailable.') }
    finally { if (generation.current === token) setChecking(false) }
  }
  function reviewHref(c: FleetCluster) {
    return c.nextReview.target === 'recovery' && c.nextReview.recordId ? `/recovery?run=${encodeURIComponent(c.nextReview.recordId)}`
      : c.nextReview.target === 'approvals' ? '/approvals'
      : c.nextReview.target === 'pipeline' && c.nextReview.recordId ? `/pipelines?pipeline=${encodeURIComponent(c.nextReview.recordId)}`
      : `/clusters/${encodeURIComponent(c.id)}?tab=${c.nextReview.target === 'history' ? 'history' : 'overview'}`
  }

  return <Layout title="Fleet Operations" subtitle="Recorded work across datacentres and clusters">
    <div className="space-y-5 max-w-7xl mx-auto">
      <div className="card flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><h2 className="section-title">Review the fleet</h2><p className="text-sm text-gray-400">Explicit saved associations only. Filename matches do not establish ownership or completion. Refresh reloads appliance records without contacting infrastructure.</p></div><button className="btn-secondary gap-2" onClick={() => { invalidate(); setReview(false); setRefresh(n => n + 1) }}><RefreshCw size={14} />Refresh saved records</button></div>
      {error && <p role="alert" className="card text-sm text-amber-500">{error}</p>}
      {!data && !error && <p role="status" className="text-sm text-gray-400">Loading saved fleet records...</p>}
      {available && <>
        <div className="flex flex-wrap gap-5 text-sm text-gray-400" aria-label="Fleet totals"><span><strong className="text-gray-100">{data.summary.clusters}</strong> managed clusters</span><span><strong className="text-gray-100">{data.summary.needsReview}</strong> requiring review</span><span><strong className="text-gray-100">{data.summary.activeJobs}</strong> distinct linked active jobs</span><span><strong className="text-gray-100">{data.summary.pendingApprovals}</strong> distinct linked pending approvals</span></div>
        <p className="text-xs text-gray-500">Records retrieved: {when(data.collectedAt)}. Shared associations can appear under multiple clusters; job and approval totals count distinct IDs.</p>
        <div className="grid sm:grid-cols-3 gap-3"><label className="label">Datacentre<select aria-label="Datacentre" className="input mt-1" value={dc} onChange={e => update({ dc: e.target.value })}><option value="">All datacentres</option>{dc && !clusters.some(c => (c.datacenter || 'Unassigned') === dc) && <option value={dc}>Unavailable datacentre</option>}{[...new Set(clusters.map(c => c.datacenter || 'Unassigned'))].sort().map(value => <option key={value}>{value}</option>)}</select></label><label className="label">Show<select aria-label="Show" className="input mt-1" value={filter} onChange={e => update({ view: e.target.value })}><option value="all">All clusters</option><option value="review">Needs review</option><option value="active">Linked active jobs</option><option value="approvals">Linked pending approvals</option>{!['all', 'review', 'active', 'approvals'].includes(filter) && <option value={filter}>Unknown filter</option>}</select></label><label className="label">Find a cluster<input aria-label="Find a cluster" className="input mt-1" type="search" value={search} placeholder="Cluster name or owner" onChange={e => update({ q: e.target.value })} /></label></div>
        <div className="card flex flex-wrap items-center justify-between gap-3"><div><p role="status" className="text-sm font-semibold">{selected.size} {selected.size === 1 ? 'cluster' : 'clusters'} selected{hidden ? `; ${hidden} outside this view` : ''}</p><p className="text-xs text-gray-500">Up to 50 clusters per check. Selection does not grant execution approval.</p></div><div className="flex flex-wrap gap-2"><button className="btn-secondary" disabled={!selected.size} onClick={() => update({}, new Set())}>Clear selection</button><button className="btn-secondary" disabled={!selected.size || missing} onClick={() => { invalidate(); setReview(v => !v) }}>Review selected targets</button><button className="btn-primary gap-2" disabled={!canCheck} onClick={runChecks}><ListChecks size={15} />{checking ? 'Checking saved records...' : 'Run saved record checks'}</button></div></div>
        {selected.size > 50 && <p role="alert" className="text-sm text-amber-500">Select at most 50 clusters per check. No selection has been silently truncated.</p>}
        {missing && <p role="alert" className="text-sm text-amber-500">A selected cluster is unavailable. Clear the selection or refresh and review it; no other cluster is substituted.</p>}
        <div className="card overflow-x-auto"><table className="w-full text-sm text-left" aria-label="Managed cluster fleet"><thead><tr className="border-b border-border text-gray-400"><th className="p-2"><input type="checkbox" aria-label="Select all visible clusters" checked={allVisible} ref={node => { if (node) node.indeterminate = visible.some(c => selected.has(c.id)) && !allVisible }} disabled={!visible.length} onChange={e => { const next = new Set(selected); visible.forEach(c => e.target.checked ? next.add(c.id) : next.delete(c.id)); update({}, next) }} /></th><th className="p-2">Cluster / datacentre</th><th className="p-2">Recorded state</th><th className="p-2">Pipeline / recovery</th><th className="p-2">Evidence / next review</th><th className="p-2">Workspace</th></tr></thead><tbody>{visible.map(c => <tr key={c.id} className={`border-b border-border ${selected.has(c.id) ? 'bg-nutanix-blue/5' : ''}`}><td className="p-2 align-top"><input type="checkbox" aria-label={`Select ${c.name}`} checked={selected.has(c.id)} onChange={e => { const next = new Set(selected); if (e.target.checked) next.add(c.id); else next.delete(c.id); update({}, next) }} /></td><td className="p-2 align-top"><p className="font-semibold text-gray-100 break-words">{c.name}</p><p className="text-xs text-gray-400">{c.datacenter || 'Unassigned'}</p><p className="text-xs text-gray-500">{c.owner || 'Owner not assigned'}</p></td><td className="p-2 align-top"><p className="text-gray-300">{human(c.state)}</p><p className="text-xs text-gray-500">{c.activeJobIds.length} linked active jobs · {c.pendingApprovalIds.length} pending approval{c.pendingApprovalIds.length === 1 ? '' : 's'}</p><p className="text-xs text-gray-500">Deployment: {human(c.deploymentStatus)}</p></td><td className="p-2 align-top"><p className="text-gray-300">{c.pipeline?.name || 'No linked pipeline'}</p><p className="text-xs text-gray-500">{c.pipeline?.source === 'recovery_snapshot' ? `${c.pipeline.completedStages} of ${c.pipeline.totalStages} stages recorded complete` : 'Completion: Not recorded'}</p>{c.recoveryRun && <p className="text-xs text-gray-400">Recovery: {c.recoveryRun.completedSteps} of {c.recoveryRun.totalSteps || 'unknown'} steps retained</p>}</td><td className="p-2 align-top"><p className="text-xs text-gray-500">Saved PE evidence: {human(c.evidence.state)}</p><Link className="text-nutanix-cyan text-xs" to={reviewHref(c)}>{c.nextReview.title}</Link></td><td className="p-2 align-top"><Link className="btn-secondary inline-flex gap-1" aria-label={`Open ${c.name} workspace`} to={`/clusters/${encodeURIComponent(c.id)}`}><Building2 size={13} />Open</Link></td></tr>)}</tbody></table>{!visible.length && <p className="text-sm text-gray-400 py-5">{clusters.length ? 'No clusters match these filters.' : 'No managed cluster records yet. Add or link records in Clusters; registration does not deploy infrastructure.'}</p>}<p className="text-xs text-gray-500 mt-3">{visible.length} of {clusters.length} clusters shown. <Link className="text-nutanix-cyan" to="/clusters">Manage cluster records</Link> · <Link className="text-nutanix-cyan" to="/jobs">Review all Jobs / Queue</Link></p></div>
        {review && <section className="card space-y-3" aria-label="Selected targets"><h2 className="section-title">Selected targets</h2>{clusters.filter(c => selected.has(c.id)).map(c => <p key={c.id} className="text-sm text-gray-400">{c.datacenter || 'Unassigned'} / {c.name} · {c.owner || 'Owner not assigned'} · <Link to={`/clusters/${encodeURIComponent(c.id)}`} className="text-nutanix-cyan">Review existing workspace</Link></p>)}<p className="text-xs text-gray-500">No configuration, credential reference, approval or recovery run is changed by this review.</p></section>}
        {checking && <p role="status" className="text-sm text-gray-400">Checking saved records only. No infrastructure or vault is contacted.</p>}
        {checkError && <p role="alert" className="card text-sm text-amber-500">{checkError}</p>}
        {current && <section className="card space-y-4" aria-label="Saved record check results"><h2 className="section-title">Saved record check results</h2><p className="text-xs text-gray-500">Point-in-time record checks at {when(current.checkedAt)}. Refresh clears these results. This is not a live health, authentication or execution-readiness verdict.</p>{current.results.map(r => <div key={r.id} className="border-t border-border pt-3 space-y-2"><h3 className="font-semibold text-gray-100">{r.datacenter || 'Unassigned'} / {r.name}</h3>{r.checks.map(c => <div key={c.id} className="text-sm"><p><span className={colours[c.status]}>{labels[c.status]}</span> · <strong className="text-gray-300">{c.label}</strong></p><p className="text-xs text-gray-400 mt-1">{c.detail}</p></div>)}</div>)}</section>}
      </>}
      <p className="text-sm text-gray-400">Visibility and saved record checks only. Live preflight, changes, approvals, reconciliation and the eligible step 08-only retry remain in the existing workflows. Licensing or default-password advisories are not a blanket Good-health requirement.</p>
    </div>
  </Layout>
}
