import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Link, useLocation, useNavigate } from '../router'
import { useOperations, when } from './ClusterOperations'
import { apiFetch } from '../utils/api'
import { httpFailure, pollReadOnly } from '../utils/readOnlyPolling'
import type { Snapshot } from '../pages/ClusterCentre'

const reviewStatuses = new Set(['queued', 'running', 'cancelling', 'pending', 'starting', 'deploying', 'configuring', 'verifying', 'stopping', 'interrupted', 'failed', 'needs_reconciliation'])
const recordedStatus = (value?: string) => !value || value === 'not_recorded' ? 'Not recorded' : value.replace(/_/g, ' ')

export default function StartOperations() {
  const { data: records, error: recordsError, refresh } = useOperations()
  const location = useLocation(), navigate = useNavigate()
  const query = new URLSearchParams(location.search)
  const dc = query.get('dc') || '', id = query.get('cluster') || ''
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const rows = records?.clusters.filter(c => !dc || c.datacenter === dc) || []
  const cluster = rows.find(c => c.id === id)
  const datacenters = [...new Set((records?.clusters || []).map(c => c.datacenter).filter(Boolean))].sort()
  const view = !recordsError && !error && cluster && snapshot?.cluster.id === id ? snapshot : null

  useEffect(() => {
    setSnapshot(null); setError('')
    if (!cluster || recordsError) return
    return pollReadOnly(async signal => {
      const response = await apiFetch(`/api/operations/clusters/${encodeURIComponent(id)}/workspace`, { signal })
      if (!response.ok) throw httpFailure(response, 'Cluster records are unavailable. Refresh saved records or review Clusters; no operation was submitted.')
      const value = await response.json() as Snapshot
      if (value?.cluster?.id !== id || !Array.isArray(value.jobs) || !Array.isArray(value.approvals)
        || !value.nextAction || (value.pipeline && !Array.isArray(value.pipeline.stages))) throw new Error('Cluster records could not be verified.')
      return value
    }, setSnapshot, setError)
  }, [cluster?.id, id, recordsError, refreshKey])

  function select(nextDc: string, nextId: string) {
    const params = new URLSearchParams(location.search)
    for (const [key, value] of [['dc', nextDc], ['cluster', nextId]]) {
      if (value) params.set(key, value); else params.delete(key)
    }
    navigate('/start' + (params.size ? '?' + params : ''))
  }
  const workspace = `/clusters/${encodeURIComponent(id)}`
  const jobs = view?.jobs.filter(j => j.association === 'recovery_record' && reviewStatuses.has(j.status)) || []
  const approvals = view?.approvals.filter(a => a.status === 'pending') || []
  const pipeline = view?.pipeline
  const receiptCount = pipeline?.source === 'recovery_snapshot'
    ? pipeline.stages.filter(s => ['success', 'completed'].includes(s.status)).length : null
  const next = view?.nextAction
  const nextHref = !next ? '' : next.target === 'recovery' && next.recordId
    ? `/recovery?run=${encodeURIComponent(next.recordId)}`
    : next.target === 'approvals' ? '/approvals'
    : next.target === 'pipeline' && next.recordId ? `/pipelines?pipeline=${encodeURIComponent(next.recordId)}`
    : next.target === 'records' ? '/clusters' : `${workspace}?tab=history`

  return <section aria-label="Continue work on a cluster" className="card space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Continue work on a cluster</h2>
        <p className="text-sm text-gray-400 mt-2">Select an existing record to review its saved work. Opening a link does not start, retry or approve an operation.</p></div>
      <button className="btn-secondary gap-2" onClick={() => { refresh(); setRefreshKey(n => n + 1) }}><RefreshCw size={14} />Refresh saved records</button>
    </div>
    {recordsError && <p role="alert" className="text-sm text-amber-500">{recordsError}</p>}
    {!records && !recordsError && <p role="status" className="text-sm text-gray-400">Loading saved cluster records...</p>}
    {records && !recordsError && <>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="label">Datacentre<select aria-label="Start Here datacentre" className="input mt-1" value={dc} onChange={e => select(e.target.value, '')}>
          <option value="">All datacentres</option>
          {dc && !datacenters.includes(dc) && <option value={dc}>Unavailable datacentre</option>}
          {datacenters.map(value => <option key={value} value={value}>{value}</option>)}
        </select></label>
        <label className="label">Cluster<select aria-label="Start Here cluster" className="input mt-1" value={id} onChange={e => select(dc, e.target.value)}>
          <option value="">Choose a cluster</option>
          {id && !cluster && <option value={id}>Unavailable cluster</option>}
          {rows.map(c => <option key={c.id} value={c.id}>{c.name} ({c.datacenter || 'Unassigned'})</option>)}
        </select></label>
      </div>
      {!records.clusters.length && <p className="text-sm text-gray-400">No managed cluster records yet. <Link className="text-nutanix-cyan" to="/clusters">Add or link a cluster record</Link>; registration does not deploy infrastructure.</p>}
      {id && !cluster && <p role="alert" className="text-sm text-amber-500">The selected cluster is no longer available for this datacentre. Choose another cluster; no other cluster's results are shown.</p>}
      {cluster && !view && !error && <p role="status" className="text-sm text-gray-400">Loading recorded work for {cluster.name}...</p>}
      {error && <p role="alert" className="text-sm text-amber-500">{error}</p>}
      {!id && records.clusters.length > 0 && <p className="text-sm text-gray-400">Choose a cluster to see recorded progress and work requiring review.</p>}
    </>}
    {view && <div className="space-y-4">
      <p className="text-sm text-gray-400">Owner: {view.cluster.owner || 'Unassigned'} · Records retrieved: {when(view.collectedAt)}</p>
      <div className="grid lg:grid-cols-3 gap-3" aria-label="Recorded cluster progress">
        <div className="rounded-lg border border-border p-3"><h3 className="font-semibold">Recorded deployment</h3><p className="text-sm mt-2">{recordedStatus(view.deployment?.status)}</p>
          {view.deployment && <Link className="text-sm text-nutanix-cyan" to={`/jobs?job=${encodeURIComponent(view.deployment.id)}`}>Review deployment job</Link>}</div>
        <div className="rounded-lg border border-border p-3"><h3 className="font-semibold">Configuration pipeline</h3><p className="text-sm mt-2">{pipeline?.name || 'No linked pipeline'}</p>
          <p className="text-sm text-gray-400 mt-1">{receiptCount === null ? 'Completion: Not recorded' : `${receiptCount} of ${pipeline?.stages.length} stages recorded complete in the recovery snapshot`}</p>
          {pipeline && <Link className="text-sm text-nutanix-cyan" to={`/pipelines?pipeline=${encodeURIComponent(pipeline.id)}`}>Review saved pipeline</Link>}</div>
        <div className="rounded-lg border border-border p-3"><h3 className="font-semibold">Recovery progress</h3><p className="text-sm mt-2">{view.recoveryRun ? recordedStatus(view.recoveryRun.status) : 'No linked recovery run'}</p>
          {view.recoveryRun && <><p className="text-sm text-gray-400 mt-1">{view.recoveryRun.completedSteps} of {view.recoveryRun.totalSteps || 'unknown'} steps recorded complete</p><Link className="text-sm text-nutanix-cyan" to={`/recovery?run=${encodeURIComponent(view.recoveryRun.id)}`}>Review existing recovery run</Link></>}</div>
      </div>
      <p className="text-xs text-gray-500">Recorded results are not fresh PE health or operational acceptance. Missing receipts stay Not recorded; matching filenames never establish completion.</p>
      {next && <div className="rounded-lg border border-border p-3"><h3 className="font-semibold">Next review: {next.title}</h3><p className="text-sm text-gray-400 mt-2">{next.detail}</p><Link to={nextHref} className="btn-secondary inline-flex mt-3">Open existing review</Link></div>}
      <div className="grid sm:grid-cols-2 gap-3">
        <div><h3 className="font-semibold">Linked jobs requiring review ({jobs.length})</h3>
          {jobs.slice(0, 10).map(j => <p key={j.id} className="text-sm mt-2"><Link className="text-nutanix-cyan" to={`/jobs?job=${encodeURIComponent(j.id)}`}>Review job {j.id}</Link> · {recordedStatus(j.status)}</p>)}
          {!jobs.length && <p className="text-sm text-gray-400 mt-2">No such jobs in the retrieved linked records.</p>}</div>
        <div><h3 className="font-semibold">Linked pending approvals ({approvals.length})</h3>
          <p className="text-sm text-gray-400 mt-2">{approvals.length ? 'Review the exact requests in Approval Gates.' : 'No pending approvals in the retrieved linked records.'}</p>
          {approvals.length > 0 && <Link className="text-sm text-nutanix-cyan" to="/approvals">Review linked pending approvals</Link>}</div>
      </div>
      <p className="text-xs text-gray-500">Only explicit record associations appear in this summary. The workspace may include additional filename navigation hints. Up to ten linked jobs are shown here.</p>
      <Link to={workspace} className="btn-primary inline-flex">Open cluster workspace</Link>
    </div>}
    <div className="flex flex-wrap gap-3 text-sm">
      <Link to="/jobs" className="text-nutanix-cyan">Open Jobs / Queue</Link>
      <Link to="/approvals" className="text-nutanix-cyan">Open Approval Gates</Link>
      <Link to="/recovery" className="text-nutanix-cyan">Open Disaster Recovery</Link>
    </div>
  </section>
}
