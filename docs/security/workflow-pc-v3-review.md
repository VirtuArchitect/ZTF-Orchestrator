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
