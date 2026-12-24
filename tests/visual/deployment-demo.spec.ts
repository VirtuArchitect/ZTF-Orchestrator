import { expect, test } from '@playwright/test'
import { DEMO_CONFIG, DEMO_CONFIRMATION, DEMO_WORKFLOW, DeploymentScenario, deploymentConfigs, demoPipeline } from '../../src/demo/deploymentScenario'

const approved = () => ({ workflow: DEMO_WORKFLOW, configFile: DEMO_CONFIG, configContent: deploymentConfigs[DEMO_CONFIG],
  approvalId: 'demo-atlas-approval', riskAcknowledged: 'true', destructiveConfirmation: DEMO_CONFIRMATION })
const pipelineApproval = { riskAcknowledged: true, destructiveConfirmation: 'RUN ChangeDefaultAdminPasswordPe' }

test('deployment gates, staggered phases, duplicate requests, replay and reset', async () => {
  let now = Date.parse('2026-12-24T09:00:00Z')
  const scenario = new DeploymentScenario(() => now)
  expect(scenario.runPipeline(pipelineApproval).status).toBe(409)
  expect(scenario.execute({ ...approved(), approvalId: '' }).status).toBe(403)
  expect(scenario.execute({ ...approved(), configContent: 'edited: true' }).status).toBe(400)
  const dryRun = scenario.execute({ ...approved(), dryRun: true })
  expect(await dryRun.text()).toContain('No connectivity or hardware validation performed')
  expect(scenario.state().deployment).toBe('idle')
  await scenario.execute(approved()).body!.cancel()
  const run = scenario.state().runId
  for (const [seconds, phase] of [[1, 0], [20, 1], [50, 2], [80, 3], [140, 4], [200, 5]] as const) {
    now = Date.parse('2026-12-24T09:00:00Z') + seconds * 1000
    expect(scenario.foundation().phases[phase].status).toBe('running')
    expect(scenario.foundation().nodes).toHaveLength(3)
    if (phase > 0) expect(scenario.foundation().phases[phase - 1].status).toBe('completed')
  }
  await scenario.execute(approved()).body!.cancel()
  expect(scenario.state().runId).toBe(run)
  now += 39000
  expect(scenario.state().deployment).toBe('running')
  expect(scenario.runPipeline(pipelineApproval).status).toBe(409)
  now += 1000
  expect(scenario.foundation().phases.every(phase => phase.status === 'completed')).toBe(true)
  expect(scenario.runPipeline({}).status).toBe(403)
  await scenario.runPipeline(pipelineApproval).body!.cancel()
  expect(scenario.execute(approved()).status).toBe(409)
  now += 42000
  expect(scenario.state().pipeline).toBe('success')
  await scenario.execute(approved()).body!.cancel()
  expect(scenario.state().runId).not.toBe(run)
  expect(scenario.state().deploymentSeconds).toBe(0)
  expect(scenario.state().pipeline).toBe('idle')
  scenario.reset()
  expect(scenario.state().runId).toBeNull()
})

test('post-configuration stream preserves all numbered steps and ends once', async () => {
  let now = Date.now()
  const scenario = new DeploymentScenario(() => now)
  await scenario.execute(approved()).body!.cancel()
  now += 240000
  const stream = scenario.runPipeline(pipelineApproval)
  now += 42000
  const events = (await stream.text()).split('\n').filter(line => line.startsWith('data: ')).map(line => JSON.parse(line.slice(6)))
  expect(events.filter(event => event.type === 'step_start')).toHaveLength(14)
  expect(events.filter(event => event.type === 'step_complete')).toHaveLength(14)
  expect(events.filter(event => event.type === 'pipeline_done')).toHaveLength(1)
  expect(demoPipeline.steps[13].configFile).toMatch(/^16_/)
  expect(JSON.stringify(deploymentConfigs)).not.toMatch(/UTS1|UTS2|10\.250\.|10\.252\./)
})

test('reset terminates an active stream and unknown mutations fail closed', async () => {
  const scenario = new DeploymentScenario()
  const stream = scenario.execute(approved())
  scenario.reset()
  expect(await stream.text()).toContain('Simulation reset')
  const response = await scenario.response(new Request('https://example.invalid/api/demo-deployment/unknown', { method: 'POST' }))
  expect(response?.status).toBe(405)
})

