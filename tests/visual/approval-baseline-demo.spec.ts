import { expect, test, type Page } from '@playwright/test'

test.skip(!process.env.ZTF_VISUAL_DEMO, 'Run against the isolated demo build with ZTF_VISUAL_DEMO=true.')

async function openExample(page: Page) {
  await page.goto('./')
  await page.getByRole('link', { name: /Approvals.*open approvals/ }).click()
  await page.getByRole('button', { name: 'Request Approval', exact: true }).click()
  const form = page.getByRole('dialog', { name: 'Request Approval' })
  await form.getByLabel('Baseline source', { exact: true }).selectOption('live_pe')
  await form.getByRole('button', { name: 'Load simulated NTP example', exact: true }).click()
  return form
}

test('simulated collection shows the before-and-after diff without backend or cluster traffic', async ({ page }) => {
  const backendRequests: string[] = []
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (!['127.0.0.1', 'localhost'].includes(url.hostname) || /\/api\//.test(url.pathname)) {
      if (/\/api\//.test(url.pathname) || url.hostname === '192.0.2.10') backendRequests.push(url.href)
      return route.abort()
    }
    return route.continue()
  })
  const form = await openExample(page)
  await expect(form.getByLabel('Workflow', { exact: true })).toHaveValue('config-cluster')
  await form.getByRole('button', { name: 'Collect current settings (simulated)', exact: true }).click()
  await expect(form.getByRole('status')).toContainText('SIMULATED collection complete')
  await expect(form.getByRole('status')).not.toContainText('retained by the server')
  await form.getByRole('button', { name: 'Preview comparison and rollback guidance' }).click()
  const comparison = form.getByRole('region', { name: 'Configuration comparison and rollback' })
  await expect(comparison).toContainText('SIMULATED COLLECTION AND DIFF')
  await expect(comparison.getByRole('heading', { name: 'Before (simulated settings)', exact: true })).toBeVisible()
  await expect(comparison.getByRole('heading', { name: 'After (simulated proposal)', exact: true })).toBeVisible()
  await expect(comparison.getByLabel('Configuration diff')).toContainText('-        "192.0.2.20"')
  await expect(comparison.getByLabel('Configuration diff')).toContainText('+        "192.0.2.21"')
  await expect(comparison).not.toContainText('Verified HTTPS Prism Element readback')
  await expect(form.getByRole('button', { name: 'Submission disabled in demo' })).toBeDisabled()
  const submissionStatus = await page.evaluate(async () => {
    const response = await fetch('/api/approvals', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ review: { baselineId: 'simulated-forged' } }) })
    return response.status
  })
  expect(submissionStatus).toBe(409)
  await page.screenshot({ path: 'test-results/approval-baseline-simulated.png', fullPage: true })
  expect(backendRequests).toEqual([])
  expect(errors).toEqual([])
})

test('edited inputs clear simulated evidence and require the fixed example again', async ({ page }) => {
  const form = await openExample(page)
  await form.getByRole('button', { name: 'Collect current settings (simulated)', exact: true }).click()
  await expect(form.getByRole('status')).toContainText('SIMULATED collection complete')
  await form.getByLabel('After: proposed config (YAML / JSON)', { exact: true }).fill('clusters: {}')
  await form.getByRole('button', { name: 'Preview comparison and rollback guidance' }).click()
  await expect(form.getByRole('alert')).toContainText('Collect a fresh baseline')
  await form.getByRole('button', { name: 'Collect current settings (simulated)', exact: true }).click()
  await expect(form.getByRole('status')).toContainText('Load the simulated NTP example')
  await expect(form.getByRole('region', { name: 'Configuration comparison and rollback' })).toHaveCount(0)
})
