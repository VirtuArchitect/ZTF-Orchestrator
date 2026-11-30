import { expect, test } from '@playwright/test'

test.skip(!!process.env.ZTF_FIREWALL_PREVIEW_PATH, 'Authentication boundary tests require the normal non-demo app')

// Run against the normal (non-demo) local build, with existing authentication
// API responses stubbed. No real credentials or infrastructure are used.
for (const role of ['anonymous', 'viewer', 'operator', 'admin'] as const) {
  test(`firewall planner preserves the existing ${role} access boundary`, async ({ page }) => {
    await page.route('**/api/**', route => {
      const url = route.request().url()
      if (url.endsWith('/api/auth/me')) return route.fulfill({ json: { username: 'test-user', role } })
      if (url.includes('/api/approvals')) return route.fulfill({ json: [] })
      return route.fulfill({ json: {} })
    })
    await page.route('**/health', route => route.fulfill({ json: { ztf: { installed: true } } }))
    if (role !== 'anonymous') await page.addInitScript(role => {
      window.sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: { sessionToken: 'local-browser-test-token', user: { username: 'test-user', role }, sidebarOpen: true, sidebarPreferenceInitialized: true }, version: 0 }))
    }, role)
    await page.goto('/firewall-planner')
    if (role === 'admin') {
      await expect(page.getByRole('heading', { name: 'Connectivity calculator', exact: true })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Connectivity', exact: true })).toBeVisible()
    } else {
      await expect(page).toHaveURL(role === 'anonymous' ? /\/login$/ : /\/operations$/)
      await expect(page.locator('.connectivity-calculator')).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Connectivity', exact: true })).toHaveCount(0)
    }
  })
}
