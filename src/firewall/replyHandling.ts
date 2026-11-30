import type { PlanInput, PlanResult } from './engine'
import { directionResolution, LCM_2106_VERIFICATION, lcm2106Profile } from './sourceClarifications'

export const REPLY_HANDLING_RECORDS = ['csv-0035', 'csv-0038', 'csv-0054', 'csv-0055', 'csv-0399', 'csv-1275', 'csv-1285', 'csv-1294', 'csv-1295', 'csv-1296', 'csv-1299', 'csv-1321', 'csv-1329']
export const REPLY_HANDLING_ENTRY = `Scope: <cluster, endpoint pairs, zones and every enforcement point>.
Confirmed by: <firewall team/reviewer>, <review date>.
Devices/policies: <device and rule IDs, including router/host/microsegmentation ACLs>.
TCP: matching established-connection replies to the original client source port are tracked and allowed.
IPv4 ICMP: type 8/code 0 requests and matching type 0/code 0 replies are tracked and allowed.
Routing/NAT/HA: <checked behaviour and any translations>; no uncovered stateless filter.
Evidence: <ticket/design/configuration reference>; live service/ping tests: <pending or actual results reference>.`
export const REPLY_HANDLING_CHECKS = [
  { title: 'Every enforcement point', text: 'List the firewalls, router or switch ACLs, host firewalls and microsegmentation policies on both directions of each attached matrix path, including same-zone paths. An ACL is a packet-filter rule list. One stateful firewall does not make another stateless ACL stateful.' },
  { title: 'TCP connection state', text: 'Confirm the allowed client SYN can reach the server listener and the matching SYN-ACK and later response/close/reset packets are permitted according to connection state. Replies go from the server service port to the same client source port used for that connection. They do not require a new connection to the same service port on the client. A rule that only checks the TCP ACK flag is not proof of connection tracking.' },
  { title: 'IPv4 ping reply tracking', text: 'Confirm an allowed Echo Request (ICMP type 8, code 0) receives its matching Echo Reply (type 0, code 0) with the request/reply addresses reversed. Check the ICMP identifier and sequence, and their translation if NAT is used. TCP inspection alone does not prove ICMP tracking. This covers the selected administrator ping and PC monitoring paths; it does not request all ICMP types or ICMPv6.' },
  { title: 'Routing, NAT and failover', text: 'Confirm both directions reach an enforcement point with the correct session state. Record address/port translations and check asymmetric routing, HA state sharing or the approved failover design. Confirm session timeouts and reconnect handling suit the selected workflows; no timeout value is assumed by the planner.' },
  { title: 'Evidence and reviewer', text: 'Provide the ticket/design reference, device and policy/rule IDs, covered endpoint pairs/zones, reviewer/team and review date. Before a new cluster exists, confirm reply handling from policy/configuration review and record the planned TCP service and matching ping tests as pending. Where available, reference session/log evidence and test results. Do not invent successful tests: a ping or port probe alone does not prove how every filter handles replies. Keep credentials, keys, full captures and sensitive configuration out of this app.' },
] as const

export function replyHandlingProblems(p: PlanInput): string[] {
  if (p.details?.firewallReturnMode === 'stateless') return ['Specify the stateless TCP/ICMP reply filters and client-port design; the current planner cannot complete a stateless or mixed-path request automatically.']
  if (p.details?.firewallReturnMode !== 'stateful') return ['Confirm stateful TCP connection and matching ICMP Echo reply tracking with the firewall owner.']
  if ((p.details.firewallReturnEvidence || '').trim().length < 12) return ['Enter the firewall-team confirmation reference and scope summary; selecting Stateful alone is insufficient.']
  if (/<[^>\n]+>/.test(p.details.firewallReturnEvidence)) return ['Replace every confirmation-template placeholder with the firewall team’s confirmed scope and evidence; an unanswered template is insufficient.']
  return []
}

export function replyHandlingSummary(p: PlanInput): string {
  return `Reply handling: ${p.details?.firewallReturnMode || 'review'}; firewall-team confirmation: ${p.details?.firewallReturnEvidence?.trim() || 'not supplied / not confirmed'}`
}

export const FIREWALL_TEAM_RESPONSE = `Please complete every line; do not treat this template as approval.
Covered cluster, endpoint pairs/zones and enforcement points:
Device and policy/rule IDs (including host/ACL/microsegmentation controls):
TCP connection tracking and matching return traffic: YES / NO / NOT CONFIRMED
IPv4 ICMP Echo request/reply tracking: YES / NO / NOT CONFIRMED
Any stateless or mixed filtering in either direction: YES / NO / NOT CONFIRMED (identify it)
Routing, NAT and HA/failover state behaviour checked: YES / NO / NOT CONFIRMED (explain)
Evidence reference: configuration/policy and session/log evidence; approved test results or pending tests:
Exceptions or uncovered paths:
Confirming reviewer/team and review date:
Ticket/design reference:`

