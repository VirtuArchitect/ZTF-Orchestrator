import PeTlsOptions, { deploymentPeTls } from '../components/PeTlsOptions'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Building2, Plus, ShieldCheck, RefreshCw, History, Play, X, FileText } from 'lucide-react'
import Layout from '../components/Layout'
import { Link, useLocation } from '../router'
import { apiFetch } from '../utils/api'
import { useStore } from '../store'
import type { ExecutionJob, Pipeline } from '../types'
import { httpFailure, pollReadOnly } from '../utils/readOnlyPolling'
import RecoveryRunGuide, { recoveryPasswordSetupFields, recoveryPasswordSetupReady, type RecoveryPasswordSetupFields } from '../components/RecoveryRunGuide'
import { PASSWORD_SETUP_WORKFLOW } from '../utils/initialPasswordSetup'
import RecoveryProfileActions, { type ProfileAction, type ProfileLifecycle } from '../components/RecoveryProfileActions'

type Check = 'reviewed' | 'needs_review'
type DC = { id: string; name: string; foundationEndpoint: string; notes: string; prerequisites: Record<string, Check> }
type Step = { workflow: string; configFile: string; configContent: string; sha256: string }
type Revision = { revision: number; sha256: string; deploymentConfigFile: string; deploymentContent: string; clusterName: string; clusterVip: string; targets: string[]; steps: Step[]; pipelineName: string; approvedBy?: string; approvedAt?: string; observation?: { source: string; configFile: string } }
type Profile = { id: string; name: string; datacenterId: string; kind: string; deploymentConfigFile: string; pipelineId: string; revision: number; reviewed: boolean; drifted: boolean; lastRehearsal?: string; revisions?: Revision[]; updatedAt?: string; archivedAt?: string; archiveNotes?: string; lifecycleEvents?: { at: string; actor: string; action: string; notes: string }[]; lifecycle?: ProfileLifecycle }
type Run = { executor?: 'legacy'; canRetryRegistration?: boolean; reconciliation?: { registrationAbsent?: boolean }; id: string; profileId: string; profileName: string; datacenterId: string; mode: string; status: string; revision: number; clusterName: string; clusterVip: string; baselineSha256: string; foundationEndpoint: string; approvalId?: string; deploymentJobId?: string; currentJobId?: string; createdAt: string; updatedAt: string; snapshot?: Revision; bootstrapStepCount?: number; steps: { jobId: string; index: number; status: string }[]; healthEvidence?: { at: string; reference: string }; healthCollection?: { status: string; message: string; checks: {name: string; status: string}[] }; events?: { at: string; actor: string; message: string }[] }
type Overview = { datacenters: DC[]; profiles: Profile[]; runs: Run[] }
const checkLabels: Record<string, string> = { network: 'Provisioning network', images: 'Approved images', credentials: 'Recovery credentials', dnsNtp: 'DNS / NTP', backupAccess: 'Backup platform access' }
const emptyChecks = Object.fromEntries(Object.keys(checkLabels).map(k => [k, 'needs_review'])) as Record<string, Check>
const label = (v: string) => v.replace(/_/g, ' ')
const date = (v?: string) => v ? new Date(v).toLocaleString() : 'Not recorded'
function Badge({ value }: { value: string }) {
  const ok = ['reviewed', 'accepted', 'ready_for_configuration'].includes(value)
  return <span className={`inline-flex rounded border px-2 py-1 text-xs ${ok ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-500' : 'border-amber-500/30 bg-amber-500/10 text-amber-500'}`}>{label(value)}</span>
}
function Field({ title, children }: { title: string; children: ReactNode }) {
  return <label className="block space-y-1 text-sm text-gray-300"><span>{title}</span>{children}</label>
}
function Dialog({ title, children, close, wide = false }: { title: string; children: ReactNode; close: () => void; wide?: boolean }) {
  const titleId = useId()
  const panel = useRef<HTMLElement>(null)
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      const dialogs = document.querySelectorAll('[role="dialog"]')
      if (dialogs[dialogs.length - 1] !== panel.current) return
      if (e.key === 'Escape') { e.preventDefault(); closeRef.current() }
      else if (e.key === 'Tab' && !panel.current?.contains(document.activeElement)) { e.preventDefault(); panel.current?.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); previous?.focus() }
  }, [])
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><section ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={e => {
    if (e.key !== 'Tab') return
    const items = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]') || [])
    const first = items[0], last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && (document.activeElement === last || document.activeElement === panel.current)) { e.preventDefault(); first?.focus() }
  }} className={`flex max-h-[92vh] w-full flex-col ${wide ? 'max-w-7xl' : 'max-w-5xl'} overflow-hidden rounded-xl border border-border bg-gray-950 shadow-xl`}><div className="flex shrink-0 items-center justify-between gap-3 border-b border-border p-6"><h2 id={titleId} className="text-xl font-semibold text-gray-100">{title}</h2><button type="button" className="btn-secondary" onClick={close} aria-label="Close recovery dialog"><X size={16} /></button></div><div className="min-h-0 overflow-y-auto p-6" data-testid="recovery-dialog-content">{children}</div><div className="flex shrink-0 justify-end border-t border-border p-4"><button type="button" className="btn-secondary" onClick={close}>Close</button></div></section></div>
}

