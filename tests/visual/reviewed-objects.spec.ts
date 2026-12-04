import { expect, test, type Page } from '@playwright/test'

const vm = '00000000-0000-4000-8000-000000000003'

async function seed(page: Page, required: boolean) {
  await page.addInitScript(() => {
    sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: { sessionToken: 'fixture-only', user: { username: 'example-admin', role: 'admin' }, sidebarOpen: false, sidebarPreferenceInitialized: true, settings: {} }, version: 0 }))
    localStorage.setItem('ztf-theme-mode', 'light')
  })
  const calls: string[] = []
  let plan: any = null
  let approved = false
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/reviewed-objects') return route.fulfill({ json: { approvalRequired: required, plans: plan ? [plan] : [], unsupportedCreationActions: ['OtherAction'], coverage: [{ entity: 'PC AHV VM', check: 'verify-or-create', update: 'description only' }] } })
    if (path === '/api/ahv-uplink-migration/credentials') return route.fulfill({ json: { references: [{ reference: 'pc_admin_ref', username: 'admin' }] } })
    if (path === '/api/reviewed-objects/plan') {
      calls.push('preview')
      const intent = route.request().postDataJSON().intent
      plan = { actor: 'example-admin', id: 'plan-1', state: 'review', expiresAt: Date.now() / 1000 + 900, approvalId: '', jobId: null,
        plan: { objectUuid: vm, etag: '"1"', decision: 'UPDATE', impact: 'Description only.', approvalRequired: required,
          intent, before: { description: 'Original description' }, after: { description: intent.description } } }
      return route.fulfill({ json: plan, status: 201 })
    }
    if (path === '/api/reviewed-objects/approval') { calls.push('approval'); plan.approvalId = 'approval-1'; return route.fulfill({ json: { id: 'approval-1' }, status: 201 }) }
    if (path === '/api/reviewed-objects/apply') {
      calls.push('apply')
      if (required && !approved) return route.fulfill({ status: 409, json: { error: 'A current approval for this exact plan is required by Governance.' } })
      expect(route.request().postDataJSON()).toEqual({ planId: 'plan-1', confirmation: `UPDATE DESCRIPTION ${vm}` })
      plan.jobId = 'job-1'; plan.state = 'queued'
      return route.fulfill({ status: 202, json: { id: 'job-1' } })
    }
    return route.fulfill({ json: path === '/api/system/check' ? { checks: [], ztfInstalled: true } : [] })
  })
  return { calls, approve: () => { approved = true } }
}

async function fill(page: Page) {
  await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
  await page.getByLabel('PC credential reference').selectOption('pc_admin_ref')
  await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
  await page.getByLabel('Cluster UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000002')
  await page.getByLabel('VM UUID', { exact: true }).fill(vm)
  await page.getByLabel('Expected VM name').fill('example-vm')
  await page.getByLabel('Requested description').fill('Reviewed description')
}

for (const required of [true, false]) {
  test(`preview, exact confirmation and governance=${required}`, async ({ page }) => {
    const fixture = await seed(page, required)
    await page.goto('/configure/existing-objects')
    await fill(page)
    await page.getByRole('button', { name: 'Preview changes (read-only)', exact: true }).click()
    await expect(page.getByRole('cell', { name: 'Original description', exact: true })).toBeVisible()
    expect(fixture.calls).toEqual(['preview'])
    const apply = page.getByRole('button', { name: 'Apply reviewed description', exact: true })
    await expect(apply).toBeDisabled()
    if (required) {
      await page.getByRole('button', { name: 'Request exact-plan approval' }).click()
      await expect(page.getByText('Approval: approval-1', { exact: false })).toBeVisible()
    } else await expect(page.getByText('Governance does not require approval', { exact: false })).toBeVisible()
    await page.getByLabel(`Type UPDATE DESCRIPTION ${vm}`, { exact: true }).fill(`UPDATE DESCRIPTION ${vm}`)
    if (required) {
      await apply.click()
      await expect(page.getByRole('status')).toContainText('current approval')
      fixture.approve()
    }
    await apply.click()
    await expect(page.getByRole('status')).toContainText('Submitted job job-1')
    await expect(apply).toBeDisabled()
    if (!required) expect(fixture.calls).toEqual(['preview', 'apply'])
    await page.screenshot({ path: `test-results/reviewed-object-governance-${required}.png`, fullPage: true })
  })
}

test('changing intent invalidates the displayed plan and records a per-run TLS exception', async ({ page }) => {
  await seed(page, false)
  await page.goto('/workflows/review-existing-objects')
  await fill(page)
  await page.getByLabel('Verify PC TLS certificate').uncheck()
  await page.getByLabel('Per-run TLS exception reason').fill('Isolated deployment review')
  await page.getByRole('button', { name: 'Preview changes (read-only)' }).click()
  await expect(page.getByRole('button', { name: 'Apply reviewed description' })).toBeVisible()
  await page.getByLabel('Requested description').fill('Different intent')
  await expect(page.getByRole('button', { name: 'Apply reviewed description' })).toHaveCount(0)
})
