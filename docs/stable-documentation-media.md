# Stable documentation and media edition

This edition follows **v1.8.5**, application source
`3f280710941a11c015dc724138caeba756259a7c`, reviewed 8 December 2026.
The [stable release decision](releases/v1.8.5-readiness.md) retains the accepted
site-UAT and working-day soak exceptions. Those checks have not been relabelled
as completed.

## Guides and figures

The current Administrator and User Guide is available as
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
provides 23 core videos, the extended deployment-and-pipeline walkthrough, and
the Connectivity supplement. The stable ZIPs include an offline player,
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

This source edition and its downloadable archives are prepared locally. They
are not GitHub Release assets until separately published. Existing Release
assets and their checksums remain immutable. Live links must be verified after
publication; a local build is not a Pages deployment.
