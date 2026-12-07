import { expect, test } from '@playwright/test'

test.skip(!process.env.ZTF_VISUAL_DEMO, 'Run against the isolated demo build with ZTF_VISUAL_DEMO=true.')

test('public demo previews are labelled simulated and never approve or apply updates', async ({ page }) => {
  const errors: string[] = []
  const apiRequests: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (new URL(request.url()).pathname.includes('/api/')) apiRequests.push(request.url()) })
  await page.goto('./')
  await page.getByRole('link', { name: 'Configure an Existing Cluster', exact: false }).click()
  await page.getByRole('link', { name: 'Review Existing Objects', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review Existing Objects', exact: true })).toBeVisible()
  await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
  await page.getByLabel('PC credential reference').selectOption({ index: 1 })
  await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
  await page.getByLabel('Cluster UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000002')
  await page.getByLabel('VM UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000003')
  await page.getByLabel('Expected VM name').fill('example-vm')
  await page.getByLabel('Requested description').fill('Demo description')
  await page.getByRole('button', { name: 'Preview changes (read-only)' }).click()
  await expect(page.getByText('SIMULATED_PREVIEW', { exact: true })).toBeVisible()
  await expect(page.getByText('Simulated illustration only.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Apply reviewed description' })).toBeDisabled()
  const statuses = await page.evaluate(async () => {
    const result = []
    for (const action of ['approval', 'apply', 'reconcile']) {
      const response = await fetch('/api/reviewed-objects/' + action, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      result.push(response.status)
    }
    return result
  })
  expect(statuses).toEqual([403, 403, 403])
  await page.getByLabel('Update operation', { exact: true }).selectOption('pc-image-description')
  await expect(page.getByLabel('Cluster UUID', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Image UUID', { exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'PC disk / ISO image', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Preview changes (read-only)' }).click()
  await expect(page.getByText('SIMULATED_PREVIEW', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Apply reviewed image description', exact: true })).toBeDisabled()
  expect(apiRequests).toEqual([])
  expect(errors).toEqual([])
})

test('new name and reduction previews remain simulated with execution disabled', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => { if (new URL(request.url()).pathname.includes('/api/')) requests.push(request.url()) })
  await page.goto('./')
  await page.getByRole('link', { name: 'Configure an Existing Cluster', exact: false }).click()
  await page.getByRole('link', { name: 'Review Existing Objects', exact: true }).click()
  for (const operation of ['pc-vm-rename', 'pc-vlan-rename', 'pc-image-rename', 'pc-vm-resize']) {
    await page.getByLabel('Update operation', { exact: true }).selectOption(operation)
    await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
    await page.getByLabel('PC credential reference').selectOption({ index: 1 })
    await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
    if (operation === 'pc-image-rename') {
      await page.getByLabel('Image UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000003')
      await page.getByLabel('Expected image name').fill('example-old')
      await page.getByLabel('I understand this image name change is PC-wide').check()
    } else {
      await page.getByLabel('Cluster UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000002')
      await page.getByLabel(operation === 'pc-vlan-rename' ? 'Subnet UUID' : 'VM UUID', { exact: true }).fill('00000000-0000-4000-8000-000000000003')
      await page.getByLabel(operation === 'pc-vlan-rename' ? 'Expected subnet name' : 'Expected VM name').fill('example-old')
    }
    if (operation === 'pc-vm-resize') {
      await page.getByLabel('CPU sockets', { exact: true }).fill('1')
      await page.getByLabel('Cores per socket', { exact: true }).fill('1')
      await page.getByLabel('Memory (MiB, whole GiB)').fill('1024')
      await page.getByLabel('The requested resources meet guest and application requirements').check()
    } else {
      await page.getByLabel('Requested new name').fill('example-new')
      await page.getByLabel('I have reviewed external name-based references').check()
    }
    await page.getByRole('button', { name: 'Preview changes (read-only)', exact: true }).click()
    await expect(page.getByText('SIMULATED_PREVIEW', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: operation === 'pc-vm-resize' ? 'Apply reviewed resource resize' : 'Apply reviewed name change', exact: true })).toBeDisabled()
    await expect(page.getByRole('cell', { name: operation === 'pc-vm-resize' ? '1073741824' : 'example-new', exact: true })).toBeVisible()
  }
  expect(requests).toEqual([])
})


test('v3 name and cold sizing demo previews never enable execution', async ({page}) => {
  const requests:string[]=[]
  page.on('request',request=>{if(new URL(request.url()).pathname.includes('/api/'))requests.push(request.url())})
  await page.goto('./')
  await page.getByRole('link',{name:'Configure an Existing Cluster',exact:false}).click()
  await page.getByRole('link',{name:'Review Existing Objects',exact:true}).click()
  for(const operation of ['pc-v3-rename','pc-v3-vm-resize']) {
    await page.getByLabel('Update operation',{exact:true}).selectOption(operation)
    await page.getByLabel('PC HTTPS endpoint').fill('https://pc.example.com:9440')
    await page.getByLabel('PC credential reference').selectOption({index:1})
    await page.getByLabel('Expected PC UUID').fill('00000000-0000-4000-8000-000000000001')
    await page.getByLabel('Object UUID',{exact:true}).fill('00000000-0000-4000-8000-000000000003')
    await page.getByLabel('Expected object name').fill('example-old')
    await page.getByLabel('I understand this v3 correction targets one exact PC-wide object').check()
    if(operation==='pc-v3-rename') {
      await page.getByLabel('Requested new name').fill('example-new')
      await page.getByLabel('I have reviewed external name-based references').check()
    } else {
      await page.getByLabel('Cluster UUID',{exact:true}).fill('00000000-0000-4000-8000-000000000002')
      await page.getByLabel('The requested resources meet guest and application requirements').check()
    }
    await page.getByRole('button',{name:'Preview changes (read-only)',exact:true}).click()
    await expect(page.getByText('SIMULATED_PREVIEW',{exact:true})).toBeVisible()
    await expect(page.getByRole('button',{name:operation==='pc-v3-rename'?'Apply reviewed name change':'Apply reviewed resource resize',exact:true})).toBeDisabled()
    await expect(page.getByRole('cell',{name:operation==='pc-v3-rename'?'example-new':'4096',exact:true})).toBeVisible()
  }
  expect(requests).toEqual([])
})
