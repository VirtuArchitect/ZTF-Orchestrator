import { expect, test } from '@playwright/test'

const id = '00000000-0000-4000-8000-000000000003'
const operations = [
  ['pc-vm-resize', 'RESIZE POWERED-OFF VM', 'Apply reviewed resource resize'],
  ['pc-vm-rename', 'RENAME PC VM', 'Apply reviewed name change'],
  ['pc-vlan-rename', 'RENAME PC VLAN SUBNET', 'Apply reviewed name change'],
  ['pc-image-rename', 'RENAME PC IMAGE', 'Apply reviewed name change'],
] as const

for (const [operation, confirmation, button] of operations) for (const required of [false, true]) {
  test(`${operation} exact intent and governance=${required}`, async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: {
        sessionToken: 'fixture-only', user: { username: 'example-admin', role: 'admin' },
        sidebarOpen: false, sidebarPreferenceInitialized: true, settings: {},
      }, version: 0 }))
      localStorage.setItem('ztf-theme-mode', 'light')
    })
    let plan: any = null
    let approved = false
    const calls: string[] = []
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/reviewed-objects') return route.fulfill({ json: { approvalRequired: required, plans: plan ? [plan] : [], unsupportedCreationActions: [], coverage: [] } })
      if (path === '/api/ahv-uplink-migration/credentials') return route.fulfill({ json: { references: [{ reference: 'pc_admin', username: 'admin' }] } })
      if (path === '/api/reviewed-objects/plan') {
        calls.push('preview')
        const intent = route.request().postDataJSON().intent
        expect(intent.operation).toBe(operation)
        expect(intent).not.toHaveProperty('description')
        if (operation === 'pc-vm-resize') {
          expect(intent.acknowledge_guest_requirements).toBe(true)
          expect(intent).not.toHaveProperty('new_name')
        } else {
          expect(intent.acknowledge_name_references).toBe(true)
          expect(intent.new_name).toBe('reviewed-new-name')
          expect(intent).not.toHaveProperty('acknowledge_guest_requirements')
        }
        plan = { actor: 'example-admin', id: 'fixture-plan', state: 'review', expiresAt: Date.now() / 1000 + 900,
          approvalId: '', jobId: null, plan: { version: 5, objectUuid: id, etag: '"1"', approvalRequired: required,
            intent, impact: 'Fixture review only.', decision: 'UPDATE',
            before: operation === 'pc-vm-resize' ? { memorySizeBytes: 4294967296 } : { name: 'example-object' },
            after: operation === 'pc-vm-resize' ? { memorySizeBytes: 1073741824 } : { name: 'reviewed-new-name' } } }
        return route.fulfill({ status: 201, json: plan })
      }
      if (path === '/api/reviewed-objects/approval') {
        calls.push('approval'); plan.approvalId = 'fixture-approval'
        return route.fulfill({ status: 201, json: { id: plan.approvalId } })
      }
      if (path === '/api/reviewed-objects/apply') {
        expect(route.request().postDataJSON()).toEqual({ planId: plan.id, confirmation: `${confirmation} ${id}` })
        if (required && !approved) return route.fulfill({ status: 409, json: { error: 'A current independent approval is required.' } })
        calls.push('apply'); plan.state = 'queued'; plan.jobId = 'fixture-job'
        return route.fulfill({ status: 202, json: { id: plan.jobId } })
      }
      return route.fulfill({ json: path === '/api/system/check' ? { ztfInstalled: true, checks: [] } : [] })
    })
    await page.goto('/configure/existing-objects')
    await page.getByLabel('Update operation', { exact: true }).selectOption(operation)
    await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
    await page.getByLabel('PC credential reference').selectOption('pc_admin')
    await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
    if (operation === 'pc-image-rename') {
      await page.getByLabel('Image UUID', { exact: true }).fill(id)
      await page.getByLabel('Expected image name').fill('example-object')
      await page.getByLabel('I understand this image name change is PC-wide').check()
    } else {
      await page.getByLabel('Cluster UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000002')
      await page.getByLabel(operation === 'pc-vlan-rename' ? 'Subnet UUID' : 'VM UUID', { exact: true }).fill(id)
      await page.getByLabel(operation === 'pc-vlan-rename' ? 'Expected subnet name' : 'Expected VM name').fill('example-object')
    }
    if (operation === 'pc-vm-resize') {
      await page.getByLabel('CPU sockets', { exact: true }).fill('1')
      await page.getByLabel('Cores per socket', { exact: true }).fill('1')
      await page.getByLabel('Memory (MiB, whole GiB)').fill('1024')
      await page.getByLabel('The requested resources meet guest and application requirements').check()
    } else {
      await page.getByLabel('Requested new name').fill('reviewed-new-name')
      await page.getByLabel('I have reviewed external name-based references').check()
    }
    await expect(page.getByLabel('Verify PC TLS certificate', { exact: true })).toBeChecked()
    await page.getByRole('button', { name: 'Preview changes (read-only)', exact: true }).click()
    const apply = page.getByRole('button', { name: button, exact: true })
    await expect(apply).toBeDisabled()
    if (required) await page.getByRole('button', { name: 'Request exact-plan approval' }).click()
    await page.getByLabel(`Type ${confirmation} ${id}`, { exact: true }).fill(`${confirmation} ${id}`)
    if (required) {
      await apply.click()
      await expect(page.getByRole('status')).toContainText('independent approval')
      approved = true
    }
    await apply.click()
    await expect(page.getByRole('status')).toContainText('Submitted job fixture-job')
    await expect(apply).toBeDisabled()
    expect(calls).toEqual(required ? ['preview', 'approval', 'apply'] : ['preview', 'apply'])
  })
}
