# Stable documentation and media edition

This edition follows **v1.8.5**, application source
`3f280710941a11c015dc724138caeba756259a7c`, reviewed 8 December 2026.
The [stable release decision](releases/v1.8.5-readiness.md) retains the accepted
site-UAT and working-day soak exceptions. Those checks have not been relabelled
as completed.

## Guides and figures

The 8 December Administrator and User Guide edition is retained as
[PDF](manuals/current/ZTF-Orchestrator-Administrator-and-User-Guide-v1.8.5-2026-12-08.pdf)
and [editable Word](manuals/current/ZTF-Orchestrator-Administrator-and-User-Guide-v1.8.5-2026-12-08.docx).
It retains the ZTF cover, Arial typography, portrait page geometry and document
furniture. Earlier illustrated Word/PDF editions remain unchanged.

Current source PDFs align release markers and identified operational corrections
with the stable source. The collection retains its technical references,
controlled-UAT plans and historical evidence separately. A release-label refresh
is not a new certification of every adapter or target platform.

[Current console captures](assets/console-captures/2026-12-08/README.md) show the
standard application in light mode with anonymised simulated API data. The real
console sidebar and page header are retained; website navigation is absent.
No live appliance or Nutanix cluster supplied the records.

## Tutorial edition

The [current player](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/)
retains the 23 core videos and adds dated supplements. The original stable
edition included deployment progress and Connectivity; Connection Profiles,
Cluster Workspace and Fleet Operations/Handover bring the 14 December complete
collection to 28 tutorials. The stable ZIPs include an offline player,
transcripts, English SRT/VTT captions and chapters.

The exact revised narration for Parts 00, 02, 06, 07, 08, 10, 11, 16, 18, 20 and
23 was approved before recording with the existing approved voice. Other valid
narration is reused at its original speed. Part 17 retains its valid terminal
illustration and source edition. A full human listening review has not been
performed. Technical audio checks cannot establish pronunciation quality.

The extended example preserves all 12 runbook actions in order. The first nine
are pipeline steps; uplink migration, MTU and DARE retain separate governed
workflows. Simulated deployment progress is condensed for teaching and does not
measure deployment time.

## Operating boundaries

- Foundation Central, standalone FCA and classic Foundation VM retain different
  service prerequisites and deployment use cases.
- Factory Foundation VM enablement retains administrator access, explicit
  deployment confirmation, configured approvals and explicit opt-outs. An
  update ZIP preserves existing environment overrides and does not rerun factory
  first boot or automatically deploy infrastructure.
- General PE licensing/default-password alerts alone do not gate the supported
  uplink and MTU network operations. DARE and other actions retain their own
  health, licensing, identity and supported-state checks.
- Per-operation PE TLS exceptions never bypass trusted PC HTTPS or pinned CVM
  SSH identity checks. PE and CVM references remain separate.
- Workflow 1.x Review Existing Objects uses the supported PC 2024.2.0.5+ scope.
  NCM remains separate; review is not unrestricted replacement or pipeline replay.
- Guided application rollback selects the recorded application image. It does
  not automatically restore PostgreSQL or undo target-side changes. Keep the
  matching verified database/data backup pair for separately authorised recovery.
- Pipelines, approvals and completed recovery work remain intact. The narrowly
  eligible final registration retry retains its existing reconciliation,
  evidence and approval checks.
- Built-in SSO/MFA remains an optional roadmap enhancement, required for release
  acceptance only where organisational policy demands it.

## Publication state

The 8 December documentation/media edition was published to the v1.8.5 Release
on 9 December. Frozen authoring receipts describing locally prepared output
retain their original pre-publication scope; they do not describe the current
availability of those downloads.

The current offline resource package edition is **14 December 2026**, published
from source `0f411dc250176629b4828ccd820809e907fac6de` with PR #274. The core
contains 23 tutorials; the complete pack contains 28, including Connection
Profiles, Cluster Workspace and Fleet Operations/Handover supplements.
[Complete tutorial ZIP](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-Complete-Tutorials-v1.8.5-2026-12-14.zip),
[matching SHA-256](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-Complete-Tutorials-v1.8.5-2026-12-14.zip.sha256),
[documentation/media pack](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-v1.8.5-Documentation-and-Media-2026-12-14.zip)
and [publication manifest](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-Offline-Resources-v1.8.5-2026-12-14.json)
identify the package edition and payload hashes. Per-document review dates and
source identities remain separate from package assembly dates. Use the
[current PDF library](https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/)
for later guide editions and their individual checksums.

Earlier release assets, PDFs and recordings retain their original contents and
provenance. Documentation/video ZIPs do not install application code or update
factory images. Simulated illustrations and package checks do not establish
live hardware acceptance or close site-UAT and soak exceptions.
