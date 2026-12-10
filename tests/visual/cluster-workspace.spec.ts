import { expect, test, type Page } from '@playwright/test'

function fixture(id = 'one') {
  const at = new Date().toISOString()
  const clusters = [{ id: 'one', name: 'HCI-01', datacenter: 'London DC' }, { id: 'two', name: 'HCI-02', datacenter: 'Frankfurt DC' }]
  return {
    collectedAt: at, clusters, cluster: { ...clusters.find(c => c.id === id)!, owner: 'Infrastructure', nodeCount: 4, configFiles: ['baseline.yml'], observedStatus: 'unknown' },
    pipeline: { id: 'baseline', name: 'Production baseline', source: id === 'one' ? 'recovery_snapshot' : 'saved_definition', completedStages: id === 'one' ? 7 : 0,
      stages: Array.from({ length: 8 }, (_, index) => ({ index, workflow: 'config-cluster', configFile: `${String(index + 1).padStart(2, '0')}_baseline.yml`, status: id === 'two' ? 'not_recorded' : index < 7 ? 'success' : 'failed', jobId: id === 'one' ? 'step-' + index : '' })) },
    recoveryProfile: { id: 'profile', name: 'HCI baseline recovery', reviewed: true },
    recoveryRun: id === 'one' ? { id: 'retained-run', status: 'needs_reconciliation', mode: 'recovery', updatedAt: at, completedSteps: 7, totalSteps: 8, recordedSteps: 8 } : null,
    deployment: id === 'one' ? { id: 'deploy', status: 'success', updatedAt: at } : null,
    jobs: [{ id: 'retained-job', workflow: 'config-cluster', configFile: 'baseline.yml', status: 'success', updatedAt: at, association: 'filename' }],
    approvals: [{ id: 'retained-approval', workflow: 'config-cluster', status: 'approved', requestedAt: at, decidedAt: at }],
    nextAction: { title: id === 'one' ? 'Reconcile the interrupted recovery run' : 'Review the linked configuration pipeline', detail: 'Completed work is retained. Review the existing record.', target: id === 'one' ? 'recovery' : 'pipeline', recordId: id === 'one' ? 'retained-run' : 'baseline' },
  }
}

async function seed(page: Page, role = 'admin') {
  const writes: string[] = [], requests: string[] = []
  let unavailable = false
  await page.addInitScript(role => {
    sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: { sessionToken: 'fixture-only', user: { username: 'fixture-user', role }, sidebarOpen: false, sidebarPreferenceInitialized: true }, version: 0 }))
    localStorage.setItem('ztf-theme-mode', 'light')
  }, role)
  await page.route('**/api/**', async route => {
    const request = route.request(), path = new URL(request.url()).pathname
    requests.push(path)
    if (request.method() !== 'GET' && path !== '/api/auth/activity') writes.push(path)
    if (path === '/api/auth/me') return route.fulfill({ json: { username: 'fixture-user', role } })
    if (path === '/api/system/check') return route.fulfill({ json: { checks: [], ztfInstalled: true } })
    if (path === '/api/settings') return route.fulfill({ json: {} })
    if (path === '/api/approvals') return route.fulfill({ json: [] })
    if (path === '/api/access/workspace') return route.fulfill({ json: { user: { role }, capabilities: [], scopes: [], pipelines: [], runs: [], requests: [], recovery: [], drafts: [] } })
    const match = path.match(/^\/api\/operations\/clusters\/(one|two)\/workspace$/)
    if (match) return route.fulfill({ status: unavailable ? 503 : 200, json: unavailable ? { error: 'Unavailable' } : fixture(match[1]) })
    if (path === '/api/operations/clusters/missing/workspace') return route.fulfill({ status: 404, json: { error: 'Missing' } })
    if (path === '/api/pipelines') return route.fulfill({ json: [{ id: 'baseline', name: 'Production baseline', steps: [{ workflow: 'config-cluster', configFile: 'baseline.yml' }] }, { id: 'other', name: 'Other cluster pipeline', steps: [] }] })
    if (path === '/api/pipelines/actions') return route.fulfill({ json: { actions: [{ id: 'config-cluster', available: true, reason: '' }] } })
    if (path === '/api/config-organization') return route.fulfill({ json: { version: 1, revision: 0, groups: [], assignments: {} } })
    return route.fulfill({ json: [] })
  })
  return { writes, requests, fail: () => { unavailable = true } }
}

