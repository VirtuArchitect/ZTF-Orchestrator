import { expect, test, type Page } from '@playwright/test'
import { load } from 'js-yaml'

async function seed(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: {
    sessionToken: 'test-token', user: { username: 'test-admin', role: 'admin' }, sidebarOpen: false, settings: {},
  }, version: 0 })))
  await page.route('**/api/**', route => route.fulfill({ json: route.request().url().endsWith('/api/system/check') ? { checks: [], ztfInstalled: true } : [] }))
}

test('creation wizard explicitly opts in and removes the policy when unchecked', async ({ page }) => {
  await seed(page)
  await page.goto('/scripts')
  await page.getByText('Create VM (PE)', { exact: true }).click()
  await page.getByRole('button', { name: 'Load Example', exact: true }).click()
  const check = page.getByLabel('Check existing objects before creation', { exact: true })
  await expect(check).not.toBeChecked()
  await check.check()
  await page.getByRole('button', { name: 'Generate YAML', exact: true }).click()
  const config = page.locator('textarea').first()
  expect(load(await config.inputValue())).toHaveProperty('existing_entity_policy', 'verify-or-create')
  await page.screenshot({ path: 'test-results/existing-entity-wizard.png', fullPage: true })
  await check.uncheck()
  await page.getByRole('button', { name: 'Generate YAML', exact: true }).click()
  expect(load(await config.inputValue())).not.toHaveProperty('existing_entity_policy')
})

test('Configure Cluster retains imported policy and leaves other intent unchanged', async ({ page }) => {
  await seed(page)
  await page.goto('/workflows/config-cluster')
  const input = { existing_entity_policy: 'verify-or-create', skip_pc_registration: true,
    clusters: { '192.0.2.10': { name: 'fixture', pe_credential: 'pe_admin', new_pe_admin_credential: 'pe_admin', containers: [{ name: 'data', replication_factor: 2 }] } } }
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'checked.yml', mimeType: 'text/yaml', buffer: Buffer.from(JSON.stringify(input)) })
  const check = page.getByLabel('Check existing containers and subnets before creation', { exact: true })
  await expect(check).toBeChecked()
  await page.evaluate(() => {
    const original = URL.createObjectURL.bind(URL)
    URL.createObjectURL = blob => { (window as any).exportedConfig = (blob as Blob).text(); return original(blob) }
  })
  await page.getByRole('button', { name: 'Download Config', exact: true }).click()
  expect(load(await page.evaluate(() => (window as any).exportedConfig))).toEqual(input)
  await check.uncheck()
  await page.getByRole('button', { name: 'Download Config', exact: true }).click()
  const { existing_entity_policy, ...legacy } = input
  expect(load(await page.evaluate(() => (window as any).exportedConfig))).toEqual(legacy)
})
