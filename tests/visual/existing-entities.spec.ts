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

test('PC category guard requires exact scope and preserves legacy YAML when disabled', async ({ page }) => {
  await seed(page)
  await page.goto('/scripts')
  await page.getByText('Create Category (PC)', { exact: true }).click()
  await page.getByRole('button', { name: 'Load Example', exact: true }).click()
  const generate = page.getByRole('button', { name: 'Generate YAML', exact: true })
  const config = page.getByPlaceholder(/Shared config passed/)
  await generate.click()
  const legacy = load(await config.inputValue()) as any
  expect(legacy).not.toHaveProperty('existing_entity_policy')
  const check = page.getByLabel('Check existing objects before creation', { exact: true })
  await check.check()
  await expect(page.getByLabel('I understand checked category creation is PC-wide')).not.toBeChecked()
  await expect(page.getByLabel('Verify PC TLS certificate for category checks')).toBeChecked()
  await generate.click()
  await expect(page.getByRole('alert')).toContainText('exact PC UUID')
  expect(load(await config.inputValue())).toEqual(legacy)
  await page.getByLabel('Expected PC UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000001')
  await page.getByLabel('I understand checked category creation is PC-wide').check()
  await page.getByLabel('Verify PC TLS certificate for category checks').uncheck()
  await generate.click()
  await expect(page.getByRole('alert')).toContainText('TLS exception reason')
  await page.getByLabel('Per-run category TLS exception reason').fill('Initial deployment fixture test')
  await generate.click()
  expect(load(await config.inputValue())).toEqual({ ...legacy, existing_entity_policy: 'verify-or-create', pc_api_version: 'v3',
    expected_pc_uuid: '00000000-0000-4000-8000-000000000001', acknowledge_pc_wide: true,
    verify_tls: false, tls_bypass_reason: 'Initial deployment fixture test' })
  await check.uncheck()
  await generate.click()
  expect(load(await config.inputValue())).toEqual(legacy)
})

test('PC image checks require content evidence and exact acknowledged scope', async ({ page }) => {
  await seed(page)
  await page.goto('/scripts')
  await page.getByText('Upload Image (PC)', { exact: true }).click()
  await page.getByRole('button', { name: 'Load Example', exact: true }).click()
  const config = page.getByPlaceholder(/Shared config passed/)
  const generate = page.getByRole('button', { name: 'Generate YAML', exact: true })
  await generate.click()
  const legacy = load(await config.inputValue()) as any
  expect(legacy).not.toHaveProperty('existing_entity_policy')
  await page.getByLabel('Check existing objects before creation', { exact: true }).check()
  await generate.click()
  await expect(page.getByRole('alert')).toContainText('SHA256')
  await page.getByLabel('Image SHA256 (required for existing-object checks)', { exact: true }).fill('a'.repeat(64))
  await page.getByLabel('Exact image size in bytes (required for existing-object checks)', { exact: true }).fill('4096')
  await generate.click()
  await expect(page.getByRole('alert')).toContainText('exact PC UUID')
  await page.getByLabel('Expected PC UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000001')
  await page.getByLabel('I understand checked image creation is PC-wide').check()
  await expect(page.getByLabel('Verify PC TLS certificate for image checks')).toBeChecked()
  await generate.click()
  const checked = load(await config.inputValue()) as any
  expect(checked).toMatchObject({ existing_entity_policy: 'verify-or-create', acknowledge_pc_wide: true, verify_tls: true })
  expect(checked.images[0]).toMatchObject({ sha256: 'a'.repeat(64), size_bytes: 4096 })
  await page.getByLabel('Check existing objects before creation', { exact: true }).uncheck()
  await generate.click()
  expect(load(await config.inputValue())).not.toHaveProperty('existing_entity_policy')
})

for(const name of ['Create VPC (PC)','Create Security Policy (PC)'])test(`named v3 creation wizard: ${name}`,async({page})=>{
  await seed(page)
  await page.goto('/scripts')
  await page.getByText(name,{exact:true}).click()
  await page.getByRole('button',{name:'Load Example',exact:true}).click()
  const generate=page.getByRole('button',{name:'Generate YAML',exact:true})
  await generate.click()
  const config=page.getByPlaceholder(/Shared config passed/)
  expect(load(await config.inputValue())).not.toHaveProperty('existing_entity_policy')
  const check=page.getByLabel('Check existing objects before creation',{exact:true})
  await check.check()
  await expect(page.getByRole('combobox',{name:/PC API contract/})).toBeDisabled()
  await generate.click()
  await expect(page.getByRole('alert')).toContainText('exact PC UUID')
  await page.getByLabel('Expected PC UUID',{exact:true}).fill('00000000-0000-4000-8000-000000000001')
  await page.getByLabel('I understand checked entity creation is PC-wide').check()
  await generate.click()
  const value=load(await config.inputValue()) as any
  expect(value).toMatchObject({pc_api_version:'v3',existing_entity_policy:'verify-or-create',acknowledge_pc_wide:true,verify_tls:true})
  if(name.includes('Security')){expect(value.security_policies[0]).toHaveProperty('is_policy_hitlog_enabled');expect(value.security_policies[0]).not.toHaveProperty('hitlog')}
  await check.uncheck();await generate.click()
  expect(load(await config.inputValue())).not.toHaveProperty('existing_entity_policy')
})
