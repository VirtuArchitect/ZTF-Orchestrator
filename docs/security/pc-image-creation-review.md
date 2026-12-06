# PC image creation guard security review

Scope: opt-in checks for the pinned 1.x `PcImageUpload` script. No new dependency, persistent data schema, authorization permission, recovery mutation or generic overwrite endpoint.

The normal script admission and Governance approval flow remains authoritative. The existing-object review workflow stays admin-only and outside pipeline admission. Existing reviewed plan versions and canonical approval bytes are unchanged. Existing YAML without the policy dispatches to its original methods.

Checked inputs bind PC UUID and explicit PC-wide acknowledgement, require SHA256, byte size, supported type and unique placement names, and reject embedded source credentials. HTTPS PC authentication uses the resolved existing session but a separate urllib transport. TLS verification defaults on; bypass requires an explicit bounded reason in approved YAML. Responses are bounded; redirects, environment proxies, caching and automatic write retries are disabled. Fixed errors do not expose response bodies, credentials or source URLs. Source retrieval runs on PC, not the appliance.

All intents and existing matches are validated before creation. Complete paginated inventory rejects unstable totals and repeated IDs. PC and placement identities are rechecked. Existing content is never overwritten. Missing images receive one request and require authoritative task success plus content/placement readback. A lost acknowledgement, failed/unknown task or conflicting readback stops downstream execution. Task identifiers are logged for reconciliation; neither failure nor a browser reconnect authorizes replay.

Residual risks: an appliance-local creation lock does not coordinate external writers; PC image names are not globally unique. A successful task plus exact content readback cannot establish hardware acceptance. Very large imports can exceed the bounded monitoring window and require task reconciliation. Source URLs may contain sensitive query strings in the submitted configuration; keep configuration and normal job stores protected. No automatic rollback or pipeline reconciliation is implemented. PC and NCM version-specific adapters beyond documented v4.0 remain outstanding.

Validation: synthetic unit, transport, task and UI fixtures; actual patched runtime smoke in a network-isolated container; data-preserving local Docker cutover. No live Nutanix cluster operation is authorized for these checks.
