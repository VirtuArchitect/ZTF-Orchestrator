import { expect, test, type Page } from '@playwright/test'

function row(id: string, dc = 'DC-North') {
  return { id, name: 'HCI-' + id, datacenter: dc, owner: 'Example team', state: id === 'one' ? 'needs reconciliation' : 'Saved definition', needsReview: id === 'one',
    activeJobIds: [], pendingApprovalIds: id === 'one' ? ['pending'] : [], deploymentStatus: id === 'one' ? 'success' : 'not_recorded',
    pipeline: { id: 'pipeline-' + id, name: 'Baseline ' + id, source: id === 'one' ? 'recovery_snapshot' : 'saved_definition', completedStages: id === 'one' ? 7 : 0, totalStages: 8 },
    recoveryRun: id === 'one' ? { id: 'retained-run', status: 'needs_reconciliation', completedSteps: 7, totalSteps: 8 } : null,
    evidence: { state: 'not_checked', ageSeconds: null, message: 'No saved observation.' },
    nextReview: { title: id === 'one' ? 'Reconcile existing recovery' : 'Review saved pipeline', detail: 'Existing review only.', target: id === 'one' ? 'recovery' : 'pipeline', recordId: id === 'one' ? 'retained-run' : 'pipeline-' + id } }
}
async function seed(page: Page, role = 'admin', many = false) {
  const unexpectedWrites: string[] = [], requests: string[] = [], posts: { clusterIds: string[]; revision: number }[] = []
  let failed = false, removed = false, conflict = false, malformed = false, delay = false
  let release: (() => void) | undefined
  const rows = many ? Array.from({ length: 51 }, (_, i) => row(String(i))) : [row('one'), row('two', 'DC-West')]
  await page.addInitScript(role => {
    sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: { sessionToken: 'fixture-only', user: { username: 'example-user', role }, sidebarOpen: false, sidebarPreferenceInitialized: true }, version: 0 }))
    localStorage.setItem('ztf-theme-mode', 'light')
  }, role)
  await page.route('**/health', route => route.fulfill({ json: { status: 'healthy', ztf: { installed: true } } }))
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    requests.push(path)
    if (request.method() !== 'GET' && path !== '/api/operations/fleet/checks' && path !== '/api/auth/activity') unexpectedWrites.push(path)
    if (path === '/api/auth/me') return route.fulfill({ json: { username: 'example-user', role } })
    if (path === '/api/access/workspace') return route.fulfill({ json: { user: { role }, capabilities: [], scopes: [], pipelines: [], runs: [], requests: [], recovery: [], drafts: [] } })
    if (path === '/api/operations/fleet') return route.fulfill({ status: failed ? 503 : 200, json: failed ? { error: 'Unavailable' } : { revision: 7, collectedAt: new Date().toISOString(), clusters: removed ? rows.filter(r => r.id !== 'one') : rows, summary: { clusters: rows.length, needsReview: 1, activeJobs: 0, pendingApprovals: 1 } } })
    if (path === '/api/operations/fleet/checks') {
      const body = request.postDataJSON(); posts.push(body)
      if (delay) await new Promise<void>(resolve => { release = resolve })
      return route.fulfill({ status: conflict ? 409 : 200, json: conflict ? { error: 'Changed' } : { revision: 7, checkedAt: new Date().toISOString(), scope: 'saved_records_only', results: body.clusterIds.map((id: string) => {
        const c = rows.find(c => c.id === id)!
        return { id: malformed ? 'another-target' : id, name: c.name, datacenter: c.datacenter, checks: [
          { id: 'configs', label: 'Saved configuration files', status: 'pass', detail: 'Recorded filenames exist; targets and contents were not checked.' },
          { id: 'live', label: 'Live checks', status: 'not_checked', detail: 'No infrastructure was contacted. Licensing advisories are not a blanket Good-health gate.' },
        ] }
      }) } }).catch(() => {})
    }
    return route.fulfill({ json: [] })
  })
  return { unexpectedWrites, requests, posts, fail: () => { failed = true }, recover: () => { failed = false }, remove: () => { removed = true }, conflict: () => { conflict = true }, malformed: () => { malformed = true }, delay: () => { delay = true }, release: () => release?.() }
}

