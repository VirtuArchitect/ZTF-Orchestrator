import fixtures from './deploymentFixtures.json' with { type: 'json' }
import type { ExecutionJob, FoundationDeploymentStatus, FoundationMetric, Pipeline } from '../types'

export const DEPLOYMENT_SECONDS = 240
export const PIPELINE_SECONDS = 42
export const DEMO_WORKFLOW = 'cluster-create-foundation-vm'
export const DEMO_CONFIG = 'create_foundation_vm_cluster.yml'
export const DEMO_CONFIRMATION = 'DEPLOY FOUNDATION VM'
export const deploymentFixture = fixtures.deployment
export const deploymentConfigs: Record<string, string> = fixtures.configs
export const demoPipeline: Pipeline = {
  id: 'demo-atlas-post-configuration',
  name: 'ZTFLAB01-ATLAS post-deployment (simulated)',
  steps: fixtures.atlasSteps.map((step, index) => ({
    workflow: index === 0 ? 'ChangeDefaultAdminPasswordPe' : index === 12 ? 'SetPrismLoginTitlePe' : 'config-cluster',
    configFile: String(step[2]),
  })),
  createdAt: '2026-12-24T09:00:00Z', updatedAt: '2026-12-24T09:00:00Z',
}
export const deploymentPhases = [
  ['Workflow validation', 0, 20], ['Image preparation', 20, 50],
  ['Hardware configuration', 50, 80], ['AHV installation', 80, 140],
  ['AOS installation', 140, 200], ['Cluster formation', 200, 240],
] as const

const json = (value: unknown, status = 200) => Response.json(value, { status })
const requestBody = async (request: Request): Promise<Record<string, unknown>> => {
  const value = await request.clone().json().catch(() => null)
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}
const metric = (elapsed: number, start: number, end: number, active: boolean): FoundationMetric => ({
  status: !active || elapsed < start ? 'pending' : elapsed >= end ? 'completed' : 'running',
  percent: active ? Math.floor(Math.max(0, Math.min(100, (elapsed - start) * 100 / (end - start)))) : 0,
})

/** Fixed, local browser rehearsal. No executor, credential resolution or network client. */
export class DeploymentScenario {
  private deploymentStarted: number | null = null
  private pipelineStarted: number | null = null
  private generation = 0
  constructor(private clock: () => number = Date.now) {}

  reset() {
    this.deploymentStarted = this.pipelineStarted = null
    this.generation++
    return this.state()
  }

  state() {
    const deploymentSeconds = this.deploymentStarted === null ? 0 : Math.max(0, Math.min(240, (this.clock() - this.deploymentStarted) / 1000))
    const pipelineSeconds = this.pipelineStarted === null ? 0 : Math.max(0, Math.min(42, (this.clock() - this.pipelineStarted) / 1000))
    return {
      simulated: true, runId: this.deploymentStarted === null ? null : `demo-atlas-${this.generation}`,
      deploymentSeconds, pipelineSeconds,
      deployment: this.deploymentStarted === null ? 'idle' : deploymentSeconds >= 240 ? 'success' : 'running',
      pipeline: this.pipelineStarted === null ? 'idle' : pipelineSeconds >= 42 ? 'success' : 'running',
    } as const
  }

  foundation(): FoundationDeploymentStatus {
    const { deploymentSeconds: elapsed, deployment } = this.state()
    const active = deployment !== 'idle'
    const nodesFor = (start: number, end: number) => deploymentFixture.create_clusters[0].nodes_list.map((node, index) => {
      const progress = metric(elapsed, start + index * 2, end, active)
      return { serial: node.node_serial, hostIp: node.host_ip, cvmIp: node.cvm_ip,
        activity: progress.status === 'completed' ? 'Completed (simulated)' : progress.status === 'running' ? 'In progress (simulated)' : 'Waiting', ...progress }
    })
    const phases = deploymentPhases.map(([label, start, end], index) => ({ id: `phase-${index}`, label, ...metric(elapsed, start, end, active), nodes: nodesFor(start, end) }))
    const current = phases.find(phase => phase.status === 'running')
    return {
      ...metric(elapsed, 0, 240, active), connection: active ? 'connected' : 'waiting',
      startedAt: this.deploymentStarted === null ? undefined : new Date(this.deploymentStarted).toISOString(),
      updatedAt: new Date(this.deploymentStarted === null ? this.clock() : Math.min(this.clock(), this.deploymentStarted + 240000)).toISOString(),
      lastSuccessfulAt: active ? new Date(this.clock()).toISOString() : null,
      phases, nodes: nodesFor(0, 240).map(node => ({ ...node, activity: current ? `${current.label} (simulated)` : active ? 'Deployment complete (simulated)' : 'Waiting' })),
    }
  }

  jobs(): ExecutionJob[] {
    const state = this.state()
    if (!state.runId) return []
    const snapshot = this.foundation()
    return [{ id: `${state.runId}-deployment`, workflow: DEMO_WORKFLOW, type: 'workflow', user: 'demo-admin',
      status: state.deployment === 'success' ? 'success' : 'running', createdAt: snapshot.startedAt!, updatedAt: snapshot.updatedAt!,
      trace: { configFile: DEMO_CONFIG, runtimeMode: 'browser-simulation' }, foundationStatus: snapshot,
      progress: { phase: snapshot.phases.find(phase => phase.status === 'running')?.label || 'Completed (simulated)',
        percent: snapshot.percent ?? 0, estimated: false, detail: 'Simulated deployment; four-minute presentation timeline' }, logs: [],
    }, ...(this.pipelineStarted === null ? [] : demoPipeline.steps.map((step, index): ExecutionJob => ({
      id: `${state.runId}-post-${index}`, workflow: step.workflow, type: index === 0 || index === 12 ? 'script' : 'workflow', user: 'demo-admin',
      status: state.pipelineSeconds >= (index + 1) * 3 ? 'success' : state.pipelineSeconds >= index * 3 ? 'running' : 'queued',
      createdAt: new Date(this.pipelineStarted!).toISOString(), updatedAt: new Date(this.clock()).toISOString(),
      trace: { configFile: step.configFile, runtimeMode: 'browser-simulation' }, logs: [],
      progress: { phase: `${fixtures.atlasSteps[index][1]} (simulated)`,
        percent: metric(state.pipelineSeconds, index * 3, (index + 1) * 3, true).percent!, estimated: false },
    }))) ]
  }

