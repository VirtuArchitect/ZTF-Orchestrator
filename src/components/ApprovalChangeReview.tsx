import type { ApprovalChangeReview as Review } from '../types'

export default function ApprovalChangeReview({ review }: { review: Review }) {
  const simulated = review.baseline.status === 'simulated'
  return <section aria-label="Configuration comparison and rollback" className="space-y-4 rounded-lg border border-border p-4">
    <h3 className="font-semibold text-gray-100">Before and after configuration</h3>
    <p className="text-sm text-amber-300">{review.limitations}</p>
    {review.baseline.status !== 'unavailable' ? <>
      <p className="text-sm text-gray-300">{simulated ? 'SIMULATED baseline' : review.baseline.status === 'server_collected' ? 'Server-collected baseline' : 'Operator-supplied baseline'}: {review.baseline.source}<br />
        Captured: {review.baseline.capturedAt}. Confirm target, scope and freshness independently.</p>
      {(review.baseline.status === 'server_collected' || simulated) && <p className="text-sm text-gray-300">
        Target: {review.baseline.target} | Cluster: {review.baseline.clusterName} ({review.baseline.clusterUuid})<br />
        {simulated ? 'Simulated scope' : 'Readback scope'}: {review.baseline.settings?.join(', ')}<br />
        Collection started: {review.baseline.startedAt}. Expires: {review.baseline.expiresAt}. Recollect and request fresh approval if expired.
      </p>}
      <div className="grid md:grid-cols-2 gap-3">
        {[[simulated ? 'Before (simulated settings)' : review.baseline.status === 'server_collected' ? 'Before (PE readback)' : 'Before (supplied)', review.baseline.content], [simulated ? 'After (simulated proposal)' : 'After (proposed)', review.proposed]].map(([label, value]) => <div key={label}>
          <h4 className="text-xs text-gray-400 mb-1">{label}</h4>
          <pre className="bg-gray-950 p-3 rounded text-xs text-gray-300 overflow-auto max-h-64 whitespace-pre-wrap break-words">{value}</pre>
        </div>)}
      </div>
      <h4 className="text-sm font-medium text-gray-200">Configuration diff</h4>
      {review.diff ? <pre aria-label="Configuration diff" className="bg-gray-950 p-3 rounded text-xs overflow-auto max-h-80 whitespace-pre-wrap break-words">
        {review.diff.split('\n').map((line, i) => <span key={i} className={line.startsWith('+') ? 'text-emerald-300' : line.startsWith('-') ? 'text-red-300' : 'text-gray-300'}>{line}{'\n'}</span>)}
      </pre> : <p className="text-sm text-amber-300">No visible difference in the normalised, masked configuration. This does not prove that execution has no effect.</p>}
    </> : <>
      <p role="note" className="text-sm text-amber-300">Baseline unavailable. No before-and-after diff can be established. Review this uncertainty before approving.</p>
      <h4 className="text-xs text-gray-400">After (proposed)</h4>
      <pre className="bg-gray-950 p-3 rounded text-xs text-gray-300 overflow-auto max-h-64 whitespace-pre-wrap break-words">{review.proposed}</pre>
    </>}
    <h3 className="font-semibold text-gray-100">Workflow-specific rollback: {review.rollback.category}</h3>
    <p className="text-sm text-amber-300">Manual guidance only. No automatic rollback or recovery execution is provided by this review.</p>
    <ol className="list-decimal pl-5 text-sm text-gray-300 space-y-2">{review.rollback.steps.map(step => <li key={step}>{step}</li>)}</ol>
    <div><h4 className="text-sm font-medium text-gray-200 mb-1">Requester-supplied site recovery plan</h4>
      <p className="text-sm text-gray-300 whitespace-pre-wrap break-words">{review.rollback.sitePlan}</p>
    </div>
    <p className="text-xs text-gray-500 break-all">Review packet: {review.digest}</p>
  </section>
}
