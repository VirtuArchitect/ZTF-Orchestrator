import { expect, test, type Page } from '@playwright/test'

const vm = '00000000-0000-4000-8000-000000000003'

async function seed(page: Page, required: boolean) {
  await page.addInitScript(() => {
    sessionStorage.setItem('ztf-ui-store', JSON.stringify({ state: { sessionToken: 'fixture-only', user: { username: 'example-admin', role: 'admin' }, sidebarOpen: false, sidebarPreferenceInitialized: true, settings: {} }, version: 0 }))
    localStorage.setItem('ztf-theme-mode', 'light')
  })
  const calls: string[] = []
  let plan: any = null
  let approved = false
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname
    if (path === '/api/reviewed-objects') return route.fulfill({ json: { approvalRequired: required, plans: plan ? [plan] : [], unsupportedCreationActions: ['OtherAction'], coverage: [{ entity: 'PC AHV VM', check: 'verify-or-create', update: 'description only' }] } })
    if (path === '/api/ahv-uplink-migration/credentials') return route.fulfill({ json: { references: [{ reference: 'pc_admin_ref', username: 'admin' }] } })
    if (path === '/api/reviewed-objects/plan') {
      calls.push('preview')
      const intent = route.request().postDataJSON().intent
      plan = { actor: 'example-admin', id: 'plan-1', state: 'review', expiresAt: Date.now() / 1000 + 900, approvalId: '', jobId: null,
        plan: { objectUuid: vm, etag: '"1"', decision: 'UPDATE', impact: 'Description only.', approvalRequired: required,
          intent, before: intent.operation === 'pc-category-description' ? { description: null } : intent.operation === 'pc-vm-sizing' ? { numSockets: 1, numCoresPerSocket: 1, memorySizeBytes: 2147483648 } : { description: 'Original description' }, after: intent.operation === 'pc-vm-sizing' ? { numSockets: intent.num_sockets, numCoresPerSocket: intent.num_cores_per_socket, memorySizeBytes: intent.memory_size_mib * 1048576 } : { description: intent.description } } }
      return route.fulfill({ json: plan, status: 201 })
    }
    if (path === '/api/reviewed-objects/approval') { calls.push('approval'); plan.approvalId = 'approval-1'; return route.fulfill({ json: { id: 'approval-1' }, status: 201 }) }
    if (path === '/api/reviewed-objects/apply') {
      calls.push('apply')
      if (required && !approved) return route.fulfill({ status: 409, json: { error: 'A current approval for this exact plan is required by Governance.' } })
      expect(route.request().postDataJSON()).toEqual({ planId: 'plan-1', confirmation: `${plan.plan.intent.operation === 'pc-image-description' ? 'UPDATE PC IMAGE DESCRIPTION' : plan.plan.intent.operation === 'pc-category-description' ? 'UPDATE PC CATEGORY DESCRIPTION' : plan.plan.intent.operation === 'pc-vm-sizing' ? 'INCREASE VM RESOURCES' : plan.plan.intent.operation === 'pc-vlan-description' ? 'UPDATE SUBNET DESCRIPTION' : 'UPDATE DESCRIPTION'} ${vm}` })
      plan.jobId = 'job-1'; plan.state = 'queued'
      return route.fulfill({ status: 202, json: { id: 'job-1' } })
    }
    return route.fulfill({ json: path === '/api/system/check' ? { checks: [], ztfInstalled: true } : [] })
  })
  return { calls, approve: () => { approved = true } }
}

async function fill(page: Page) {
  await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
  await page.getByLabel('PC credential reference').selectOption('pc_admin_ref')
  await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
  await page.getByLabel('Cluster UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000002')
  await page.getByLabel('VM UUID', { exact: true }).fill(vm)
  await page.getByLabel('Expected VM name').fill('example-vm')
  await page.getByLabel('Requested description').fill('Reviewed description')
}

for (const required of [true, false]) {
  test(`preview, exact confirmation and governance=${required}`, async ({ page }) => {
    const fixture = await seed(page, required)
    await page.goto('/configure/existing-objects')
    await fill(page)
    await page.getByRole('button', { name: 'Preview changes (read-only)', exact: true }).click()
    await expect(page.getByRole('cell', { name: 'Original description', exact: true })).toBeVisible()
    expect(fixture.calls).toEqual(['preview'])
    const apply = page.getByRole('button', { name: 'Apply reviewed description', exact: true })
    await expect(apply).toBeDisabled()
    if (required) {
      await page.getByRole('button', { name: 'Request exact-plan approval' }).click()
      await expect(page.getByText('Approval: approval-1', { exact: false })).toBeVisible()
    } else await expect(page.getByText('Governance does not require approval', { exact: false })).toBeVisible()
    await page.getByLabel(`Type UPDATE DESCRIPTION ${vm}`, { exact: true }).fill(`UPDATE DESCRIPTION ${vm}`)
    if (required) {
      await apply.click()
      await expect(page.getByRole('status')).toContainText('current approval')
      fixture.approve()
    }
    await apply.click()
    await expect(page.getByRole('status')).toContainText('Submitted job job-1')
    await expect(apply).toBeDisabled()
    if (!required) expect(fixture.calls).toEqual(['preview', 'apply'])
    await page.screenshot({ path: `test-results/reviewed-object-governance-${required}.png`, fullPage: true })
  })
}