test('Start Here completes deployment, pipeline and repeat rehearsal without API traffic', async ({ page }) => {
  test.skip(!process.env.ZTF_VISUAL_DEMO, 'Requires the static demo build.')
  test.setTimeout(60000)
  const errors: string[] = []
  const requests: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (new URL(request.url()).pathname.includes('/api/')) requests.push(request.url()) })
  await page.clock.install()
  await page.clock.pauseAt(new Date())
  await page.goto('./start')
  await page.getByRole('link', { name: 'Open deployment demo', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Cluster deployment demo', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Run ATLAS post-configuration' }).first()).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Start cluster deployment', exact: true })).toBeInViewport()
  await page.getByRole('button', { name: 'YAML Preview', exact: true }).click()
  await expect(page.getByText('live_submit_enabled: false', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Dry Run', exact: true }).click()
  await expect(page.getByText('[SIMULATED] Example YAML and node plan reviewed.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Start cluster deployment', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Run Cluster Create', exact: true })).toBeDisabled()
  await page.getByRole('checkbox', { name: 'I have reviewed the fictional node plan and simulated approval' }).check()
  await page.getByLabel('Deployment confirmation', { exact: true }).fill(DEMO_CONFIRMATION)
  await page.getByRole('button', { name: 'Run Cluster Create', exact: true }).click()
  const status = page.getByRole('region', { name: 'Foundation VM deployment status' })
  await expect(status).toBeVisible()
  for (const [seconds, label] of [[1, 'Workflow validation'], [20, 'Image preparation'], [30, 'Hardware configuration'], [30, 'AHV installation'], [60, 'AOS installation'], [60, 'Cluster formation']] as const) {
    await page.clock.fastForward(seconds * 1000)
    await expect(status.locator('details[open] > summary').filter({ hasText: label })).toBeVisible()
  }
  await page.clock.fastForward(38000)
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toHaveCount(0)
  await page.clock.fastForward(1000)
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeVisible()
  await expect(status.getByText('Deployment complete (simulated)', { exact: true })).toHaveCount(3)
  await page.screenshot({ path: 'test-results/deployment-demo-complete.png' })
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Run ATLAS post-configuration' }).first().click()
  await page.getByLabel('Pipeline confirmation', { exact: true }).fill('RUN ChangeDefaultAdminPasswordPe')
  await page.getByRole('button', { name: 'Run simulated pipeline', exact: true }).click()
  for (let index = 0; index < 14; index++) {
    await expect(page.getByText(`[SIMULATED]`, { exact: false }).last()).toBeVisible()
    await page.clock.fastForward(3000)
  }
  await expect(page.getByText('Pipeline completed successfully', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/deployment-demo-pipeline.png' })
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Reset demo', exact: true }).click()
  await expect(page.getByLabel('Deployment rehearsal controls')).toContainText('Deployment: idle')
  await expect(page.getByRole('button', { name: 'Run ATLAS post-configuration' }).first()).toBeDisabled()
  expect(errors).toEqual([])
  expect(requests).toEqual([])
})

test('active deployment can be closed, resumed, reset and restarted without stale progress', async ({ page }) => {
  test.skip(!process.env.ZTF_VISUAL_DEMO, 'Requires the static demo build.')
  await page.clock.install()
  await page.clock.pauseAt(new Date())
  await page.goto('./deployment-demo')
  const acknowledge = async () => {
    await page.getByRole('button', { name: 'Start cluster deployment', exact: true }).click()
    await page.getByRole('checkbox', { name: 'I have reviewed the fictional node plan and simulated approval' }).check()
    await page.getByLabel('Deployment confirmation', { exact: true }).fill(DEMO_CONFIRMATION)
    await page.getByRole('button', { name: 'Run Cluster Create', exact: true }).click()
  }
  await acknowledge()
  await page.clock.fastForward(80000)
  await page.getByRole('button', { name: 'Close execution progress', exact: true }).click()
  await expect(page.getByLabel('Deployment rehearsal controls')).toContainText('80 / 240s')
  await page.getByRole('button', { name: 'Resume deployment progress', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Foundation VM deployment status' })).toContainText('AHV installation')
  await page.getByRole('button', { name: 'Close execution progress', exact: true }).click()
  await page.getByRole('button', { name: 'Reset demo', exact: true }).click()
  await acknowledge()
  await page.clock.fastForward(1000)
  await expect(page.getByRole('region', { name: 'Foundation VM deployment status' })).toContainText('Foundation 0%')
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Close execution progress', exact: true }).click()
  await page.getByRole('link', { name: 'Jobs / Queue', exact: true }).click()
  await expect(page.locator('body')).toContainText('Workflow validation')
  await page.goto('./deployment-demo')
  await page.getByRole('button', { name: 'Reset demo', exact: true }).click()
  await expect(page.getByLabel('Deployment rehearsal controls')).toContainText('Deployment: idle')
})
