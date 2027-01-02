# Approval configuration comparison and recovery review

Published in cumulative update **v1.8.5-07e8f11**, source `07e8f11`.
See [package downloads and validation limits](current-status.md). Publication
does not establish installation on an appliance or production validation.

Approval Gates can retain a before-and-after configuration comparison and a
workflow-specific recovery plan with a new request. Choose an operator-supplied
baseline or explicitly collect supported current Prism Element settings. Both
produce retained review evidence, not an executable plan or automatic rollback.

## Collect current Prism Element settings

Current-setting collection supports a single `config-cluster` target with
`name_servers_list` (DNS), `ntp_servers_list` (NTP) and/or `enable_pulse` (Pulse).
The root must contain only `clusters`. Each cluster entry may also contain a
saved `pe_credential` reference and an expected `name`. Any other setting or
workflow is rejected before resolving credentials or contacting a target.
Use a supplied baseline for unsupported operations. Do not remove operationally
required settings merely to fit collection coverage.

1. Prepare the exact proposal and filename, select **Collect current Prism
   Element settings**, and enter the expected cluster UUID from trusted inventory.
2. Select **Collect current settings**. This action is administrator-only and
   resolves the saved PE credential reference in memory.
3. Inspect the returned endpoint, observed name/UUID, requested setting scope,
   collection start/completion time and expiry. Add site recovery steps and
   preview the retained comparison before submitting.

Collection uses verified HTTPS on port 9440 with the existing container trust
configuration. No certificate bypass, redirect, shell or mutation operation is
offered. It verifies the expected UUID and optional name using cluster readback
before and after fixed-path GET requests for the selected settings. An incomplete
read, identity mismatch, timeout or TLS failure saves no baseline. Raw target
responses, resolved usernames and passwords are not retained or returned.

The comparison projects only requested supported settings into the same shape
on both sides. Credential references and cluster labels are identity/context,
not observed settings copied from the proposal. DNS/NTP lists are normalised as
sets using the existing PE reader; order-only differences are not reported in
collected mode. These limited reads do not assess cluster health, all deployment
prerequisites or every possible effect of the configuration workflow.

Captures are retained server-side, bound to the requester, workflow, filename
and exact proposed content. The client submits only the capture ID and recovery
plan; it cannot edit the retained readback or claim supplied data was collected.
Changing a target, reference, setting or filename requires a new capture.

Captures expire after ten minutes, including for approval acknowledgement. An
expired capture requires recollection and a fresh approval request. At most 50
captures are retained, with expired captures pruned on new collection. The
approval packet itself remains part of the approval history. Storage uses the
configured file/PostgreSQL document backend without a database migration.

Settings are collected over a recorded time window, not an atomic transaction.
They may change afterwards. There is no automatic baseline refresh during
execution, continuous drift guard, cluster-health acceptance or tested rollback
claim. Existing workflow-specific execution, preflight and approval gates remain
authoritative. Opening a page never starts target collection automatically.

## Prepare a request

1. Select operator-supplied baseline mode, the workflow and exact proposed YAML or JSON.
2. Optionally paste a baseline collected through an approved readback process.
   Use the same target, keys and scope as the proposal. Record a source/change
   reference identifying the target and an accurate capture time with timezone.
3. Supply site recovery steps: owner, prerequisites or backups, stop conditions,
   precise recovery actions, irreversible operations and verification criteria.
4. Preview the comparison and workflow guidance, then submit the request.

The supplied-baseline before and after views use normalised JSON so mapping-key order and YAML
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
workflow semantics, prerequisites and readiness. Supplied-baseline mode does not
enforce freshness. Collected mode enforces capture expiry, but neither mode
automatically rechecks live drift at approval or execution.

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
preflight and execution checks are separate from the retained review packet.

## API addition

`POST /api/approvals/collect-baseline` accepts `workflow`, `configFile`,
`configContent` and `expectedClusterUuid`. It is administrator-only, rate-limited
to six calls per minute and is the only new action that contacts a target. It
returns a retained capture ID and supported-scope readback. TLS/identity/read
failures return 502 and save nothing; invalid or unsupported intent returns 400.
For collected preview/create, use `review: {"baselineId": "<returned ID>",
"rollbackPlan": "<site recovery steps>"}`. Supplied fields cannot override a
collected capture. Another requester or a changed proposal cannot reuse it.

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

## Simulated collection in the static demo

In Approval Gates, select **Request Approval**, choose **Collect current settings
(simulated)** as the baseline source, then select **Load simulated NTP example**.
Select **Collect current settings (simulated)** and **Preview comparison and
rollback guidance**. The fixed anonymous example compares fictional NTP server
`192.0.2.20` with proposed server `192.0.2.21` for `SIMULATED-CLUSTER`.

The form, collection result, baseline, before/after views and diff are labelled
simulated. The example uses browser memory only, expires after ten minutes and
is bound to the unchanged example. Editing the proposal, filename, workflow or
expected UUID clears the form's capture. Other inputs cannot collect settings.
No credentials are resolved, no cluster or backend is contacted, and no TLS,
identity or readiness checks are claimed. Submission is disabled; the static
demo does not save approval requests or execute infrastructure changes.
The installed collection API and execution gates are unchanged.