test('changing intent invalidates the displayed plan and records a per-run TLS exception', async ({ page }) => {
  await seed(page, false)
  await page.goto('/workflows/review-existing-objects')
  await fill(page)
  await page.getByLabel('Verify PC TLS certificate').uncheck()
  await page.getByLabel('Per-run TLS exception reason').fill('Isolated deployment review')
  await page.getByRole('button', { name: 'Preview changes (read-only)' }).click()
  await expect(page.getByRole('button', { name: 'Apply reviewed description' })).toBeVisible()
  await page.getByLabel('Requested description').fill('Different intent')
  await expect(page.getByRole('button', { name: 'Apply reviewed description' })).toHaveCount(0)
})


for (const operation of ['pc-vm-sizing', 'pc-vlan-description']) {
  test(`operation selector, exact scope and confirmation: ${operation}`, async ({ page }) => {
    const fixture = await seed(page, false)
    await page.goto('/configure/existing-objects')
    await page.getByLabel('Update operation', { exact: true }).selectOption(operation)
    await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
    await page.getByLabel('PC credential reference').selectOption('pc_admin_ref')
    await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
    await page.getByLabel('Cluster UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000002')
    const sizing = operation === 'pc-vm-sizing'
    await page.getByLabel(sizing ? 'VM UUID' : 'Subnet UUID', { exact: true }).fill(vm)
    await page.getByLabel(sizing ? 'Expected VM name' : 'Expected subnet name').fill('example-object')
    if (sizing) {
      await expect(page.getByLabel('Requested description')).toHaveCount(0)
      await page.getByLabel('CPU sockets', { exact: true }).fill('2')
      await page.getByLabel('Cores per socket', { exact: true }).fill('2')
      await page.getByLabel('Memory (MiB, whole GiB)', { exact: true }).fill('4096')
    } else await page.getByLabel('Requested description').fill('Reviewed subnet')
    const body = page.waitForRequest(r => new URL(r.url()).pathname === '/api/reviewed-objects/plan')
    await page.getByRole('button', { name: 'Preview changes (read-only)' }).click()
    const intent = (await body).postDataJSON().intent
    expect(intent.operation).toBe(operation)
    expect(Object.hasOwn(intent, sizing ? 'subnet_uuid' : 'vm_uuid')).toBe(false)
    expect(Object.hasOwn(intent, sizing ? 'description' : 'num_sockets')).toBe(false)
    if (sizing) await expect(page.getByRole('cell', { name: '4294967296', exact: true })).toBeVisible()
    const exact = `${sizing ? 'INCREASE VM RESOURCES' : 'UPDATE SUBNET DESCRIPTION'} ${vm}`
    const apply = page.getByRole('button', { name: sizing ? 'Apply reviewed resource increase' : 'Apply reviewed subnet description', exact: true })
    await expect(apply).toBeDisabled()
    await page.getByLabel(`Type ${exact}`, { exact: true }).fill(exact)
    await apply.click()
    await expect(page.getByRole('status')).toContainText('Submitted job job-1')
    expect(fixture.calls).toEqual(['preview', 'apply'])
    await page.getByLabel('Update operation', { exact: true }).selectOption('pc-vm-description')
    await expect(page.getByRole('heading', { name: '2. Review exact differences' })).toHaveCount(0)
    await expect(page.getByLabel('PC HTTPS endpoint')).toBeEmpty()
  })
}


