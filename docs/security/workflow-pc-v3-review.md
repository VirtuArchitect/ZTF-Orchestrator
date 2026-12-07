# Workflow 1.x v3 checks security review

Scope: explicit checked creation and version-6 description-only reviews for the
PC 2024.2.0.5+ baseline. No live target mutation is part of development verification.

- Legacy behavior and previous plan canonicalization are retained when new inputs
  are absent. No migration, automatic policy change, password rotation or pipeline
  replay. New reviewed operations use the existing administrator boundary, owner
  checks, Governance, exact independent approval and single-use job admission.
- v3 is selected before execution. Target PC identity/version, complete inventories,
  canonical UUIDs, managed spec/status evidence and protected-property readback are
  required. Version numbers alone do not prove an API contract. v4-only operations
  are not advertised as universally compatible with the minimum PC release.
- Category create uses its documented PUT interface only after readable absence.
  Existing keys/values are not overwritten. Protected keys, changed descriptions
  and unknown types block. External writers can race absence checks; coordination
  across appliances remains an operator responsibility.
- Creation and review transports disable redirects/proxies, bound responses and
  timeouts, validate endpoint construction, default to TLS verification and never
  retry writes. Per-run TLS exceptions are part of exact reviewed YAML/plan intent.
  Errors do not expose credentials, target response bodies or source URLs.
- Durable non-secret creation evidence is fsynced before requests, atomically
  replaced and directory-synced on Linux. Symlinks, malformed/oversize evidence,
  unknown outcomes and changed/deleted completed objects block write replay.
  Journals are in the data volume and must accompany database backups.
- Checked Configure PC rejects passwords, feature enablement, identity and other
  unguarded inputs, and serializes its creation stages. Named dependency ambiguity
  is rejected. Strict property/readback comparison may reject semantically equivalent
  server normalization; it must not be relaxed into name-only success.
- Description updates retain the fetched v3 spec/metadata and current spec_version;
  only description is changed. Old approvals cannot authorize a version-6 plan.
  Task failure, unsupported concurrency contracts and unreadable protected state
  remain unresolved without another mutation.
- NCM, IAM/identity, other product APIs, destructive changes and generic resource
  overrides remain separate explicit scopes. Isolated tests and local Docker
  verification do not constitute production certification or hardware acceptance.


## Version-7 name and cold-VM corrections

The new operations dispatch to a separate module. Existing plan versions, approval
bytes and creation-policy defaults are unchanged. Strict field allowlists exclude
permissions, source imports, disks/NICs, routing and policy edits. Owner UUID is
mandatory; vendor system objects, infrastructure/agent VMs and creation-only source,
guest and power-transition inputs are blocked. Only names or three CPU/memory
properties are mutable; the rest of the specification and metadata are hashed for
readback. Full fetched objects and credentials are not exported in plan evidence.

Name checks use complete bounded inventories before preview, before writing and
after the task. They reject ambiguous current/requested names and unsettled rows.
External writers can race inventory; this is detection, not a distributed name lock.
CPU/memory requires OFF, AHV, unprotected, standard topology and explicit readable
agent/GPU/vTPM/pinning/passthrough/overcommit evidence. The target spec_version rejects
stale configuration writes; independent external power actions still require
operational coordination. No power endpoint or automatic shutdown is invoked.

Existing admin authorization, owner-bound plans, configured independent approval,
exact confirmation, single-use queue and original-task reconciliation apply. Lost
acknowledgement is recorded before the single PUT; no automatic retry or rollback.
Old approvals cannot authorize the new version-7 operation. No new dependency,
database migration, pipeline rewrite or recovery retry expansion is introduced.
NCM, IAM, category/group overwrites, routing, retention and disk/NIC changes stay
outside this adapter. Validation is isolated and does not establish hardware UAT.
