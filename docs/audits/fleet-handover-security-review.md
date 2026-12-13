# Fleet Operations and deployment handover review

Reviewed: 13 December 2026. Scope: administrator fleet visibility, saved-record
checks and deployment handover exports. This is implementation evidence, not
hardware acceptance or a live-cluster security assessment.

## Access and read-only boundaries

The new fleet, selection-check and handover endpoints require administrator
access, apply rate limits and return noncacheable responses. Operator and Viewer
scopes are unchanged. Strict request fields, bounded selections and exact saved
identifiers reject unknown or ambiguous targets. No schema migration or new
runtime dependency is introduced.

Reads use existing document loaders rather than attention reconciliation or
recovery overview methods that can write. Configuration-file checks inspect safe
saved basenames without creating directories. These paths do not resolve
credentials, contact PE/PC/CVM/Foundation or vaults, submit jobs, grant approvals,
record acceptance, reconcile a run or replay completed work. Existing pipelines,
credential references, approval records and recovery state remain unchanged.
The eligible final step 08-only retry and its prerequisites are unchanged.

## Evidence and retained work

Fleet counts use explicit saved job and approval associations, with shared IDs
counted once. Filename matches do not establish target ownership or completion.
Checks describe saved metadata availability and age, not live authentication,
readiness or a blanket Good-health requirement.

Handover reporting selects one linked recovery run. Its retained snapshot owns
the recorded stage sequence even if the current pipeline is deleted or relinked.
Current requested configuration and the historical recorded pipeline are labelled
separately. Supported recovery checkpoint states retain their domain meanings.
Missing receipts remain unrecorded; successful jobs do not establish current
health, workload restoration or operational acceptance.

## Export handling

Reports whitelist evidence fields and exclude passwords, credential references,
raw configuration, endpoint addresses, logs and free-text attestation notes.
Internal mode intentionally includes operational names, owner details and saved
configuration filenames. The UI warns to review before sharing. Explicit
external-sharing mode consistently aliases names, filenames and record references
in HTML and JSON; timestamps and status information may still be sensitive.

Rendered values are HTML-escaped. The preview is sandboxed without scripts and
the self-contained HTML uses a restrictive CSP with a fixed, embedded cover.
Download names contain a checksum prefix rather than customer-controlled text.
The JSON SHA-256 identifies exported content; it is not a digital signature.
The original lossless cover is copied unchanged from the approved artwork;
report body text remains searchable and scalable in PDF.

## Verification and limits

Coverage includes role denials, invalid selections, ambiguous IDs, revision
conflicts, secret exclusion, input immutability, selected-run isolation, deleted
and relinked pipelines, supported recovery states, print geometry, full-resolution
artwork, delayed-response handling and desktop/mobile navigation. Local Docker
checks compared business-document and saved-configuration hashes before and
after deployment. Authenticated API smoke tests used synthetic records in a
network-disabled disposable container. Browser checks used simulated records.

Live discovery, deployment, recovery, workload restoration and Linux/systemd
appliance activation remain separate validation activities. No live cluster was
changed for this work.
