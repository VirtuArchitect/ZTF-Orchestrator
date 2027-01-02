# ZTF-Orchestrator · v1.8.5

The cumulative [v1.8.5-07e8f11 update](docs/current-status.md) includes
[approval configuration comparison and recovery review](docs/approval-change-review.md),
supporting supplied baselines and explicit,
identity-checked current PE DNS/NTP/Pulse collection for one scoped proposal,
alongside workflow-specific manual recovery plans. It does not execute rollback
or change legacy execution approval policy. The static demo also offers a clearly
labelled, browser-only NTP collection simulation and diff using a fixed anonymous
example, with approval submission disabled and no target connections.

For step-by-step fleet review and branded report exports, use the
[Fleet Operations and Deployment Handover Operational Guide](docs/fleet-operations-handover.md).
It covers exact cluster selection, saved-record checks, retained recovery evidence,
internal names, anonymised sharing and clear PDF output.
The guide is also available as [PDF](docs/manuals/current/ZTF-Orchestrator-Fleet-Operations-and-Handover-Guide-v1.8.5-2026-12-13.pdf)
and [editable Word](docs/manuals/current/ZTF-Orchestrator-Fleet-Operations-and-Handover-Guide-v1.8.5-2026-12-13.docx).

## Deployment handover reporting

Administrators can open a cluster workspace and select **Generate deployment
handover**. The report uses the approved ZTF document cover, Letter page geometry,
Arial typography, navy table headers, document headers/footers and page numbers.
Printing embeds the original lossless 1836 x 2376 cover artwork (216 dpi at
Letter size), rather than the website thumbnail. Body text stays selectable and
scalable in the generated PDF.
Download the self-contained HTML and companion JSON from the same snapshot, or
use **Print / Save as PDF** with Letter paper, background graphics enabled and
browser headers/footers disabled, at 100% scale. No additional runtime dependency is required.

Internal reports show actual pipeline and workflow names plus each stage's saved
configuration filename by default, so repeated workflows can be distinguished.
Enable **Anonymise names, configuration filenames and record references for external
sharing** to replace these fields with aliases. Internal identified reports retain selected
names, filenames and owner details, so review them before sharing. Neither mode exports raw
YAML, passwords, credential references, endpoint addresses, logs or free-text
acceptance notes. The JSON checksum identifies exported evidence; it is not a
digital signature. Operational metadata and dates can still be sensitive.

The report separates requested linked configuration, recorded execution, retained
PE observations and unverified information. It uses one selected linked recovery
run, defaulting to the latest recorded timestamp; supply another linked run
reference to inspect earlier work. A profile association does not independently
prove the target. Missing receipts stay unrecorded, and filename matches never
establish completion. A dated operator attestation is labelled recorded acceptance,
not fresh verification. Raw settings comparison and live validation are outside
this report's scope.

Recorded stages are taken from the selected run's retained snapshot even when the
current pipeline has been deleted or relinked. The report distinguishes that
historical pipeline from the current requested definition and preserves the
supported recovery checkpoint states.

`POST /api/operations/clusters/:id/handover` requires administrator access and
`{"anonymise":true}` with an optional `runId`. It is rate limited and noncacheable.
Generation reads saved records only. It does not collect health, resolve secrets,
submit jobs, approve actions, record acceptance or modify recovery progress.
Credential references, pipelines, approvals and the eligible step 08-only retry
remain unchanged. The public demo does not generate connected evidence reports.

## Fleet Operations

Administrators can open **Workspace > Fleet Operations** (`/fleet`) to filter
managed clusters by datacentre, owner/name, linked active jobs and pending approvals.
The view uses explicit saved pipeline/recovery associations. Shared filenames never
establish target ownership, active work or completion. Shared job and approval IDs
are counted once in fleet totals. Missing receipts remain **Not recorded**.

Select clusters, review their exact names and datacentres, then use **Run saved
record checks** for up to 50 targets. Checks inspect existing links, referenced
file availability, recorded PE reference/baseline presence and saved evidence age.
They do not resolve credentials, read secret values, contact infrastructure,
perform authentication/connectivity tests, validate configuration content or grant
execution readiness. Advisory health/evidence conditions are not blanket
configuration blockers. Use the existing workflow's action-specific preflight.

Filters and selection survive browser refresh through the URL. Hidden selected
targets are counted explicitly. Refresh clears check results; missing records,
revision conflicts and failed reads never substitute another cluster or retain
actionable stale results. Review links open existing workspaces and approval,
pipeline or recovery screens without submitting anything.

The additive administrator-only APIs are `GET /api/operations/fleet` and
`POST /api/operations/fleet/checks`. The POST accepts only `clusterIds` and the
saved fleet `revision`; it is a bounded read-only calculation, not a workflow
submission. Results are not persisted. No migrations or runtime dependencies are
added. Operator/Viewer scope remains in Operations. Credential references,
pipelines, approvals, recovery progress and the eligible step 08-only retry are
unchanged. Bulk execution and live fleet probes are outside this first phase.

## Recent operational improvements

Start Here adds administrator appliance-setup guidance and datacentre/cluster
selection for continuing saved work. Recorded progress remains separate from
browser guidance position and action-specific readiness checks. Existing roles,
credential references, pipelines, approvals and recovery controls are retained.
See the [Start Here operational guide](docs/start-here.md).

Global Config uses **Local** as the default credential source for new configurations.
Expand **Advanced credential sources** in Vault Settings for alternative providers.
Saved provider selections and credential references are retained. Adapter targets
require a compatible, validated execution adapter; an external vault is optional
unless organisational policy requires one.

Updated source adds a [cluster-centred operational workspace](docs/cluster-workspace.md):
open **Clusters > Open workspace** to see a cluster's recorded deployment,
configuration pipeline, recovery progress and linked evidence together. Existing
execution, approvals and recovery retry controls remain in their original screens.

