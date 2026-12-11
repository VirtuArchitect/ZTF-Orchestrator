import { expect, test, type Page } from '@playwright/test'

const clusters = [
  { id: 'one', name: 'HCI-01', datacenter: 'DC-North', owner: 'Example team' },
  { id: 'two', name: 'HCI-02', datacenter: 'DC-South', owner: 'Example team' },
]
function snapshot(id: string) {
  return {
    collectedAt: new Date().toISOString(), clusters, cluster: clusters.find(c => c.id === id),
    deployment: id === 'one' ? { id: 'deploy-one', status: 'success' } : null,
    pipeline: { id: 'pipeline-' + id, name: 'Baseline ' + id, source: id === 'one' ? 'recovery_snapshot' : 'saved_definition', completedStages: 999,
      stages: Array.from({ length: 8 }, (_, index) => ({ index, workflow: 'config-cluster', configFile: 'shared.yml', status: id === 'two' || index < 7 ? 'success' : 'failed', jobId: '' })) },
    recoveryRun: id === 'one' ? { id: 'retained-run', status: 'needs_reconciliation', completedSteps: 7, totalSteps: 8 } : null,
    approvals: [{ id: 'pending', status: 'pending' }, { id: 'expired', status: 'expired' }],
    jobs: [{ id: 'explicit-job', status: 'running', association: 'recovery_record' }, { id: 'filename-only', status: 'running', association: 'filename' }],
    nextAction: { title: 'Review retained work', detail: 'Keep completed steps and existing approvals.', target: 'recovery', recordId: 'retained-run' },
  }
}
async function seed(page: Page, role = 'admin') {
  const writes: string[] = [], requests: string[] = []
  let unavailable = false, missing = false
  await page.addInitScript(role => {
    sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: { sessionToken: 'fixture-only', user: { username: 'example-user', role }, sidebarOpen: false, sidebarPreferenceInitialized: true }, version: 0 }))
    localStorage.setItem('ztf-theme-mode', 'light')
  }, role)
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    requests.push(path)
    if (request.method() !== 'GET' && path !== '/api/auth/activity') writes.push(path)
    if (path === '/api/auth/me') return route.fulfill({ json: { username: 'example-user', role } })
    if (path === '/api/access/workspace') return route.fulfill({ json: { user: { role }, capabilities: [], scopes: [], pipelines: [], runs: [], requests: [], recovery: [], drafts: [] } })
    if (path === '/api/operations') return route.fulfill({ json: { revision: 1, collectedAt: new Date().toISOString(), clusters: missing ? [] : clusters, attention: {}, jobs: [], pipelines: [], recoveryProfiles: [], recoveryRuns: [] } })
    const match = path.match(/^\/api\/operations\/clusters\/(one|two)\/workspace$/)
    if (match) return route.fulfill({ status: unavailable ? 503 : 200, json: unavailable ? { error: 'Unavailable' } : snapshot(match[1]) })
    if (path === '/api/system/check') return route.fulfill({ json: { checks: [], ztfInstalled: true } })
    if (path === '/api/settings') return route.fulfill({ json: {} })
    return route.fulfill({ json: [] })
  })
  return { writes, requests, fail: () => { unavailable = true }, remove: () => { missing = true } }
}

