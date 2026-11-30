import type { PlanInput, PlanResult } from '../firewall/engine'
import { buildReplyHandlingNote, FIREWALL_TEAM_RESPONSE, REPLY_HANDLING_CHECKS, REPLY_HANDLING_ENTRY } from '../firewall/replyHandling'

export default function FirewallReplyGuidance({ input, plan }: { input: PlanInput; plan: PlanResult }) {
  const note = buildReplyHandlingNote(input, plan)
  const download = () => {
    const url = URL.createObjectURL(new Blob([note], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'firewall-team-reply-handling-checklist.txt'; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <section className="fw-reply-guidance fw-spaced" aria-label="Firewall-team confirmation checklist">
    <h3>What to enter for reply handling</h3>
    <p>After the firewall team confirms every path, choose <strong>Stateful — tracks TCP connections and matching ICMP Echo replies</strong>. In the confirmation reference field, record the following facts. Replace every placeholder; an unanswered template is not confirmation.</p>
    <label><span>Confirmation reference format</span><textarea aria-label="Reply handling entry format" readOnly value={REPLY_HANDLING_ENTRY} rows={9} /></label>
    <p>Keep <strong>Not sure yet</strong> until confirmed. Choose <strong>Stateless / ACL</strong> if any hop needs explicit return filters; the calculator will keep that design outstanding. Keep administrator diagnostics set to <strong>IPv4 ping only</strong> for the access you selected.</p>
    <h3>Send this checklist to the firewall team</h3>
    <p>Confirm the full path, not just the firewall model. A device supporting stateful inspection does not prove it is enabled for these policies.</p>
    <ol>{REPLY_HANDLING_CHECKS.map(c => <li key={c.title}><strong>{c.title}.</strong> {c.text}</li>)}</ol>
    <div className="fw-table-container"><table><caption>Reply traffic — the addresses and ports are reversed within the same exchange</caption><thead><tr><th>Traffic</th><th>Initiating packet</th><th>Matching reply</th></tr></thead><tbody>
      <tr><td>TCP</td><td>Client:actual source port → Server:service port (SYN)</td><td>Server:service port → Client:same source port (SYN-ACK and connection traffic)</td></tr>
      <tr><td>IPv4 ping</td><td>Initiator → Target: type 8, code 0</td><td>Target → Initiator: type 0, code 0; match identifier/sequence and account for NAT</td></tr>
    </tbody></table></div>
    <p><strong>If any ACL is stateless:</strong> identify its exact reply directions, addresses, TCP server source port and actual client destination-port range, and ICMP types/codes. A guessed ephemeral range or a reverse service-port opening is insufficient. The current planner keeps stateless or mixed paths blocked for a separately reviewed design.</p>
    <button className="btn-secondary" onClick={download}>Download firewall-team checklist</button>
    <details className="fw-spaced"><summary>Preview the cluster-specific note and response template</summary><label><span>Firewall-team note — copy or download; not an approval</span><textarea aria-label="Firewall-team confirmation note" readOnly value={note} rows={16} /></label><p>The response template has {FIREWALL_TEAM_RESPONSE.split('\n').length - 1} fields. Return the completed scope and evidence, then record the reference below. Keep Not sure yet while anything is unconfirmed.</p></details>
    <p><small>Protocol basis: <a href="https://www.rfc-editor.org/rfc/rfc9293.html#section-3.5" target="_blank" rel="noreferrer">TCP connection establishment</a> and <a href="https://www.rfc-editor.org/rfc/rfc792.html" target="_blank" rel="noreferrer">IPv4 ICMP Echo</a>. These references define packet behaviour; they do not establish your firewall configuration.</small></p>
  </section>
}
