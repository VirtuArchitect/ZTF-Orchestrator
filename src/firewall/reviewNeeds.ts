import type { Assessment, CatalogueRecord } from './engine'
import { directionResolution, resolvedPortEntry } from './sourceClarifications'
export type ReviewCategory = 'Required deployment input' | 'Vendor ambiguity' | 'Local configuration verification'
export function vendorQuestions(r: CatalogueRecord): string[] {
  if (!r.id.startsWith('csv-')) return []
  if (resolvedPortEntry(r) || directionResolution(r)) return []
  const result: string[] = []
  if (r.id === 'csv-1299') result.push('LCM table csv-0399 lists PC to PE TCP 2106 one-way, while this PC entry is marked two-way. Confirm whether any independent reverse TCP initiation is required; a general operator acknowledgement cannot resolve the published direction conflict.')
  if (r.ports === '9440' && /UDP/.test(r.protocol)) result.push('The vendor table lists UDP 9440 for HTTPS/API access; confirm the actual UDP requirement for this release.')
  if (r.id === 'csv-0356') result.push('The FC TCP 80 entry lists image-download endpoints but describes browser access to PC/FC. Confirm the intended path with Nutanix.')
  if (/dhcp/i.test(r.service) && /TCP/.test(r.protocol)) result.push('The vendor DHCP entry lists TCP; obtain the product-specific transport and relay path clarification rather than silently changing it.')
  if (/snmp/i.test(r.service) && /traps/i.test(r.description) && r.ports === '161') result.push('The SNMP trap description and port 161 need vendor clarification.')
  if (/ssh|syslog.*tls/i.test(r.service) && /UDP/.test(r.protocol)) result.push('The named TCP service is labelled UDP in the source; obtain a corrected vendor reference.')
  return result
}
export function reviewCategory(a: Assessment): ReviewCategory {
  if (a.reasons.some(s => s.startsWith('TCP 2106 vendor clarification:'))) return 'Vendor ambiguity'
  if (a.record.id === 'csv-1299' && vendorQuestions(a.record).length && !a.reasons.some(s => /Decide whether.*Lifecycle|Choose the LCM/.test(s))) return 'Vendor ambiguity'
  // Unknown deployment inputs take priority; supplying them may exclude the entry.
  if (a.reasons.some(s => /Missing |Enter |Answer |Select whether|Select the|Choose |Confirm bootstrap|Map |Decide whether|Declare |addresses|network zone|initial imaging/i.test(s))) return 'Required deployment input'
  if (vendorQuestions(a.record).length) return 'Vendor ambiguity'
  return a.record.line === 0 ? 'Local configuration verification' : 'Required deployment input'
}
export function reviewQueues(plan: { assessments: Assessment[] }) {
  return (['Required deployment input', 'Vendor ambiguity', 'Local configuration verification'] as ReviewCategory[]).map(category => ({ category, entries: plan.assessments.filter(a => a.status === 'unresolved' && reviewCategory(a) === category) }))
}
export function documentationReference(r: CatalogueRecord) { return r.line ? `https://portal.nutanix.com/page/documents/ports-and-protocols?productType=${encodeURIComponent(r.section)}` : '' }
export function directionNeedsReview(r: CatalogueRecord, sourceRoles: string[], destinationRoles: string[]) {
  return !directionResolution(r) && r.bidirectional && [...sourceRoles].sort().join() !== [...destinationRoles].sort().join()
}
// Kept separate from address input. A general acknowledgement cannot resolve a vendor conflict.
export function hasVendorEvidence(d?: { evidenceKind?: string; evidenceReference?: string }) { return d?.evidenceKind === 'vendor' && !!d.evidenceReference && /^(https:\/\/(?:portal|www|next)\.nutanix\.com\/\S+|Nutanix (?:case|KB|document)[: #].{3,})$/i.test(d.evidenceReference.trim()) }
