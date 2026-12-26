# Approval configuration comparison and recovery review

Source addition, unreleased. No installed appliance or production validation is implied.

Approval Gates can retain a before-and-after configuration comparison and a
workflow-specific recovery plan with a new request. The comparison is an offline
review of supplied evidence. It does not collect current settings from Prism,
Foundation, a credential store or any target, and it is not an executable plan.

## Prepare a request

1. Select the workflow and supply the exact proposed YAML or JSON.
2. Optionally paste a baseline collected through an approved readback process.
   Use the same target, keys and scope as the proposal. Record a source/change
   reference identifying the target and an accurate capture time with timezone.
3. Supply site recovery steps: owner, prerequisites or backups, stop conditions,
   precise recovery actions, irreversible operations and verification criteria.
4. Preview the comparison and workflow guidance, then submit the request.

The before and after views use normalised JSON so mapping-key order and YAML
formatting do not create misleading differences. Scalar types and list ordering
remain significant. Known secret-key values and credentials embedded in HTTP(S)
URLs are masked. Secret-only changes may be hidden. Do not paste passwords,
tokens, private keys or sensitive values, including in free-text source and
recovery fields. Masking is a safeguard, not a complete secret detector.

Each configuration is limited to 32 KiB of UTF-8. Review parsing rejects aliases,
duplicate/non-string mapping keys, excessive nesting and unsupported values.
Existing execution YAML parsers and supported workflow contracts are unchanged.

An absent baseline is labelled **Baseline unavailable**, never an empty target
or no-change result. A matching normalised comparison is labelled **No visible
difference**, not proof of no execution effect. Operators and approvers must
independently assess target identity, collection scope, completeness, freshness,
workflow semantics, prerequisites and readiness. No live drift/freshness gate is
introduced by this review.

## Approve the retained packet

Expand the request to inspect its retained comparison and recovery plan. The
administrator must acknowledge the packet before approving it. The API requires
the retained packet digest and the boolean acknowledgement. The approval manager
checks these under its decision lock and binds them to the workflow, filename,
exact proposed configuration and recovery evidence. Changed packets, mismatched
intent or expired reviewed requests cannot be newly approved.

The digest is an integrity identifier, not a signature or independent attestation
of the supplied baseline. Acknowledgement does not prove that the reviewer read
or validated the evidence. Existing self-approval prevention, scoped access and
execution gates remain authoritative. This global preview is administrator-only;
it adds no access for scoped operators or viewers.

Reviewed packets are retained with the approval record and survive normal
persistence/reload. They are immutable through the approval API: create a new
request to change the proposal, baseline or site plan. Rejection needs no review
acknowledgement. Existing requests and API/pipeline clients that omit `review`
retain their previous behaviour and are explicitly shown without comparison or
site recovery evidence. This addition does not make review evidence mandatory
for those legacy requests or upgrade them into reviewed requests.

## Recovery boundaries

- **Imaging/deployment:** destructive disk operations cannot be undone by
  reversing YAML. Agree backup, rebuild and workload-restore procedures first.
- **Cluster configuration and network baseline:** retain original values and
  remediate only affected settings with supported tooling. For NTP/DNS, verify
  time synchronisation/name resolution afterwards. Passwords, agreements,
  storage and registration need separate handling. Do not replay an initial
  configuration workflow as rollback.
- **Credential workflows:** retain break-glass access, reconcile partial changes,
  follow the specific recovery runbook and verify replacement logins.
- **AHV networking:** record per-host state and out-of-band access; review the
  appropriate network runbook and verify management and VM connectivity.
- **Other workflows:** no tailored template is claimed. Supply a target-specific
  manual recovery procedure and its verification criteria.

All templates are guidance. Site steps are requester-supplied and require review.
Neither preview, request, acknowledgement nor approval executes rollback or
establishes that a rollback has been tested. Existing reviewed-object/target
preflight and execution checks are separate from this supplied-evidence packet.

## API addition

`POST /api/approvals/review-preview` accepts `workflow`, `configFile`,
`configContent` and `review`. It returns a non-persisted packet and performs no
target calls. Include the same `review` in `POST /api/approvals` to retain a packet
generated by the server, rather than a client-supplied diff.

```json
{
  "workflow": "config-cluster",
  "configFile": "reviewed-settings.yml",
  "configContent": "ntp_servers: [192.0.2.21]\n",
  "review": {
    "baselineContent": "ntp_servers: [192.0.2.20]\n",
    "baselineSource": "CHG-EXAMPLE, fictional scoped settings readback",
    "baselineCapturedAt": "2026-01-01T10:00:00Z",
    "rollbackPlan": "Owner: platform team. Stop on health errors. Restore captured settings using supported tooling, verify time synchronisation and retain results."
  }
}
```

This reduced example illustrates the review envelope, not a complete executable
workflow configuration. At approval, send `reviewDigest` from the saved
`changeReview.digest` and `reviewAcknowledged: true` along with optional decision
notes. The API returns 409 if the exact packet has not been acknowledged or its
binding is invalid. No database migration or new runtime dependency is needed.

The static demo contains a clearly simulated NTP comparison. It does not create
packets from visitor inputs, save approvals or execute infrastructure changes.
