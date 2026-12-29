import { useEffect, useRef, useState } from 'react'
import { ShieldCheck, Plus, CheckCircle, XCircle, Clock, AlertCircle, ChevronDown, ChevronUp, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import { apiFetch } from '../utils/api'
import type { ApprovalRequest, ApprovalStatus, ApprovalChangeReview as ChangeReview, ApprovalBaselineCapture } from '../types'
import ApprovalChangeReview from '../components/ApprovalChangeReview'
import Layout from '../components/Layout'
import clsx from 'clsx'
import { WORKFLOWS as CATALOG_WORKFLOWS } from '../data'
import { approvalBaselineExample } from '../demo/approvalBaseline'

const WORKFLOWS = [
  ...CATALOG_WORKFLOWS.map(workflow => workflow.id),
]

const STATUS_FILTERS: ApprovalStatus[] = ['pending','approved','rejected','expired']
type LifecycleFilter = 'active' | 'history' | 'all'

function StatusBadge({ status }: { status: ApprovalStatus }) {
  const map: Record<ApprovalStatus, { icon: React.ReactNode; cls: string }> = {
    pending:  { icon: <Clock size={12} />,      cls: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
    approved: { icon: <CheckCircle size={12} />, cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
    rejected: { icon: <XCircle size={12} />,    cls: 'bg-red-500/20 text-red-300 border-red-500/30' },
    expired:  { icon: <AlertCircle size={12} />, cls: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
  }
  const s = map[status]
  return (
    <span className={clsx('flex items-center gap-1 text-xs px-2 py-0.5 rounded border font-medium', s.cls)}>
      {s.icon} {status}
    </span>
  )
}

interface FormState {
  workflow: string
  configFile: string
  configContent: string
  notes: string
  planId: string
  inputSha256: string
  globalSha256: string
  statePath: string
  baselineContent: string
  baselineSource: string
  baselineCapturedAt: string
  rollbackPlan: string
}
const EMPTY_FORM: FormState = {
  workflow: WORKFLOWS[0],
  configFile: CATALOG_WORKFLOWS[0]?.configFile || '',
  configContent: '',
  notes: '',
  planId: '',
  inputSha256: '',
  globalSha256: '',
  statePath: '',
  baselineContent: '', baselineSource: '', baselineCapturedAt: '', rollbackPlan: '',
}

function approvalConfig(workflow: string, content: string) {
  if (!['create-virtual-switch', 'ahv-uplink-migration', 'change-virtual-switch-mtu', 'enable-dare', 'set-cluster-fqdn', 'managed-cluster-lcm-inventory'].includes(workflow)) return content
  try { return JSON.stringify(JSON.parse(content), null, 2) } catch { return content }
}

export default function Approvals() {
  const demo = import.meta.env.VITE_ZTF_DEMO === 'true'
  const sessionToken = useStore(s => s.sessionToken)
  const user         = useStore(s => s.user)
  const isAdmin      = user?.role === 'admin'

  const [approvals, setApprovals]   = useState<ApprovalRequest[]>([])
  const [filter, setFilter]         = useState<ApprovalStatus | 'all'>('all')
  const [lifecycle, setLifecycle]   = useState<LifecycleFilter>('active')
  const [loading, setLoading]       = useState(true)
  const [showForm, setShowForm]     = useState(false)
  const [form, setForm]             = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving]         = useState(false)
  const [formError, setFormError]   = useState('')
  const [expanded, setExpanded]     = useState<Record<string, boolean>>({})
  const [decideNote, setDecideNote] = useState<Record<string, string>>({})
  const [deciding, setDeciding]     = useState<string | null>(null)
  const [acknowledged, setAcknowledged] = useState<Record<string, boolean>>({})
  const [decisionError, setDecisionError] = useState('')
  const [preview, setPreview] = useState<ChangeReview | null>(null)
  const [previewing, setPreviewing] = useState(false)
  const [baselineMode, setBaselineMode] = useState<'manual' | 'live_pe'>('manual')
  const [expectedClusterUuid, setExpectedClusterUuid] = useState('')
  const [capture, setCapture] = useState<ApprovalBaselineCapture | null>(null)
  const [collecting, setCollecting] = useState(false)
  const [collectionMessage, setCollectionMessage] = useState('')
  const baselineBinding = JSON.stringify([baselineMode, form.workflow, form.configFile, form.configContent, expectedClusterUuid])
  const currentBinding = useRef(baselineBinding)
  currentBinding.current = baselineBinding
  useEffect(() => { setCapture(null); setCollectionMessage(''); setPreview(null) }, [baselineBinding])
  const currentForm = useRef(form)
  currentForm.current = form
  useEffect(() => { setPreview(null) }, [form])

  const reviewInput = () => {
    if (baselineMode === 'live_pe') {
      if (!capture || Date.parse(capture.expiresAt) <= Date.now()) throw new Error('Collect a fresh baseline for this exact proposal before preview or submission')
      return { baselineId: capture.id, rollbackPlan: form.rollbackPlan }
    }
    return {
    baselineContent: form.baselineContent, baselineSource: form.baselineSource,
    baselineCapturedAt: form.baselineCapturedAt ? new Date(form.baselineCapturedAt).toISOString() : '',
    rollbackPlan: form.rollbackPlan,
    }
  }

  const collectBaseline = async () => {
    const binding = baselineBinding
    setCollecting(true); setCapture(null); setPreview(null); setCollectionMessage(demo ? 'Simulating collection of fictional NTP settings in this browser...' : 'Collecting supported PE settings over verified HTTPS...')
    try {
      const response = await apiFetch('/api/approvals/collect-baseline', { method: 'POST', body: JSON.stringify({
        workflow: form.workflow, configFile: form.configFile, configContent: form.configContent, expectedClusterUuid,
      }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'Baseline collection failed. No baseline is assumed.')
      if (currentBinding.current === binding) {
        setCapture(body); setCollectionMessage(body.simulated
          ? 'SIMULATED collection complete. Fictional settings are held in browser memory only. Preview the comparison below; no cluster was contacted.'
          : 'Current settings collected and retained by the server. Review the captured scope and expiry before submission.')
      }
    } catch (error) {
      if (currentBinding.current === binding) setCollectionMessage(error instanceof Error ? error.message : 'Baseline collection failed. No baseline is assumed.')
    } finally { setCollecting(false) }
  }

  const previewReview = async () => {
    const requestedForm = form
    const requestedBinding = baselineBinding
    setPreviewing(true); setFormError(''); setPreview(null)
    try {
      const response = await apiFetch('/api/approvals/review-preview', {
        method: 'POST', body: JSON.stringify({ workflow: form.workflow,
          configFile: form.workflow.startsWith('ztf2:') ? 'input.yml' : form.configFile,
          configContent: form.configContent, review: reviewInput() }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.error || 'Review preview unavailable')
      if (currentForm.current === requestedForm && currentBinding.current === requestedBinding) setPreview(body)
    } catch (error) { setFormError(error instanceof Error ? error.message : 'Review preview unavailable') }
    finally { setPreviewing(false) }
  }

  const load = async () => {
    setLoading(true)
    const r = await apiFetch('/api/approvals', { headers: { Authorization: `Bearer ${sessionToken}` } })
    if (r.ok) {
      setApprovals(await r.json())
      setAcknowledged({})
      window.dispatchEvent(new Event('ztf-approvals-updated'))
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const create = async () => {
    if (!form.configContent.trim()) { setFormError('Config content is required'); return }
    if (!form.rollbackPlan.trim()) { setFormError('Site-specific rollback steps are required'); return }
    const isZtf2Approval = form.workflow === 'ztf2:apply' || form.workflow === 'ztf2:destroy'
    if (isZtf2Approval && (!form.planId.trim() || !form.inputSha256.trim() || !form.globalSha256.trim() || !form.statePath.trim())) {
      setFormError('ZTF 2.x approvals require plan ID, input hash, global hash, and state path')
      return
    }
    let review
    try { review = reviewInput() } catch (error) { setFormError(error instanceof Error ? error.message : 'Review the baseline capture time'); return }
    const payload = {
      workflow: form.workflow,
      configContent: form.configContent,
      configFile: isZtf2Approval ? 'input.yml' : form.configFile,
      notes: form.notes,
      review,
      metadata: isZtf2Approval ? {
        planId: form.planId.trim(),
        inputSha256: form.inputSha256.trim(),
        globalSha256: form.globalSha256.trim(),
        statePath: form.statePath.trim(),
      } : undefined,
    }
    setSaving(true); setFormError('')
    try {
      const r = await apiFetch('/api/approvals', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!r.ok) { const e = await r.json(); setFormError(e.error || 'Failed'); return }
      setShowForm(false); setForm(EMPTY_FORM); setCapture(null); setExpectedClusterUuid(''); setBaselineMode('manual'); await load()
    } catch { setFormError('Approval request could not be saved. No approval is assumed.') }
    finally { setSaving(false) }
  }

  const decide = async (aid: string, decision: 'approve' | 'reject') => {
    setDeciding(aid); setDecisionError('')
    const note = decideNote[aid] || ''
    const approval = approvals.find(a => a.id === aid)
    try {
      const response = await apiFetch(`/api/approvals/${aid}/${decision}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: note, reviewDigest: approval?.changeReview?.digest, reviewAcknowledged: acknowledged[aid] === true }),
      })
      if (!response.ok) {
        const body = await response.json()
        throw new Error(body.error || 'Decision could not be saved')
      }
      await load()
    } catch (error) { setDecisionError(error instanceof Error ? error.message : 'Decision could not be saved') }
    finally { setDeciding(null) }
  }

  const del = async (aid: string) => {
    if (!confirm('Delete this approval request?')) return
    await apiFetch(`/api/approvals/${aid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${sessionToken}` } })
    await load()
  }

  const toggle = (aid: string) => setExpanded(e => ({ ...e, [aid]: !e[aid] }))
  const pendingCount = approvals.filter(a => a.status === 'pending').length
  const historyCount = approvals.filter(a => a.status !== 'pending').length
  const visibleApprovals = approvals.filter(a => {
    if (lifecycle === 'active' && a.status !== 'pending') return false
    if (lifecycle === 'history' && a.status === 'pending') return false
    if (filter !== 'all' && a.status !== filter) return false
    return true
  })
  const formIsZtf2 = form.workflow === 'ztf2:apply' || form.workflow === 'ztf2:destroy'

  return (
    <Layout title="Approval Gates">
      <div className="p-6 max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-100 flex items-center gap-2">
              <ShieldCheck size={24} className="text-nutanix-teal" /> Approval Gates
              {pendingCount > 0 && (
                <span className="bg-amber-500 text-black text-xs font-bold px-2 py-0.5 rounded-full">{pendingCount}</span>
              )}
            </h1>
            <p className="text-gray-400 text-sm mt-1">
              Request admin approval before executing sensitive workflows
            </p>
          </div>
          <button onClick={() => { setShowForm(true); setFormError('') }}
            className="flex items-center gap-2 px-4 py-2 bg-nutanix-blue hover:bg-blue-600 text-white rounded-lg text-sm font-medium transition-colors">
            <Plus size={16} /> Request Approval
          </button>
        </div>

        {/* Filter tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'active', label: `Active (${pendingCount})` },
            { id: 'history', label: `History (${historyCount})` },
            { id: 'all', label: `All (${approvals.length})` },
          ].map(item => (
            <button
              key={item.id}
              onClick={() => setLifecycle(item.id as LifecycleFilter)}
              className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border',
                lifecycle === item.id ? 'bg-nutanix-blue text-white border-nutanix-blue' : 'text-gray-400 border-border hover:text-gray-200')}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setFilter('all')}
            className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border',
              filter === 'all' ? 'bg-nutanix-blue text-white border-nutanix-blue' : 'text-gray-400 border-border hover:text-gray-200')}>
            All
          </button>
          {STATUS_FILTERS.map(s => (
            <button key={s} onClick={() => setFilter(s)}
              className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border capitalize',
                filter === s ? 'bg-nutanix-blue text-white border-nutanix-blue' : 'text-gray-400 border-border hover:text-gray-200')}>
              {s}
            </button>
          ))}
        </div>

        {decisionError && <p role="alert" className="text-red-400">{decisionError}</p>}
        {loading ? (
          <div className="text-gray-400 text-sm">Loading...</div>
        ) : visibleApprovals.length === 0 ? (
          <div className="bg-surface border border-border rounded-xl p-10 text-center">
            <ShieldCheck size={36} className="mx-auto text-gray-600 mb-3" />
            <p className="text-gray-400">No approval requests match the selected filters.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleApprovals.map(a => (
              <div key={a.id} className="bg-surface border border-border rounded-xl overflow-hidden">
                <div className="flex items-center gap-4 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="font-medium text-gray-200 text-sm font-mono">{a.workflow}</span>
                      <StatusBadge status={a.status} />
                      {a.status === 'pending' ? (
                        <span className="badge badge-yellow text-xs">active approval</span>
                      ) : (
                        <span className="badge badge-gray text-xs">historical record</span>
                      )}
                      {a.configFile && <span className="text-xs text-gray-500">{a.configFile}</span>}
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      Requested by <span className="text-gray-400">{a.requestedBy}</span>
                      {' - '}{new Date(a.requestedAt).toLocaleString()}
                      {' - '}Expires {new Date(a.expiresAt).toLocaleString()}
                    </div>
                    {a.decidedBy && (
                      <div className="text-xs text-gray-500 mt-0.5">
                        {a.status === 'approved' ? 'Approved' : 'Rejected'} by{' '}
                        <span className="text-gray-400">{a.decidedBy}</span>
                        {a.decidedAt ? ` - ${new Date(a.decidedAt).toLocaleString()}` : ''}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isAdmin && a.status === 'pending' && (
                      <>
                        <button onClick={() => decide(a.id, 'approve')} disabled={deciding === a.id || (!!a.changeReview && (!expanded[a.id] || !acknowledged[a.id]))}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1">
                          <CheckCircle size={12} /> Approve
                        </button>
                        <button onClick={() => decide(a.id, 'reject')} disabled={deciding === a.id}
                          className="px-3 py-1.5 bg-red-700 hover:bg-red-600 disabled:opacity-50 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1">
                          <XCircle size={12} /> Reject
                        </button>
                      </>
                    )}
                    {isAdmin && (
                      <button onClick={() => del(a.id)} className="p-1.5 text-gray-500 hover:text-red-400 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    )}
                    <button aria-label={`Review ${a.workflow} request ${a.id}`} aria-expanded={!!expanded[a.id]} onClick={() => toggle(a.id)} className="p-1.5 text-gray-400 hover:text-gray-200 transition-colors">
                      {expanded[a.id] ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  </div>
                </div>

                {expanded[a.id] && (
                  <div className="border-t border-border px-4 py-3 space-y-3">
                    {a.changeReview ? <ApprovalChangeReview review={a.changeReview} /> : <p className="text-sm text-amber-300">No retained comparison or site recovery plan is attached to this request. A live target diff and rollback readiness are not established.</p>}
                    {a.changeReview && isAdmin && a.status === 'pending' && <label className="flex gap-2 text-sm text-gray-200">
                      <input type="checkbox" checked={!!acknowledged[a.id]} onChange={e => setAcknowledged(v => ({ ...v, [a.id]: e.target.checked }))} />
                      I reviewed the comparison, baseline limitations and workflow-specific recovery plan for this exact request.
                    </label>}
                    {a.reviewAcknowledgedBy && <p className="text-xs text-gray-400">Review acknowledged by {a.reviewAcknowledgedBy} at {a.reviewAcknowledgedAt}</p>}
                    {a.configContent && !a.changeReview && (
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Config</p>
                        <pre className="text-xs font-mono text-gray-300 bg-gray-900/60 rounded-lg p-3 overflow-x-auto max-h-48 whitespace-pre-wrap">
                          {approvalConfig(a.workflow, a.configContent)}
                        </pre>
                      </div>
                    )}
                    {a.notes && (
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Notes</p>
                        <p className="text-sm text-gray-300">{a.notes}</p>
                      </div>
                    )}
                    {a.metadata && Object.keys(a.metadata).length > 0 && (
                      <div>
                        <p className="text-xs text-gray-500 mb-1">Approval Metadata</p>
                        <pre className="text-xs font-mono text-gray-300 bg-gray-900/60 rounded-lg p-3 overflow-x-auto max-h-40 whitespace-pre-wrap">
                          {JSON.stringify(a.metadata, null, 2)}
                        </pre>
                      </div>
                    )}
                    {isAdmin && a.status === 'pending' && (
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">Decision note (optional)</label>
                        <input value={decideNote[a.id] || ''} onChange={e => setDecideNote(n => ({...n, [a.id]: e.target.value}))}
                          placeholder="Reason for approval or rejection"
                          className="w-full bg-gray-800 border border-border rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-nutanix-blue" />
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Create request modal */}
        {showForm && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div role="dialog" aria-label="Request Approval" className="bg-gray-900 border border-border rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto space-y-4 p-6">
              <h2 className="text-lg font-bold text-gray-100">Request Approval</h2>
              {formError && <p role="alert" className="text-red-400 text-sm">{formError}</p>}

              <div className="space-y-3">
                <div>
                  <label htmlFor="approval-workflow" className="text-xs text-gray-400 block mb-1">Workflow</label>
                  <select id="approval-workflow" value={form.workflow} onChange={e => setForm(f => ({...f, workflow: e.target.value,
                    configFile: CATALOG_WORKFLOWS.find(w => w.id === e.target.value)?.configFile || '' }))}
                    className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-nutanix-blue">
                    {WORKFLOWS.map(w => <option key={w} value={w}>{w}</option>)}
                  </select>
                </div>
                <label className="block text-xs text-gray-400">Configuration filename
                  <input value={formIsZtf2 ? 'input.yml' : form.configFile} disabled={formIsZtf2} maxLength={300}
                    onChange={e => setForm(f => ({ ...f, configFile: e.target.value }))}
                    className="mt-1 w-full bg-surface border border-border rounded p-2 text-gray-100" />
                </label>
                <div>
                  <label htmlFor="approval-after" className="text-xs text-gray-400 block mb-1">After: proposed config (YAML / JSON)</label>
                  <textarea id="approval-after" value={form.configContent} onChange={e => setForm(f => ({...f, configContent: e.target.value}))}
                    rows={6} placeholder="Paste workflow YAML here"
                    className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-xs font-mono text-gray-100 focus:outline-none focus:border-nutanix-blue resize-none" />
                </div>
                <fieldset className="space-y-3 border border-border rounded-lg p-3">
                  <legend className="text-sm text-gray-200">Comparison evidence and recovery plan</legend>
                  <p className="text-xs text-amber-300">Use matching target and scope, and saved credential references, never passwords, tokens or secrets. YAML / JSON only, up to 32 KiB per configuration.</p>
                  <div>
                    <label htmlFor="approval-baseline-mode" className="block text-xs text-gray-400">Baseline source</label>
                    <select id="approval-baseline-mode" value={baselineMode} onChange={e => setBaselineMode(e.target.value as 'manual' | 'live_pe')}
                      className="mt-1 w-full bg-surface border border-border rounded p-2 text-gray-100">
                      <option value="manual">Operator-supplied baseline</option>
                      <option value="live_pe">{demo ? 'Collect current settings (simulated)' : 'Collect current Prism Element settings'}</option>
                    </select>
                  </div>
                  {baselineMode === 'live_pe' ? <div className="space-y-3">
                    {demo ? <>
                      <p className="text-xs text-amber-300">SIMULATED collection only. Load the fictional NTP example, collect its example settings, then preview the before-and-after diff. No cluster, credentials or certificate checks are used. No approval is saved or change executed.</p>
                      <button type="button" className="btn-secondary" onClick={() => {
                        setForm(f => ({ ...f, workflow: approvalBaselineExample.workflow, configFile: approvalBaselineExample.configFile,
                          configContent: approvalBaselineExample.configContent, rollbackPlan: approvalBaselineExample.rollbackPlan }))
                        setExpectedClusterUuid(approvalBaselineExample.expectedClusterUuid)
                        setCapture(null); setPreview(null); setCollectionMessage('')
                      }}>Load simulated NTP example</button>
                    </> : <p className="text-xs text-amber-300">Administrator-triggered read-only collection. Supports one config-cluster target with DNS, NTP and Pulse settings only. Other settings block collection. Verified HTTPS and the expected cluster UUID are required. No deployment or configuration writes are performed.</p>}
                    <label className="block text-xs text-gray-400">Expected cluster UUID
                      <input value={expectedClusterUuid} maxLength={36} onChange={e => setExpectedClusterUuid(e.target.value)}
                        className="mt-1 w-full bg-surface border border-border rounded p-2 text-gray-100" />
                    </label>
                    <button className="btn-secondary" type="button" disabled={collecting || form.workflow !== 'config-cluster' || !expectedClusterUuid || !form.configContent}
                      onClick={() => void collectBaseline()}>{collecting ? 'Collecting current settings...' : demo ? 'Collect current settings (simulated)' : 'Collect current settings'}</button>
                    {collectionMessage && <p role="status" className="text-sm text-amber-300">{collectionMessage}</p>}
                    {capture && <p className="text-xs text-gray-300">{capture.simulated ? 'SIMULATED target' : 'Collected from'} {capture.target}, {capture.clusterName} ({capture.clusterUuid}).<br />
                      Scope: {capture.settings.join(', ')}. Captured: {capture.capturedAt}. Expires: {capture.expiresAt}.</p>}
                  </div> : <>
                  <p className="text-xs text-gray-400">No live collection is performed in supplied-baseline mode.</p>
                  <label className="block text-xs text-gray-400">Before: operator-supplied baseline (optional)
                    <textarea value={form.baselineContent} onChange={e => setForm(f => ({ ...f, baselineContent: e.target.value }))} rows={5} maxLength={32768}
                      className="mt-1 w-full bg-surface border border-border rounded p-2 text-xs font-mono text-gray-100" />
                  </label>
                  <label className="block text-xs text-gray-400">Baseline source and target reference
                    <input value={form.baselineSource} onChange={e => setForm(f => ({ ...f, baselineSource: e.target.value }))} maxLength={300}
                      placeholder="Readback or change-record reference identifying the target and scope"
                      className="mt-1 w-full bg-surface border border-border rounded p-2 text-gray-100" />
                  </label>
                  <label className="block text-xs text-gray-400">Baseline captured at (local time)
                    <input type="datetime-local" value={form.baselineCapturedAt} onChange={e => setForm(f => ({ ...f, baselineCapturedAt: e.target.value }))}
                      className="mt-1 w-full bg-surface border border-border rounded p-2 text-gray-100" />
                  </label>
                  </>}
                  <label className="block text-xs text-gray-400">Site-specific rollback steps (required)
                    <textarea value={form.rollbackPlan} onChange={e => setForm(f => ({ ...f, rollbackPlan: e.target.value }))} rows={4} maxLength={6000}
                      placeholder="Owner, prerequisites, stop conditions, exact recovery steps or non-reversible actions, and verification criteria"
                      className="mt-1 w-full bg-surface border border-border rounded p-2 text-gray-100" />
                  </label>
                  <button type="button" className="btn-secondary" disabled={previewing} onClick={() => void previewReview()}>{previewing ? 'Preparing review...' : 'Preview comparison and rollback guidance'}</button>
                  {preview && <ApprovalChangeReview review={preview} />}
                </fieldset>
                {formIsZtf2 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-400 block mb-1">Plan ID</label>
                      <input value={form.planId} onChange={e => setForm(f => ({...f, planId: e.target.value}))}
                        className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-xs font-mono text-gray-100 focus:outline-none focus:border-nutanix-blue" />
                    </div>
                    <div>
                      <label className="text-xs text-gray-400 block mb-1">State Path</label>
                      <input value={form.statePath} onChange={e => setForm(f => ({...f, statePath: e.target.value}))}
                        className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-xs font-mono text-gray-100 focus:outline-none focus:border-nutanix-blue" />
                    </div>
                    <div>
                      <label className="text-xs text-gray-400 block mb-1">Input SHA-256</label>
                      <input value={form.inputSha256} onChange={e => setForm(f => ({...f, inputSha256: e.target.value}))}
                        className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-xs font-mono text-gray-100 focus:outline-none focus:border-nutanix-blue" />
                    </div>
                    <div>
                      <label className="text-xs text-gray-400 block mb-1">Global SHA-256</label>
                      <input value={form.globalSha256} onChange={e => setForm(f => ({...f, globalSha256: e.target.value}))}
                        className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-xs font-mono text-gray-100 focus:outline-none focus:border-nutanix-blue" />
                    </div>
                  </div>
                )}
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Notes for approver (optional)</label>
                  <input value={form.notes} onChange={e => setForm(f => ({...f, notes: e.target.value}))}
                    placeholder="Reason for this execution, change ticket, etc."
                    className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-nutanix-blue" />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={create} disabled={saving || demo}
                  className="flex-1 py-2 bg-nutanix-blue hover:bg-blue-600 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
                  {demo ? 'Submission disabled in demo' : saving ? 'Submitting...' : 'Submit Request'}
                </button>
                <button onClick={() => setShowForm(false)}
                  className="flex-1 py-2 bg-surface hover:bg-gray-700 text-gray-300 rounded-lg text-sm font-medium border border-border transition-colors">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
