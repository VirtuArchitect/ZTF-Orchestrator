# PC image description adapter security review

Reviewed 05 December 2026. Scope: the separate administrator-only Review Existing
Objects workflow, new `pc-image-description` operation. No live target testing.

- Authority: existing current-admin and requester checks, Governance, independent
  exact-plan approval where configured, expiry and typed UUID confirmation remain.
- Identity: exact PC/image UUID and expected name; explicit PC-wide acknowledgement.
  Missing image type, owner, checksum, positive size, categories, locations or ETag
  fails closed. No name-only selection or cluster-scoped inference.
- Mutation: conditional v4.0 PUT with If-Match and unique request identity; only
  existing name/type/category references and requested description are sent. Import
  source, URLs, credentials, file data, owner and placement inputs are never replayed.
  Requires HTTP 202 and an exact Prism TaskReference, followed by task success and
  description/protected-property readback. There is no fallback or automatic retry.
- Confidentiality: source metadata is hashed, never persisted/exported in plans.
  Credential resolution uses the existing resolver. TLS defaults on; an explicit
  per-run exception remains bound to the exact intent. Proxies and redirects remain
  disabled by the existing transport. Target exception bodies are not returned.
- Uncertainty: durable pre-write uncertainty, single-use queue binding and task
  evidence remain. Image reconciliation requires a terminal original job, successful
  recorded task and matching description plus protected digest. Lost acknowledgement,
  failed tasks and drift remain unresolved; readback alone cannot permit replay.
- Compatibility: version-4 image plans only. Version-1/2/3 plan serialization and
  approval bytes remain unchanged. No migration, dependency or rewrite of saved
  pipelines, approvals, completed recovery steps or step 08-only retry logic.

Vendor contracts: [images API](https://developers.nutanix.com/api/v1/sdk/namespaces/main/vmm/versions/v4.0/languages/python/ntnx_vmm_py_client.api.images_api.html),
[image model](https://developers.nutanix.com/api/v1/sdk/namespaces/main/vmm/versions/v4.0/languages/python/ntnx_vmm_py_client.models.vmm.v4.content.Image.html)
and [task response](https://developers.nutanix.com/api/v1/sdk/namespaces/main/vmm/versions/v4.0/languages/python/ntnx_vmm_py_client.models.vmm.v4.content.UpdateImageApiResponse.html).

Residual risk: fixture tests do not establish version-specific PC interoperability.
The target may reject the conservative metadata body, missing evidence blocks use,
and concurrent external edits must be rejected by the target's ETag contract.
Readback verifies returned metadata/checksum stability, not image-file byte content.
No image upload guard, rename, reimport, replacement, ownership, association or
placement mutation is included. Hardware UAT remains separate.
