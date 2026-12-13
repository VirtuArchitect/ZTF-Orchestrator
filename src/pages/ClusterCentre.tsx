import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle, Clock, Download, FileText, GitBranch, RefreshCw, RotateCcw, Server } from 'lucide-react'
import Layout from '../components/Layout'
import { Link, useLocation, useNavigate, useParams } from '../router'
import { apiFetch } from '../utils/api'
import { httpFailure, pollReadOnly } from '../utils/readOnlyPolling'
import { actionName } from '../startGuide'
import { when } from '../components/ClusterOperations'

type Stage = { index: number; workflow: string; configFile: string; status: string; jobId: string }
export type Snapshot = {
  collectedAt: string
  clusters: { id: string; name: string; datacenter: string }[]
  cluster: { id: string; name: string; datacenter: string; owner: string; nodeCount: number; configFiles: string[]; observedStatus: string; observedAt?: string }
  pipeline: null | { id: string; name: string; source: string; completedStages: number; stages: Stage[] }
  recoveryProfile: null | { id: string; name: string; reviewed: boolean; archivedAt?: string }
  recoveryRun: null | { id: string; status: string; mode: string; updatedAt: string; completedSteps: number; totalSteps: number; recordedSteps: number; deploymentJobId?: string; currentJobId?: string }
  deployment: null | { id: string; status: string; updatedAt: string }
  jobs: { id: string; workflow: string; configFile: string; status: string; updatedAt: string; association: string }[]
  approvals: { id: string; workflow: string; status: string; requestedAt: string; decidedAt?: string }[]
  nextAction: { title: string; detail: string; target: string; recordId: string }
}
const tabs = ['overview', 'pipeline', 'recovery', 'history'] as const
type Tab = typeof tabs[number]
const labels = { overview: 'Overview', pipeline: 'Configuration pipeline', recovery: 'Recovery', history: 'Activity & evidence' }
const status = (value?: string) => value === 'success' || value === 'completed' ? 'Complete' : value === 'not_recorded' || !value ? 'Not recorded' : value.replace(/_/g, ' ')
const jobLink = (id: string) => `/jobs?job=${encodeURIComponent(id)}`
const recoveryLink = (id: string) => `/recovery?run=${encodeURIComponent(id)}`

function Result({ value }: { value?: string }) {
  return <span className={['success', 'completed', 'accepted'].includes(value || '') ? 'text-emerald-500' : ['failed', 'needs_reconciliation', 'interrupted'].includes(value || '') ? 'text-amber-500' : 'text-gray-400'}>{status(value)}</span>
}

