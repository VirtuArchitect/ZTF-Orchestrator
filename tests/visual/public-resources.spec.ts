import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test(`public resources preserve search, media and release access at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 })
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    for (const path of ['documentation/', 'tutorials/', 'releases/', 'tutorials/fleet-handover/', 'tutorials/cluster-workspace/', 'tutorials/connection-profiles/']) {
      await page.goto(path)
      await expect(page.locator('.resource-hero')).toHaveCSS('background-color', 'rgb(16, 38, 64)')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
    await page.goto('documentation/?doc=fleet-operations-handover-guide')
    await expect(page.locator('#document-title')).toContainText('Fleet Operations')
    const selected = await page.locator('#download').getAttribute('href')
    await page.locator('#search').fill('Connection Profiles')
    await expect(page.locator('#documents .document')).toHaveCount(1)
    await page.locator('#documents .document').click()
    await expect(page.locator('#document-title')).toContainText('Connection Profiles')
    await expect(page.locator('#download')).not.toHaveAttribute('href', selected!)
    await expect(page.locator('#word-download')).toHaveAttribute('href', /\.docx$/)
    await page.goto('tutorials/?part=23')
    await expect(page.locator('#title')).toContainText('Cluster Deployment and Pipeline Progress')
    await expect(page.locator('#player')).toBeVisible()
    await expect(page.locator('#chapters button')).toHaveCount(19)
    expect(await page.locator('#parts button').evaluateAll(buttons => buttons.every(button => button.scrollHeight <= button.clientHeight + 1))).toBe(true)
    await expect(page.locator('#downloads')).toContainText('Transcript')
    await page.getByText('Download packs, guides and recording notes', { exact: true }).click()
    await expect(page.locator('#stable-series-zip')).toBeVisible()
    await page.goto('tutorials/fleet-handover/')
    await expect(page.locator('track[srclang=en]')).toHaveAttribute('kind', 'captions')
    await expect(page.locator('#chapters button')).toHaveCount(8)
    const captions = await page.locator('track').getAttribute('src')
    expect((await page.request.get(new URL(captions!, page.url()).href)).status()).toBe(200)
    await page.goto('releases/')
    await expect(page.getByRole('heading', {name:'v1.8.5', exact:true})).toBeVisible()
    await expect(page.getByRole('link', {name:'Stable release and versioned downloads'})).toHaveAttribute('href', /\/releases\/tag\/v1\.8\.5$/)
    expect(await page.locator('script, iframe, form').count()).toBe(0)
    expect(errors).toEqual([])
  })
}
