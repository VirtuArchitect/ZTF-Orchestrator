import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
const packet = JSON.parse(readFileSync(new URL('../../src/data/approval-review-demo.json', import.meta.url), 'utf8'))

const request = {
  id: 'review-example', workflow: 'config-cluster', configFile: 'demo-cluster-ntp.yml',
  configContent: packet.proposed, requestedBy: 'example-requester',
  requestedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 86400000).toISOString(),
  status: 'pending', decidedBy: null, decidedAt: null, notes: '', pipelineId: null, changeReview: packet,
}

async function seed(page: Page) {
  await page.route('**/api/**', route => route.fulfill({ json: [] }))
  await page.route('**/health', route => route.fulfill({ json: { status: 'ok' } }))
  await page.addInitScript(() => {
    sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: {
      sessionToken: 'fictional-test-token', user: { username: 'example-approver', role: 'admin' },
      sidebarOpen: true, settings: { connectionProfiles: [], activeProfileId: 'default' },
    }, version: 0 }))
  })
}

for (const theme of ['light', 'dark']) {
  test(`approval comparison and recovery acknowledgement in ${theme} theme`, async ({ page }) => {
    await seed(page)
    await page.addInitScript(theme => localStorage.setItem('ztf-theme-mode', theme), theme)
    await page.route('**/api/approvals', route => route.fulfill({ json: [request] }))
    let acknowledgement: unknown
    await page.route('**/api/approvals/review-example/approve', async route => {
      acknowledgement = route.request().postDataJSON()
      await route.fulfill({ status: 409, json: { error: 'Review packet no longer matches' } })
    })
    await page.goto('/approvals')
    const approve = page.getByRole('button', { name: 'Approve', exact: true })
    await expect(approve).toBeDisabled()
    await page.getByRole('button', { name: 'Review config-cluster request review-example' }).click()
    const comparison = page.getByRole('region', { name: 'Configuration comparison and rollback' })
    await expect(comparison).toContainText('SIMULATED readback')
    await expect(comparison.getByLabel('Configuration diff')).toContainText('-      "192.0.2.20"')
    await expect(comparison.getByLabel('Configuration diff')).toContainText('+      "192.0.2.21"')
    await expect(comparison).toContainText('Cluster post-configuration')
    await expect(comparison).toContainText('No automatic rollback')
    await comparison.getByRole('heading', { name: 'Configuration diff', exact: true }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: `test-results/approval-diff-${theme}.png`, fullPage: true })
    await page.getByRole('checkbox', { name: /I reviewed the comparison/ }).check()
    await expect(approve).toBeEnabled()
    await page.screenshot({ path: `test-results/approval-review-${theme}.png`, fullPage: true })
    await approve.click()
    expect(acknowledgement).toMatchObject({ reviewDigest: packet.digest, reviewAcknowledged: true })
    await expect(page.getByRole('alert')).toHaveText('Review packet no longer matches')
    await expect(approve).toBeEnabled()
  })
}

test('request form previews and saves the supplied baseline and recovery plan', async ({ page }) => {
  await seed(page)
  let created = false
  let submitted: Record<string, unknown> = {}
  await page.route('**/api/approvals', async route => {
    if (route.request().method() === 'POST') {
      submitted = route.request().postDataJSON(); created = true
      return route.fulfill({ status: 201, json: request })
    }
    await route.fulfill({ json: created ? [request] : [] })
  })
  await page.route('**/api/approvals/review-preview', route => route.fulfill({ json: packet }))
  await page.goto('/approvals')
  await page.getByRole('button', { name: 'Request Approval', exact: true }).click()
  const form = page.getByRole('dialog', { name: 'Request Approval' })
  await form.getByLabel('Workflow', { exact: true }).selectOption('config-cluster')
  await form.getByLabel('After: proposed config').fill(request.configContent)
  await form.getByLabel('Before: operator-supplied baseline').fill(packet.baseline.content!)
  await form.getByLabel('Baseline source and target reference').fill(packet.baseline.source)
  await form.getByLabel('Baseline captured at').fill('2026-01-01T10:00')
  await form.getByLabel('Site-specific rollback steps').fill(packet.rollback.sitePlan)
  await form.getByRole('button', { name: 'Preview comparison and rollback guidance' }).click()
  await expect(form.getByRole('region', { name: 'Configuration comparison and rollback' })).toBeVisible()
  await form.getByRole('button', { name: 'Submit Request' }).click()
  await expect(form).not.toBeVisible()
  expect(submitted).toMatchObject({ workflow: 'config-cluster', configFile: 'cluster-config.yml', configContent: request.configContent,
    review: { baselineContent: packet.baseline.content, baselineSource: packet.baseline.source, rollbackPlan: packet.rollback.sitePlan } })
  expect((submitted.review as Record<string, unknown>).baselineCapturedAt).toMatch(/Z$/)
  await expect(page.getByRole('button', { name: 'Review config-cluster request review-example' })).toBeVisible()
})