  private stream(tick: (emit: (type: string, data: unknown) => void) => boolean) {
    const generation = this.generation
    let timer: ReturnType<typeof setInterval> | undefined
    const encoder = new TextEncoder()
    return new Response(new ReadableStream<Uint8Array>({
      start: controller => {
        const emit = (type: string, data: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type, data })}\n\n`))
        const poll = () => {
          if (generation !== this.generation) {
            emit('error', 'Simulation reset; this rehearsal has ended.')
            clearInterval(timer); controller.close(); return
          }
          if (tick(emit)) { clearInterval(timer); controller.close() }
        }
        timer = setInterval(poll, 500)
        poll()
      },
      cancel: () => clearInterval(timer),
    }), { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } })
  }

  execute(body: Record<string, unknown>) {
    if (body.workflow !== DEMO_WORKFLOW || body.configFile !== DEMO_CONFIG || body.configContent !== deploymentConfigs[DEMO_CONFIG]) {
      return json({ error: 'Use the fixed ATLAS example. Edited configurations cannot be executed in this simulation.' }, 400)
    }
    if (body.dryRun === true) {
      return this.stream(emit => {
        emit('stdout', '[SIMULATED] Example YAML and node plan reviewed. No connectivity or hardware validation performed.')
        emit('done', { status: 'success', code: 0 }); return true
      })
    }
    if (body.approvalId !== 'demo-atlas-approval' || body.destructiveConfirmation !== DEMO_CONFIRMATION || body.riskAcknowledged !== 'true') {
      return json({ error: 'Review the simulated approval and enter the exact deployment confirmation.' }, 403)
    }
    if (this.state().pipeline === 'running') return json({ error: 'Finish or reset the active pipeline first.' }, 409)
    if (this.state().deployment !== 'running') {
      this.reset()
      this.deploymentStarted = this.clock()
    }
    let lastPhase = ''
    return this.stream(emit => {
      const job = this.jobs()[0]
      emit('job', job)
      if (job.progress!.phase !== lastPhase) {
        lastPhase = job.progress!.phase
        emit('stdout', `[SIMULATED] ${lastPhase}`)
      }
      if (this.state().deployment === 'success') {
        emit('done', { status: 'success', code: 0, duration: 240, simulated: true }); return true
      }
      return false
    })
  }

  runPipeline(body: Record<string, unknown>) {
    if (this.state().deployment !== 'success') return json({ error: 'Complete the simulated cluster deployment before post-configuration.' }, 409)
    if (body.riskAcknowledged !== true || body.destructiveConfirmation !== 'RUN ChangeDefaultAdminPasswordPe') {
      return json({ error: 'Confirm the simulated PE administrative-access change.' }, 403)
    }
    if (this.state().pipeline !== 'running') this.pipelineStarted = this.clock()
    let announced = -1
    let completed = -1
    return this.stream(emit => {
      const seconds = this.state().pipelineSeconds
      for (let index = 0; index < demoPipeline.steps.length; index++) {
        if (seconds >= index * 3 && announced < index) {
          const step = demoPipeline.steps[index]
          emit('step_start', { step: index, ...step })
          emit('stdout', `[SIMULATED] ${fixtures.atlasSteps[index][1]} · ${step.configFile}`)
          announced = index
        }
        if (seconds >= (index + 1) * 3 && completed < index) {
          emit('step_complete', { step: index, status: 'success', returnCode: 0 })
          completed = index
        }
      }
      if (seconds >= 42) { emit('pipeline_done', { status: 'success', simulated: true }); return true }
      return false
    })
  }

  async response(request: Request): Promise<Response | null> {
    const url = new URL(request.url)
    const path = url.pathname
    const method = request.method
    if (path.startsWith('/api/jobs/demo-atlas-')) {
      const job = this.jobs().find(item => path === `/api/jobs/${item.id}`)
      return method === 'GET' ? job ? json(job) : json({ error: 'Rehearsal job not found; it may have been reset.' }, 404)
        : json({ error: 'Use Reset demo to clear the simulated rehearsal.' }, 405)
    }
    if (path === '/api/demo-deployment/state' && method === 'GET') return json(this.state())
    if (path === '/api/demo-deployment/reset' && method === 'POST') return json(this.reset())
    if (path.startsWith('/api/demo-deployment/')) return json({ error: 'Unsupported simulation action' }, 405)
    if (path === `/api/pipelines/${demoPipeline.id}/run` && method === 'POST') return this.runPipeline(await requestBody(request))
    if (path.startsWith(`/api/pipelines/${demoPipeline.id}`)) return method === 'GET' && path === `/api/pipelines/${demoPipeline.id}` ? json(demoPipeline) : json({ error: 'The ATLAS example is read-only. Reset the rehearsal to start again.' }, 405)
    if (path === '/api/execute' && method === 'POST') {
      const body = await requestBody(request)
      if (body.demoScenario === 'atlas') return this.execute(body)
    }
    return null
  }
}

export const deploymentScenario = new DeploymentScenario()