test('setup guide opens existing Connection Profiles and keeps readiness unassessed', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/start')
  await page.getByRole('link', { name: 'Open appliance setup guide' }).click()
  await expect(page.getByRole('region', { name: 'Appliance setup steps' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Readiness review' })).toContainText('Not assessed')
  await page.screenshot({ path: 'test-results/start-here-setup.png', fullPage: true, animations: 'disabled' })
  await page.getByRole('link', { name: 'Open Connection Profiles', exact: true }).click()
  await expect(page).toHaveURL(/\/settings\?tab=connections$/)
  await expect(page.getByRole('button', { name: 'Connection Profiles', exact: true })).toHaveClass(/bg-nutanix-blue/)
  await expect(page.getByText('Active Profile', { exact: true })).toBeVisible()
  expect(f.writes).toEqual([])
})

test('existing cluster selection shows explicit evidence and preserves context after reload', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/start')
  await page.getByLabel('Start Here datacentre').selectOption('DC-North')
  await page.getByLabel('Start Here cluster').selectOption('one')
  const region = page.getByRole('region', { name: 'Continue work on a cluster' })
  await expect(region.getByText('7 of 8 stages recorded complete in the recovery snapshot')).toBeVisible()
  await expect(region.getByRole('heading', { name: 'Linked pending approvals (1)' })).toBeVisible()
  await expect(region.getByRole('link', { name: 'Review job explicit-job' })).toBeVisible()
  await expect(region.getByText('filename-only')).toHaveCount(0)
  await expect(region.getByText('999')).toHaveCount(0)
  await expect(region.getByRole('link', { name: 'Review existing recovery run' })).toHaveAttribute('href', '/recovery?run=retained-run')
  await page.reload()
  await expect(page.getByLabel('Start Here cluster')).toHaveValue('one')
  await expect(region.getByRole('link', { name: 'Open cluster workspace' })).toHaveAttribute('href', '/clusters/one')
  await expect(region.getByRole('link', { name: 'Review saved pipeline' })).toHaveAttribute('href', '/pipelines?pipeline=pipeline-one')
  await page.screenshot({ path: 'test-results/start-here-existing-work.png', fullPage: true, animations: 'disabled' })
  expect(f.writes).toEqual([])
  expect(f.requests.filter(p => p.includes('/health') || p.includes('/discover'))).toEqual([])
})

test('switching datacentres never borrows recorded completion from another cluster', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/start?dc=DC-North&cluster=one')
  await expect(page.getByText('7 of 8 stages recorded complete in the recovery snapshot')).toBeVisible()
  await page.getByLabel('Start Here datacentre').selectOption('DC-South')
  await expect(page.getByRole('link', { name: 'Review existing recovery run' })).toHaveCount(0)
  await page.getByLabel('Start Here cluster').selectOption('two')
  await expect(page.getByText('Completion: Not recorded', { exact: true })).toBeVisible()
  await expect(page.getByText('7 of 8 stages recorded complete in the recovery snapshot')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Review saved pipeline' })).toHaveAttribute('href', '/pipelines?pipeline=pipeline-two')
  expect(f.writes).toEqual([])
})

test('failed refresh removes stale progress and review links without rewriting records', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/start?cluster=one')
  await expect(page.getByRole('link', { name: 'Open existing review' })).toBeVisible()
  f.fail()
  await page.getByRole('button', { name: 'Refresh saved records' }).click()
  await expect(page.getByRole('alert')).toContainText('Cluster records are unavailable')
  await expect(page.getByRole('link', { name: 'Open existing review' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Recorded cluster progress' })).toHaveCount(0)
  expect(f.writes).toEqual([])
})

test('a removed or mismatched cluster is not replaced with the first available record', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/start?dc=DC-South&cluster=one')
  await expect(page.getByRole('alert')).toContainText('no longer available')
  await expect(page.getByRole('link', { name: 'Open cluster workspace' })).toHaveCount(0)
  expect(f.requests.some(p => p.endsWith('/workspace'))).toBe(false)
  expect(f.writes).toEqual([])
})

for (const role of ['operator', 'viewer']) test(`${role} retains the scoped Operations boundary`, async ({ page }) => {
  const f = await seed(page, role)
  await page.goto('/start?cluster=one')
  await expect(page).toHaveURL(/\/operations$/)
  await expect(page.getByRole('heading', { name: 'Set up this appliance' })).toHaveCount(0)
  expect(f.requests.some(p => p.startsWith('/api/operations'))).toBe(false)
  expect(f.writes).toEqual([])
})

test('mobile setup and selected-cluster summary fit without claiming guide completion', async ({ page }) => {
  const f = await seed(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('ztf-guide-v1:example-user:deployment', JSON.stringify({ method: 'cluster-create-foundation-vm', step: 6 })))
  await page.goto('/start?cluster=one')
  await expect(page.getByRole('link', { name: 'Open cluster workspace' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Guidance position' })).toContainText('does not show saved configuration, execution completion or readiness')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/start-here-operations-mobile.png', fullPage: true })
  expect(f.writes).toEqual([])
})