export default function DisasterRecovery() {
  const admin = useStore(s => s.user?.role === 'admin')
  const location = useLocation()
  const [tab, setTab] = useState('Recovery Overview')
  const [data, setData] = useState<Overview>({ datacenters: [], profiles: [], runs: [] })
  const [overviewLoaded, setOverviewLoaded] = useState(false)
  const [configs, setConfigs] = useState<{ name: string }[]>([])
  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [dcFilter, setDcFilter] = useState('')
  const [search, setSearch] = useState('')
  const [includeArchived, setIncludeArchived] = useState(false)
  const [closePreparedPhrase, setClosePreparedPhrase] = useState('')
  const [closePreparedNotes, setClosePreparedNotes] = useState('')
  const [profileAction, setProfileAction] = useState<{ profile: Profile; action: ProfileAction } | null>(null)
  const [actionConfirmation, setActionConfirmation] = useState(''), [actionNotes, setActionNotes] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [overviewPollError, setOverviewPollError] = useState('')
  const [runPollError, setRunPollError] = useState('')
  const [runReadAt, setRunReadAt] = useState('')
  const [dcForm, setDcForm] = useState<Partial<DC> | null>(null)
  const [profileForm, setProfileForm] = useState<{ id?: string; name: string; datacenterId: string; deploymentConfigFile: string; pipelineId: string; kind: string; observedConfigFile: string; expectedRevision?: number; expectedUpdatedAt?: string } | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [revisionIndex, setRevisionIndex] = useState(-1)
  const [run, setRun] = useState<Run | null>(null)
  const [recoveryJob, setRecoveryJob] = useState<ExecutionJob | null>(null)
  const [recoveryJobError, setRecoveryJobError] = useState('')
  const [recoverCluster, setRecoverCluster] = useState(false)
  const [guidedProfile, setGuidedProfile] = useState(false)
  const [recoveryDcId, setRecoveryDcId] = useState('')
  const [recoveryProfileId, setRecoveryProfileId] = useState('')
  const [notes, setNotes] = useState('')
  const [evidence, setEvidence] = useState('')
  const [identity, setIdentity] = useState('')
  const [targetPhrase, setTargetPhrase] = useState('')
  const [foundationPhrase, setFoundationPhrase] = useState('')
  const [scriptPhrase, setScriptPhrase] = useState('')
  const [healthTls, setHealthTls] = useState(deploymentPeTls)
  const [passwordSetupFields, setPasswordSetupFields] = useState<RecoveryPasswordSetupFields>({
    passwordSetupApprovalId: '', passwordSetupConfirmation: '',
  })
  const [approvalId, setApprovalId] = useState('')
  const [directJob, setDirectJob] = useState('')
  const [checked, setChecked] = useState(false)
  const [registrationAbsent, setRegistrationAbsent] = useState(false)
  const [resume, setResume] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [bootstrapApprovals, setBootstrapApprovals] = useState<Record<string, string>>({})
  const [bootstrapPhrase, setBootstrapPhrase] = useState('')
  const [bootstrapAcknowledged, setBootstrapAcknowledged] = useState(false)
  async function call<T>(path: string, body?: unknown, method = 'POST'): Promise<T> {
    const response = await apiFetch(path, body === undefined ? {} : { method, body: JSON.stringify(body) })
    let result
    try { result = await response.json() } catch {
      throw httpFailure(response, `Recovery request returned a non-JSON response (HTTP ${response.status}). Check Jobs / Queue and server logs; do not resubmit a deployment because of this message.`)
    }
    if (!response.ok) throw httpFailure(response, result.error || `Recovery request failed (HTTP ${response.status})`)
    return result as T
  }
  async function load() {
    try {
      setData(await call<Overview>('/api/recovery'))
      setOverviewLoaded(true)
      setOverviewPollError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load recovery records') }
  }
  useEffect(() => {
    void Promise.all([call<{ name: string }[]>('/api/configs'), call<Pipeline[]>('/api/pipelines')]).then(([c, p]) => { setConfigs(c); setPipelines(p) }).catch(() => {})
    return pollReadOnly(() => call<Overview>('/api/recovery'), value => { setData(value); setOverviewLoaded(true); setOverviewPollError('') }, message => setOverviewPollError(`${message} Displayed recovery records may be stale.`), 10_000)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setTab(location.pathname.endsWith('/rehearsals') ? 'Rehearsals' : location.pathname.endsWith('/runs') ? 'Recovery Runs' : 'Recovery Overview') }, [location.pathname])
  useEffect(() => {
    if (!run?.id) return
    return pollReadOnly(() => call<Run>(`/api/recovery/runs/${run.id}`), value => {
      setRun(value); setRunPollError(''); setRunReadAt(new Date().toISOString())
    }, message => setRunPollError(`${message} This run's displayed state is stale. Check its existing job before any retry.`), 10_000)
  }, [run?.id])
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('run')
    if (!id) return
    let active = true
    void call<Run>(`/api/recovery/runs/${encodeURIComponent(id)}`).then(value => { if (active) openRun(value) }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Recovery run unavailable') })
    return () => { active = false }
  }, [location.search])
  const recoveryJobId = run?.currentJobId || run?.deploymentJobId
  useEffect(() => {
    setRecoveryJob(null); setRecoveryJobError('')
    if (!run?.id || !recoveryJobId) return
    return pollReadOnly(async () => {
      const detail = await call<ExecutionJob>(`/api/jobs/${encodeURIComponent(recoveryJobId)}`)
      if (detail.id !== recoveryJobId) throw new Error('Execution log response was incomplete.')
      return detail
    },
      value => { setRecoveryJob(value); setRecoveryJobError('') },
      message => setRecoveryJobError(message), 10_000)
  }, [run?.id, recoveryJobId])

  async function act(action: () => Promise<void>) {
    setBusy(true); setError('')
    try { await action(); await load() } catch (e) { setError(e instanceof Error ? e.message : 'Recovery operation failed') } finally { setBusy(false) }
  }
  function openRun(value: Run) {
    setRunPollError(''); setRunReadAt(new Date().toISOString())
    setBootstrapApprovals({}); setBootstrapPhrase(''); setBootstrapAcknowledged(false)
    setPasswordSetupFields({ passwordSetupApprovalId: '', passwordSetupConfirmation: '' })
    setRecoverCluster(false); setRun(value); setProfile(null); setNotes(''); setEvidence(''); setIdentity(''); setTargetPhrase(''); setFoundationPhrase(''); setScriptPhrase(''); setApprovalId(value.approvalId || ''); setDirectJob(''); setChecked(false); setResume(false); setRegistrationAbsent(false); setStepIndex(value.steps.length)
  }
  function download(content: string, filename: string) {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/yaml' }))
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url)
  }
  const selectedDc = data.datacenters.find(x => x.id === dcFilter) || data.datacenters[0]
  const activeProfiles = data.profiles.filter(p => !p.archivedAt)
  const visibleProfiles = data.profiles.filter(x => (includeArchived || !x.archivedAt) && (!dcFilter || x.datacenterId === dcFilter) && x.name.toLowerCase().includes(search.toLowerCase()))
  const visibleRuns = data.runs.filter(x => (!dcFilter || x.datacenterId === dcFilter) && (tab !== 'Rehearsals' || x.mode === 'rehearsal'))
  const revision = profile?.revisions?.[revisionIndex < 0 ? (profile.revisions.length - 1) : revisionIndex]
  const bootstrapScripts = [...new Set(run?.snapshot?.steps.slice(run.steps.length, run.bootstrapStepCount || 0).filter(s => s.workflow !== 'config-cluster' && s.workflow !== PASSWORD_SETUP_WORKFLOW).map(s => s.workflow) || [])]
  const bootstrapPending = Boolean(run && (run.bootstrapStepCount || 0) > run.steps.length)
  const guidedRun = run?.snapshot ? { ...run, snapshot: run.snapshot } : null
  const selectedConfigurationIndex = run?.snapshot ? Math.min(stepIndex, run.snapshot.steps.length - 1) : stepIndex
  const configurationScripts = [...new Set(run?.snapshot?.steps.slice(run.steps.length)
    .filter(s => s.workflow !== 'config-cluster' && s.workflow !== PASSWORD_SETUP_WORKFLOW).map(s => s.workflow) || [])]
  const passwordSetupReady = Boolean(guidedRun && recoveryPasswordSetupReady(guidedRun, selectedConfigurationIndex, passwordSetupFields))
  const configSelect = (value: string, change: (v: string) => void, optional = false) => <select className="input w-full" required={!optional} value={value} onChange={e => change(e.target.value)}><option value="">{optional ? 'None - no observation imported' : 'Select saved YAML'}</option>{configs.filter(c => /\.ya?ml$/.test(c.name)).map(c => <option key={c.name}>{c.name}</option>)}</select>
  const runPost = async (suffix: string, body: unknown) => setRun(await call<Run>(`/api/recovery/runs/${run!.id}/${suffix}`, body))
  const submitDc = (e: FormEvent) => { e.preventDefault(); void act(async () => { await call(`/api/recovery/datacenters${dcForm?.id ? `/${dcForm.id}` : ''}`, dcForm, dcForm?.id ? 'PUT' : 'POST'); setDcForm(null) }) }
  const submitProfile = (e: FormEvent) => { e.preventDefault(); void act(async () => { await call(`/api/recovery/profiles${profileForm?.id ? `/${profileForm.id}` : ''}`, profileForm, profileForm?.id ? 'PUT' : 'POST'); setProfileForm(null); setProfile(null) }) }
  const editProfile = (summary: Profile) => void act(async () => {
    const current = await call<Profile>(`/api/recovery/profiles/${summary.id}`)
    if (!current.lifecycle?.canEdit) throw new Error(current.lifecycle?.editReason || 'Reload profile permissions before editing.')
    setProfile(null)
    setProfileForm({ id: current.id, name: current.name, datacenterId: current.datacenterId, deploymentConfigFile: current.deploymentConfigFile, pipelineId: current.pipelineId, kind: current.kind, observedConfigFile: '', expectedRevision: current.revisions?.length || current.revision, expectedUpdatedAt: current.updatedAt || '' })
  })
  const reviewProfileAction = (summary: Profile, action: ProfileAction) => void act(async () => {
    const current = await call<Profile>(`/api/recovery/profiles/${summary.id}`)
    const allowed = action === 'delete' ? current.lifecycle?.canDelete : action === 'archive' ? current.lifecycle?.canArchive : current.lifecycle?.canRestore
    if (!allowed) throw new Error(current.lifecycle?.[`${action}Reason`] || 'Reload and review the profile before changing it.')
    setProfile(null); setProfileAction({ profile: current, action }); setActionConfirmation(''); setActionNotes('')
  })
  const submitProfileAction = (e: FormEvent) => {
    e.preventDefault()
    if (!profileAction) return
    const { profile: current, action } = profileAction
    void act(async () => {
      await call(`/api/recovery/profiles/${current.id}${action === 'delete' ? '' : '/' + action}`, {
        expectedRevision: current.revisions?.length || current.revision, expectedUpdatedAt: current.updatedAt || '', confirmation: actionConfirmation, notes: actionNotes,
      }, action === 'delete' ? 'DELETE' : 'POST')
      setProfileAction(null)
    })
  }

  function openDatacenterForm(dc?: DC) {
    setError('')
    setDcForm(dc ? { ...dc, prerequisites: { ...dc.prerequisites } } : {
      name: '', foundationEndpoint: '', notes: '', prerequisites: { ...emptyChecks },
    })
  }

  function openNewProfile() {
    setError('')
    setProfileForm({
      name: '', datacenterId: selectedDc?.id || '', deploymentConfigFile: '',
      pipelineId: '', kind: 'existing', observedConfigFile: '',
    })
  }

  const selectedRecoveryProfile = activeProfiles.find(item => item.id === recoveryProfileId)
  const resumableRuns = data.runs.filter(item => item.profileId === recoveryProfileId
    && !['accepted', 'closed_reconciled'].includes(item.status))

  function chooseRecovery(profileId = '') {
    void act(async () => {
      const fresh = await call<Overview>('/api/recovery')
      setData(fresh); setOverviewLoaded(true); setOverviewPollError('')
      const selected = fresh.profiles.find(item => item.id === profileId && !item.archivedAt)
      setRecoveryDcId(selected?.datacenterId || dcFilter)
      setRecoveryProfileId(selected?.id || '')
      setRecoverCluster(true)
    })
  }

  function reviewRecoveryTargets() {
    if (!selectedRecoveryProfile) return
    void act(async () => {
      const current = await call<Profile>(`/api/recovery/profiles/${selectedRecoveryProfile.id}`)
      setProfile(current); setRevisionIndex(-1); setNotes('')
      setGuidedProfile(true); setRecoverCluster(false)
    })
  }

  async function prepareRun(mode: string) {
    if (!profile || !revision) return
    // Re-read existing runs before preparing through the guided entry point.
    if (guidedProfile) {
      const fresh = await call<Overview>('/api/recovery')
      setData(fresh)
      if (fresh.runs.some(item => item.profileId === profile.id && !['accepted', 'closed_reconciled'].includes(item.status))) {
        setRecoveryDcId(profile.datacenterId); setRecoveryProfileId(profile.id)
        setProfile(null); setRecoverCluster(true)
        return
      }
    }
    openRun(await call<Run>('/api/recovery/runs', { profileId: profile.id, sha256: revision.sha256, mode, healthTlsPolicy: healthTls }))
  }

  const profileTab = ['Recovery Overview', 'Cluster Profiles', 'Datacenters'].includes(tab)
  const showSetup = profileTab && overviewLoaded && !overviewPollError && !activeProfiles.length

  return <Layout title="Disaster Recovery" subtitle="Prepare and rehearse cluster rebuilds by datacenter" actions={<div className="flex flex-wrap gap-2"><button className="btn-secondary" onClick={() => void load()} aria-label="Refresh recovery records"><RefreshCw size={16} /></button>{admin && <>{(!showSetup || selectedDc) && <button className="btn-secondary" onClick={() => openDatacenterForm()}><Building2 size={16} /> Add Datacenter</button>}<button className="btn-secondary" disabled={!data.datacenters.length} onClick={openNewProfile}><Plus size={16} /> Create Recovery Profile</button><button className="btn-primary" disabled={busy || !overviewLoaded} onClick={() => chooseRecovery()}>Recover Cluster</button></>}</div>}>
    {overviewPollError && <p role="status" className="mb-4 text-sm text-amber-400">{overviewPollError}</p>}
    {error && !profileForm && <div role="alert" className="fixed left-1/2 top-20 z-[70] w-[min(90vw,700px)] -translate-x-1/2 rounded-lg border border-red-500 bg-gray-950 p-4 text-sm text-red-500 shadow-xl">{error}<button className="ml-3 underline" onClick={() => setError('')}>Dismiss</button></div>}
    <div className="mb-5 rounded-lg border border-nutanix-blue/30 bg-nutanix-blue/5 p-3 text-sm text-gray-300">Rebuild approved infrastructure through existing workflows. VM restoration is a separate handoff to your backup platform. Rehearsals also execute real changes.</div>
    <div className="mb-5 flex flex-wrap gap-2 border-b border-border pb-3">{['Recovery Overview', 'Datacenters', 'Cluster Profiles', 'Recovery Runs', 'Rehearsals'].map(t => <button key={t} className={tab === t ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab(t)}>{t}</button>)}</div>
    <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">{[['Datacenters', data.datacenters.length], ['Recovery Profiles', activeProfiles.length], ['Rehearsed Profiles', `${new Set(data.runs.filter(r => r.mode === 'rehearsal' && r.status === 'accepted' && activeProfiles.some(p => p.id === r.profileId)).map(r => r.profileId)).size} / ${activeProfiles.length}`], ['Profiles Needing Review', activeProfiles.filter(p => !p.reviewed || p.drifted).length]].map(([title, value]) => <div className="card" key={title}><p className="text-sm text-gray-400">{title}</p><p className="mt-2 text-2xl font-semibold text-gray-100">{value}</p></div>)}</div>
    {showSetup && (
      <section className="card mb-5 space-y-4" aria-labelledby="recovery-setup-heading">
        <h2 id="recovery-setup-heading" className="text-lg font-semibold text-gray-100">Set up infrastructure recovery</h2>
        {!admin && <p className="text-sm text-gray-400">An administrator can add datacenters, record prerequisite reviews, and save recovery profiles.</p>}
        <ol className="list-decimal space-y-4 pl-6 text-sm text-gray-300">
          <li>
            <h3 className="font-semibold text-gray-100">Add a datacenter</h3>
            <p>{selectedDc ? `Datacenter selected: ${selectedDc.name}` : 'Record its Foundation VM endpoint and recovery runbook notes.'}</p>
            {admin && !selectedDc && <button className="btn-primary mt-2" onClick={() => openDatacenterForm()}>Add Datacenter</button>}
          </li>
          <li>
            <h3 className="font-semibold text-gray-100">Review recovery prerequisites</h3>
            <p>Check the provisioning network, approved images, recovery credentials, DNS/NTP, and backup platform access. Record your review in the datacenter.</p>
            {admin && selectedDc && <button className="btn-secondary mt-2" onClick={() => openDatacenterForm(selectedDc)}>Review prerequisites for {selectedDc.name}</button>}
          </li>
          <li>
            <h3 className="font-semibold text-gray-100">Link the deployment YAML and pipeline</h3>
            <p>Save the Foundation VM deployment YAML in <Link className="text-nutanix-blue underline" to="/configs">Config Files</Link> and prepare the post-configuration pipeline in <Link className="text-nutanix-blue underline" to="/pipelines">Pipelines</Link>. Select both in the recovery profile and save it as a draft. Saving a draft does not start a rebuild.</p>
            {admin && selectedDc && <button className="btn-secondary mt-2" onClick={openNewProfile}>Link YAML and pipeline</button>}
          </li>
        </ol>
      </section>
    )}
    {selectedDc && ['Recovery Overview', 'Datacenters'].includes(tab) && <div className="mb-5 grid gap-4 xl:grid-cols-4"><section className="card xl:col-span-3"><h2 className="mb-4 flex gap-2 text-lg font-semibold text-gray-100"><Building2 size={20} /> Datacenters</h2><div className="grid gap-3 md:grid-cols-3">{data.datacenters.map(dc => <article key={dc.id} className="rounded-lg border border-border p-4"><h3 className="font-semibold text-gray-100">{dc.name}</h3><p className="my-2 text-sm text-gray-400">{activeProfiles.filter(p => p.datacenterId === dc.id).length} cluster profiles</p><p className="break-all text-xs text-gray-400">Foundation: {dc.foundationEndpoint}</p><p className="my-3 text-xs text-gray-400">{Object.values(dc.prerequisites).filter(v => v === 'reviewed').length} / 5 prerequisites reviewed</p><div className="flex flex-wrap gap-2"><button className="btn-secondary text-xs" onClick={() => { setDcFilter(dc.id); setTab('Cluster Profiles') }}>View Clusters</button>{admin && <button className="btn-secondary text-xs" onClick={() => openDatacenterForm(dc)}>Edit</button>}</div></article>)}</div></section><section className="card"><h2 className="mb-3 font-semibold text-gray-100">Recovery prerequisites</h2><p className="mb-3 text-xs text-gray-400">{selectedDc?.name || 'Select a datacenter'} - operator reviews, not live connectivity results.</p>{Object.entries(checkLabels).map(([key, text]) => <div className="flex items-center justify-between gap-2 border-t border-border py-2 text-xs text-gray-300" key={key}><span>{text}</span><Badge value={selectedDc?.prerequisites[key] || 'needs_review'} /></div>)}</section></div>}
    <div className="mb-4 flex flex-wrap gap-3"><select aria-label="Filter datacenter" className="input" value={dcFilter} onChange={e => setDcFilter(e.target.value)}><option value="">All datacenters</option>{data.datacenters.map(dc => <option key={dc.id} value={dc.id}>{dc.name}</option>)}</select><input aria-label="Search recovery profiles" className="input" placeholder="Search profiles..." value={search} onChange={e => setSearch(e.target.value)} /></div>
    {profileTab && (!showSetup || data.profiles.length > 0) && <section className="card overflow-x-auto"><h2 className="mb-4 text-lg font-semibold text-gray-100">Cluster Recovery Profiles</h2><label className="mb-4 flex items-center gap-2 text-sm text-gray-400"><input type="checkbox" checked={includeArchived} onChange={e => setIncludeArchived(e.target.checked)} /> Include archived profiles ({data.profiles.length - activeProfiles.length})</label><p className="mb-4 text-xs text-gray-400">Edits capture a new draft revision. Archive preserves revisions and run history. Deletion is limited to unused, unlinked profiles.</p><table className="w-full text-left text-sm"><thead className="text-xs text-gray-400"><tr>{['Cluster / Profile', 'Approved Baseline', 'Post-configuration', 'Last Rehearsal', 'Review Status', 'Actions'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{visibleProfiles.map(p => <tr className="border-t border-border" key={p.id}><td className="p-3 text-gray-100">{p.name}<div className="text-xs text-gray-400">{p.kind} cluster · Foundation VM</div></td><td className="p-3 text-gray-300">Revision {p.revision}</td><td className="p-3 text-gray-300">{pipelines.find(x => x.id === p.pipelineId)?.name || 'Saved pipeline'}</td><td className="p-3 text-gray-400">{date(p.lastRehearsal)}</td><td className="p-3"><Badge value={p.archivedAt ? 'archived' : p.drifted ? 'baseline_changed' : p.reviewed ? 'reviewed' : 'draft'} /></td><td className="p-3">{admin && !p.archivedAt && <button className="btn-primary mb-2" disabled={busy} onClick={() => chooseRecovery(p.id)}>{data.runs.some(item => item.profileId === p.id && !['accepted', 'closed_reconciled'].includes(item.status)) ? 'Resume Recovery' : 'Recover Cluster'}</button>}<RecoveryProfileActions profile={p} admin={admin} busy={busy} review={() => void act(async () => { setGuidedProfile(false); setProfile(await call<Profile>(`/api/recovery/profiles/${p.id}`)); setRevisionIndex(-1); setNotes('') })} edit={() => editProfile(p)} action={action => reviewProfileAction(p, action)} openRun={id => void act(async () => openRun(await call<Run>(`/api/recovery/runs/${encodeURIComponent(id)}`)))} /></td></tr>)}</tbody></table>{!visibleProfiles.length && <p className="p-4 text-sm text-gray-400">{!overviewLoaded ? overviewPollError ? 'Recovery profiles unavailable.' : 'Loading recovery profiles…' : 'No recovery profiles match the current filters.'}</p>}</section>}
    {['Recovery Runs', 'Rehearsals'].includes(tab) && <section className="card"><h2 className="mb-4 text-lg font-semibold text-gray-100">{tab}</h2>{!visibleRuns.length && <p className="text-sm text-gray-400">No recorded runs. Prepare one from a reviewed cluster recovery profile.</p>}{visibleRuns.map(r => <button key={r.id} className="mb-3 flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4 text-left" onClick={() => void act(async () => openRun(await call<Run>(`/api/recovery/runs/${r.id}`)))}><div><div className="font-semibold text-gray-100">{r.profileName} · {r.mode}</div><div className="text-xs text-gray-400">Revision {r.revision} · {date(r.updatedAt)} · {r.steps.length} configuration steps completed</div></div><Badge value={r.status} /></button>)}</section>}
    <div className="card mt-5"><h2 className="mb-2 flex gap-2 font-semibold text-gray-100"><ShieldCheck size={18} /> Governed recovery sequence</h2><p className="text-sm text-gray-400">Prerequisites → Review exact targets → Approve re-foundation → Deploy → Approved initial-access bootstrap → Verify PE health → Remaining configuration → Verify and accept → Restore handoff</p><p className="mt-3 text-sm text-amber-500">Re-foundation overwrites selected nodes. Missing health evidence, changed baselines and uncertain operations must be resolved before continuing.</p></div>

    {recoverCluster && <Dialog title="Recover Cluster" close={() => setRecoverCluster(false)}>
      <div className="space-y-4">
        <p className="text-sm text-gray-300">Select a recovery profile to resume an existing run or review the targets for a new recovery.</p>
        <Field title="Recovery datacenter"><select className="input w-full" value={recoveryDcId} onChange={e => { setRecoveryDcId(e.target.value); setRecoveryProfileId('') }}>
          <option value="">All datacenters</option>{data.datacenters.map(dc => <option key={dc.id} value={dc.id}>{dc.name}</option>)}
        </select></Field>
        <Field title="Cluster recovery profile"><select className="input w-full" value={recoveryProfileId} onChange={e => setRecoveryProfileId(e.target.value)}>
          <option value="">Select a cluster</option>{activeProfiles.filter(item => !recoveryDcId || item.datacenterId === recoveryDcId).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></Field>
        {!activeProfiles.length && <div className="space-y-2">
          <p className="text-sm text-amber-500">Add a datacenter, review its prerequisites and create a recovery profile with a deployment YAML and post-configuration pipeline.</p>
          <button className="btn-secondary" disabled={busy} onClick={() => {
            setRecoverCluster(false)
            if (data.datacenters.length) openNewProfile()
            else openDatacenterForm()
          }}>{data.datacenters.length ? 'Create Recovery Profile' : 'Add Datacenter'}</button>
        </div>}
        {selectedRecoveryProfile && <>
          <h3 className="font-semibold text-gray-100">Existing recovery runs</h3>
          {resumableRuns.length ? <>
            <p className="text-sm text-gray-300">Choose the existing run to continue from its recorded state and completed steps.</p>
            {resumableRuns.map(item => <div key={item.id} className="space-y-2 rounded border border-border p-3">
              <p className="text-sm">{item.mode} · Revision {item.revision} · {label(item.status)}</p>
              <p className="text-xs text-gray-400">{item.steps.length} pipeline steps completed · {date(item.updatedAt)} · {item.id}</p>
              <button className="btn-primary" disabled={busy} onClick={() => void act(async () => {
                const current = await call<Run>(`/api/recovery/runs/${encodeURIComponent(item.id)}`)
                setRecoverCluster(false); openRun(current)
              })}>Resume Recovery</button>
            </div>)}
          </> : <>
            <p className="text-sm text-gray-400">No open recovery run is recorded for this profile.</p>
            <button className="btn-primary" disabled={busy} onClick={reviewRecoveryTargets}>Review targets and readiness</button>
          </>}
        </>}
      </div>
    </Dialog>}

    {profileAction && <Dialog title={`${profileAction.action === 'delete' ? 'Delete Unused' : profileAction.action === 'archive' ? 'Archive' : 'Restore'} Recovery Profile`} close={() => setProfileAction(null)}><form className="space-y-4" onSubmit={submitProfileAction}>
      <p className="font-semibold text-gray-100">{profileAction.profile.name}</p>
      <p className="text-sm text-gray-400">{profileAction.action === 'delete' ? 'Permanently remove this unused profile and its revisions. Saved YAML files, pipelines, credentials and datacenters are retained. Deletion requires zero recovery runs and zero managed-cluster links.' : profileAction.action === 'archive' ? 'Hide this profile from the default lists and prevent new recovery/rehearsal preparation. Revisions and existing run history are retained. You can restore the profile later.' : 'Return this profile to the active lists. Existing baseline reviews and drift checks still apply.'}</p>
      <p className="text-xs text-gray-400">{profileAction.profile.lifecycle?.runCount} recorded runs · {profileAction.profile.lifecycle?.linkedClusterCount ?? 'Unknown'} managed-cluster links. Server-side checks are repeated on submission.</p>
      <Field title={`Confirmation: ${profileAction.action.toUpperCase()} ${profileAction.profile.name}`}><input required className="input w-full" value={actionConfirmation} onChange={e => setActionConfirmation(e.target.value)} /></Field>
      <Field title="Profile action notes (no secrets)"><textarea required maxLength={2000} className="input w-full" value={actionNotes} onChange={e => setActionNotes(e.target.value)} /></Field>
      {error && <p role="alert" className="text-sm text-amber-400">{error}</p>}
      <button className="btn-primary" disabled={busy || !actionNotes.trim() || actionConfirmation !== `${profileAction.action.toUpperCase()} ${profileAction.profile.name}`} type="submit">Confirm {profileAction.action}</button>
    </form></Dialog>}

    {dcForm && <Dialog title={dcForm.id ? 'Edit Datacenter' : 'Add Datacenter'} close={() => setDcForm(null)}><form onSubmit={submitDc} className="space-y-4"><Field title="Datacenter name"><input autoFocus required maxLength={100} className="input w-full" value={dcForm.name || ''} onChange={e => setDcForm({ ...dcForm, name: e.target.value })} /></Field><Field title="Foundation VM endpoint"><input required className="input w-full" placeholder="http://foundation.example.com:8000" value={dcForm.foundationEndpoint || ''} onChange={e => setDcForm({ ...dcForm, foundationEndpoint: e.target.value })} /></Field><Field title="Recovery dependencies and runbook notes"><textarea required maxLength={2000} className="input min-h-24 w-full" value={dcForm.notes || ''} onChange={e => setDcForm({ ...dcForm, notes: e.target.value })} /></Field><div className="grid gap-3 md:grid-cols-2">{Object.entries(checkLabels).map(([key, name]) => <Field title={name} key={key}><select className="input w-full" value={dcForm.prerequisites?.[key]} onChange={e => setDcForm({ ...dcForm, prerequisites: { ...dcForm.prerequisites, [key]: e.target.value as Check } })}><option value="needs_review">Needs review</option><option value="reviewed">Reviewed by operator</option></select></Field>)}</div><p className="text-xs text-gray-400">Review clean management access, image availability, credential recovery, DNS/NTP and backup-platform dependencies. Statuses are declarations, not automatic tests.</p><button disabled={busy} className="btn-primary" type="submit">Save Datacenter</button></form></Dialog>}
    {profileForm && <Dialog title={profileForm.id ? 'Edit Recovery Profile - New Revision' : 'Create Recovery Profile'} close={() => { setError(''); setProfileForm(null) }}><form className="space-y-4" onSubmit={submitProfile}><Field title="Profile name"><input autoFocus required className="input w-full" maxLength={100} value={profileForm.name} onChange={e => setProfileForm({ ...profileForm, name: e.target.value })} /></Field><div className="grid gap-4 md:grid-cols-2"><Field title="Datacenter"><select required className="input w-full" value={profileForm.datacenterId} onChange={e => setProfileForm({ ...profileForm, datacenterId: e.target.value })}>{data.datacenters.map(dc => <option key={dc.id} value={dc.id}>{dc.name}</option>)}</select></Field><Field title="Cluster origin"><select className="input w-full" value={profileForm.kind} onChange={e => setProfileForm({ ...profileForm, kind: e.target.value })}><option value="existing">Existing cluster to rebuild</option><option value="new">New cluster</option></select></Field></div><Field title="Foundation VM deployment YAML">{configSelect(profileForm.deploymentConfigFile, v => setProfileForm({ ...profileForm, deploymentConfigFile: v }))}</Field><Field title="Post-configuration pipeline"><select required className="input w-full" value={profileForm.pipelineId} onChange={e => setProfileForm({ ...profileForm, pipelineId: e.target.value })}><option value="">Select saved pipeline</option>{pipelines.map(p => <option key={p.id} value={p.id}>{p.name} ({p.steps.length} steps)</option>)}</select></Field><Field title="Optional observed configuration import">{configSelect(profileForm.observedConfigFile, v => setProfileForm({ ...profileForm, observedConfigFile: v }), true)}</Field><p className="text-sm text-gray-400">Save/import known files in <Link className="text-nutanix-blue" to="/configs">Config Files</Link> and prepare the pipeline first. This captures immutable reference-only snapshots; it does not discover hardware, collect live PE settings or execute anything. Imported observations are separate from the approved recovery intent.</p>{error && <p role="alert" className="text-sm text-red-500">{error}</p>}<button disabled={busy} className="btn-primary" type="submit">Save Draft Revision</button></form></Dialog>}

    {profile && revision && <Dialog title={`${guidedProfile ? 'Recover Cluster · Review targets' : 'Review Profile'} - ${profile.name}`} close={() => setProfile(null)}><div className="space-y-4">{guidedProfile && <section aria-label="Recovery readiness" className="space-y-3 rounded border border-border p-4">
      <h3 className="font-semibold">Review recovery readiness and exact targets</h3>
      <p className="text-sm">Datacenter: {data.datacenters.find(item => item.id === profile.datacenterId)?.name}. Review the prerequisite declarations, Foundation snapshot and pipeline below.</p>
      <ul className="text-sm">{Object.entries(checkLabels).map(([key, title]) => <li key={key}>{title} · {label(data.datacenters.find(item => item.id === profile.datacenterId)?.prerequisites[key] || 'needs_review')}</li>)}</ul>
      <button className="btn-secondary" onClick={() => openDatacenterForm(data.datacenters.find(item => item.id === profile.datacenterId))}>Review datacenter prerequisites</button>
      <p className="text-sm">Preparing a recovery captures the reviewed snapshot. Deployment requires its own approved request and target confirmations in the next stage.</p>
    </section>}{profile.archivedAt && <p className="text-sm text-amber-400">Archived {date(profile.archivedAt)}: {profile.archiveNotes}</p>}{Boolean(profile.lifecycleEvents?.length) && <details className="rounded border border-border p-3"><summary className="cursor-pointer text-sm text-gray-300">Profile management history</summary>{profile.lifecycleEvents!.map((event, index) => <p key={index} className="mt-2 whitespace-pre-wrap text-xs text-gray-400">{date(event.at)} · {event.actor} · {event.action}: {event.notes}</p>)}</details>}<select aria-label="Profile revision" className="input" value={revisionIndex < 0 ? profile.revisions!.length - 1 : revisionIndex} onChange={e => setRevisionIndex(Number(e.target.value))}>{profile.revisions!.map((r, i) => <option key={r.revision} value={i}>Revision {r.revision}{r.approvedBy ? ' · Reviewed' : ' · Draft'}</option>)}</select><p className="text-sm text-gray-300">{revision.clusterName} · {revision.clusterVip} · {revision.targets.length} physical nodes · {revision.steps.length} configuration steps</p><p className="break-all font-mono text-xs text-gray-400">Baseline SHA256: {revision.sha256}</p><p className="text-sm text-gray-300">Exact serials: {revision.targets.join(', ')}</p>{revision.observation && <p className="text-xs text-gray-400">Separate observed import: {revision.observation.configFile}. Operator supplied; not live discovery.</p>}<Field title="Deployment snapshot - review exact physical targets"><textarea className="input h-52 w-full font-mono text-xs" readOnly value={revision.deploymentContent} /></Field><h3 className="font-semibold text-gray-100">Post-configuration snapshot</h3>{revision.steps.map((s, i) => <details className="rounded border border-border p-3" key={i}><summary className="cursor-pointer text-sm text-gray-300">{i+1}. {s.workflow} · {s.configFile}</summary><pre className="mt-2 overflow-auto whitespace-pre-wrap text-xs text-gray-400">{s.configContent}</pre></details>)}{admin && <><Field title="Baseline review notes"><textarea className="input w-full" maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Confirm the intended clean recovery baseline and resolve imported gaps." /></Field><div className="flex flex-wrap gap-3"><button disabled={busy || Boolean(profile.archivedAt) || revision.revision !== profile.revisions!.length || !notes.trim()} className="btn-secondary" onClick={() => void act(async () => { await call(`/api/recovery/profiles/${profile.id}/approve`, { sha256: revision.sha256, notes }); setProfile(await call<Profile>(`/api/recovery/profiles/${profile.id}`)) })}>Mark Baseline Reviewed</button><PeTlsOptions value={healthTls} onChange={setHealthTls} disabled={busy} />{(guidedProfile ? ['recovery'] : ['recovery', 'rehearsal']).map(mode => <button key={mode} disabled={busy || Boolean(profile.archivedAt) || !revision.approvedBy || revision.revision !== profile.revisions!.length} className="btn-primary" onClick={() => void act(async () => { await prepareRun(mode) })}>Prepare {mode === 'rehearsal' ? 'Rehearsal' : 'Recovery'}</button>)}<button className="btn-secondary" disabled={busy || !profile.lifecycle?.canEdit} onClick={() => editProfile(profile)}>Capture New Revision</button></div><p className="text-xs text-gray-400">Reviewing a baseline is not permission to image hardware. A prepared run still requires a separate approved destructive deployment request.</p></>}</div></Dialog>}

    {run?.snapshot && <Dialog wide title={`${run.mode === 'rehearsal' ? 'Rehearsal' : 'Recovery'} - ${run.clusterName}`} close={() => setRun(null)}><div className="space-y-4"><RecoveryRunGuide run={{ ...run, snapshot: run.snapshot }} admin={admin} job={recoveryJob} jobError={recoveryJobError} readError={runPollError} selectedStepIndex={selectedConfigurationIndex} onPasswordSetupChange={setPasswordSetupFields} /><p className="text-xs text-gray-400">Last successful run refresh: {date(runReadAt)}</p>{runPollError && <p role="status" className="text-sm text-amber-400">{runPollError}</p>}<div className="flex flex-wrap items-center justify-between gap-3"><Badge value={run.status} /><span className="text-xs text-gray-400">Revision {run.revision} · {run.id}</span></div><p className="text-sm text-gray-300">{run.clusterVip} · Foundation {run.foundationEndpoint} · {run.snapshot.targets.length} physical nodes</p><p className="text-sm text-amber-500">Both recovery and rehearsal can overwrite the listed nodes. VM restore remains external.</p><details className="rounded border border-border p-3"><summary className="cursor-pointer text-sm text-gray-300">Exact deployment snapshot and targets</summary><p className="my-2 text-xs text-gray-400">{run.snapshot.targets.join(', ')} · SHA256 {run.baselineSha256}</p><pre className="overflow-auto whitespace-pre-wrap text-xs text-gray-400">{run.snapshot.deploymentContent}</pre><button className="btn-secondary mt-2" onClick={() => download(run.snapshot!.deploymentContent, `dr-${run.id}-deploy.yml`)}>Download Deployment YAML</button></details>{run.deploymentJobId && <p id="recovery-jobs" tabIndex={-1} className="text-sm text-gray-300">Deployment job: {run.deploymentJobId} · <Link to="/jobs" className="text-nutanix-blue">Open Jobs / Queue and logs</Link></p>}{run.currentJobId && <p className="text-sm text-gray-300">Current configuration job: {run.currentJobId}</p>}
      {admin && run.status === 'prepared' && <><button id="recovery-approval" disabled={busy} className="btn-secondary" onClick={() => void act(async () => { const a = await call<{ id: string }>(`/api/recovery/runs/${run.id}/approval`, {}); setApprovalId(a.id); setRun(await call<Run>(`/api/recovery/runs/${run.id}`)) })}>Request Deployment Approval</button><p className="text-sm text-gray-400">A different administrator reviews the exact YAML in <Link to="/approvals" className="text-nutanix-blue">Approvals</Link>. Approval is required here even if general workflow policy is disabled.</p><Field title="Approved request ID"><input className="input w-full" value={approvalId} onChange={e => setApprovalId(e.target.value)} /></Field><Field title={`Target confirmation: REFOUNDATION ${run.clusterName}`}><input className="input w-full" value={targetPhrase} onChange={e => setTargetPhrase(e.target.value)} /></Field><Field title="Foundation confirmation: DEPLOY FOUNDATION VM"><input className="input w-full" value={foundationPhrase} onChange={e => setFoundationPhrase(e.target.value)} /></Field><label className="flex gap-2 text-sm text-gray-300"><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} /> I reviewed the exact serials and acknowledge destructive imaging.</label><button className="btn-primary" disabled={busy || !checked || targetPhrase !== `REFOUNDATION ${run.clusterName}` || foundationPhrase !== 'DEPLOY FOUNDATION VM' || !approvalId} onClick={() => void act(async () => { await runPost('deploy', { approvalId, targetConfirmation: targetPhrase, destructiveConfirmation: foundationPhrase, riskAcknowledged: checked }); setChecked(false) })}><Play size={16} /> Deploy Reviewed Recovery</button><details className="rounded border border-border p-3"><summary className="cursor-pointer text-sm text-gray-300">Close prepared run without deploying</summary><p className="my-3 text-sm text-gray-400">Use this for an abandoned preparation or a baseline that needs editing. The server requires that no job has been submitted. History is retained; no imaging or cancellation occurs.</p><Field title={`Closure confirmation: CLOSE PREPARED ${run.clusterName}`}><input className="input w-full" value={closePreparedPhrase} onChange={e => setClosePreparedPhrase(e.target.value)} /></Field><Field title="Prepared-run closure notes"><textarea className="input w-full" maxLength={2000} value={closePreparedNotes} onChange={e => setClosePreparedNotes(e.target.value)} /></Field><button className="btn-secondary mt-3" disabled={busy || closePreparedPhrase !== `CLOSE PREPARED ${run.clusterName}` || !closePreparedNotes.trim()} onClick={() => void act(async () => { await runPost('close-prepared', {expectedUpdatedAt:run.updatedAt,confirmation:closePreparedPhrase,notes:closePreparedNotes});setClosePreparedPhrase('');setClosePreparedNotes('') })}>Close Prepared Run</button></details></>}
      {admin && bootstrapPending && ['awaiting_bootstrap', 'awaiting_health_verification', 'bootstrapping'].includes(run.status) && <section className="space-y-3 rounded-lg border border-border p-4">
        <h3 id="recovery-bootstrap" tabIndex={-1} className="font-semibold text-gray-100">Initial access bootstrap before PE health verification</h3>
        <p className="text-sm text-gray-400">Run only the reviewed password change, EULA and Pulse prefix. Storage, networking and user creation remain blocked until PE health verification. Password changes are never automatically retried.</p>
        {run.snapshot.steps.slice(0, run.bootstrapStepCount).map((step, index) => index < run.steps.length ? null : <div key={index} className="space-y-2 border-t border-border pt-3">
          <p className="text-sm text-gray-300">Bootstrap step {index+1}: {step.workflow} · {step.configFile}</p>
          <details><summary className="cursor-pointer text-sm text-gray-400">Review bootstrap YAML</summary><pre className="overflow-auto whitespace-pre-wrap text-xs text-gray-400">{step.configContent}</pre></details>
          <button className="btn-secondary" onClick={() => download(step.configContent, `dr-${run.id}-step-${index+1}.yml`)}>Download Bootstrap Step {index+1}</button>
          {step.workflow === 'config-cluster' && run.status !== 'bootstrapping' && <>
            <button disabled={busy} className="btn-secondary" onClick={() => void act(async () => { const approval = await call<{id:string}>(`/api/recovery/runs/${run.id}/bootstrap/approval`, {stepIndex:index}); setBootstrapApprovals(previous => ({...previous, [index]:approval.id})) })}>Request Approval for Bootstrap Step {index+1}</button>
            <Field title={`Approved bootstrap step ${index+1} request ID`}><input className="input w-full" value={bootstrapApprovals[index] || ''} onChange={e => setBootstrapApprovals(previous => ({...previous, [index]:e.target.value}))} /></Field>
          </>}
        </div>)}
        {run.status !== 'bootstrapping' && <>
          {bootstrapScripts.length > 0 && <Field title={`PE script confirmation: RUN ${bootstrapScripts.join(',')}`}><input className="input w-full" value={scriptPhrase} onChange={e => setScriptPhrase(e.target.value)} /></Field>}
          <p className="text-xs text-gray-400">Approve required exact-content requests in Approvals. Deployment approval does not approve these separate configuration steps.</p>
          <Field title={`Bootstrap confirmation: BOOTSTRAP ${run.clusterName}`}><input className="input w-full" value={bootstrapPhrase} onChange={e => setBootstrapPhrase(e.target.value)} /></Field>
          <label className="flex gap-2 text-sm text-gray-300"><input type="checkbox" checked={bootstrapAcknowledged} onChange={e => setBootstrapAcknowledged(e.target.checked)} /> I approve the reviewed initial-access password changes, EULA acceptance and Pulse settings for this cluster.</label>
          <button disabled={busy || !bootstrapAcknowledged || bootstrapPhrase !== `BOOTSTRAP ${run.clusterName}`} className="btn-primary" onClick={() => void act(async () => { await runPost('bootstrap', {approvalIds:Object.fromEntries(Object.entries(bootstrapApprovals).filter(([index,id]) => Number(index) >= run.steps.length && id.trim())), confirmation:bootstrapPhrase, riskAcknowledged:bootstrapAcknowledged, destructiveConfirmation:scriptPhrase}); setBootstrapAcknowledged(false) })}>Run Approved Bootstrap</button>
        </>}
      </section>}
      {admin && !bootstrapPending && ['awaiting_health_verification', 'ready_for_configuration'].includes(run.status) && <section className="space-y-3 rounded-lg border border-border p-4">
        <h3 id="recovery-health" tabIndex={-1} className="font-semibold text-gray-100">Live PE health readback after bootstrap</h3>
        <p className="text-sm text-gray-400">Bootstrap completion starts a PE readback using the reviewed credential and the health TLS policy selected when preparing this run. You can collect again with the per-collection setting below. Check exact identity, node serials, AHV/CVM addresses and PE-reported cluster/host health. Missing or unsupported evidence does not pass. This is not a full NCC or recovery acceptance test.</p>
        <PeTlsOptions value={healthTls} onChange={setHealthTls} disabled={busy} />
        <button disabled={busy} className="btn-secondary" onClick={() => void act(async () => { await runPost('health/collect', healthTls) })}>Collect PE Health Readbacks</button>
        {run.healthCollection && <><p className="text-sm text-gray-300">{run.healthCollection.message}</p><ul className="text-sm text-gray-400">{run.healthCollection.checks.map(check => <li key={check.name}>{check.name}: {check.status}</li>)}</ul></>}
        {run.healthEvidence && <p className="text-sm text-emerald-500">Health evidence recorded {date(run.healthEvidence.at)}. Start remaining configuration within 15 minutes.</p>}
      </section>}
      {admin && !bootstrapPending && ['awaiting_health_verification', 'ready_for_configuration'].includes(run.status) && <section className="space-y-3 rounded-lg border border-border p-4"><h3 className="font-semibold text-gray-100">Independent PE health evidence</h3><p className="text-xs text-gray-400">Read PE independently. Record exact identity, expected membership and healthy services. This is an operator attestation, not an automatic API health check; evidence is valid for 15 minutes before configuration starts.</p><Field title="Verified cluster identity"><input className="input w-full" value={identity} onChange={e => setIdentity(e.target.value)} /></Field><Field title="Health readback notes"><textarea className="input w-full" value={notes} onChange={e => setNotes(e.target.value)} /></Field><Field title="Evidence reference"><input className="input w-full" value={evidence} onChange={e => setEvidence(e.target.value)} /></Field><label className="flex gap-2 text-sm text-gray-300"><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} /> Expected membership and cluster services are healthy.</label><button disabled={busy || !checked || identity !== run.clusterName || !notes || !evidence} className="btn-secondary" onClick={() => void act(async () => { await runPost('health', { clusterIdentity: identity, membershipVerified: checked, servicesHealthy: checked, notes, evidenceRef: evidence }); setChecked(false) })}>Record Health Evidence</button>{run.healthEvidence && <p className="text-xs text-gray-400">Last recorded: {date(run.healthEvidence.at)}</p>}</section>}
      {['ready_for_configuration', 'configuring', 'awaiting_acceptance'].includes(run.status) && <section className="space-y-3 rounded-lg border border-border p-4"><h3 id="recovery-configuration" tabIndex={-1} className="font-semibold text-gray-100">Post-configuration · {run.steps.length} / {run.snapshot.steps.length} steps complete</h3><p className="text-xs text-gray-400">Executor for this run · ZTF 1.x</p><select aria-label="Recovery configuration step" className="input w-full" value={Math.min(stepIndex, run.snapshot.steps.length-1)} onChange={e => setStepIndex(Number(e.target.value))}>{run.snapshot.steps.map((s, i) => <option key={i} value={i}>{i+1}. {s.workflow} · {s.configFile}</option>)}</select><details className="rounded border border-border p-3"><summary className="cursor-pointer text-sm">Review selected step YAML and download</summary><textarea aria-label="Configuration step snapshot" className="input h-32 w-full font-mono text-xs" readOnly value={run.snapshot.steps[Math.min(stepIndex, run.snapshot.steps.length-1)]?.configContent || ''} /><button className="btn-secondary" onClick={() => download(run.snapshot!.steps[Math.min(stepIndex, run.snapshot!.steps.length-1)].configContent, `dr-${run.id}-step-${Math.min(stepIndex, run.snapshot!.steps.length-1)+1}.yml`)}><FileText size={14} /> Download Step YAML</button></details>{run.steps.map(s => <p key={s.index} className="text-xs text-gray-400">Step {s.index+1} succeeded · job {s.jobId}</p>)}{admin && run.status === 'ready_for_configuration' && <><p className="text-xs text-gray-400">Start eligible steps sequentially using the reviewed snapshots. Required approval policy is preserved. For a blocked action, submit its exact YAML as a direct approved job, then link the successful job in order.</p>{configurationScripts.length > 0 && <Field title={`PE script confirmation: RUN ${configurationScripts.join(',')}`}><input className="input w-full" value={scriptPhrase} onChange={e => setScriptPhrase(e.target.value)} /></Field>}<button disabled={busy || !passwordSetupReady || (run.canRetryRegistration && !run.reconciliation?.registrationAbsent)} className="btn-primary" onClick={() => void act(async () => { await runPost('configure', { riskAcknowledged: true, destructiveConfirmation: scriptPhrase, retryRegistrationOnly: run.canRetryRegistration && run.reconciliation?.registrationAbsent === true, ...recoveryPasswordSetupFields({ ...run, snapshot: run.snapshot! }, selectedConfigurationIndex, passwordSetupFields) }) })}>{run.canRetryRegistration ? 'Retry step 08 only' : 'Run Remaining Pipeline Steps'}</button><div className="flex flex-wrap gap-2"><input aria-label="Successful direct job ID" className="input" placeholder="Successful direct job ID" value={directJob} onChange={e => setDirectJob(e.target.value)} /><button disabled={busy || !directJob} className="btn-secondary" onClick={() => void act(async () => { await runPost('configuration-job', { jobId: directJob }); setDirectJob('') })}>Link Next Approved Direct Job</button><Link className="btn-secondary" to="/workflows/config-cluster">Open Configure Cluster</Link></div></>}</section>}
      {admin && ['awaiting_acceptance', 'needs_reconciliation'].includes(run.status) && <section className="space-y-3 rounded-lg border border-border p-4"><h3 id="recovery-reconcile" tabIndex={-1} className="font-semibold text-gray-100">{run.status === 'awaiting_acceptance' ? 'Final independent acceptance' : 'Check the target before continuing'}</h3>{run.canRetryRegistration && run.status === 'needs_reconciliation' && <p className="text-sm">Check PE and PC. If the cluster is registered, verify and record the outcome. Retry is available only if registration is absent.</p>}<Field title={run.status === 'awaiting_acceptance' ? 'Independent verification notes' : 'What did Foundation and the nodes show?'}><textarea className="input w-full" value={notes} onChange={e => setNotes(e.target.value)} /></Field><Field title={run.status === 'awaiting_acceptance' ? 'Verification evidence reference' : 'Log or ticket reference'}><input className="input w-full" value={evidence} onChange={e => setEvidence(e.target.value)} /></Field><label className="flex gap-2 text-sm text-gray-300"><input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} />{run.status === 'awaiting_acceptance' ? 'I verified actual configuration readbacks and current cluster health.' : 'I checked Foundation and the target nodes; imaging and other active jobs have finished.'}</label>{run.status === 'needs_reconciliation' && (recoveryJob?.status === 'success' || Boolean(run.currentJobId) || run.steps.length > 0) && <label className="flex gap-2 text-sm text-gray-300"><input type="checkbox" checked={resume} onChange={e => setResume(e.target.checked)} /> Prepare to resume remaining configuration after fresh health evidence.</label>}{run.canRetryRegistration && run.status === 'needs_reconciliation' && <label className="flex gap-2 text-sm"><input type="checkbox" checked={registrationAbsent} onChange={e => setRegistrationAbsent(e.target.checked)} />I verified registration is absent in PE and PC.</label>}<button className="btn-primary" disabled={busy || !checked || !notes || !evidence || (run.canRetryRegistration && resume && !registrationAbsent)} onClick={() => void act(async () => { await runPost(run.status === 'awaiting_acceptance' ? 'accept' : 'reconcile', { notes, evidenceRef: evidence, configurationVerified: checked, clusterHealthy: checked, foundationSessionEnded: checked, targetReconciled: checked, resumeConfiguration: resume, registrationAbsent: run.canRetryRegistration && registrationAbsent }); setChecked(false) })}>{run.status === 'awaiting_acceptance' ? 'Accept for Restore Handoff' : 'Save checked outcome'}</button></section>}
      {admin && ['deploying', 'bootstrapping', 'configuring'].includes(run.status) && <button className="btn-secondary" disabled={busy} onClick={() => { if (window.confirm('Stop orchestration? Foundation or an in-flight write may continue. Inspect target state and reconcile before retrying.')) void act(async () => { await runPost('stop', {}) }) }}>Stop Orchestration</button>}
      <details id="recovery-history" tabIndex={-1} className="rounded border border-border p-3"><summary className="cursor-pointer text-sm text-gray-300"><History size={14} className="mr-2 inline" /> Run history and evidence</summary>{run.events?.map((e, i) => <p key={i} className="mt-2 text-xs text-gray-400">{date(e.at)} · {e.actor} · {e.message}</p>)}</details>
    </div></Dialog>}
  </Layout>
}
