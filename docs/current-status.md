# Current documentation and appliance build

## Published package currency: 1 January 2027

The latest published cumulative application update is **v1.8.5-07e8f11**, from
source `07e8f11b25468b31ddc3d39333810a54610baee2`. The application version remains
**v1.8.5**; the suffix identifies the package source, not a new numbered release.
[ZIP](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ztf-update-v1.8.5-07e8f11.zip),
[matching SHA-256](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ztf-update-v1.8.5-07e8f11.zip.sha256),
[installation instructions](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ztf-update-v1.8.5-07e8f11.instructions.md)
and [verification receipt](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ztf-update-v1.8.5-07e8f11.verification.json)
identify this exact package. The original stable ZIP and factory QCOW2 images
retain their own source baselines. This ZIP is not a documentation pack or full disk.
Import stages files without activating the update or executing the host installer.
The receipt separates local Docker/package checks from unperformed Ubuntu/systemd
appliance activation and live cluster deployment/recovery. Stable release
exceptions remain distinct from completed site acceptance.

This package supersedes `v1.8.5-a852880` and includes
[approval configuration comparison and recovery review](approval-change-review.md),
explicit identity-checked PE DNS/NTP/Pulse baseline collection, and the locked
`js-yaml` 4.3.3 security patch. Static-demo collection remains browser-only
simulation. The published receipt records 2,810 passing Python tests, five skipped,
81.48% server coverage and successful required CI checks; these are recorded
release results, not a new live acceptance run. Full systemd cutover, fresh
AHV/QCOW2 import and live deployment/recovery validation remain unperformed.

Written Markdown guidance follows current source. Dated Word/PDF editions,
screenshots and tutorials retain their own source baselines; they do not
automatically include later changes. Use this page and the linked source guides
for additions after an edition's review date.

Current source includes the [Fleet Operations and Handover guide](fleet-operations-handover.md),
cluster workspace, Local credential defaults, Start Here saved-work guidance and
guarded [cluster-record removal](cluster-operations.md). Saved-record checks are
not live probes; handover reports are retained evidence, not fresh verification.
Record removal does not delete physical infrastructure or retained execution history.

Updated source adds a [cluster-centred administrator workspace](cluster-workspace.md)
under **Clusters > Open workspace**. It brings existing recorded deployment,
pipeline, recovery and approval context together without submitting work or
changing scoped-role access. This source addition is separate from previously
published appliance packages and factory images.

## Stable promotion : 8 December 2026

**v1.8.5 is the stable release.** See the [release decision and accepted exceptions](releases/v1.8.5-readiness.md), [release downloads](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.8.5) and [installation checklist](../install-checklist-v1.8.5.md). The release is cumulative through candidate source `690a8ef`, plus promotion metadata and PostgreSQL test/CI corrections. Unpublished local work is excluded. Historical packages, Build #72 disks and dated media below retain their original contents and provenance. Publishing stable does not turn outstanding site acceptance into completed validation.


## Stable factory builds and documentation edition - 8 December 2026