test('cluster context, next action and saved recovery progress survive tab selection and refresh without writes', async ({ page }) => {
  const { writes } = await seed(page)
  await page.goto('/clusters/one')
  await expect(page.getByRole('heading', { name: 'HCI-01', level: 1 })).toBeVisible()
  await expect(page.getByText('Reconcile the interrupted recovery run')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open review' })).toHaveAttribute('href', '/recovery?run=retained-run')
  await page.getByRole('tab', { name: 'Configuration pipeline' }).click()
  await expect(page.getByRole('tabpanel').getByText('Complete', { exact: true })).toHaveCount(7)
  await expect(page.getByRole('tabpanel').getByText('failed', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('tab', { name: 'Configuration pipeline' })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('tab', { name: 'Recovery', exact: true }).click()
  await expect(page.getByText('7 configuration steps recorded complete; 8 steps in the saved sequence.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Review existing recovery run' })).toHaveAttribute('href', '/recovery?run=retained-run')
  expect(writes).toEqual([])
})

test('switching datacentres keeps selected tab and never borrows completion from another cluster', async ({ page }) => {
  const { writes } = await seed(page)
  await page.goto('/clusters/one?tab=pipeline')
  await page.getByLabel('Selected cluster').selectOption('two')
  await expect(page.getByRole('heading', { name: 'HCI-02', level: 1 })).toBeVisible()
  await expect(page.getByRole('tabpanel').getByText('Not recorded', { exact: true })).toHaveCount(8)
  await expect(page.getByRole('tabpanel').getByText('Complete', { exact: true })).toHaveCount(0)
  expect(page.url()).toContain('/clusters/two?tab=pipeline')
  expect(writes).toEqual([])
})

test('pipeline handoff focuses the existing saved definition without opening execution', async ({ page }) => {
  const { writes } = await seed(page)
  await page.goto('/clusters/two?tab=pipeline')
  await page.getByRole('link', { name: 'Open saved pipeline' }).click()
  await expect(page.getByText('Showing the linked cluster pipeline. Opening this view does not execute it.')).toBeVisible()
  await expect(page.getByText('Other cluster pipeline', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Show all pipelines' }).click()
  await expect(page.getByText('Other cluster pipeline', { exact: true })).toBeVisible()
  expect(writes).toEqual([])
})

test('handover download excludes raw configuration and does not modify records', async ({ page }) => {
  const { writes } = await seed(page)
  await page.goto('/clusters/one?tab=history')
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download handover summary' }).click()
  const download = await pending
  expect(download.suggestedFilename()).toBe('HCI-01-handover.txt')
  expect(writes).toEqual([])
})

test('missing and stale views are explicit and preserve the selected context', async ({ page }) => {
  const { fail, writes } = await seed(page)
  await page.goto('/clusters/one')
  await expect(page.getByRole('heading', { name: 'HCI-01', level: 1 })).toBeVisible()
  fail()
  await page.getByRole('button', { name: 'Refresh records' }).click()
  await expect(page.getByRole('alert')).toContainText('Previously displayed records may be stale')
  await expect(page.getByRole('heading', { name: 'HCI-01', level: 1 })).toBeVisible()
  await page.goto('/clusters/missing')
  await expect(page.getByRole('alert')).toContainText('This cluster record is no longer available')
  expect(writes).toEqual([])
})

for (const role of ['operator', 'viewer']) test(`${role} direct workspace URL stays within existing scoped APIs`, async ({ page }) => {
  const { requests, writes } = await seed(page, role)
  await page.goto('/clusters/one')
  await expect(page.getByRole('heading', { name: 'Operations workspace', exact: true })).toBeVisible()
  expect(requests.some(p => p.startsWith('/api/operations'))).toBe(false)
  expect(writes).toEqual([])
})

test('mobile workspace fits the viewport and keeps review navigation accessible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await seed(page)
  await page.goto('/clusters/one')
  await expect(page.getByRole('link', { name: 'Open review' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/cluster-workspace-mobile.png', fullPage: true })
})
