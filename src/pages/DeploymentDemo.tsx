import { useEffect, useState } from 'react'
import Layout from '../components/Layout'
import ClusterCreateForm from '../components/forms/ClusterCreateForm'
import ExecutionModal from '../components/ExecutionModal'
import PipelineModal from '../components/PipelineModal'
import YamlPreview from '../components/YamlPreview'
import { Link } from '../router'
import { apiFetch } from '../utils/api'
import { DEMO_CONFIG, DEMO_CONFIRMATION, DEMO_WORKFLOW, demoPipeline, deploymentConfigs, deploymentFixture, deploymentScenario } from '../demo/deploymentScenario'

export default function DeploymentDemo() {
  const [state, setState] = useState(() => deploymentScenario.state())
  const [tab, setTab] = useState<'configure' | 'yaml'>('configure')
  const [execution, setExecution] = useState<'dry-run' | 'deploy' | null>(null)
  const [pipeline, setPipeline] = useState(false)
  const [review, setReview] = useState(false)
  const [reviewed, setReviewed] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  useEffect(() => {
    const timer = window.setInterval(() => setState(deploymentScenario.state()), 500)
    return () => window.clearInterval(timer)
  }, [])
  const reset = async () => {
    const response = await apiFetch('/api/demo-deployment/reset', { method: 'POST' })
    if (response.ok) {
      setState(deploymentScenario.state()); setReviewed(false); setConfirmation('')
      setExecution(null); setPipeline(false); setReview(false)
    }
  }
  return <Layout title="Cluster deployment demo" subtitle="Simulated Foundation VM deployment and ATLAS post-configuration">
    <div className="space-y-5 max-w-6xl mx-auto">
      <Link to="/start" className="text-nutanix-cyan text-sm">← Start Here</Link>
      <section className="card space-y-3" aria-label="Deployment rehearsal controls">
        <h2 className="text-xl font-semibold">Deploy, configure and reset</h2>
        <p className="text-sm text-gray-400">Browser simulation with fictional targets and credential references. Cluster Create runs for four minutes across six installation phases. The 14-step ATLAS pipeline takes another 42 seconds and uses DC1/DC2 storage names. No infrastructure is contacted.</p>
        <p className="text-sm">Cluster: <strong>ZTFLAB01-ATLAS</strong> · Three simulated nodes · Foundation VM</p>
        <div className="flex flex-wrap gap-3 text-sm" role="status" aria-live="polite">
          <span>Deployment: <strong>{state.deployment}</strong> · {Math.floor(state.deploymentSeconds)} / 240s</span>
          <span>Post-configuration: <strong>{state.pipeline}</strong> · {Math.floor(state.pipelineSeconds)} / 42s</span>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" disabled={state.deployment === 'running' || state.pipeline === 'running'} onClick={() => setReview(true)}>Start cluster deployment</button>
          <button className="btn-secondary" onClick={() => setExecution('dry-run')}>Dry Run</button>
          <button className="btn-primary" disabled={state.deployment !== 'success'} onClick={() => setPipeline(true)}>Run ATLAS post-configuration</button>
          <button className="btn-secondary" onClick={reset}>Reset demo</button>
          <Link className="btn-secondary" to="/pipelines?pipeline=demo-atlas-post-configuration">View saved pipeline</Link>
          {state.deployment === 'running' && <button className="btn-secondary" onClick={() => setExecution('deploy')}>Resume deployment progress</button>}
        </div>
        <p className="text-sm text-gray-500">Start with <strong>Start cluster deployment</strong> above. Review the simulated approval and enter the confirmation to begin. The pipeline becomes available after deployment completes.</p>
        <p className="text-xs text-gray-500">Reset ends active simulated streams. Refreshing this tab starts a fresh rehearsal; other tabs have independent simulations. Presentation timings are accelerated, not real deployment estimates.</p>
      </section>
      <section className="card space-y-4" aria-label="Cluster Create example">
        <h2 className="text-xl font-semibold">1. Review Cluster Create (Foundation VM)</h2>
        <p className="text-sm text-gray-400">The existing Cluster Create form displays the fixed fictional example. Fields are read-only in this rehearsal. Review the YAML, then run the simulated Dry Run.</p>
        <div className="flex gap-3"><button className="btn-secondary" aria-pressed={tab === 'configure'} onClick={() => setTab('configure')}>Configure</button><button className="btn-secondary" aria-pressed={tab === 'yaml'} onClick={() => setTab('yaml')}>YAML Preview</button></div>
        {tab === 'configure' ? <fieldset disabled className="space-y-4"><ClusterCreateForm importedConfig={deploymentFixture} forcedFoundationCentralTarget="foundation_vm" onYamlChange={() => {}} /></fieldset> : <YamlPreview content={deploymentConfigs[DEMO_CONFIG]} filename={DEMO_CONFIG} />}
      </section>
      <section className="card space-y-3" aria-label="ATLAS pipeline sequence">
        <h2 className="text-xl font-semibold">3. Post-configure the deployed cluster</h2>
        <p className="text-sm text-gray-400">Initial PE admin password, EULA/Pulse, DSIP, HA, rebuild reserve, seven storage containers, Prism login title and PE-to-PC registration. Example numbering is preserved: 01–13, then 16.</p>
        <ol className="list-decimal pl-6 space-y-2 text-sm">{demoPipeline.steps.map(step => <li key={step.configFile} className="break-words">{step.configFile}</li>)}</ol>
        <button className="btn-primary" disabled={state.deployment !== 'success'} onClick={() => setPipeline(true)}>Run ATLAS post-configuration</button>
      </section>
    </div>
    {review && <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-6">
      <section role="dialog" aria-modal="true" aria-label="Simulated deployment approval" className="card w-full max-w-2xl space-y-4 max-h-[90vh] overflow-auto">
        <h2 className="text-xl font-semibold">Review and start Cluster Create</h2>
        <p className="text-sm text-gray-400">This illustrates review and approval for the fixed fictional ATLAS example: three nodes, Foundation VM and a four-minute installation. It does not create an approval in an appliance or authorise a real deployment.</p>
        <label className="flex items-center gap-3"><input type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} />I have reviewed the fictional node plan and simulated approval</label>
        <label className="block text-sm">Deployment confirmation: {DEMO_CONFIRMATION}<input autoFocus aria-label="Deployment confirmation" className="input w-full mt-2" value={confirmation} onChange={event => setConfirmation(event.target.value)} placeholder={DEMO_CONFIRMATION} /></label>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" disabled={!reviewed || confirmation !== DEMO_CONFIRMATION || state.deployment === 'running' || state.pipeline === 'running'} onClick={() => { setReview(false); setExecution('deploy') }}>Run Cluster Create</button>
          <button className="btn-secondary" onClick={() => setReview(false)}>Cancel</button>
        </div>
      </section>
    </div>}
    {execution && <ExecutionModal key={execution} workflow={DEMO_WORKFLOW} configFile={DEMO_CONFIG} configContent={deploymentConfigs[DEMO_CONFIG]} dryRun={execution === 'dry-run'} extraParams={{ demoScenario: 'atlas', approvalId: 'demo-atlas-approval', riskAcknowledged: 'true', destructiveConfirmation: DEMO_CONFIRMATION }} onClose={() => setExecution(null)} />}
    {pipeline && <PipelineModal pipeline={demoPipeline} onClose={() => setPipeline(false)} />}
  </Layout>
}