All three factory profiles passed [run 48022451641](https://github.com/VirtuArchitect/ZTF-Orchestrator/actions/runs/48022451641)
at stable source `3f28071`. Use [Standard, Airgap and Minimal downloads and
checksums](appliance-stable.md). These are Actions artifact archives; the matching
receipts are Release assets. First boot, guided cutover and rollback acceptance
on a real AHV appliance remain distinct from build success.

The [stable documentation and media edition](stable-documentation-media.md)
refreshes the combined Word/PDF guide, source PDFs, current console figures and
tutorials. Eleven approved narration revisions use the existing approved voice,
light mode and English captions. The 8 December source edition was published on 9 December. Later dated
resource editions have separate publication manifests and checksums; earlier
Release downloads retain their original contents. See the publication state in
[stable documentation and media](stable-documentation-media.md#publication-state).


## Connectivity addition : 30 November 2026

The Connectivity Calculator is published from application source `1c64fdd` in
the separate prerelease
[v1.8.5-rc1-1c64fdd](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.8.5-rc1-1c64fdd).
Use its [offline update ZIP](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1-1c64fdd/ztf-update-v1.8.5-rc1-1c64fdd.zip),
[matching checksum](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1-1c64fdd/ztf-update-v1.8.5-rc1-1c64fdd.zip.sha256)
and package-verification asset. The ZIP SHA-256 is
`4d49d69290c8ff03e2ba535a3852a3f4cabd52f222f69fd30730d98f3dce37a3`.
Package/importer validation and an isolated container smoke test do not establish
installation on an existing appliance or live cluster/firewall validation.

Administrators open **Operations → Connectivity**. The
[current guide](firewall-planner.md) covers the full catalogue, site profiles,
Foundation Central/ZTF, PC, Windows jump access, Darksite and evidence exports.
The calculator has no request/approval stages and makes no infrastructure calls.
Older packages and Build #72 disks below retain their stated source and scope;
an update ZIP and a factory QCOW2 image are separate artifacts.

## Earlier controlled-UAT update and media : 28 November 2026

At that review date, the consolidated offline update was **v1.8.5-rc1-85bcac6**, built from
source `85bcac6459f88442e8e2493e349a167d50850ee4`.
[Update ZIP](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ztf-update-v1.8.5-rc1-85bcac6.zip) ·
[Matching SHA-256](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ztf-update-v1.8.5-rc1-85bcac6.zip.sha256) ·
[Exact package verification and rollout notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/VERIFICATION-v1.8.5-rc1-85bcac6.md).

Includes scoped Operator/Viewer access, reusable permission profiles and bulk
cluster assignment. Existing accounts receive no automatic cluster grants;
retain administrator access and configure Access Control before operator rollout.
Import stages files; it does not install the host service or activate the update.
Verify the matching checksum, complete backup pair and compatible rollback image.
Older-image rollback restores its older permission model.

Build #72 QCOW2 images remain separate factory artifacts from source `f9eee7e`,
image version `v1.8.5-rc1-f9eee7e5b7c1`. The update ZIP is not a QCOW2 disk.
The 28 November screenshots and 95-second English narration walkthrough use isolated,
simulated controlled-UAT candidate screens from source `85bcac6`. Historical media
retains its original dates and scope. Media, mocked tests and package checks do
not establish live appliance activation, completed hardware UAT or production acceptance.

**At the 28 November review, v1.8.4 was latest stable and v1.8.5-rc1 builds
were controlled-UAT prereleases. v1.8.5 became stable on 8 December.** The [original 17 October candidate receipt](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/VALIDATION-v1.8.5-rc1.md)
retains its open UAT, recovery and soak gates. Later operator-reported successes
are separate evidence and do not close every version-specific acceptance gate.
Native Foundation provider-adapter review remains distinct from governed classic
Foundation VM deployment. ZTF 1.x remains the pipeline executor; Native pipeline
opt-in, NKP and ZTF 2.x console setup/execution are retired.

## Build #72 operator update - 26 November 2026

[Verified Standard, Airgap and Minimal downloads, checksums and first-boot instructions](appliance-build-72.md)
use application source `f9eee7e`. Fresh QCOW2 appliances enable reviewed Foundation VM
deployment by default and establish a versioned rollback baseline without manual
retagging. Administrator authorization, exact deployment confirmation, configured
approvals and preflight remain required. Existing environment overrides are retained;
an update ZIP does not rerun factory bootstrap. No startup action deploys a cluster.

Use [pipeline datacenter/cluster organization](pipeline-organization.md),
[workflow execution settings](workflow-execution-settings.md) and
[PE TLS options](pe-tls-options.md) for current controls. Pipelines, approvals,
completed recovery work and the eligible step 08-only recovery retry are preserved.
[Video currency notes](video-current-guidance.md) identify dated narration that
must be read with current written procedures.


## Recovery workspace : updated source, 23 November 2026

The recovery workspace combines one next action, recorded stage status, current
execution, readable pipeline steps and an exportable shift handover snapshot.
Failure details and YAML remain expandable. No approval, health, retry or API
policy changes are introduced. Existing appliance ZIPs remain unchanged; a local
frontend preview is not a newly published appliance release. See the
[recovery workspace](disaster-recovery.md#recovery-workspace-updated-source-builds).

## Source additions : 22 November 2026

AHV Uplink Migration now selects saved Global Config references through dropdowns showing reference and username. CVM choices use the required `nutanix` account. Loading, empty and failed catalogues, and unavailable saved references, block discovery with refresh/correction guidance. The additive admin-only catalogue API returns declarations only and never resolves secret providers or exposes passwords. Existing ZTF 1.x pipelines, approvals, completed recovery work and the step 08-only retry are unchanged. See [saved credential selection](ahv-uplink-migration.md#saved-credential-selection). Existing appliance ZIPs are immutable; use the consolidated update published with this source change.

## Source additions : 21 November 2026

AHV Uplink Migration now explains disabled assignment controls and reports discovery Running/Passed/Failed, elapsed request time, per-host NIC counts and HTTP errors. Connection changes require rediscovery; a failed refresh clears old inventory. See [uplink discovery feedback](ahv-uplink-migration.md#discovery-and-continue-feedback). No automatic discovery or cluster operation is introduced.

Current source adds [per-operation PE TLS options](pe-tls-options.md) across supported configuration and collection paths, plus the separate [Create Virtual Switch](create-virtual-switch.md) action. New deployment/recovery drafts expose an audited PE TLS exception; old saved YAML/plans retain their reviewed policy. PC and SSH trust remain separate. Existing ZTF 1.x pipelines, independent approvals, completed recovery work and step 08-only registration retry are preserved.

Create Virtual Switch creates empty cluster-local bridges without moving NICs and can hand off to the existing uplink migration action. Packaged Docker/appliance builds now enable reviewed live application for Create Virtual Switch, uplink migration, DARE and VS0 MTU by default; explicit false host overrides retain planning mode. See [workflow execution settings](workflow-execution-settings.md). Startup submits no operation. Publication checks and consolidated package verification do not establish production installation or live Nutanix compatibility. Use the exact versioned ZIP and checksum supplied with the merged update; earlier packages remain immutable.

Local mocked verification covered PE TLS isolation, canonical approvals, partial switch creation, uncertain submissions, per-host readback and the registration-only recovery rehearsal. Local Docker was updated without modifying live clusters; source and package release evidence remain separate.

## Historical source review : 19 November 2026

Application source reviewed at [`f33c9ed`](https://github.com/VirtuArchitect/ZTF-Orchestrator/commit/f33c9ed02fc40cd40e3399fd96d5ca5a8fa386a2) (PR #202). At that review date, v1.8.5-rc1 was the current prerelease and v1.8.4 was Latest stable. The corresponding consolidated appliance build is `v1.8.5-rc1-f33c9ed`. This source review does not assert that the matching ZIP is a public GitHub Release asset; obtain the exact versioned package and checksum from your release maintainer. Earlier ZIPs are immutable.

- [YAML Studio](admin-guide.md#yaml-studio): datacenter/cluster context, guided forms, explicit authoring validation and reviewed pipeline handoff. Saving and handoff start no execution.
- [Supported execution](console-retirement.md): ZTF 1.x pipelines remain available; Native opt-in, NKP and ZTF 2.x console execution are retired, with historical records retained.
- [Recover Cluster and Resume Recovery](disaster-recovery.md): clear stages, preserved completed work and approvals, and step 08-only registration retry after reconciliation and fresh health evidence.
- [PE-direct uplink migration](ahv-uplink-migration.md) and [DARE](dare-workflow.md): no PC required for these transports; per-run TLS exceptions are audited and independently approved. Uplink SSH host keys remain verified. This historical baseline defaulted live writes off; current packaged defaults are described above and in workflow execution settings. DARE enablement cannot be undone by rolling back the appliance.
- [Health diagnostics](pe-health-reporting.md), [sessions](session-management.md), [credential groups](credential-groups.md), [Config Files groups](config-file-groups.md), detailed job stages and [guided updates](guided-appliance-updates.md) remain part of the console.

Required checks on PR #202 passed. Separate local Docker verification of the exact image passed 128 targeted tests and 64 network-isolated container tests, including the mocked step 08-only retry. Browser authoring checks and record-preservation checks passed. These results do not establish live hardware compatibility or production recovery acceptance.

The [Administrator and User Guide](manuals/README.md) is now a 156-page Word/PDF edition reviewed on 19 November 2026 against this source baseline and the refreshed README. It preserves the original layout and labels unchanged older illustrations as historical.

## Historical published package baseline : 2 November 2026

Reviewed 2 November 2026 against merged application source `a3c9c79832efe4552cab5b208d5fbe49936dcbf8` (PR #149). The historical consolidated offline appliance bundle was **v1.8.5-rc1-636f191**, built from commit `636f19177a913e6b1c21d1c13703000dd1e08a38`; its source tree matches that merge. At that review date, v1.8.5-rc1 was a prerelease and v1.8.4 was Latest stable.

Operators have reported more than 20 successful AHV cluster deployments, including more than 10 production clusters, with pipeline post-configuration. This reported operational use is distinct from repository test evidence and does not certify every workflow, hardware combination or preview integration.

## Included operator changes

| Area | Current behavior | Procedure |
|---|---|---|
| Credential organization | Administrator-managed datacenter/cluster and shared-service labels; flat references and selected-vault lookup preserved | [Credential groups](credential-groups.md) |
| Configuration library | Shared group catalogue, purposes, search, inherited labels on new files/uploads, Ungrouped and shared views | [Config Files grouping](config-file-groups.md) |
| Workflow and pipeline selection | Cluster-aware saved-file selection, Show all files and retention of existing selections outside a filter | [User guide](user-guide.md) |
| Prism Element title | Set Prism Login Title (PE) script and pipeline action, or a separate title-only Configure Cluster configuration; optional per-operation PE TLS verification and mandatory read-back | [PE login title](pe-login-title.md) |
| Appliance updates | Explicit host-service bootstrap, guided upload/readiness/approval/install/verification; green completed, blue active, grey pending, red failed, amber interrupted stages | [Guided updates](guided-appliance-updates.md) |
| Sessions | Administrator-only sign-in inventory, activity/expiry, confirmed session revocation and audit | [Session management](session-management.md) |
| Recovery | Reviewed Foundation VM snapshots, governed imaging, initial-access bootstrap before independent PE health evidence, then post-configuration and acceptance | [Disaster Recovery](disaster-recovery.md) |

Credential and config groups are organizational labels, not access boundaries or automatic target/credential mappings. Their catalogue is separate from Disaster Recovery datacenter/profile records. Creating either type of group does not create the other.

## Apply the historical 636f191 offline bundle

[Update ZIP](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ztf-update-v1.8.5-rc1-636f191.zip) · [SHA-256 sidecar](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ztf-update-v1.8.5-rc1-636f191.zip.sha256)

ZIP SHA-256: `6824c285cef93852f42bdfcc2b0d0651be9605dde018bb3e41fc6a53c2ff4ccf`.

1. Finish or reconcile active jobs, pipelines and recovery work. Retain an independently verified complete backup pair and rollback image.
2. If the host service is absent, follow the explicit one-time bootstrap in the ZIP's `host-service/README.md`. Import never executes the installer.
3. Open **Administration > Appliance Ops > Updates**. Review storage, upload the complete ZIP, check readiness, approve the exact version and apply.
4. Verify the running image and `/health` installed version tag are `v1.8.5-rc1-636f191`. Review preserved settings, credentials, configurations, pipelines and recovery records.
5. In Config Files, assign existing files deliberately. They start Ungrouped; labels never rewrite their YAML or execution references.

## Evidence and document scope

Required PR checks passed: 1,142 tests passed, 2 skipped and 81.39% coverage, with frontend build/audit successful. Package/host-service checksums, exact Docker archive tags, isolated image health/API and package import were verified. Local Docker cutover was healthy with persistent configuration hashes and records preserved. A target Linux appliance activation and recovery rehearsal remain separate operator verification.

The [PDF manual and editable source](manuals/README.md) retain their existing design. [Current light-mode screenshots](assets/guide/2026-11-19/README.md) use generic simulated data. Dated evidence, archived release documents and existing videos retain their original provenance; a documentation refresh neither modifies earlier ZIPs nor turns simulated media into live validation.

## Newer source capability

The [cluster-focused operations workspace](cluster-operations.md) adds managed
cluster records, persistent review items and explicit verified-HTTPS PE
observations. This source addition is not part of the existing 636f191 or 17aa3f2
appliance ZIPs. Existing runtime/deployment and immutable package evidence remain
separate from these new implementation and fixture checks.

Upgrade Advisor now includes [request-scoped PE/PC TLS verification controls](upgrade-advisor-tls.md). These are source changes after the 636f191 bundle; that immutable bundle does not contain them. Use the newly published consolidated update for this feature.

Recovery profile lifecycle management adds visible editing, blocking-run links, reversible archive/restore and guarded unused-profile deletion. See [Recovery profile management](recovery-profile-management.md). This source addition is not retroactively included in older immutable update ZIPs; use the consolidated bundle published with its merged PR.

[PE health-reporting diagnostics](pe-health-reporting.md) now distinguish evidence expiry, collection failure, evidence-clock/invalid timestamp problems and dashboard refresh failures. Browser clock skew warns separately from appliance-based evidence age. Use the consolidated update published with this change; earlier ZIPs are immutable.


## PE collection diagnostics source update

Updated source adds safe, stage-specific certificate trust/SAN, credential resolution, HTTP 401/403 and connectivity errors for explicit PE health collection. The earlier expiry/clock fix remains included. Existing packages are immutable; use the new consolidated package containing these changes. The original diagnostics change added no PE calls or recovery-gate changes. Current source also supports explicit per-operation PE TLS exceptions; see [PE TLS options](pe-tls-options.md). See [PE health reporting](pe-health-reporting.md).