export default function ClusterCentre() {
  const { id = '' } = useParams()
  const navigate = useNavigate(), location = useLocation()
  const requested = new URLSearchParams(location.search).get('tab') || 'overview'
  const tab: Tab = tabs.includes(requested as Tab) ? requested as Tab : 'overview'
  const [data, setData] = useState<Snapshot | null>(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const view = data?.cluster.id === id ? data : null
  const selectTab = (next: Tab) => navigate(`/clusters/${encodeURIComponent(id)}?tab=${next}`)
  useEffect(() => {
    setError('')
    return pollReadOnly(async signal => {
      const response = await apiFetch(`/api/operations/clusters/${encodeURIComponent(id)}/workspace`, { signal })
      if (!response.ok) throw httpFailure(response, response.status === 404 ? 'This cluster record is no longer available. Return to Clusters.' : 'Cluster workspace unavailable. Previously displayed records may be stale. Refresh before choosing an operation.')
      const value = await response.json() as Snapshot
      if (value?.cluster?.id !== id || !Array.isArray(value.clusters) || !Array.isArray(value.jobs) || !Array.isArray(value.approvals) || !value.nextAction || (value.pipeline && !Array.isArray(value.pipeline.stages))) throw new Error('Cluster workspace response could not be verified.')
      return value
    }, value => { setData(value); setError('') }, setError)
  }, [id, refresh])
  const next = view?.nextAction
  const nextHref = !next ? '/clusters' : next.target === 'recovery' ? recoveryLink(next.recordId) : next.target === 'approvals' ? '/approvals' : next.target === 'pipeline' ? `/pipelines?pipeline=${encodeURIComponent(next.recordId)}` : next.target === 'records' ? '/clusters' : ''
  function handover() {
    if (!view) return
    const text = [
      'ZTF-Orchestrator cluster handover', `Cluster: ${view.cluster.name}`, `Datacenter: ${view.cluster.datacenter || 'Unassigned'}`,
      `Owner: ${view.cluster.owner || 'Unassigned'}`, `Records retrieved: ${view.collectedAt}`, `Recorded deployment: ${status(view.deployment?.status)}`,
      `Linked pipeline: ${view.pipeline?.name || 'None'}`, `Stage evidence: ${view.pipeline?.source === 'recovery_snapshot' ? 'Saved recovery run snapshot' : 'No durable per-stage receipt'}`,
      ...(view.pipeline?.stages || []).map(s => `${s.index + 1}. ${s.configFile || s.workflow}: ${status(s.status)}`),
      `Recovery profile: ${view.recoveryProfile?.name || 'None'}`, `Recovery run: ${view.recoveryRun?.id || 'None'}`, `Recovery status: ${status(view.recoveryRun?.status)}`,
      `Next action: ${view.nextAction.title}`, view.nextAction.detail,
      'Recorded results are not fresh PE health, acceptance or workload-restoration evidence. Filename associations are navigation hints only.',
      ...(error ? ['WARNING: displayed records may be stale.'] : []),
    ].join('\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `${view.cluster.name.replace(/[^a-zA-Z0-9._-]/g, '-')}-handover.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <Layout title={view?.cluster.name || 'Cluster workspace'} subtitle="Deployment, configuration and recovery context for the selected cluster" actions={<button className="btn-secondary" onClick={() => setRefresh(v => v + 1)}><RefreshCw size={15} />Refresh records</button>}>
    <div className="space-y-4">
      <Link to="/clusters" className="inline-flex items-center gap-2 text-sm text-nutanix-cyan"><ArrowLeft size={15} />All clusters</Link>
      {error && <div role="alert" className="card border-amber-500 text-amber-500">{error}</div>}
      {!view && !error && <p role="status" className="text-gray-400">Loading saved cluster context…</p>}
      {view && <div className="grid lg:grid-cols-[190px_minmax(0,1fr)] gap-5 items-start">
        <aside className="card space-y-4" aria-label="Datacentres and clusters"><h2 className="font-semibold text-sm">Datacentres & clusters</h2>{[...new Set(view.clusters.map(c => c.datacenter || 'Unassigned'))].sort().map(dc => <details key={dc} open={dc === (view.cluster.datacenter || 'Unassigned')}><summary className="text-sm font-medium cursor-pointer py-2">{dc}</summary><ul className="space-y-1 mt-1">{view.clusters.filter(c => (c.datacenter || 'Unassigned') === dc).map(c => <li key={c.id}><Link to={`/clusters/${encodeURIComponent(c.id)}?tab=${tab}`} aria-current={c.id === id ? 'page' : undefined} className={`block text-sm rounded-lg px-3 py-2 break-words ${c.id === id ? 'bg-nutanix-blue/10 text-nutanix-cyan font-semibold' : 'text-gray-400 hover:text-gray-100'}`}>{c.name}</Link></li>)}</ul></details>)}</aside>
        <section className="min-w-0 space-y-5" aria-label="Cluster operations workspace">
          <div className="flex flex-wrap justify-between gap-4 items-start"><div><p className="text-xs text-gray-500">{view.cluster.datacenter || 'Unassigned datacenter'} / Cluster workspace</p><h2 className="text-2xl font-semibold text-gray-100 mt-1">{view.cluster.name}</h2><p className="text-sm text-gray-400 mt-1">{view.cluster.owner || 'Owner not assigned'} · {view.cluster.nodeCount} baseline nodes</p></div><label className="text-xs text-gray-400 min-w-0 w-full sm:w-auto">Selected cluster<select className="input mt-1" value={id} onChange={e => navigate(`/clusters/${encodeURIComponent(e.target.value)}?tab=${tab}`)}>{view.clusters.map(c => <option key={c.id} value={c.id}>{c.datacenter || 'Unassigned'} / {c.name}</option>)}</select></label></div>
          <p className="text-xs text-gray-500">Records refreshed: {when(view.collectedAt)}. This view does not contact PE, start jobs or change saved records.</p>
          <Link to={`/clusters/${encodeURIComponent(id)}/handover`} className="btn-secondary inline-flex"><FileText size={15} />Generate deployment handover</Link>
          <div role="tablist" aria-label="Cluster workspace sections" className="flex flex-wrap gap-2 border-b border-border pb-3">{tabs.map(t => <button key={t} id={`cluster-tab-${t}`} role="tab" aria-selected={tab === t} aria-controls={`cluster-panel-${t}`} className={tab === t ? 'btn-primary' : 'btn-secondary'} onClick={() => selectTab(t)}>{labels[t]}</button>)}</div>
          {tab === 'overview' && <section id="cluster-panel-overview" role="tabpanel" aria-labelledby="cluster-tab-overview" className="space-y-5">
            <div className="card border-l-4 border-l-nutanix-blue flex flex-wrap items-center justify-between gap-4"><div className="min-w-0 flex-1"><p className="text-xs text-nutanix-cyan font-semibold uppercase tracking-wide">Next action</p><h3 className="font-semibold text-lg mt-1">{view.nextAction.title}</h3><p className="text-sm text-gray-400 mt-2">{view.nextAction.detail}</p></div>{nextHref ? <Link to={nextHref} className="btn-primary">Open review<ArrowRight size={15} /></Link> : <button className="btn-primary" onClick={() => selectTab('history')}>Review evidence<ArrowRight size={15} /></button>}</div>
            <div className="grid md:grid-cols-3 gap-3" aria-label="Recorded lifecycle"><div className="card"><Server size={19} className="text-nutanix-cyan mb-2" /><h3 className="font-semibold text-sm">Deployment</h3><p className="text-sm mt-2"><Result value={view.deployment?.status} /></p><p className="text-xs text-gray-500 mt-1">{view.deployment ? 'Linked recovery deployment job' : 'No linked recovery deployment job'}</p>{view.deployment && <Link className="text-sm text-nutanix-cyan mt-2 inline-block" to={jobLink(view.deployment.id)}>View deployment</Link>}</div><div className="card"><GitBranch size={19} className="text-nutanix-cyan mb-2" /><h3 className="font-semibold text-sm">Post-configuration</h3><p className="text-sm text-gray-300 mt-2">{view.pipeline?.name || 'No pipeline linked'}</p><p className="text-xs text-gray-500 mt-1">{view.pipeline?.source === 'recovery_snapshot' ? `${view.pipeline.completedStages} of ${view.pipeline.stages.length} stages recorded complete` : 'Per-stage completion not recorded'}</p><button className="text-sm text-nutanix-cyan mt-2" onClick={() => selectTab('pipeline')}>View configuration</button></div><div className="card"><RotateCcw size={19} className="text-nutanix-cyan mb-2" /><h3 className="font-semibold text-sm">Recovery</h3><p className="text-sm text-gray-300 mt-2">{view.recoveryProfile?.name || 'No profile linked'}</p><p className="text-xs text-gray-500 mt-1">{view.recoveryRun ? `Recorded run: ${status(view.recoveryRun.status)}` : 'No linked recovery run'}</p><button className="text-sm text-nutanix-cyan mt-2" onClick={() => selectTab('recovery')}>View recovery</button></div></div>
            <div className="card"><h3 className="font-semibold text-sm">Recorded context</h3><div className="flex flex-wrap gap-5 text-sm text-gray-400 mt-3"><span>{view.cluster.configFiles.length} linked configuration files</span><span>{view.jobs.length} associated jobs shown</span><span>{view.approvals.length} linked approval records shown</span></div><p className="text-xs text-gray-500 mt-3">Recorded job success does not establish current cluster health or acceptance. PE observation: {view.cluster.observedStatus.replace(/_/g, ' ')} at {when(view.cluster.observedAt)}. It is not refreshed here.</p></div>
          </section>}
          {tab === 'pipeline' && <section id="cluster-panel-pipeline" role="tabpanel" aria-labelledby="cluster-tab-pipeline" className="card space-y-4"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold">{view.pipeline?.name || 'No pipeline linked'}</h3><p className="text-xs text-gray-500 mt-1">{view.pipeline?.source === 'recovery_snapshot' ? 'Saved recovery run sequence. Its results are retained separately from edits to the current pipeline.' : 'Saved definition only. Filename-associated jobs do not establish stage completion.'}</p></div>{view.pipeline && <Link className="btn-secondary" to={`/pipelines?pipeline=${encodeURIComponent(view.pipeline.id)}`}>Open saved pipeline</Link>}</div>{view.pipeline ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-border text-gray-400">{['Stage', 'Configuration', 'Recorded result', 'Evidence'].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{view.pipeline.stages.map(s => <tr key={s.index} className="border-b border-border"><td className="p-3 text-gray-500">{String(s.index + 1).padStart(2, '0')}</td><td className="p-3"><p className="text-gray-200 break-words">{s.configFile || actionName(s.workflow)}</p><p className="text-xs text-gray-500">{actionName(s.workflow)}</p></td><td className="p-3"><Result value={s.status} /></td><td className="p-3">{s.jobId ? <Link className="text-nutanix-cyan" to={jobLink(s.jobId)}>View job</Link> : <span className="text-gray-500">No receipt</span>}</td></tr>)}</tbody></table></div> : <p className="text-sm text-gray-400">Link a pipeline in the cluster record editor. Existing pipelines are retained.</p>}<p className="text-xs text-gray-500">This workspace never runs or replays a stage. Existing approvals, confirmations and recovery resume checks apply in their original screens.</p></section>}
          {tab === 'recovery' && <section id="cluster-panel-recovery" role="tabpanel" aria-labelledby="cluster-tab-recovery" className="card space-y-4"><h3 className="font-semibold">Recovery preparation and retained progress</h3><p className="text-sm text-gray-300">Profile: {view.recoveryProfile?.name || 'Not linked'}{view.recoveryProfile?.archivedAt ? ' (archived)' : ''}</p><p className="text-sm text-gray-400">Saved baseline review: {view.recoveryProfile ? view.recoveryProfile.reviewed ? 'Reviewed revision recorded' : 'No reviewed revision recorded' : 'Not recorded'}. Baseline drift and current eligibility are checked in Disaster Recovery.</p>{view.recoveryRun ? <><div className="border border-border rounded-lg p-4 space-y-2"><p className="text-sm"><Result value={view.recoveryRun.status} /></p><p className="text-sm text-gray-400">{view.recoveryRun.completedSteps} configuration steps recorded complete; {view.recoveryRun.totalSteps || 'unknown'} steps in the saved sequence.</p><p className="text-xs text-gray-500">Run {view.recoveryRun.id} · {when(view.recoveryRun.updatedAt)}</p></div><Link className="btn-primary inline-flex" to={recoveryLink(view.recoveryRun.id)}>Review existing recovery run</Link></> : <p className="text-sm text-gray-400">No run is linked to this profile. Opening this workspace does not create one.</p>}<Link className="btn-secondary inline-flex" to="/recovery">Open Disaster Recovery</Link><p className="text-xs text-gray-500">Completed work and existing approval records remain in their original journals. Any eligible registration-only retry is determined by the recovery service. Workload restoration is a separate handoff.</p></section>}
          {tab === 'history' && <section id="cluster-panel-history" role="tabpanel" aria-labelledby="cluster-tab-history" className="space-y-4"><div className="card"><div className="flex flex-wrap justify-between gap-3"><h3 className="font-semibold">Activity and handover</h3><button className="btn-secondary" onClick={handover}><Download size={15} />Download handover summary</button></div><p className="text-xs text-gray-500 mt-2">Up to 100 associated job records. Shared configuration filenames are navigation hints, not verified cluster ownership.</p>{view.jobs.length ? <ul className="divide-y divide-border mt-3">{view.jobs.map(j => <li key={j.id} className="py-3 flex flex-wrap justify-between gap-3"><div><Link className="text-sm text-nutanix-cyan" to={jobLink(j.id)}>{actionName(j.workflow)}</Link><p className="text-xs text-gray-500 mt-1">{j.association === 'recovery_record' ? 'Linked recovery record' : 'Filename association'} · {j.configFile || 'No configuration filename'} · {when(j.updatedAt)}</p></div><Result value={j.status} /></li>)}</ul> : <p className="text-sm text-gray-400 mt-3">No associated job records found.</p>}</div><div className="card"><h3 className="font-semibold">Linked approvals</h3><p className="text-xs text-gray-500 mt-2">Links indicate recorded pipeline or recovery associations. They do not grant approval for a new action.</p>{view.approvals.map(a => <p key={a.id} className="text-sm text-gray-400 mt-3">{actionName(a.workflow)} · {status(a.status)} · {when(a.decidedAt || a.requestedAt)}</p>)}{!view.approvals.length && <p className="text-sm text-gray-400 mt-3">No explicitly linked approval records.</p>}<Link to="/approvals" className="text-sm text-nutanix-cyan mt-3 inline-block">Open Approval Gates</Link></div></section>}
        </section>
      </div>}
    </div>
  </Layout>
}