export function buildReplyHandlingNote(p: PlanInput, plan: PlanResult): string {
  const members = (roles: (keyof PlanInput['endpoints'])[]) => roles.map(role => `${role}: ${p.endpoints[role].addresses.trim() || '[not supplied]'} (zone: ${p.endpoints[role].zone || '[not supplied]'})`).join('; ')
  const paths = plan.assessments.filter(a => a.status !== 'excluded' && (REPLY_HANDLING_RECORDS.includes(a.record.id) || a.record.id.startsWith('ztf-'))).map(a => {
    const generated = a.rules.filter(r => ['TCP', 'ICMP'].includes(r.protocol))
    let path = generated.length ? generated.map(r => `${r.sources.join(', ')} [${r.sourceZone}] -> ${r.destinations.join(', ')} [${r.destinationZone}], ${r.protocol} ${r.port}`).join('\n') : a.record.id.startsWith('ztf-') ? '[Configured ZTF path inputs are incomplete. Answer its caller/target/port questions; no default listener port is inferred by this checklist.]' : `${members(a.sourceRoles)} -> ${members(a.destinationRoles)}; ${a.record.service === 'ICMP' ? 'IPv4 ICMP Echo Request type 8/code 0, matching reply type 0/code 0 if this ping path is selected' : `${a.record.protocol} ${a.record.ports}`}`
    if (!generated.length && LCM_2106_VERIFICATION.records.includes(a.record.id) && directionResolution(a.record) && lcm2106Profile(p.pcVersion, p.aosVersion) === 'modern') path += `\nSeparately documented reverse initiation: ${members(a.destinationRoles)} -> ${members(a.sourceRoles)}; TCP 2106 (KB 20680). Confirm reply tracking for BOTH initiating paths.`
    return `${a.record.id} [${a.status}; ${a.phase}]\n${path}`
  })
  return `FIREWALL TEAM - TCP AND IPv4 ICMP REPLY-HANDLING CONFIRMATION
Cluster: ${p.name || '[not supplied]'}
Request owner: ${p.owner || '[not supplied]'}
Current answer: ${replyHandlingSummary(p)}
DRAFT CHECKLIST - not an implementation approval. Attach the full current rule matrix; the focused paths below do not replace it. Unresolved paths are for review, not approved ADDs.

WHAT TO CONFIRM
${REPLY_HANDLING_CHECKS.map((c, i) => `${i + 1}. ${c.title}\n${c.text}`).join('\n\n')}

PACKET DIRECTIONS (symbolic example, not extra rules)
TCP request: Client IP : actual client source port -> Server IP : configured service port (SYN).
TCP reply: Server IP : that service port -> Client IP : the same client source port (matching SYN-ACK and subsequent connection traffic).
Do not guess a client ephemeral range or request the server service port on the client just to allow replies.
IPv4 ping request: approved initiator -> selected target, protocol 1, type 8/code 0.
IPv4 ping reply: selected target -> original initiator, protocol 1, type 0/code 0, matching identifier/sequence (account for NAT).

IF ANY FILTER IS STATELESS OR MIXED
Identify each affected hop and endpoint pair. Provide exact forward/return protocols, addresses/zones, NAT mapping, server source port, actual configured client destination-port range for TCP replies, supported TCP flag restrictions, and explicit ICMP request/reply type/code directions. Do not use a guessed broad ephemeral range. Return rules need separate review; the current planner does not automatically calculate or approve a stateless design. Keep the app pending.

RESPONSE TO RETURN
${FIREWALL_TEAM_RESPONSE}

HOW TO COMPLETE THE APP
Choose Stateful only when the firewall owner confirms TCP AND ICMP tracking across every relevant enforcement point and records the scope/evidence above. Enter their confirmation reference and summary in the app. If anything is unconfirmed, keep Not sure yet. If any hop requires stateless reply rules, choose Stateless / ACL and retain the blocker for a separately reviewed design. A reference records the team's statement; the app does not authenticate it or run live tests.

REFERENCE FIELD FORMAT (replace placeholders with confirmed facts; do not paste an unanswered template)
${REPLY_HANDLING_ENTRY}

FOCUSED CURRENT PATHS
${paths.join('\n\n') || '[No active focused paths yet; complete the inventory and workflow choices.]'}

PROTOCOL REFERENCES
https://www.rfc-editor.org/rfc/rfc9293.html#section-3.5
https://www.rfc-editor.org/rfc/rfc792.html
Store this network inventory only in your approved location. No secrets are requested.
`
}
