import { test, expect, type Page } from '@playwright/test'
import yaml from 'js-yaml'
import { emptyOrganization } from '../../src/utils/credentialOrganization'

async function fixture(page: Page, source: string | null) {
  const config = {
    vault_to_use: source || 'local', ip_allocation_method: 'static',
    vaults: {
      local: { credentials: { existing_pe: { username: 'admin', password: 'fixture-only', purpose: 'retain' } } },
      cyberark: { host: 'vault.example.invalid', cert_file: '/example/cert.pem', key_file: '/example/key.pem', custom: 'retain', credentials: { existing_external: { username: 'external', password: 'fixture-only' } } },
      hashicorp_vault: { endpoint: 'https://vault.example.invalid', credential_ref: 'existing_token', namespace: 'team', custom: 'retain' },
    },
    custom: { keep: true },
  }
  let writes = 0
  let saved: any
  await page.addInitScript(() => sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: { sessionToken: 'fixture', user: { username: 'fixture-admin', role: 'admin' } }, version: 0 })))
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/global-config') {
      if (route.request().method() === 'POST') {
        writes++; saved = yaml.load(route.request().postDataJSON().content)
        return route.fulfill({ json: { success: true } })
      }
      return route.fulfill({ json: { content: source === null ? '' : yaml.dump(config) } })
    }
    if (path === '/api/credential-organization') return route.fulfill({ json: emptyOrganization() })
    if (path === '/api/system/check') return route.fulfill({ json: { checks: [], ztfInstalled: true } })
    if (path === '/api/auth/activity') return route.fulfill({ json: {} })
    expect(route.request().method()).toBe('GET')
    return route.fulfill({ json: {} })
  })
  await page.goto('/global-config')
  await page.getByRole('button', { name: 'Vault Settings', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Save to ZTF' })).toBeEnabled()
  return { config, writes: () => writes, saved: () => saved }
}

test('new configurations default to Local with keyboard-accessible advanced sources collapsed', async ({ page }) => {
  const f = await fixture(page, null)
  await expect(page.getByRole('radio', { name: /^Local/ })).toBeChecked()
  await expect(page.locator('details')).not.toHaveAttribute('open')
  await expect(page.getByRole('radio', { name: /^Environment/ })).not.toBeVisible()
  const summary = page.locator('summary').filter({ hasText: 'Advanced credential sources' })
  await summary.focus(); await page.keyboard.press('Enter')
  await expect(page.getByRole('radio', { name: /^Environment/ })).toBeVisible()
  await summary.focus(); await page.keyboard.press('Enter')
  await expect(page.locator('details')).not.toHaveAttribute('open')
  expect(f.writes()).toBe(0)
})

for (const source of ['cyberark', 'hashicorp_vault']) {
  test(`saved ${source} stays selected and survives collapsing and saving`, async ({ page }) => {
    const f = await fixture(page, source)
    await expect(page.locator('details')).toHaveAttribute('open', '')
    const value = page.locator(`input[name="vaultType"][value="${source}"]`)
    await expect(value).toBeChecked()
    await page.locator('summary').click()
    expect(f.writes()).toBe(0)
    await page.getByRole('button', { name: 'Save to ZTF' }).click()
    await expect.poll(f.writes).toBe(1)
    expect(f.saved().vault_to_use).toBe(source)
    expect(f.saved().vaults).toEqual(f.config.vaults)
    expect(f.saved().custom).toEqual(f.config.custom)
    await page.getByRole('radio', { name: /^Local/ }).check()
    expect(f.writes()).toBe(1)
    await page.getByRole('button', { name: 'Save to ZTF' }).click()
    await expect.poll(f.writes).toBe(2)
    expect(f.saved().vault_to_use).toBe('local')
    expect(f.saved().vaults).toEqual(f.config.vaults)
  })
}
