import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'

const samples = JSON.parse(execFileSync('python', ['-c', "import json;from deployment_handover import build;from tests.test_cluster_workspace import fixture_records;print(json.dumps({mode:build('c1',*fixture_records(),{'version':'1.8.5'},anonymise=mask) for mode,mask in [('internal',False),('external',True)]}))"], { encoding: 'utf-8', maxBuffer: 16 * 1024 * 1024 }))
const sample = samples.internal

async function seed(page: import('@playwright/test').Page, role = 'admin') {
  const posts: unknown[] = [], writes: string[] = []; let fail = false, release: (() => void) | undefined, delay = false
  await page.addInitScript(role => {
    sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: { sessionToken: 'fixture-only', user: { username: 'example-user', role }, sidebarOpen: false, sidebarPreferenceInitialized: true }, version: 0 }))
    localStorage.setItem('ztf-theme-mode', 'light')
  }, role)
  await page.route('**/health', route => route.fulfill({ json: { status: 'healthy', ztf: { installed: true } } }))
  await page.route('**/api/**', async route => {
    const r = route.request(), path = new URL(r.url()).pathname
    if (path === '/api/auth/me') return route.fulfill({ json: { username: 'example-user', role } })
    if (path === '/api/access/workspace') return route.fulfill({ json: { user: { role }, capabilities: [], scopes: [], pipelines: [], runs: [], requests: [], recovery: [], drafts: [] } })
    if (path.endsWith('/handover')) {
      posts.push(r.postDataJSON())
      if (delay) await new Promise<void>(resolve => { release = resolve })
      const body = r.postDataJSON()
      const value = body.anonymise ? samples.external : sample
      return route.fulfill({ status: fail ? 503 : 200, json: fail ? { error: 'Unavailable' } : value }).catch(() => {})
    }
    if (r.method() !== 'GET' && path !== '/api/auth/activity') writes.push(path)
    return route.fulfill({ json: [] })
  })
  return { posts, writes, fail: () => { fail = true }, delay: () => { delay = true }, release: () => release?.() }
}

test('explicit generation previews the standard ZTF report and downloads one snapshot', async ({ page }) => {
  const f = await seed(page)
  await page.goto('/clusters/c1/handover')
  await expect(page.getByRole('checkbox')).not.toBeChecked(); expect(f.posts).toHaveLength(0)
  await page.getByRole('button', { name: 'Generate deployment handover', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Generated handover' })).toContainText(sample.fingerprint)
  const frame = page.frameLocator('iframe')
  await expect(frame.getByRole('heading', { name: 'Deployment handover report', exact: true })).toBeVisible()
  await expect(frame.getByRole('cell', { name: 'Baseline', exact: true })).toBeVisible()
  await expect(frame.getByRole('cell', { name: 'Configure Cluster', exact: false })).toContainText('old.yml')
  await expect(frame.getByAltText('Approved ZTF-Orchestrator document cover')).toBeVisible()
  await expect(frame.getByText('Acceptance not evidenced', { exact: true })).toBeVisible()
  for (const [name, extension] of [['Download branded HTML','html'], ['Download JSON evidence','json']]) {
    const pending = page.waitForEvent('download'); await page.getByRole('button', { name, exact: true }).click()
    const download = await pending; expect(download.suggestedFilename()).toBe(`ZTF-Deployment-Handover-${sample.fingerprint.slice(0,12)}.${extension}`)
  }
  expect(f.posts).toEqual([{ anonymise: false }]); expect(f.writes).toEqual([])
  await page.screenshot({ path: 'test-results/deployment-handover-desktop.png', fullPage: true })
})

test('option changes discard old evidence and delayed responses', async ({ page }) => {
  const f = await seed(page); f.delay()
  await page.goto('/clusters/c1/handover')
  await page.getByRole('button', { name: 'Generate deployment handover', exact: true }).click()
  await expect.poll(() => f.posts.length).toBe(1)
  await page.getByRole('checkbox').check(); f.release()
  await expect(page.getByRole('region', { name: 'Generated handover' })).toHaveCount(0)
  await expect(page.getByText('Sharing mode replaces pipeline and workflow names', { exact: false })).toBeVisible()
})

test('backend failure is visible without stale downloads or execution', async ({ page }) => {
  const f = await seed(page); f.fail()
  await page.goto('/clusters/c1/handover')
  await page.getByRole('button', { name: 'Generate deployment handover', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Existing records were not changed')
  await expect(page.getByRole('button', { name: 'Download JSON evidence' })).toHaveCount(0)
  expect(f.writes).toEqual([])
})

test('external sharing explicitly hides pipeline names and configuration filenames', async ({ page }) => {
  const f = await seed(page); await page.goto('/clusters/c1/handover')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Generate deployment handover', exact: true }).click()
  const frame = page.frameLocator('iframe')
  await expect(frame.getByRole('cell', { name: 'Pipeline 1', exact: true })).toBeVisible()
  await expect(frame.getByRole('cell', { name: 'Workflow 1', exact: false })).toContainText('Configuration file 1')
  expect(f.posts).toEqual([{ anonymise: true }])
})

test('mobile options do not overflow', async ({ page }) => {
  await seed(page); await page.setViewportSize({ width:390, height:844 }); await page.goto('/clusters/c1/handover')
  await expect(page.getByRole('heading', { name: 'Deployment handover', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

for (const role of ['operator','viewer']) test(`${role} retains the scoped workspace`, async ({ page }) => {
  const f = await seed(page,role); await page.goto('/clusters/c1/handover'); await expect(page).toHaveURL(/\/operations$/)
  expect(f.posts).toHaveLength(0)
})
