import sample from '../data/approval-review-demo.json'
import type { ApprovalBaselineCapture, ApprovalChangeReview } from '../types'

export const approvalBaselineExample = {
  workflow: 'config-cluster',
  configFile: 'simulated-cluster-ntp.yml',
  configContent: 'clusters:\n  192.0.2.10:\n    name: SIMULATED-CLUSTER\n    pe_credential: demo_saved_reference\n    ntp_servers_list: [192.0.2.21]\n',
  expectedClusterUuid: '12345678-1234-4234-8234-123456789abc',
  rollbackPlan: sample.rollback.sitePlan,
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
})
async function hash(text: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
}

// Browser-memory-only fictional evidence. This module has no target/network client.
export function createApprovalBaselineDemo() {
  let retained: ApprovalBaselineCapture | null = null
  return async (path: string, request: Request): Promise<Response | null> => {
    if (!['/api/approvals/collect-baseline', '/api/approvals/review-preview'].includes(path)) return null
    if (path === '/api/approvals/collect-baseline') retained = null
    if (request.method !== 'POST') return json({ error: 'Simulated collection and preview require POST.' }, 405)
    let body: Record<string, unknown>
    try {
      const raw = await request.text()
      if (raw.length > 40000) throw new Error()
      body = JSON.parse(raw)
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error()
    } catch { return json({ error: 'Invalid simulated request.' }, 400) }
    const example = approvalBaselineExample
    const matchesProposal = body.workflow === example.workflow && body.configFile === example.configFile && body.configContent === example.configContent
    if (path === '/api/approvals/collect-baseline') {
      if (!matchesProposal || body.expectedClusterUuid !== example.expectedClusterUuid
          || Object.keys(body).some(key => !['workflow', 'configFile', 'configContent', 'expectedClusterUuid'].includes(key))) {
        return json({ error: 'SIMULATED example only. Load the simulated NTP example to collect fictional settings. Other inputs are not collected or contacted.' }, 400)
      }
      const capturedAt = new Date().toISOString()
      retained = { id: `simulated-${crypto.randomUUID()}`, simulated: true,
        target: 'https://192.0.2.10:9440', clusterName: 'SIMULATED-CLUSTER', clusterUuid: example.expectedClusterUuid,
        settings: ['ntp_servers_list'], startedAt: capturedAt, capturedAt,
        expiresAt: new Date(Date.now() + 600000).toISOString() }
      return json(retained, 201)
    }
    const review = body.review as Record<string, unknown> | undefined
    if (!matchesProposal || Object.keys(body).some(key => !['workflow', 'configFile', 'configContent', 'review'].includes(key))
        || !review || typeof review !== 'object' || Array.isArray(review)
        || Object.keys(review).some(key => !['baselineId', 'rollbackPlan'].includes(key))
        || !retained || review.baselineId !== retained.id || Date.parse(retained.expiresAt) <= Date.now()) {
      return json({ error: 'SIMULATED preview requires a fresh collection for the unchanged NTP example. Load the example and collect again.' }, 409)
    }
    if (typeof review.rollbackPlan !== 'string' || !review.rollbackPlan.trim() || review.rollbackPlan.length > 6000) {
      return json({ error: 'Add a simulated site recovery plan of up to 6000 characters.' }, 400)
    }
    const capture = retained
    const packet: ApprovalChangeReview = { ...sample,
      workflow: example.workflow, configFile: example.configFile, proposedSha256: await hash(example.configContent),
      baseline: { ...sample.baseline, ...capture, captureId: capture.id, status: 'simulated',
        source: 'SIMULATED browser example. Fictional NTP settings; no cluster contacted.' },
      comparison: 'changed',
      diff: sample.diff.replace('before (operator-supplied)', 'before (SIMULATED settings)').replace('after (proposed)', 'after (SIMULATED proposal)'),
      limitations: 'SIMULATED COLLECTION AND DIFF. Fictional example values only. Nothing was read from Prism Element. No TLS, credentials, cluster identity or readiness has been verified. This preview is not live evidence and cannot authorise execution.',
      rollback: { ...sample.rollback, automatic: false, sitePlan: review.rollbackPlan }, digest: '',
    }
    packet.digest = `simulated-${await hash(JSON.stringify(packet))}`
    return json(packet)
  }
}