test('fleet shows recorded progress and existing review destinations without writes', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/fleet')
  await expect(page.getByRole('heading', { name: 'Fleet Operations', exact: true })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Managed cluster fleet' })).toContainText('7 of 8 stages recorded complete')
  await expect(page.getByRole('table')).toContainText('Completion: Not recorded')
  await expect(page.getByRole('link', { name: 'Reconcile existing recovery', exact: true })).toHaveAttribute('href', '/recovery?run=retained-run')
  await expect(page.getByRole('link', { name: 'Open HCI-one workspace', exact: true })).toHaveAttribute('href', '/clusters/one')
  await page.getByLabel('Select HCI-one', { exact: true }).check()
  await page.getByRole('button', { name: 'Review selected targets', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Selected targets' })).toContainText('DC-North / HCI-one')
  await page.screenshot({ path: 'test-results/fleet-desktop.png', fullPage: true })
  expect(f.unexpectedWrites).toEqual([]); expect(f.posts).toHaveLength(0)
})

test('filters and selections survive refresh and hidden selections are explicit', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/fleet?dc=DC-North&cluster=one')
  await expect(page.getByLabel('Select HCI-one', { exact: true })).toBeChecked()
  await page.getByLabel('Datacentre', { exact: true }).selectOption('DC-West')
  await expect(page.getByRole('status')).toContainText('1 outside this view')
  await page.getByLabel('Select all visible clusters', { exact: true }).check()
  await page.reload()
  await expect(page.getByRole('status')).toContainText('2 clusters selected; 1 outside this view')
  await expect(page.getByLabel('Datacentre', { exact: true })).toHaveValue('DC-West')
  await page.getByRole('button', { name: 'Review selected targets', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Selected targets' })).toContainText('HCI-one')
  await expect(page.getByRole('region', { name: 'Selected targets' })).toContainText('HCI-two')
  expect(f.unexpectedWrites).toEqual([])
})

test('only the exact selection reaches saved record checks and results are not live readiness', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/fleet?cluster=one&cluster=two')
  await page.getByRole('button', { name: 'Run saved record checks', exact: true }).click()
  const results = page.getByRole('region', { name: 'Saved record check results' })
  await expect(results).toContainText('not a live health, authentication or execution-readiness verdict')
  await expect(results).toContainText('No infrastructure was contacted')
  expect(f.posts).toEqual([{ clusterIds: ['one', 'two'], revision: 7 }])
  await results.screenshot({ path: 'test-results/fleet-check-results.png' })
  await page.getByRole('button', { name: 'Clear selection', exact: true }).click()
  await expect(results).toHaveCount(0)
  expect(f.unexpectedWrites).toEqual([])
})

test('selection change discards an in-flight response for previous targets', async ({ page }) => {
  const f = await seed(page); f.delay()
  await page.goto('/fleet?cluster=one')
  await page.getByRole('button', { name: 'Run saved record checks', exact: true }).click()
  await expect.poll(() => f.posts.length).toBe(1)
  await page.getByLabel('Select HCI-one', { exact: true }).uncheck()
  f.release()
  await expect(page.getByRole('region', { name: 'Saved record check results' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Run saved record checks', exact: true })).toBeDisabled()
  expect(f.unexpectedWrites).toEqual([])
})

test('failed refresh hides stale fleet and check results, and a good reload recovers', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/fleet?cluster=one')
  await page.getByRole('button', { name: 'Run saved record checks', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Saved record check results' })).toBeVisible()
  f.fail(); await page.getByRole('button', { name: 'Refresh saved records', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Fleet records unavailable')
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Saved record check results' })).toHaveCount(0)
  f.recover(); await page.getByRole('button', { name: 'Refresh saved records', exact: true }).click()
  await expect(page.getByRole('table')).toBeVisible()
  expect(f.unexpectedWrites).toEqual([])
})

for (const mode of ['conflict', 'malformed'] as const) test(`${mode} check results never become actionable`, async ({ page }) => {
  const f = await seed(page); f[mode]()
  await page.goto('/fleet?cluster=one')
  await page.getByRole('button', { name: 'Run saved record checks', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(mode === 'conflict' ? 'Cluster records changed' : 'Check results could not be verified')
  await expect(page.getByRole('region', { name: 'Saved record check results' })).toHaveCount(0)
  expect(f.unexpectedWrites).toEqual([])
})

test('more than fifty selected targets are not silently truncated or checked', async ({ page }) => {
  const f = await seed(page, 'admin', true)
  await page.goto('/fleet')
  await page.getByLabel('Select all visible clusters', { exact: true }).check()
  await expect(page.getByRole('alert')).toContainText('No selection has been silently truncated')
  await expect(page.getByRole('button', { name: 'Run saved record checks', exact: true })).toBeDisabled()
  expect(f.posts).toHaveLength(0); expect(f.unexpectedWrites).toEqual([])
})

test('an unavailable selected record is not replaced with another cluster', async ({ page }) => {
  const f = await seed(page); f.remove()
  await page.goto('/fleet?cluster=one')
  await expect(page.getByRole('alert')).toContainText('no other cluster is substituted')
  await expect(page.getByRole('button', { name: 'Run saved record checks', exact: true })).toBeDisabled()
  await expect(page.getByLabel('Select HCI-two', { exact: true })).not.toBeChecked()
  expect(f.posts).toHaveLength(0)
})

for (const role of ['operator', 'viewer']) test(`${role} stays in the assigned Operations workspace`, async ({ page }) => {
  const f = await seed(page, role)
  await page.goto('/fleet?cluster=one')
  await expect(page).toHaveURL(/\/operations$/)
  expect(f.requests.some(p => p.startsWith('/api/operations/fleet'))).toBe(false)
  expect(f.unexpectedWrites).toEqual([])
})

test('mobile fleet controls fit and keep exact selection review available', async ({ page }) => {
  const f = await seed(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/fleet?cluster=one')
  await page.getByRole('button', { name: 'Review selected targets', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Selected targets' })).toContainText('HCI-one')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/fleet-mobile.png', fullPage: true })
  expect(f.unexpectedWrites).toEqual([])
})