for (const required of [true,false]) {
  test(`PC-wide category metadata scope and governance=${required}`, async ({page}) => {
    const fixture=await seed(page,required)
    await page.goto('/configure/existing-objects')
    await page.getByLabel('Update operation',{exact:true}).selectOption('pc-category-description')
    await expect(page.getByLabel('Cluster UUID',{exact:true})).toHaveCount(0)
    await expect(page.getByLabel('VM UUID',{exact:true})).toHaveCount(0)
    await expect(page.getByLabel('Expected VM name')).toHaveCount(0)
    const ack=page.getByLabel('I understand this category description is PC-wide',{exact:true})
    await expect(ack).not.toBeChecked()
    await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
    await page.getByLabel('PC credential reference').selectOption('pc_admin_ref')
    await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
    await page.getByLabel('Category UUID',{exact:true}).fill(vm)
    await page.getByLabel('Expected category key',{exact:true}).fill('Environment')
    await page.getByLabel('Expected category value',{exact:true}).fill('Production')
    await page.getByLabel('Requested description').fill('Reviewed category description')
    await ack.check()
    const posted=page.waitForRequest(r=>new URL(r.url()).pathname==='/api/reviewed-objects/plan')
    await page.getByRole('button',{name:'Preview changes (read-only)',exact:true}).click()
    const intent=(await posted).postDataJSON().intent
    expect(intent.operation).toBe('pc-category-description')
    expect(intent.acknowledge_pc_wide).toBe(true)
    for (const key of ['cluster_uuid','vm_uuid','subnet_uuid','num_sockets','expected_name']) expect(Object.hasOwn(intent,key)).toBe(false)
    await expect(page.getByRole('cell',{name:'(not set)',exact:true})).toBeVisible()
    await expect(page.getByText('Environment:Production',{exact:true})).toBeVisible()
    const apply=page.getByRole('button',{name:'Apply reviewed category description',exact:true})
    await expect(apply).toBeDisabled()
    if(required){
      await page.getByRole('button',{name:'Request exact-plan approval'}).click()
      fixture.approve()
    }
    await page.getByLabel(`Type UPDATE PC CATEGORY DESCRIPTION ${vm}`,{exact:true}).fill(`UPDATE PC CATEGORY DESCRIPTION ${vm}`)
    await apply.click()
    await expect(page.getByRole('status')).toContainText('Submitted job job-1')
    expect(fixture.calls).toEqual(required?['preview','approval','apply']:['preview','apply'])
    await expect(apply).toBeDisabled()
  })
}

for (const required of [true, false]) {
  test(`PC-wide image description exact scope and governance=${required}`, async ({page}) => {
    const fixture = await seed(page, required)
    await page.goto('/configure/existing-objects')
    await page.getByLabel('Update operation', {exact:true}).selectOption('pc-image-description')
    for (const label of ['Cluster UUID', 'VM UUID', 'Category UUID']) await expect(page.getByLabel(label,{exact:true})).toHaveCount(0)
    const ack=page.getByLabel('I understand this image description is PC-wide',{exact:true})
    await expect(ack).not.toBeChecked()
    await expect(page.getByLabel('Verify PC TLS certificate')).toBeChecked()
    await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
    await page.getByLabel('PC credential reference').selectOption('pc_admin_ref')
    await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
    await page.getByLabel('Image UUID',{exact:true}).fill(vm)
    await page.getByLabel('Expected image name').fill('example-image')
    await page.getByLabel('Requested description').fill('Reviewed image description')
    await ack.check()
    const posted=page.waitForRequest(r=>new URL(r.url()).pathname==='/api/reviewed-objects/plan')
    await page.getByRole('button',{name:'Preview changes (read-only)',exact:true}).click()
    const intent=(await posted).postDataJSON().intent
    expect(intent.operation).toBe('pc-image-description')
    expect(intent.acknowledge_pc_wide).toBe(true)
    for(const key of ['cluster_uuid','vm_uuid','subnet_uuid','category_uuid','expected_key','num_sockets']) expect(Object.hasOwn(intent,key)).toBe(false)
    const apply=page.getByRole('button',{name:'Apply reviewed image description',exact:true})
    await expect(apply).toBeDisabled()
    if(required){ await page.getByRole('button',{name:'Request exact-plan approval'}).click();fixture.approve() }
    await page.getByLabel(`Type UPDATE PC IMAGE DESCRIPTION ${vm}`,{exact:true}).fill(`UPDATE PC IMAGE DESCRIPTION ${vm}`)
    await apply.click()
    await expect(page.getByRole('status')).toContainText('Submitted job job-1')
    await expect(apply).toBeDisabled()
    expect(fixture.calls).toEqual(required?['preview','approval','apply']:['preview','apply'])
    await page.getByLabel('Requested description').fill('Changed intent')
    await expect(apply).toHaveCount(0)
    await page.getByLabel('Update operation',{exact:true}).selectOption('pc-vm-description')
    await expect(page.getByLabel('Image UUID',{exact:true})).toHaveCount(0)
    await expect(page.getByLabel('Cluster UUID',{exact:true})).toBeVisible()
  })
}