test('missing baseline and legacy requests never imply no change or available rollback', async ({ page }) => {
  await seed(page)
  await page.route('**/api/approvals', route => route.fulfill({ json: [
    { ...request, changeReview: { ...packet, comparison: 'unavailable', baseline: { status: 'unavailable', source: '', capturedAt: '', content: null }, diff: null } },
    { ...request, id: 'legacy-example', changeReview: undefined },
  ] }))
  await page.goto('/approvals')
  await page.getByRole('button', { name: 'Review config-cluster request review-example' }).click()
  await expect(page.getByText(/Baseline unavailable. No before-and-after diff/)).toBeVisible()
  await expect(page.getByLabel('Configuration diff', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Review config-cluster request legacy-example' }).click()
  await expect(page.getByText(/No retained comparison or site recovery plan/)).toBeVisible()
})

for (const theme of ['light', 'dark']) {
  test(`unknown workflow displays manual recovery fallback in ${theme} theme`, async ({ page }) => {
    await seed(page)
    await page.addInitScript(theme => localStorage.setItem('ztf-theme-mode', theme), theme)
    const workflow = 'unrecognised'
    const sitePlan = 'SIMULATED recovery plan: obtain a target-specific procedure and verify it independently.'
    await page.route('**/api/approvals', route => route.fulfill({ json: [{
      ...request, workflow,
      changeReview: {
        ...packet, workflow,
        rollback: {
          category: `Workflow-specific manual plan required: ${workflow}`, automatic: false,
          steps: [
            'No tailored rollback template is available for this workflow. Supply the exact target-specific recovery procedure, owner, prerequisites and verification criteria.',
            'Do not assume that deleting created objects, reversing YAML or rerunning the workflow is safe.',
          ],
          sitePlan,
        },
      },
    }] }))
    await page.goto('/approvals')
    const approve = page.getByRole('button', { name: 'Approve', exact: true })
    await expect(approve).toBeDisabled()
    await page.getByRole('button', { name: `Review ${workflow} request review-example` }).click()
    const comparison = page.getByRole('region', { name: 'Configuration comparison and rollback' })
    await expect(comparison.getByRole('heading', {
      name: `Workflow-specific rollback: Workflow-specific manual plan required: ${workflow}`, exact: true,
    })).toBeVisible()
    await expect(comparison).toContainText('No tailored rollback template is available for this workflow.')
    await expect(comparison).toContainText('No automatic rollback or recovery execution is provided by this review.')
    await expect(comparison).toContainText('Do not assume that deleting created objects, reversing YAML or rerunning the workflow is safe.')
    await expect(comparison).toContainText(sitePlan)
    await expect(comparison).not.toContainText('Cluster post-configuration')
    await expect(approve).toBeDisabled()
  })
}
const clusterUuid = '12345678-1234-4234-8234-123456789abc'
const currentCapture = () => ({ id: 'server-capture-1', target: 'https://192.0.2.10:9440', clusterName: 'EXAMPLE',
  clusterUuid, settings: ['ntp_servers_list'], startedAt: new Date().toISOString(), capturedAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 600000).toISOString() })

async function liveForm(page: Page) {
  await page.getByRole('button', { name: 'Request Approval', exact: true }).click()
  const form = page.getByRole('dialog', { name: 'Request Approval' })
  await form.getByLabel('Workflow', { exact: true }).selectOption('config-cluster')
  await form.getByLabel('After: proposed config').fill('clusters:\n  192.0.2.10:\n    pe_credential: saved_pe\n    ntp_servers_list: [192.0.2.21]\n')
  await form.getByLabel('Baseline source', { exact: true }).selectOption('live_pe')
  await form.getByLabel('Expected cluster UUID').fill(clusterUuid)
  await form.getByLabel('Site-specific rollback steps').fill('Platform team restores changed NTP settings and verifies synchronisation.')
  return form
}

test('collected evidence uses a server capture ID and exposes provenance', async ({ page }) => {
  await seed(page)
  let submitted: Record<string, unknown> = {}
  await page.route('**/api/approvals', async route => {
    if (route.request().method() === 'POST') { submitted = route.request().postDataJSON(); return route.fulfill({ status: 201, json: request }) }
    await route.fulfill({ json: [] })
  })
  const capture = currentCapture()
  await page.route('**/api/approvals/collect-baseline', route => route.fulfill({ status: 201, json: capture }))
  await page.route('**/api/approvals/review-preview', route => route.fulfill({ json: { ...packet,
    baseline: { ...packet.baseline, ...capture, status: 'server_collected', source: 'Verified HTTPS Prism Element readback' },
  } }))
  await page.goto('/approvals')
  const form = await liveForm(page)
  await form.getByRole('button', { name: 'Collect current settings', exact: true }).click()
  await expect(form.getByRole('status')).toContainText('retained by the server')
  await form.getByRole('button', { name: 'Preview comparison and rollback guidance' }).click()
  await expect(form.getByRole('region', { name: 'Configuration comparison and rollback' })).toContainText('Server-collected baseline')
  await expect(form).toContainText(clusterUuid)
  await form.getByRole('button', { name: 'Submit Request' }).click()
  await expect(form).not.toBeVisible()
  expect(submitted.review).toEqual({ baselineId: capture.id, rollbackPlan: 'Platform team restores changed NTP settings and verifies synchronisation.' })
})

test('editing the proposal discards an in-flight collection result', async ({ page }) => {
  await seed(page)
  await page.route('**/api/approvals', route => route.fulfill({ json: [] }))
  let finish!: () => void
  const pending = new Promise<void>(resolve => { finish = resolve })
  await page.route('**/api/approvals/collect-baseline', async route => { await pending; await route.fulfill({ status: 201, json: currentCapture() }) })
  await page.goto('/approvals')
  const form = await liveForm(page)
  await form.getByRole('button', { name: 'Collect current settings', exact: true }).click()
  await expect(form.getByRole('status')).toContainText('Collecting supported')
  await form.getByLabel('After: proposed config').fill('clusters: {}')
  finish()
  await expect(form.getByRole('button', { name: 'Collect current settings', exact: true })).toBeEnabled()
  await expect(form.getByText('Current settings collected and retained by the server.', { exact: false })).toHaveCount(0)
  await form.getByRole('button', { name: 'Submit Request' }).click()
  await expect(form.getByRole('alert')).toContainText('Collect a fresh baseline')
})

test('a failed recollection clears an earlier successful capture', async ({ page }) => {
  await seed(page)
  await page.route('**/api/approvals', route => route.fulfill({ json: [] }))
  let calls = 0
  await page.route('**/api/approvals/collect-baseline', route => ++calls === 1
    ? route.fulfill({ status: 201, json: currentCapture() })
    : route.fulfill({ status: 502, json: { error: 'PE baseline collection failed. No baseline was saved.' } }))
  await page.goto('/approvals')
  const form = await liveForm(page)
  const collect = form.getByRole('button', { name: 'Collect current settings', exact: true })
  await collect.click()
  await expect(form.getByRole('status')).toContainText('retained by the server')
  await collect.click()
  await expect(form.getByRole('status')).toContainText('No baseline was saved')
  await form.getByRole('button', { name: 'Submit Request' }).click()
  await expect(form.getByRole('alert')).toContainText('Collect a fresh baseline')
})
