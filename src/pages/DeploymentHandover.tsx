import { useEffect, useRef, useState } from 'react'
import Layout from '../components/Layout'
import { Link, useParams } from '../router'
import { apiFetch } from '../utils/api'

type Evidence = { schemaVersion: number; generatedAt: string; anonymised: boolean; scope: string; cluster: { name: string }; [key: string]: unknown }
type Handover = { report: Evidence; fingerprint: string; html: string }

export default function DeploymentHandover() {
  const { id = '' } = useParams()
  const [anonymise, setAnonymise] = useState(false), [runId, setRunId] = useState('')
  const [result, setResult] = useState<Handover | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null), pending = useRef<AbortController | null>(null), generation = useRef(0)
  function clear() { generation.current++; pending.current?.abort(); setResult(null); setError(''); setBusy(false) }
  useEffect(() => { clear(); return () => { generation.current++; pending.current?.abort() } }, [id])
  async function generate() {
    clear(); const current = generation.current, controller = new AbortController(); pending.current = controller; setBusy(true)
    try {
      const response = await apiFetch(`/api/operations/clusters/${encodeURIComponent(id)}/handover`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
        body: JSON.stringify({ anonymise, ...(runId.trim() ? { runId: runId.trim() } : {}) }),
      })
      if (!response.ok) throw new Error(response.status === 404 ? 'Cluster or linked run is unavailable. Review the saved links.' : 'Report unavailable. Existing records were not changed.')
      const value = await response.json() as Handover
      if (value.report?.schemaVersion !== 1 || value.report.anonymised !== anonymise || !/^[a-f0-9]{64}$/.test(value.fingerprint) || !value.html?.startsWith('<!doctype html>')) throw new Error('Report response could not be verified.')
      if (current === generation.current) setResult(value)
    } catch (e) { if (!controller.signal.aborted && current === generation.current) setError(e instanceof Error ? e.message : 'Report unavailable.') }
    finally { if (current === generation.current) setBusy(false) }
  }
  function download(kind: 'html' | 'json') {
    if (!result) return
    const url = URL.createObjectURL(new Blob([kind === 'html' ? result.html : JSON.stringify(result.report, null, 2)], { type: kind === 'html' ? 'text/html;charset=utf-8' : 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = `ZTF-Deployment-Handover-${result.fingerprint.slice(0, 12)}.${kind}`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <Layout title="Deployment handover" subtitle="Branded ZTF report from saved cluster evidence">
    <div className="space-y-5">
      <Link to={`/clusters/${encodeURIComponent(id)}?tab=history`} className="text-nutanix-cyan">Return to cluster workspace</Link>
      <section className="card space-y-4" aria-label="Report options">
        <p>Generate a point-in-time handover with the approved ZTF cover and document format. Requested configuration, recorded execution, retained observations and unverified information remain separate. Successful jobs do not establish acceptance.</p>
        <p className="text-sm text-gray-400">No live checks, credential resolution, approvals, retries or record changes are performed. The latest linked recovery profile run is used unless a linked run reference is supplied. A profile association does not verify its infrastructure target.</p>
        <p className="text-sm text-gray-400">Internal reports show the actual pipeline name, workflow names and each step's configuration filename. Repeated workflows remain distinguishable by filename.</p>
        <label className="flex gap-2 items-center"><input type="checkbox" checked={anonymise} onChange={e => { clear(); setAnonymise(e.target.checked) }} />Anonymise names, configuration filenames and record references for external sharing</label>
        {anonymise ? <p className="text-sm text-gray-400">Sharing mode replaces pipeline and workflow names with aliases, such as Pipeline 1 and Workflow 1. Configuration filenames are also hidden.</p> : <p className="text-amber-500">Internal identified report. Review names, configuration filenames and owner details before sharing.</p>}
        <label className="block text-sm">Linked recovery run reference (optional)<input className="input mt-1 max-w-lg block" maxLength={128} value={runId} onChange={e => { clear(); setRunId(e.target.value) }} placeholder="Leave blank for the latest linked run" /></label>
        <button className="btn-primary" disabled={busy} onClick={generate}>{busy ? 'Generating report…' : 'Generate deployment handover'}</button>
      </section>
      {error && <p role="alert" className="card text-amber-500">{error}</p>}
      {result && <section className="card space-y-4" aria-label="Generated handover">
        <h2 className="font-semibold">{result.report.cluster.name}: handover evidence</h2>
        <p className="text-sm break-all">Generated {result.report.generatedAt}. JSON evidence SHA-256: {result.fingerprint}. A checksum is not a digital signature.</p>
        <div className="flex flex-wrap gap-3"><button className="btn-secondary" onClick={() => download('html')}>Download branded HTML</button><button className="btn-secondary" onClick={() => download('json')}>Download JSON evidence</button><button className="btn-secondary" onClick={() => { frame.current?.contentWindow?.focus(); frame.current?.contentWindow?.print() }}>Print / Save as PDF</button></div>
        <p className="text-sm text-gray-400">For clear output, use Letter paper at 100% scale, background graphics on and browser headers/footers off. The original print-quality cover, ZTF headers, footers and page numbers are included. Report text remains selectable in the saved PDF.</p>
        <iframe ref={frame} title="Branded deployment handover preview" sandbox="allow-same-origin allow-modals" referrerPolicy="no-referrer" srcDoc={result.html} className="w-full h-[720px] border border-border rounded-lg bg-white" />
      </section>}
    </div>
  </Layout>
}
