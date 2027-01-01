const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
require.extensions['.ts'] = (module, filename) => {
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true,
  } })
  module._compile(output.outputText, filename)
}
const { createApprovalBaselineDemo, approvalBaselineExample: example } = require('../../src/demo/approvalBaseline.ts')
const collectBody = () => ({ workflow: example.workflow, configFile: example.configFile,
  configContent: example.configContent, expectedClusterUuid: example.expectedClusterUuid })
const call = (handler, path, body) => handler('/api/approvals/' + path, new Request('https://demo.invalid/api/approvals/' + path, {
  method: 'POST', body: JSON.stringify(body),
}))
const previewBody = capture => ({ workflow: example.workflow, configFile: example.configFile, configContent: example.configContent,
  review: { baselineId: capture.id, rollbackPlan: 'SIMULATED: Restore the original NTP server and verify time synchronisation.' } })

test('fictional collection and matching preview stay in memory with no target request', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('No network is permitted') })
  const handler = createApprovalBaselineDemo()
  const response = await call(handler, 'collect-baseline', collectBody())
  assert.equal(response.status, 201)
  const capture = await response.json()
  assert.equal(capture.simulated, true)
  assert.match(capture.id, /^simulated-/)
  const preview = await call(handler, 'review-preview', previewBody(capture))
  assert.equal(preview.status, 200)
  const packet = await preview.json()
  assert.equal(packet.baseline.status, 'simulated')
  assert.equal(packet.baseline.capturedAt, capture.capturedAt)
  assert.equal(packet.baseline.captureId, capture.id)
  assert.match(packet.limitations, /Nothing was read from Prism Element/)
  assert.match(packet.diff, /-.*192\.0\.2\.20/)
  assert.match(packet.diff, /\+.*192\.0\.2\.21/)
  assert.match(packet.digest, /^simulated-/)
  assert.equal(packet.rollback.sitePlan, previewBody(capture).review.rollbackPlan)
  assert.equal(packet.rollback.automatic, false)
  assert.doesNotMatch(packet.baseline.content, /pe_credential|demo_saved_reference/)
})

test('non-example targets, extra fields and changed UUIDs are rejected without reflection', async () => {
  for (const body of [ { ...collectBody(), configContent: 'clusters: {private-host: {password: private-value}}' },
    { ...collectBody(), expectedClusterUuid: 'different' }, { ...collectBody(), verify_tls: false } ]) {
    const response = await call(createApprovalBaselineDemo(), 'collect-baseline', body)
    assert.equal(response.status, 400)
    assert.doesNotMatch(await response.text(), /private-host|private-value/)
  }
})

test('uncollected, changed, forged and manually overridden previews cannot use the sample evidence', async () => {
  const handler = createApprovalBaselineDemo()
  assert.equal((await call(handler, 'review-preview', previewBody({ id: 'missing' }))).status, 409)
  const capture = await (await call(handler, 'collect-baseline', collectBody())).json()
  const original = previewBody(capture)
  for (const body of [ { ...original, configFile: 'changed.yml' }, { ...original, configContent: example.configContent + '\n' },
    { ...original, workflow: 'cluster-create' }, { ...original, review: { ...original.review, baselineId: 'forged' } },
    { ...original, review: { ...original.review, baselineContent: 'forged: true' } } ]) {
    assert.equal((await call(handler, 'review-preview', body)).status, 409)
  }
})

test('new or failed collections invalidate older captures and expired evidence cannot preview', async t => {
  const handler = createApprovalBaselineDemo()
  const capture = await (await call(handler, 'collect-baseline', collectBody())).json()
  const fresh = await (await call(handler, 'collect-baseline', collectBody())).json()
  assert.equal((await call(handler, 'review-preview', previewBody(capture))).status, 409)
  t.mock.method(Date, 'now', () => Date.parse(fresh.expiresAt) + 1)
  assert.equal((await call(handler, 'review-preview', previewBody(fresh))).status, 409)
  t.mock.restoreAll()
  const last = await (await call(handler, 'collect-baseline', collectBody())).json()
  assert.equal((await call(handler, 'collect-baseline', { ...collectBody(), configFile: 'changed' })).status, 400)
  assert.equal((await call(handler, 'review-preview', previewBody(last))).status, 409)
})

test('malformed, oversized and wrong-method requests fail safely; unrelated routes are not handled', async () => {
  const handler = createApprovalBaselineDemo()
  for (const raw of ['null', '[]', '{', 'x'.repeat(40001)]) {
    const response = await handler('/api/approvals/collect-baseline', new Request('https://demo.invalid/', { method: 'POST', body: raw }))
    assert.equal(response.status, 400)
  }
  assert.equal((await handler('/api/approvals/collect-baseline', new Request('https://demo.invalid/'))).status, 405)
  assert.equal(await handler('/api/unrelated', new Request('https://demo.invalid/')), null)
})