Updated source adds opt-in **existing-object checks** for ZTF 1.x PE/PC VM and
VLAN subnet creation, PE containers and PC-wide USER category key/value pairs.
Updated source also adds [checked PC image uploads](docs/quick-guides/workflows/pc-image-creation-checks.md), requiring independently obtained SHA256, exact size, type and placement evidence. The [Workflow 1.x PC 2024.2.0.5+ source addendum](docs/workflow-1x-existing-objects.md) adds explicit v3 checks for named PC entities and separately reviewed description, exact-object name and powered-off ordinary VM CPU/memory corrections. NCM and other product-specific provisioning remain separate; no generic overwrite or whole-pipeline replay is enabled.
Enable the check in the script Config
Wizard or Configure Cluster, then review and save the generated YAML. The
`existing_entity_policy: verify-or-create` policy creates absent objects, skips
only verified matches, and stops on conflicting, ambiguous or unreadable state.
It never overwrites an object. Existing saved configurations remain unchanged;
this does not make password changes or an entire workflow safe to rerun.
See [scope, runtime requirements and readback limits](#existing-object-checks).
For separately reviewed PC VM descriptions, powered-off CPU/memory increases, PC VLAN-subnet descriptions and PC-wide user-category descriptions, use the
[Review Existing Objects workflow](#reviewed-existing-object-updates).

Separately reviewed [name changes and powered-off resource reductions](docs/quick-guides/workflows/version-independent-corrections.md) reuse the existing conditional v4.0 adapters. New version-5 operations retain exact approvals and confirmations; old increases-only plans are unchanged. Checked image imports persist submission evidence to prevent duplicate imports after interruption. Pipelines and completed recovery work are not replayed.

The administrator [Connectivity Calculator](docs/firewall-planner.md), shown with
a network icon in the console sidebar, calculates
cluster deployment and operational firewall flows from all 1,484 catalogue entries.
Select Foundation, ZTF-Orchestrator, Prism Central, jump-server and LCM Darksite
requirements; supply actual endpoints and answer the guided questions. Export the
matrix, full source coverage and remaining gaps. Request and approval processes
remain external; unknown vendor or network facts remain visible.


Demo builds include **Start Here > Open deployment demo**, a four-minute Foundation VM
installation rehearsal followed by a 42-second ATLAS post-configuration pipeline.
It shows six installation phases, three simulated nodes, DC1/DC2 storage names,
review/confirmation and reset controls. All progress is generated inside the browser;
no infrastructure or credential store is contacted. See the [demo guide](docs/demo/README.md).

The interactive demo uses the console navigation and retains its simulated-data banner;
website navigation stays on the public landing and documentation pages.

Browse the [PDF documentation library](https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/) to search the collection, preview guides and download individual PDFs.

For shared service defaults and multi-site configuration authoring, use the [Connection Profiles Operational Guide](https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/?doc=connection-profiles-operational-guide), with PDF and editable Word editions.

![ZTF-Orchestrator banner with three teal-linked server clusters on a pale background](docs/assets/readme-hero/ztf-orchestrator-banner-light.webp)

Prepare cluster configuration, run governed ZTF 1.x pipelines, and recover
Nutanix infrastructure from reviewed profiles through one web console.

Fresh appliance source builds [enable Foundation VM deployment during first boot](docs/appliance-bootstrap-identity.md#first-boot-persistence-and-guided-updates), retaining administrator access, exact confirmation, configured approvals and preflight. Explicit opt-outs and existing appliance configurations are preserved; bootstrap never launches deployment automatically.

Updated source builds support [datacenter and cluster organisation in Pipelines](docs/pipeline-organization.md), including creation in the selected cluster and scoped configuration-file choices. Pipeline action availability follows current server Governance policy; unsupported saved actions are retained for explicit review.

Updated source builds provide a [recovery workspace](docs/disaster-recovery.md#recovery-workspace-updated-source-builds)
with a clear next action, readable pipeline steps, recorded failure stages and an
exportable handover summary. Existing approval, health and step 08-only retry
controls are retained.

**Operational experience - operator-reported, 22 November 2026:**

Operators report consistent successful cluster deployments with pipeline post-configuration and successful cluster recoveries using ZTF Orchestrator.

These results reflect the configurations used in those deployments and recoveries,
separately from the simulated demo and automated tests. Operator reports do not
close every version-specific UAT, recovery or soak gate; consult the exact build
receipt and [current source/package boundaries](docs/current-status.md). Recovery covers cluster
infrastructure; workload restoration remains a separate backup-platform handoff.

**[Try the Demo](https://virtuarchitect.github.io/ZTF-Orchestrator/demo/)** |
**[Project Site](https://virtuarchitect.github.io/ZTF-Orchestrator/)** |
**[Quick Start](docs/start-here.md)** |
**[Download Centre](https://www.johngoulden.de/ztf/downloads.html)** |
**[Task-Based Documentation](https://www.johngoulden.de/ztf/documentation.html)** |
**[Video Tutorials](https://www.johngoulden.de/ztf/tutorials.html)**

[Workflow and Script Quick Guides](docs/quick-guides/README.md) provide individual
task procedures and a complete current PDF collection, with prerequisites, inputs,
execution, verification and recovery guidance.

[Stable v1.8.5](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.8.5) |
[Historical release candidate v1.8.5-rc1](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.8.5-rc1) |
[Current source and appliance status](docs/current-status.md)

[![ZTF-Orchestrator console Overview in light mode with simulated data, captured 16 December 2026](docs/assets/console-captures/2026-12-16/overview.png)](https://virtuarchitect.github.io/ZTF-Orchestrator/demo/)

*Console captured 16 December 2026 from the public demo at source `a107804`,
in light mode with fictional records and the simulation banner retained.
Historical fixture timestamps are separate from capture time. These images do
not establish hardware validation, completed UAT or production readiness.
[Capture details](docs/assets/console-captures/2026-12-16/README.md).*

[![Watch the simulated walkthrough with English narration](docs/assets/console-captures/2026-12-16/overview.png)](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=23)

The walkthrough uses light-mode console screens, simulated deployment progress,
English narration and English captions. No live infrastructure actions are shown.

[Stable Standard, Airgap and Minimal QCOW2 downloads and checksums](docs/appliance-stable.md). All three factory build jobs passed; site first-boot and rollback acceptance remain separate.

### Stable documentation and tutorials

The **8 December 2026 stable edition** follows v1.8.5 source `3f28071`:
[Administrator and User Guide PDF](docs/manuals/current/ZTF-Orchestrator-Administrator-and-User-Guide-v1.8.5-2026-12-10.pdf),
[editable Word guide](docs/manuals/current/ZTF-Orchestrator-Administrator-and-User-Guide-v1.8.5-2026-12-10.docx),
[23-part video player and ZIP](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/)
and the deployment-progress and Connectivity supplements. The current media uses
English narration, light mode, English captions and anonymised actual-console captures.
The valid disk-expansion terminal illustration retains its original edition.
Earlier media and Release downloads remain available as historical references.
Site-UAT and soak exceptions remain documented; simulated tutorials do not
establish hardware acceptance.

[Download the complete documentation and media pack](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-v1.8.5-Documentation-and-Media-2026-12-14.zip)
| [23-part video ZIP](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-User-Guide-Videos-v1.8.5-2026-12-14.zip)
| [All 28 tutorials](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-Complete-Tutorials-v1.8.5-2026-12-14.zip)

| [Release PDF](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-Administrator-and-User-Guide-v1.8.5-2026-12-10.pdf)
| [Release Word](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-Administrator-and-User-Guide-v1.8.5-2026-12-10.docx).
Matching SHA-256 files accompany the ZIP downloads on the stable release.

The 14 December offline edition uses the current library styling and works after
extraction without a web server. [Extraction and checksum instructions](docs/offline-downloads.md).
Previous editions remain available as historical Release assets.

## Current Repository Status

Updated appliance source fixes [fresh-install guided update identity](docs/appliance-bootstrap-identity.md): source-pinned versioned baselines, verified baked-image reuse, source-checked Minimal provisioning and matching Compose health metadata. Existing appliance images and deployed VMs retain their original contents until separately rebuilt or updated.

Updated source builds support [bulk datacentre and cluster access](docs/scoped-operations-access.md#phase-2-permission-profiles-and-bulk-cluster-selection): reusable Viewer/Operator permission profiles, multi-account assignment and searchable cluster selection without entering PE endpoints or UUIDs. Exact execution identity, pipeline review and workflow approvals remain enforced.

The console's Dark theme uses Windows-style neutral charcoal surfaces. Use the header Theme control to choose Dark, Light or System; your saved browser preference is retained. The existing light palette, blue/teal accents and workflow controls remain available. Earlier appliance bundles retain their original palette until updated.

**Stable release: v1.8.5, 8 December 2026.** The stable source contains the
cumulative published Workflow 1.x changes through `690a8ef`, plus release
metadata and a PostgreSQL test-fixture/CI correction. The stable release does not
include unpublished local dialog-restoration or guidance changes.

Use the [v1.8.5 release](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.8.5)
for the exact container, consolidated update ZIP and appliance build receipts.
An application ZIP and a Standard, Airgap or Minimal QCOW2 are separate artifacts;
older Build #72 and RC packages remain unchanged and retain their original scope.

The release owner accepted documented exceptions for outstanding site UAT and
the 3–5 working-day soak on 8 December 2026. Full systemd appliance cutover,
interruption, disk-pressure and recovery acceptance remain site obligations;
they are not marked passed by CI or a successful image build. See the
[stable release decision and exceptions](docs/releases/v1.8.5-readiness.md).
Existing workflow approvals, confirmations and verification remain enforced.

The latest stable release is v1.8.5. GitHub's **Latest** label and the container
`latest` channel refer to that stable release. The
[release-document website](https://virtuarchitect.github.io/ZTF-Orchestrator/releases/)
and [repository release directory](docs/releases/README.md) provide versioned notes.

**ZTF 1.x remains the pipeline executor.** Native opt-in, NKP and ZTF 2.x console
setup/execution are retired. Existing Native pipeline definitions remain visible
and require administrator review and explicit conversion before execution.
Historical jobs, approvals, saved records and recovery snapshots are retained.
Retirement does not remove baked runtime dependencies or stored data; see
[console integration retirement](docs/console-retirement.md).

## What ZTF-Orchestrator Does

ZTF-Orchestrator adds guided inputs, reviewable YAML, approvals, durable job logs,
verification and recovery coordination around
[ZeroTouch Framework](https://github.com/nutanixdev/zerotouch-framework) automation.
It is an independent project, not affiliated with or supported by
Nutanix. Production use requires environment-specific validation and sign-off.

| Capability | Current operator experience | Guide |
|---|---|---|
| Deploy clusters | Foundation VM / Foundation Central configuration, image inventory, target review and governed deployment jobs | [Deploy a cluster](docs/start-here.md#deploy-a-cluster) |
| Author configuration | YAML Studio with datacenter/cluster context, task library, guided forms, explicit authoring checks and reviewed pipeline handoff | [YAML Studio](docs/admin-guide.md#yaml-studio) |
| Run post-configuration | Sequential ZTF 1.x workflows/scripts with step names, saved configuration and failure gates | [Pipelines](docs/user-guide.md) |
| Recover infrastructure | Recover Cluster / Resume Recovery, versioned profiles, stage status and preserved completed work | [Disaster Recovery](docs/disaster-recovery.md) |
| Operate and govern | Managed clusters, owned review items, approvals, sessions, durable job logs and audit history | [Cluster operations](docs/cluster-operations.md) |
| Verify and maintain | PE collection diagnostics, evidence age, drift, Upgrade Advisor and guided offline appliance updates | [Health reporting](docs/pe-health-reporting.md) / [Updates](docs/guided-appliance-updates.md) |

### Configuration and credentials

Organize credentials and Config Files by datacenter, cluster and shared service.
Existing reference keys and selected-vault lookup remain unchanged. Groups are
organizational labels, not access boundaries or automatic target/credential mappings.
See [credential groups](docs/credential-groups.md) and
[Config Files groups](docs/config-file-groups.md).

YAML Studio checks syntax, workflow shape and declared credential references.
Reference presence does not prove authentication; authoring validation does not
run live preflight. Saving or handing off a file starts no job. Execution and
approval remain in the existing workflow and pipeline paths.

### Specialist configuration

Network configuration checks workflow-specific readiness rather than requiring
aggregate PE health to be `Good`. Missing-license and default-password alerts do
not block AHV Uplink Migration, Create Virtual Switch or the shared VS0 MTU
inventory path. Identity, complete host inventory, operational links, management
uplink redundancy, approvals and readback remain required. Discovery is not a
cluster-health assessment. This change does not relax DARE prerequisites or
Disaster Recovery health-evidence gates.

AHV Uplink Migration explains why Continue is disabled and shows read-only discovery progress, host/NIC results and actionable HTTP errors. See [discovery feedback](docs/ahv-uplink-migration.md#discovery-and-continue-feedback).

AHV Uplink Migration uses Global Config credential dropdowns showing reference and username. CVM options use the required nutanix SSH account; catalogue refresh and selection do not authenticate or submit changes. Earlier appliance bundles retain their original controls until updated.

| Workflow | Connection and operating boundary |
|---|---|
| [Create Virtual Switch](docs/create-virtual-switch.md) | Separate PE-direct action to create an empty AHV bridge per host; preflight, approval and readback preserve all physical NIC assignments. Live application available with approvals |
| [AHV Uplink Migration](docs/ahv-uplink-migration.md) | PE-direct discovery and pinned CVM SSH; per-host NIC keep/move assignments, optional new bridge, read-only preflight, independent approval and sequential verification |
| [Enable DARE](docs/dare-workflow.md) | PE-direct v2 APIs with an existing Local KMS; no PC required, read-only discovery/preflight, independent approval and encryption-state verification |
| [VS0 MTU](docs/change-virtual-switch-mtu.md) | Per-host preflight, approval and verification; follow the workflow's own transport and rollback rules |
| [Cluster Storage Standard](docs/cluster-storage-standard.md) | Reviewed container creation and dependency-gated default-container cleanup |
| [CVM / iDRAC credential rotation](docs/credential-rotation.md) | Guarded password changes with replacement-login checks; host IPMI credential synchronization remains a manual follow-up |
| [Initial Host & CVM Password Setup](docs/initial-host-cvm-password-setup.md) | Optional pipeline action after the existing PE admin password step; pinned SSH, observed version/membership checks, exact approval, per-target verification and controlled resume. Live writes default off pending lab validation |
| [Unregister PE from PC](docs/unregister-pe-from-pc.md) | Exact-identity review, independent approval and PC-side verification; PE-side cleanup remains separate |

Packaged Docker/appliance deployments enable reviewed application for uplink
migration, Create Virtual Switch, DARE and VS0 MTU changes. Explicit `false`
host overrides retain planning mode; startup never submits a change. Validate
representative hardware and API versions before use. See [workflow execution
settings](docs/workflow-execution-settings.md). Their PE-direct paths support a
reasoned, audited, per-run TLS exception bound to independent approval. TLS
verification is optional for new PE deployment/recovery drafts, including uplink,
DARE, MTU, storage, post-deployment and health collection. Saved TLS choices are retained, and SSH host-key
verification remains required.
The per-operation setting never disables Prism Central or SSH trust. See
[PE TLS deployment/recovery options](docs/pe-tls-options.md).

**DARE enablement is irreversible.** Validate licensing, key-manager prerequisites
and key recovery independently. Rolling back the Orchestrator cannot disable
encryption. Mocked tests do not establish hardware or workload compatibility.

Updated source builds add an explicit **Operations workspace** for scoped Operator and Viewer access. Administrators assign actual PE targets and separately authorise exact pipeline intent in **Administration > Access Control**. Unassigned accounts see no clusters; Viewers remain read-only. Existing administrator pipelines, approvals, completed work and recovery retry controls are retained. See the [access rollout procedure](docs/scoped-operations-access.md) for delegation limits and validation requirements.

## Core Operator Workflow

1. Start with **Start Here** and choose Deploy, Configure, Recover Infrastructure
   or Monitor & Verify.
2. Prepare saved credential references and organize Config Files for the target.
3. Author/import YAML and validate it. Review exact targets and settings; run
   read-only preflight where available.
4. Save the configuration and review its pipeline handoff or workflow action.
5. Obtain the required approval and confirmation before execution.
6. Follow **Jobs / Queue** for the actual pipeline step, reported Foundation
   phase/percentage, failed stage and persisted output. Missing telemetry remains
   unreported; job success is not a cluster-health claim.
7. Verify the requested result, preserve evidence and complete the handoff.

Administrators can review signed-in users, total sessions, last activity and
expiry under **Administration > Users > Sessions** and revoke individual
sessions with audit logging. Unexpired sessions alone do not prove current use.
See [session management](docs/session-management.md).

## Disaster Recovery Preparation and Rehearsal

> Backups preserve what you need to recover. Recovery profiles coordinate
> rebuilding the infrastructure you recover onto.

Use **Disaster Recovery > Recover Cluster** to select a reviewed profile, or
**Resume Recovery** to continue an existing run without repeating completed work.
Profiles link a Foundation VM deployment YAML and a post-configuration pipeline.

The governed sequence remains:

1. Review datacenter prerequisites, profile revision and exact physical targets.
2. Approve re-foundation and monitor the deployment job.
3. Complete the approved initial-access bootstrap when required.
4. Record fresh PE identity, membership and health evidence.
5. Run the remaining configuration steps, verify and accept the rebuilt cluster.
6. Hand off workload restoration to the backup/application team.

If an eligible final **step 08 (PE-to-PC registration)** fails, reconcile PE/PC
state and provide fresh health evidence before an explicit step 08-only retry.
Completed steps 01-07 and existing approval records remain intact. This is not
a general replay or automatic retry after an uncertain registration response.

Both recovery and rehearsal can overwrite selected nodes. Cancellation does not
undo an accepted remote operation. VM/data restoration, incident containment,
forensics and final workload acceptance remain separate responsibilities.

[Recovery setup](docs/disaster-recovery-setup.md) |
[Recovery profile maintenance](docs/recovery-profile-management.md) |
[Recovery rehearsal checklist](docs/recovery-rehearsal-checklist.md) |
[Part 15: start-to-finish recovery](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=15)

## Appliance Downloads

### Current controlled-UAT offline update

**v1.8.5-rc1-85bcac6**, built 28 November 2026 from source `85bcac6`:

[Download update ZIP](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ztf-update-v1.8.5-rc1-85bcac6.zip)
| [Matching SHA-256](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ztf-update-v1.8.5-rc1-85bcac6.zip.sha256)
| [Exact package verification and rollout notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/VERIFICATION-v1.8.5-rc1-85bcac6.md)

Includes reusable Viewer/Operator permission profiles, bulk cluster assignments
and appliance identity fixes. Existing Operators and Viewers receive no automatic
cluster grants: retain administrator access and review **Administration > Access
Control** before rollout. Existing approvals and recovery controls remain.

This ZIP updates an existing compatible appliance; it is **not a QCOW2 disk**.
Verify its matching checksum, complete backup pair and compatible rollback image.
Import stages files; it does not install the host service or activate the update.
Follow [guided installation and verification](docs/guided-appliance-updates.md).
Older-image rollback also restores its older permissions model. Package checks
do not establish live appliance activation or physical infrastructure UAT.

### Full appliance images

**Verified Build #72 (26 November 2026)**: [Standard](https://github.com/VirtuArchitect/ZTF-Orchestrator/actions/runs/45857730316/artifacts/15140012194) · [Airgap](https://github.com/VirtuArchitect/ZTF-Orchestrator/actions/runs/45857730316/artifacts/15139016921) · [Minimal](https://github.com/VirtuArchitect/ZTF-Orchestrator/actions/runs/45857730316/artifacts/15137946073).

All three use source `f9eee7e` and passed checksum, disposable-guest first-boot
and approval/confirmation checks. Fresh appliances enable governed Foundation VM
deployment by default; startup submits no deployment. GitHub sign-in and Actions
artifact retention apply. [Profiles, checksums and verification boundaries](docs/appliance-build-72.md).

Start at the [download centre](https://www.johngoulden.de/ztf/downloads.html)
for full appliance image locations, stable updates, controlled-UAT candidate
packages, matching checksums and installation guidance.

Use versioned artifacts from the matching GitHub Release, Actions run or durable
artifact store. The
[Google Drive appliance folder](https://drive.google.com/drive/folders/1c-W8vFsLkbkz6Z4C9HEVPyEnZ1EWZs2C)
is an additional distribution location; verify the artifact's version and checksum.

| Artifact | Purpose |
|---|---|
| QCOW2 appliance | Deploy a new Ubuntu VM on AHV; use the matching Standard, Airgap or Minimal build metadata |
| Offline update ZIP | Update an existing compatible appliance through the guided host service |
| Docker image / image tar | Versioned container runtime; a loaded image is not an applied update |
| Checksums and manifest | Verify package integrity and exact source/image identity |

### Guided appliance update

Open **Administration > Appliance Ops > Updates**. Review storage, upload the
complete ZIP, check readiness, approve the exact version, then back up, install
and verify. The host service requires explicit one-time installation; importing
a package does not execute its installer. The application has no Docker socket.

Retain the latest verified database/data backup pair, rollback image and
configuration. Verify the running image, `/health` identity and preserved records
after cutover. Follow [guided appliance updates](docs/guided-appliance-updates.md)
and [Docker build identity](docs/docker-build-identity.md).

## Installation and First Login

| Environment | Start here |
|---|---|
| New AHV appliance, including air-gapped sites | [AHV Appliance Deployment Quick Guide (PDF)](docs/manuals/ZTF-Orchestrator-AHV-Appliance-Deployment-Quick-Guide.pdf) and [Part 16](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=16) |
| Existing Ubuntu VM / team server | [Installation guide](docs/installation-guide.md) and [appliance kit](appliance/README.md) |
| Local Docker trial | Compose with PostgreSQL; commands below |
| Manual / Windows / Linux / macOS | [Installation guide](docs/installation-guide.md) |
| Offline runtime and updates | [Air-gapped installation](docs/installation-guide.md) and [guided updates](docs/guided-appliance-updates.md) |

For a new appliance, provision `ztfadmin` and an SSH public key **before first
boot**. At a site without DHCP, use the VM console to set and verify the static
IP before trying SSH. Follow the Quick Guide for Netplan permissions, sudo
verification and retrieval or reset of the separate web-console admin password.

For a fresh local Docker checkout:

```bash
git clone https://github.com/VirtuArchitect/ZTF-Orchestrator.git
cd ZTF-Orchestrator
cp .env.example .env
# Edit .env and set a unique POSTGRES_PASSWORD before first start.
docker compose up -d
docker compose logs -f ztf-orchestrator
```

Open **http://127.0.0.1:15001** for the default Compose deployment. The application
listens on port 5001 inside the container. Store the generated first-run web
password securely and manage accounts under **Administration > Users**. For an
existing deployment, use its pinned Compose profile and reviewed update procedure;
do not replace its `.env` with the example.

If initial credentials are unavailable, follow the deployment guide's trusted
maintenance/reset procedure. Preserve accounts and the active storage backend;
deleting `users.json` is not a PostgreSQL password-reset procedure.

## Runtime and Architecture

The ZTF 1.x launcher uses `python main.py --workflow ...` / `--script ...` and
pins the bundled framework to **v1.5.2**. ZTF 2.x is not a compatible replacement
for that CLI. Retained integration code or baked runtimes do not re-enable
retired console execution. Built-in specialist adapters have separate documented
preflight, approval and enablement gates.

<details>
<summary>Retained integration runtime and historical records</summary>

The former **Scripts 2.x** surface submitted `ztf2:plan` jobs for actions such as
**Create Security Groups**. These console actions are now retired. Default
images still retain the ZTF 2.x `v2.0.0` checkout at
`/opt/zerotouch-framework-2x` and CLI at `/opt/ztf2-python/bin/ztf` for inspection
and rollback compatibility. Retained files are not an available execution lane;
data/runtime removal is a separate reviewed phase.

</details>

```text
Browser: React, TypeScript, Tailwind CSS
    | REST API + Server-Sent Events
Flask: authentication, roles, validation, approval and audit
    |-- YAML Studio, config library, pipelines, recovery coordination
    |-- PostgreSQL documents, sessions and audit (Docker/appliance)
    |-- JSON file backend (simple/manual installations)
    `-- Durable jobs -> ZTF 1.x workflows/scripts or guarded specialist adapters
                           -> Foundation / Prism / approved CVM SSH targets
```

Docker/appliance builds include the framework runtime and dependencies. Updating
baked frameworks requires a reviewed image rebuild; an in-app reinstall is not
an update of a git checkout. See [Docker build identity](docs/docker-build-identity.md),
[PostgreSQL backend](docs/postgresql-backend.md), [.env.example](.env.example) and
the [architecture index](docs/architecture/README.md).

Native Foundation engine planning and controlled-UAT research remain separately
scoped in the [engine roadmap](docs/foundation-engine-roadmap.md); they are not
a claim of a generally available replacement deployment engine.

## Security and Validation

Deploy on a trusted internal network. Compose binds to loopback by default;
team access requires a reviewed reverse proxy, TLS and firewall configuration.
Session authentication, roles, workflow/script allowlists, safe YAML parsing,
path checks, approval binding and audit logging protect execution paths.
Do not publish credentials, private keys or unredacted target logs.

CI runs backend tests with coverage, Python dependency auditing, TypeScript/build
checks and the production frontend dependency audit before protected merges.
Main-branch CI also builds and smoke-tests the container. Mocked tests, local
Docker checks, reported operational use and target hardware acceptance are
separate evidence categories. This is not vendor certification or a third-party
penetration-test attestation.

For procedures and evidence requirements, use the
[runbook index and control matrix](docs/runbooks/README.md),
[governance index](docs/governance/README.md), [UAT index](docs/uat/README.md),
[testing index](docs/testing/README.md) and
[demo and simulator guide](docs/demo/README.md).
See [SECURITY.md](SECURITY.md), the
[security assessment](docs/security/SECURITY_ASSESSMENT.md),
[reverse-proxy guide](docs/nginx-tls.md) and [systemd guide](docs/systemd.md).

## Demo and User Guide Videos

[Part 24: Connectivity Calculator](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=24)
walks through Foundation Central + ZTF, Prism Central, Windows jump access and
LCM Darksite with a saved site profile. English narration, light mode and
simulated addresses show the guided questions, reply-handling confirmation and
exports. See the [operator guide](docs/firewall-planner.md). This is a separate
30 November supplement; existing core video editions remain available.

Use the [complete stable 28-tutorial ZIP (14 December 2026)](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-Complete-Tutorials-v1.8.5-2026-12-14.zip)
and its [SHA-256 checksum](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ZTF-Orchestrator-Complete-Tutorials-v1.8.5-2026-12-14.zip.sha256).
See [edition and publication details](docs/stable-documentation-media.md#publication-state).

Browse [video tutorials by task](https://www.johngoulden.de/ztf/tutorials.html)
for the 23-part operator series, with direct player links, transcripts, captions
and offline downloads.

Explore the [interactive demo](https://virtuarchitect.github.io/ZTF-Orchestrator/demo/)
with simulated configuration, jobs, approvals, recovery and monitoring data.
It never connects to infrastructure or executes cluster changes.

Start with [00. ZTF-Orchestrator Overview](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=00),
then choose the relevant chapter from [User Guide Videos](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/).
[Part 02](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=02)
compares Foundation VM, PC-associated Foundation Central and Standalone FCA
Create Cluster workflows and explains when to use each.
[Part 15](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=15)
covers profile-based recovery; [Part 16](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=16)
covers appliance deployment and SSH setup; [Part 17](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=17)
covers Ubuntu disk expansion. The refreshed 23-part series uses light-mode examples, English studio narration
and English captions, including YAML Studio, PE-direct uplink/DARE and specialist
configuration. Corrected visuals retain the existing narration audio, English captions
and chapter timing.

[Historical 23-part video ZIP (27 November 2026)](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ZTF-Orchestrator-User-Guide-Videos-Revised-2026-11-27-r2.zip)
| [SHA-256 checksum](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ZTF-Orchestrator-User-Guide-Videos-Revised-2026-11-27-r2.zip.sha256). Includes the offline player, transcripts,
English SRT/VTT captions and chapter files. Extract the ZIP, then open `index.html`.

The **27 November 2026** edition replaces Parts 05 and 18–21 with approved English narration, light-mode visuals, English captions and aligned chapters. Other core videos retain their prior recordings. See [recording dates and current guidance](docs/video-current-guidance.md).

See [video transcripts and captions](docs/user-guide-videos.md).

<details>
<summary>Current console screenshots with simulated data (16 December 2026)</summary>

Captured from the public demo at source `a107804` with fictional records.
The actual console sidebar, page header and simulation banner are retained.
The fixture keeps November example timestamps; displayed evidence age and
clock advisories are not live operational findings. No live credentials or
infrastructure are used. These screenshots do not establish completed UAT or
production acceptance. v1.8.5 is the stable release channel with its documented
site-UAT and soak exceptions.

| Overview | Deployment prerequisites |
|---|---|
| ![Overview - simulated console data](docs/assets/console-captures/2026-12-16/overview.png) | ![Deployment prerequisites - simulated console data](docs/assets/console-captures/2026-12-16/deploy.png) |

| YAML Studio | Cluster-organised pipelines |
|---|---|
| ![YAML Studio - simulated console data](docs/assets/console-captures/2026-12-16/yaml-studio.png) | ![Pipelines - simulated console data](docs/assets/console-captures/2026-12-16/pipelines.png) |

| Scoped access and permission profiles | Recovery workspace |
|---|---|
| ![Access Control - simulated console data](docs/assets/console-captures/2026-12-16/access-control.png) | ![Recovery - simulated console data](docs/assets/console-captures/2026-12-16/recovery.png) |

| Monitor and verify | Guided appliance updates |
|---|---|
| ![Monitor and verify - simulated console data](docs/assets/console-captures/2026-12-16/monitor.png) | ![Guided updates - simulated console data](docs/assets/console-captures/2026-12-16/appliance-updates.png) |

| Start Here | Fleet Operations |
|---|---|
| ![Start Here - simulated console data](docs/assets/console-captures/2026-12-16/start.png) | ![Fleet Operations - simulated saved records](docs/assets/console-captures/2026-12-16/fleet.png) |

| Cluster Workspace | Approval Gates |
|---|---|
| ![Cluster Workspace - simulated recorded work](docs/assets/console-captures/2026-12-16/cluster-workspace.png) | ![Approval Gates - simulated requests](docs/assets/console-captures/2026-12-16/approvals.png) |

[Console capture details](docs/assets/console-captures/2026-12-16/README.md)
| [Capture provenance](docs/assets/console-captures/2026-12-16/capture-provenance.json)
| [Historical public-demo media](https://www.johngoulden.de/projects/ztf-orchestrator.html#candidate-walkthrough)

</details>

<details>
<summary>Historical light-mode screenshot gallery (2 November 2026)</summary>

These captures predate the latest YAML Studio and console retirement changes.
They retain their original provenance and illustrate historical navigation,
including retired integrations. The main Overview image above is also a
simulated console capture, not live validation.

| Dashboard | YAML Studio |
|---|---|
| ![v1.8.5-rc1 dashboard, simulated](docs/assets/readme/v1.8.5-rc1/dashboard.png) | ![v1.8.5-rc1 YAML Studio, simulated](docs/assets/readme/v1.8.5-rc1/yaml-studio.png) |

| Approvals | Jobs and Queue |
|---|---|
| ![v1.8.5-rc1 approvals, simulated](docs/assets/readme/v1.8.5-rc1/approvals.png) | ![v1.8.5-rc1 jobs, simulated](docs/assets/readme/v1.8.5-rc1/jobs-queue.png) |

| Validation Evidence | Native Foundation Planning |
|---|---|
| ![v1.8.5-rc1 validation evidence, simulated](docs/assets/readme/v1.8.5-rc1/validation-evidence.png) | ![v1.8.5-rc1 Native Foundation planning, simulated](docs/assets/readme/v1.8.5-rc1/native-foundation-planning.png) |

| Upgrade Advisor | Workflow Catalog |
|---|---|
| ![v1.8.5-rc1 Upgrade Advisor, simulated](docs/assets/readme/v1.8.5-rc1/upgrade-advisor.png) | ![v1.8.5-rc1 workflow catalog, simulated](docs/assets/readme/v1.8.5-rc1/workflow-catalog.png) |

[Screenshot provenance](docs/assets/readme/v1.8.5-rc1/README.md)

</details>

## Development

Use the Python/runtime requirements in the [installation guide](docs/installation-guide.md)
and a Node.js version compatible with the locked Vite toolchain for frontend
work. Node.js is not required to run the pre-built application.

```bash
python -m pytest tests/test_release_integrity.py -q
python -m pytest -q
npm ci
npm run build
npm run build:demo
npm run smoke:visual
git diff --check
```

Frontend development uses `npm run dev` (port 5173) alongside `python server.py`
(manual API port 5001). The Vite proxy forwards API and health requests to Flask.
Follow [TESTING_GUIDE.md](TESTING_GUIDE.md), [SECURITY_REVIEW.md](SECURITY_REVIEW.md)
and [repository instructions](AGENTS.md).

## Deployment Guides

Use the [task-based documentation](https://www.johngoulden.de/ztf/documentation.html)
to find installation, deployment, configuration, monitoring, maintenance,
recovery and administration procedures alongside matching tutorials.

| Guide | Purpose |
|---|---|
| [Start Here](docs/start-here.md) | Choose deployment, configuration, recovery or monitoring |
| [Current source and package status](docs/current-status.md) | Release channels, exact build identity and historical package boundaries |
| [Installation](docs/installation-guide.md) | Docker, appliance, manual and offline procedures |
| [AHV Quick Guide (PDF)](docs/manuals/ZTF-Orchestrator-AHV-Appliance-Deployment-Quick-Guide.pdf) | Static IP before SSH, key provisioning, sudo and web admin access |
| Earlier combined Administrator and User Guide: [PDF](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ZTF-Orchestrator-Administrator-and-User-Guide-v1.8.5-rc1-2026-11-22.pdf) · [Word](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5-rc1/ZTF-Orchestrator-Administrator-and-User-Guide-v1.8.5-rc1-2026-11-22.docx) | 19 November 2026 edition, retained with its original source provenance; use the documentation collection for the current manuals and task PDFs |
| [Administrator guide](docs/admin-guide.md) | Console configuration and operation |
| [User guide](docs/user-guide.md) | Workflows, scripts, pipelines and saved configuration |
| [Infrastructure recovery](docs/infrastructure-recovery.md) | Rebuild preparation and acceptance boundaries |
| [Recovery setup](docs/disaster-recovery-setup.md) | Datacenters, prerequisites, deployment YAML and pipeline linkage |
| [PE health reporting](docs/pe-health-reporting.md) | Certificate/SAN, credential and connectivity errors; evidence expiry and clocks |
| [Live PE drift monitoring](docs/live-pe-drift-monitoring.md) | Read-only collection, scheduling and trust requirements |
| [Upgrade Advisor](docs/nutanix-upgrade-risk-advisor.md) | Evidence-backed readiness assessment; no cluster updates |
| [Session management](docs/session-management.md) | Administrator session inventory, activity and revocation |
| [Console retirement](docs/console-retirement.md) | Supported execution and retained historical records |
| [Manual downloads](docs/manuals/README.md) | PDF and editable guide sources with provenance |

## Ownership, Contribution and Maintenance

ZTF-Orchestrator is independently owned and developed by **John Goulden**,
its sole contributor and maintainer. Third-party components retain their
respective copyright notices and licences.
See [CHANGELOG.md](CHANGELOG.md) for version history and
[release notes](release-notes-v1.8.5-rc1.txt) for the candidate's release record.

## Reviewed existing-object updates

Current source: [PC 2024.2.0.5+ Workflow 1.x scope and v3 contracts](docs/workflow-1x-existing-objects.md). This addendum supersedes the older v4-only scope summary below; previous plans retain their original contracts.

See the [Review Existing Objects quick guide](docs/quick-guides/workflows/review-existing-objects.md) for the original description-only procedure and a light-mode simulated example. Its dated PDF edition predates the expanded operations below.

Administrators can open **Configure > Review Existing Objects** or the matching
standalone workflow. Existing creation checks and saved pipelines are not changed.
Preview is read-only against the target and saves local review evidence. Supported
operations are PC AHV VM descriptions, cold CPU/memory increases and cluster VLAN
subnet descriptions. Each uses its documented v4.0 API, exact PC/cluster/object
UUIDs and expected name, complete current-object readback and an ETag. No cluster-wide health gate is
introduced. The PC must expose the required API and authoritative response fields;
no fallback to an unchecked API is permitted. The adapter follows the
[Nutanix v4 VM update and ETag flow](https://www.nutanix.dev/2025/11/25/updating-vms-with-the-nutanix-v4-apis-and-powershell/).

1. Select the update operation, saved PC credential reference, exact identities
   and requested values. Review the operation-specific restrictions below.
2. Preview the before/after plan; inspect its identity, ETag and 15-minute expiry.
3. Where Settings > Governance requires approval for **Review Existing Objects**,
   request approval of this exact plan from another current administrator. Existing
   saved Governance selections are not automatically expanded. Newly generated
   defaults include this workflow. A plan reviewed with approval required retains
   that requirement even if policy is subsequently relaxed.
4. Type the operation-specific confirmation shown in the plan (for an original
   description plan, `UPDATE DESCRIPTION <VM UUID>`) and apply once. Monitor the
   new job in Jobs / Queue. Download the intent or reviewed-plan evidence as needed.
5. For an uncertain result, use read-only reconciliation of recorded completion evidence.
   Failed/unknown responses never cause an automatic write retry or rollback.
   If a write response is lost before its task ID is recorded, the target remains
   blocked for manual investigation; readback alone cannot prove no task is pending.

VM/subnet updates send the fetched entity with **only the selected allowlisted fields changed**;
category and image adapters use their documented bounded metadata bodies. Each update
uses `If-Match` and a request UUID, verifies completion (task-based for VMs/subnets/images,
synchronous acknowledgement for categories), verifies requested values,
and checks other returned properties have not changed apart from update-time/link
metadata. HTTP 412 rejects a stale plan. Unexpected readback stays unresolved.
TLS verification defaults on; an explicit per-run exception and reason are included
in the reviewed intent. Credentials are resolved at execution, never embedded in plans.

| Entity | Existing creation checks | Reviewed update |
|---|---|---|
| PC AHV VM | Supported managed-property matches | Description; powered-off ordinary VM CPU/memory increases; v4.0 + ETag required |
| PE VM | Supported managed-property matches | Not supported |
| PC cluster VLAN subnet | Supported managed-property matches | Description only; v4.0 + ETag required |
| PE cluster VLAN subnet | Supported managed-property matches | Manual reconciliation |
| PE container | Supported managed-property matches | Not supported |
| PC user category | Explicit v3 or v4.0 key/value checks | Description only; PC-wide acknowledgement, v4.0 + ETag required |
| PC disk / ISO image | Explicit v3 or v4.0 checked upload with readable SHA256/size/placement | Description only; PC-wide acknowledgement, checksum, v4.0 + ETag required |
| Regular VPC / security policy / protection policy / recovery plan | Explicit checked v3 creation | v3 description or exact-object name; rules, routing and recovery ordering unchanged |
| Address/service groups | Explicit checked v3 creation | No generic update |
| NCM, IAM/identity and other product provisioning | Separate contract required | No generic override |

The workspace also lists actions outside the creation guard. Configure Cluster's
existing guard covers its container/subnet scripts only. Power operations, disks,
NICs, VLAN reassignment, replacement, passwords and other properties are not enabled
by this workflow. Broader coverage needs a separately validated adapter and tests.

### Expanded reviewed operations (local source)

Select **Update operation** before entering the exact target. All new operations use
separate version-2 plans; existing version-1 description plans and their approval
hashes remain valid without a migration. The same administrator-only workflow and
current Governance policy apply. None of these operations is inserted into saved
pipelines automatically.

- **Powered-off PC AHV VM CPU / memory increase:** supply all three requested
  values (sockets, cores per socket, memory MiB). Each must be at least its current
  value; memory uses whole GiB increments. Limits are 64 sockets, 64 cores/socket,
  256 total vCPUs and 4 TiB memory. These are input ceilings, not guarantees of host
  capacity. The target validates capacity and rejects unsupported configurations.
  The adapter requires an OFF, unprotected ordinary VM and explicit readable
  evidence of standard topology (one thread/core, one NUMA node), no agent status,
  passthrough, pinning, migration, GPU or vTPM. It never powers off a VM. Type
  `INCREASE VM RESOURCES <VM UUID>` after reviewing all three values.
- **PC cluster VLAN subnet description:** supply the subnet UUID and expected
  name, exact PC and cluster identity, and description (maximum 1,000 characters).
  The target must report a cluster-scoped VLAN subnet, without VPC attachment.
  Type `UPDATE SUBNET DESCRIPTION <subnet UUID>`. VLAN ID, IP/DHCP, switch,
  routing and attachments remain untouched.

Both adapters fetch the exact object, require ETag/If-Match, change only the
allowlisted fields, monitor one task and verify every requested value plus
unmanaged-property stability. Unknown contracts, missing evidence, drift or task
uncertainty stop execution; they do not enable fallback or write replay. These are
fixture-tested adapters pending version-specific hardware UAT.

The scope table and **Creation-only inputs and manual reconciliation** explain
remaining phases: existing PC image provenance must resolve uniquely and match
readable disk source references. Missing provenance, guest customization, PE disk
creation and unverified switch mappings remain blocked for manual reconciliation.
Never strip a managed setting simply to force a verified skip. New entity types,
network addressing and container mutation require their own validated conditional
adapter; this rollout does not claim that issue #131 is universally complete.

Vendor contracts: [VM update](https://developers.nutanix.com/api/v1/sdk/namespaces/main/vmm/versions/v4.0/languages/python/ntnx_vmm_py_client.api.vm_api.html)
and [subnet update](https://developers.nutanix.com/api/v1/sdk/namespaces/main/networking/versions/v4.0/languages/python/ntnx_networking_py_client.api.subnets_api.html).

### PC-wide user-category description review (controlled-UAT source)

The next adapter adds **PC-wide user-category description** in Review Existing
Objects. Categories belong to the selected PC across clusters. Supply the exact PC
UUID, category UUID, current key/value, saved PC credential and requested description,
and explicitly acknowledge the PC-wide scope. Cluster UUID and VM/subnet fields are
not accepted for this operation. Only USER categories with readable canonical owner
UUIDs and ETags are supported; SYSTEM, INTERNAL and unknown types stay blocked.

The category plan uses version 3 and a protected-property digest. Existing version-1
VM-description and version-2 VM-resource/VLAN-description plans retain their original
bytes and approval hashes. Governance and independent exact-plan approvals where
configured remain unchanged. Type `UPDATE PC CATEGORY DESCRIPTION <category UUID>`
after reviewing the exact scope. This operation never enters a saved pipeline or
rewinds completed work.

Only description changes. The conditional PUT preserves the fetched key, value,
type and owner and excludes association fields. The v4.0 synchronous contract must
return HTTP 200 with a verified informational AppMessage, followed by exact-identity,
description and protected-property readback. This is separate from task-based VM
and subnet updates. Unknown, asynchronous or lost acknowledgements remain consumed
and require manual investigation. No task is invented and no PUT is replayed.
If a successful synchronous acknowledgement was durably recorded but readback failed,
an administrator may reconcile read-only after the original job finishes; protected
property drift blocks reconciliation. Readback alone never clears a lost acknowledgement.

Category key/value changes, ownership transfer, association changes,
delete/replacement and Nutanix Central asynchronous category operations remain
unsupported. API-contract fixtures are not version-specific PC hardware UAT.
See the [category update contract](https://developers.nutanix.com/api/v1/sdk/namespaces/main/prism/versions/v4.0/languages/python/ntnx_prism_py_client.api.categories_api.html)
and [ETag example](https://developers.nutanix.com/api/v1/sdk/namespaces/main/prism/versions/v4.0/languages/python/example.html).

Plans, job bindings and append-only execution/reconciliation events use a separate
`reviewed_object_updates.json` document through the existing file/PostgreSQL backend.
No database migration or existing business-record rewrite is required. Old approvals
cannot authorize a new plan. Pending plans expire; consumed plans cannot execute again,
including after restart. Completed steps/history and the eligible step 08-only recovery
retry remain unchanged. A correction is a new standalone job, not a pipeline rewind. An optional earlier-job
reference links its evidence to an existing terminal job without restarting it or
reusing its approval.
Single-process appliance locking is retained; external edits are protected by the target
ETag. All administrators may reconcile an orphaned recorded task without changing its
original requester, approval or completed job history. Evidence is capped at 500 plans;
archive through a reviewed administrative procedure rather than silently deleting it.

This scope is implemented and fixture-tested; production PC/AOS interoperability and
hardware/lab acceptance are separate. It does not claim unrestricted overwrite support
or whole-pipeline idempotency, and does not by itself complete every entity in issue #131.

### PC-wide image description review (controlled-UAT source)

Follow the [PC-wide image description quick guide](docs/quick-guides/workflows/pc-image-description.md). The existing dated Word/PDF collection is retained unchanged.

Review Existing Objects also offers **PC-wide image description**. Supply the exact
PC and image UUIDs, expected image name, saved PC credential and requested description
(up to 1,000 characters), and acknowledge the PC-wide scope. Only existing DISK_IMAGE
and ISO_IMAGE records with readable checksum, positive size, owner, category/location
UUID lists and ETag are accepted. Missing evidence blocks the operation.

New version-4 plans retain a digest of protected properties, including image source,
without exporting source URLs or credentials. Existing version-1/2/3 plans and approval
bytes are unchanged. Apply requires `UPDATE PC IMAGE DESCRIPTION <image UUID>` and
any exact-plan approval required by Governance. The conditional v4.0 PUT sends only
existing name/type/categories and the requested description; import source, file data,
owner and placement inputs are never sent. A verified task and protected-property
readback are required. Timestamp/link metadata may change; content/checksum, source,
owner, categories and locations must remain unchanged. Recorded-task reconciliation
is read-only and requires the original job to be terminal. Lost acknowledgement,
failed tasks and protected-property drift never authorize an automatic replay.

No duplicate-image upload guard, rename, reimport, replacement, content/ownership,
category or placement update is added. Pipelines, approvals and completed recovery
work are preserved, including the eligible step 08-only retry. This is fixture-tested
source, pending version-specific PC hardware UAT; it does not close issue #131.
Vendor contracts: [image update](https://developers.nutanix.com/api/v1/sdk/namespaces/main/vmm/versions/v4.0/languages/python/ntnx_vmm_py_client.api.images_api.html)
and [image fields](https://developers.nutanix.com/api/v1/sdk/namespaces/main/vmm/versions/v4.0/languages/python/ntnx_vmm_py_client.models.vmm.v4.content.Image.html).

## Existing-object checks

Updated source adds an explicit saved-YAML policy for the pinned, patched ZTF
1.x runtime. In Scripts, select only supported creation scripts and enable
**Check existing objects before creation** in Config Wizard. Configure Cluster
offers **Check existing containers and subnets before creation**. Review and save
the resulting YAML before execution or pipeline handoff:

```yaml
existing_entity_policy: verify-or-create
clusters:
  pe.example.com:
    pe_credential: pe_admin
    containers:
      - name: application-data
        replication_factor: 2
        compression_enabled: true
```

Cluster-scoped checks cover `CreateVmPe`, `CreateVmsPc`, `CreateSubnetPe`,
`CreateSubnetsPc`, and `CreateContainerPe`. PC-wide `CreateCategoryPc` checks are
covered separately below. Configure Cluster applies the policy
to its container/subnet scripts only. Other actions, including Calm blueprints,
are not covered. No configuration is silently rewritten or enrolled.

Before a supported creation script submits a mutation, it reads complete
inventories for every requested target and rejects duplicate request names,
ambiguous matches, conflicting VLAN ownership, unsupported properties and
unverified cluster identities. Name matching is exact within the authoritative
cluster and entity type. PC also resolves the target cluster to a unique UUID;
it does not treat names as globally unique. A matching object must expose the
requested managed properties with equal values before creation is skipped.
The job reports `ALREADY_CONFIGURED`; new objects report
`CREATED_AND_VERIFIED` after task handling and readable-property checks.

Differences or unknown evidence stop the checked script before its creates.
Missing/failed readback after submission stops downstream execution without
resubmitting the mutation. Reconcile the target before another attempt. The
policy never updates, deletes, replaces or automatically repairs an object.
Earlier successful actions are retained; stopping a later script does not undo
earlier pipeline stages. Existing approvals and confirmations still apply, and
changing a saved intent requires its normal approval review.

The checks deliberately cover readable properties, not all creation-time input:

- PE VM sizing, description, platform/boot settings and explicit NIC intent can
  be compared where reported. Existing VMs requesting boot-disk/image clone,
  additional disk creation or guest customisation stop for reconciliation;
  those creation-only inputs cannot prove an existing match in this phase.
- PC VM checks include requested sizing/power/boot, image references and network
  references where current status reports them. Missing image provenance or
  other requested readback is a blocker. Guest customisation on an existing VM
  is not accepted as a verified match.
  Updated source accepts the wizard's explicit `hardware_clock_timezone: UTC`
  and verifies it against current VM status. Missing or different timezone
  readback stops the checked action. The pinned builder uses UTC; other requested
  timezones are rejected before creation rather than silently ignored.
- VLAN subnet checks cover requested VLAN/IP/DHCP properties. Overlay/VPC intent
  is not supported. An existing subnet with a virtual-switch name request stops
  because this phase cannot independently verify that mapping.
- Container checks compare explicitly requested supported properties. No disk
  migration or container replacement is implied.
- A newly created object retains the upstream task/creation checks plus
  readable-property verification; creation-only fields are not claimed as
  independently read back. A later rerun with those fields may require review.

The application rejects this policy for unsupported actions or an unpatched
runtime. Packaged Docker builds and supported installers install the runtime
guard. Updating only frontend assets does not install it. For a manually managed
runtime, use the normal source installer/runtime patch process before enabling
the policy; do not remove checks to force execution.

Checked creations share an appliance process lock, held through verification.
Opted-in Configure Cluster runs its main configuration batch sequentially so
its container and subnet checks do not overlap and a failed check stops later
stages. Configurations without the policy keep their existing execution order.
An overlapping checked run stops with a clear busy result. This is not a
distributed lock: unchecked jobs, another appliance or external administrators
can still race a lookup/create operation. Vendor APIs do not universally enforce
unique names. Avoid concurrent writers and reconcile uncertain results.

This option does **not** make a complete workflow or pipeline idempotent.
Configure Cluster can still change passwords and other settings. Use reviewed,
narrowly scoped steps for existing-cluster operations. Existing pipelines,
approval records, completed work and the eligible step 08-only recovery retry
are neither rewritten nor automatically executed.

### Checked PC category creation (controlled-UAT source)

In Scripts 1.x, select **Create Category (PC)** and enable **Check existing objects before creation**. This option is off by default. Supply the exact expected PC UUID and acknowledge the PC-wide scope. The generated YAML includes `existing_entity_policy: verify-or-create`, `expected_pc_uuid`, `acknowledge_pc_wide: true`, and explicit TLS verification. A per-run TLS exception requires a reason and remains part of normal configuration/approval review.

The runtime reads every v4.0 category page with an authoritative stable total and rejects repeated identities or key/value pairs. Requested USER pairs with matching managed properties are skipped. Only missing pairs are created with one synchronous POST each, then exact identity/owner/property readback. A requested description conflict, system/internal key, unknown contract, changed inventory, HTTP error or lost acknowledgement stops the run without write replay. Description correction remains a separate reviewed update; owner and association changes are never submitted. A partial failure retains earlier completed work and requires manual reconciliation.

The creation lock serializes opted-in operations on this appliance. The PC category API's unique key/value creation contract protects against external duplicate-creation races; this is not a distributed lock. An unexpected concurrent pair or creation rejection stops the operation. Only PC v4.0 is supported; v3 key PUT, batch, Nutanix Central asynchronous operations, destructive replacement and automatic repair are excluded. Existing YAML without the policy retains legacy behavior. No existing pipeline, approval or recovery record is rewritten, and no workflow/pipeline is automatically rerun. Version-specific hardware UAT remains separate from fixture tests.

Vendor contract: [PC category API v4.0](https://developers.nutanix.com/api/v1/sdk/namespaces/main/prism/versions/v4.0/languages/python/ntnx_prism_py_client.api.categories_api.html).
