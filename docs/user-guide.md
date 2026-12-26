# ZTF-Orchestrator User Guide

## Fleet Operations and branded deployment handover, 13 December 2026

Fleet Operations and branded deployment handover are administrator views.
Operator and Viewer accounts retain their assigned-cluster Operations workspace.
Administrators can review saved fleet records and export a cluster's recorded
evidence without running infrastructure checks. Follow the
[Fleet Operations and Deployment Handover Operational Guide](fleet-operations-handover.md)
for exact selection, internal names, anonymised sharing and clear PDF output.
Existing approvals, completed work and recovery controls remain in place.

## Cluster-centred workspace, 10 December 2026

Administrators can open **Clusters > Open workspace** beside a managed cluster.
Choose its datacenter and cluster to bring recorded deployment, its linked
configuration pipeline, retained recovery progress, related jobs and approval
records together. The cluster and active tab remain selected after browser refresh.

If no managed record exists, use **Add cluster record** in Clusters and link the
existing pipeline and recovery profile. Adding a record does not deploy a cluster.
The workspace does not infer a deployment or completed stages from filenames.
Missing durable stage results display **Not recorded**. Recovery results retain
the saved run sequence even when a pipeline definition changes.

Use the suggested next review to open the existing operational screen. Action
permissions, confirmations and approvals remain there. Refreshing records does
not contact PE or submit a workflow. Completed work is retained; the eligible
final registration retry remains subject to existing reconciliation and approval
checks. Operator and Viewer permissions remain unchanged in their scoped workspace.

Use **Activity & evidence > Download handover summary** for a local summary of
recorded information. It excludes raw YAML, credential references and job output.
It is not a fresh health check, acceptance certificate or workload-restoration result.

See the [Cluster Workspace Operational Guide](cluster-workspace.md) for tab-by-tab
instructions, missing-record handling, troubleshooting and verification boundaries.


## Stable documentation edition - 8 December 2026

This edition follows **v1.8.5**, application source `3f28071`. Use the
[stable release](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.8.5)
and the [current source and acceptance status](current-status.md).
Site UAT and the working-day soak were accepted as documented exceptions; stable
publication does not record those checks as completed. Dated build and media
sections below retain their original identities and are historical references.

[Stable Standard, Airgap and Minimal factory downloads and checksums](appliance-stable.md) are verified against the successful stable CI build; site first-boot and rollback acceptance remain separate.

Current operations include datacenter/cluster pipeline organisation, reusable
Operator/Viewer permission profiles and bulk cluster selection, credential
dropdowns, network-specific preflight and the separate Review Existing Objects
workflow. Saved pipelines, approval records and completed recovery work are
preserved. The narrowly eligible final registration retry retains its existing
reconciliation and approval checks. No documentation update executes a workflow.

All three Create Cluster paths retain distinct uses: Foundation Central for its
managed service, FCA for its supported appliance API, and classic Foundation VM
for local imaging. Factory Foundation VM enablement retains administrator access,
exact confirmation, configured approvals and explicit opt-outs. Initial Host &
CVM Password Setup retains its own validation gate. DARE retains licensing,
health and supported-state checks; general PE alerts alone do not gate uplink
migration or the supported MTU operation. PE TLS exceptions never bypass PC TLS
or pinned CVM SSH identity checks. Built-in SSO/MFA remains an optional roadmap
enhancement and a release requirement only where organisational policy demands it.

Fresh console figures and refreshed tutorial visuals use light mode and
anonymised simulated data at the stable source. They show the actual console
layout, not website navigation, and do not establish hardware acceptance.

Current stable release: **v1.8.5**. Review the [release decision and accepted site-UAT/soak exceptions](releases/v1.8.5-readiness.md) and [stable installation checklist](../install-checklist-v1.8.5.md). Historical build instructions below retain their exact image identities.

## Historical Build #72 factory baseline - 26 November 2026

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


For short task-specific procedures, use the [Workflow and Script Quick Guides](quick-guides/README.md),
including the complete editable Word and PDF collection.

The [console retirement procedure](console-retirement.md) describes current ZTF 1.x operation and historical integration access.

Earlier execution and transport review: 21 November 2026 against application source `db16219`. The earlier illustrated manual review was 19 November 2026 at `f33c9ed`; its original edition remains a dated reference. Use the [current PDF collection and dated Word/PDF editions](manuals/README.md), [current build status](current-status.md) and [light-mode screenshot provenance](assets/guide/2026-11-19/README.md).

ZTF 1.x remains the pipeline executor. Native pipeline executor opt-in, NKP and ZTF 2.x console execution are retired; references below to earlier integration screens are historical. See [console retirement](console-retirement.md). Current operations include YAML Studio, Recover Cluster/Resume Recovery and guarded step 08-only retry. PE-direct uplink/DARE retain approval and verification; packaged builds enable the four reviewed network/encryption application paths; explicit false overrides retain planning mode. v1.8.5 is the stable release with the documented site-UAT and soak exceptions. Historical RC evidence retains its original scope. Obtain exact commit-specific packages through the release maintainer.

For Disaster Recovery, use the updated manual and the focused
[illustrated recovery setup guide](disaster-recovery-setup.md), reviewed against
`a3c9c79` on 2 November 2026. It covers datacenters, Foundation VM configuration
and pipeline links, and reviewed baselines without deployment. Its screenshots
use generic simulated records; PDF and Word downloads are included.

Use the [revision 3 deployment process](cluster-deployment-process.md) to follow
the design, deployment, post-configuration and operational acceptance sequence.

For controlled-UAT CVM SSH and Dell iDRAC password changes, see the
[credential rotation guide](credential-rotation.md). The workflow is scoped to
AOS 7.5.1.8 and requires manual Nutanix host IPMI credential synchronization.

This guide explains the ZTF-Orchestrator user interface, sidebar menu items,
major features, and the operational purpose of each screen.

ZTF-Orchestrator is an internal operations console for preparing, validating,
executing, and auditing Nutanix ZeroTouch Framework 1.x workflows/scripts,
with historical ZTF 2.x/NKP records retained for inspection. It is the control plane
and evidence layer. Supported ZTF 1.x runtimes, guarded specialist adapters,
Prism Central, Prism Element, Foundation VM, Foundation Central and standalone FCA
perform the underlying infrastructure work where the selected workflow supports them.

The static demo uses simulated data. Treat it as a product tour, not as proof
that a deployment has validated live infrastructure.

## Roles And Access

The visible menu depends on the signed-in user's role.

| Role | Intended user | Access summary |
|---|---|---|
| Admin | Platform owner or trusted operator | Full access, including user management, audit log, settings, backup restore, approvals, and destructive record cleanup. |
| Operator | Infrastructure operator with explicit assigned scope. | Assigned cluster/pipeline summaries; only explicitly granted drafts, change requests, exact reviewed pipeline execution and own-run cancellation. No raw credentials/YAML/logs, arbitrary authoring, approvals or destructive recovery. |
| Viewer | Reviewer or stakeholder with explicit assigned scope. | Assigned cluster/pipeline summaries and sanitised run/recovery status only. No execution, writes, approvals, credentials, raw configuration, raw logs or exports. |

Administrators manage reusable permission profiles and multi-select datacenter/cluster assignments in **Administration > Access Control**. Existing Operator/Viewer accounts have no implicit target grants. See [scoped operations access](scoped-operations-access.md); Global Config labels alone do not authorize access.

All protected pages require login. If a user opens a page their role cannot
access, the app shows an access-denied page instead of the requested feature.

## Sessions and activity

Open **Administration > Users > Sessions** as an administrator to review
server-side unexpired sign-ins, signed-in users, total sessions and recently
active users. Recently active means sign-in or an explicit reported trusted
interaction in a visible console tab within five minutes; background polling
does not count. Reports are throttled to once per 30 seconds per mounted console
activity reporter, and never extend expiry. Unexpired sessions do not prove a
browser is open. Legacy activity can be **Not tracked**.

Use **Revoke** to confirm removal of one sign-in using its safe session UUID;
revoking **This session** signs you out. Revocation is audited. In-flight requests
may finish and durable jobs continue. See [Session management](session-management.md)
for the procedure, API, PostgreSQL migration and rollback boundaries.

## Navigation Shell

The left sidebar groups the current console into **Workspace**, **Operations**,
**Automation**, **Advanced Automation**, **Optional Integrations**, and
**Administration**. The last three groups expand to reveal specialist tools.
See [the current navigation map](streamlined-console.md).

The logo returns to your selected landing page: Start Here or Overview. The status indicator below the
logo shows whether the ZeroTouch Framework path is currently detected. The
sidebar can be expanded with labels or collapsed to compact icon navigation.
When collapsed, hover over an icon to see the menu label.

## Common Operating Flow

### Calculate connectivity before deployment

Administrators open **Operations → Connectivity**. Select the Foundation method,
installed versions and services, load a scoped company/site network profile, then
enter this cluster's separate host, CVM, BMC, VIP and PC interfaces. The four views
guide service selection, addresses, configuration questions and **Rules & gaps**.
The [Connectivity walkthrough](firewall-planner.md#operator-walkthrough-foundation-central-and-ztf)
covers Foundation Central, ZTF, Prism Central, Windows jump access and LCM Darksite.

Tooltips explain each section. Answer the six ZTF paths from actual workflow
configuration and supply Darksite URLs, redirects and download interfaces. Keep
reply handling unknown until the firewall owner confirms all enforcement points;
the guide includes the exact TCP and IPv4 ping checklist. Export the matrix, full
source coverage and missing details for your external firewall process. Save the
configuration to continue later. Connectivity calculates requirements; it has no
request, approval or implementation steps and makes no live infrastructure calls.

### Execute governed infrastructure work

Most production-style work follows this path:

1. Configure runtime paths and connection defaults in Settings.
2. Define credentials, vault behavior, and IPAM in Global Config.
3. Generate, upload, or edit YAML in YAML Studio, Config Files, Workflows, NKP Framework, or Scripts.
4. Validate the YAML and run a dry run where available.
5. Request approval for governed workflows.
6. Submit the work as a durable job through Workflows, Scripts, Pipelines, Schedules, Parallel Exec, or NKP Framework.
7. Monitor Jobs / Queue and Execution History.
8. Verify actual target settings and health; retain job logs and readbacks. Review Drift Detection and Audit Log. NKP Validation Evidence is a separate Preview tool for its supported specialist evidence sources.

## Overview Menu

### Start Here and Overview

Start Here is the default for users without a saved landing preference. Choose
Deploy a Cluster, Configure an Existing Cluster, Monitor & Verify, or Run Saved
Automation. **My landing page** can select Overview for this user in this browser.
Scripts, YAML Studio and other specialist tools remain in Advanced Automation.

![Start Here](assets/guide/v1.8.5-rc1/start-here.png)

The deployment journey guides method selection, connectivity, cluster inputs,
validation, review/approval, execution monitoring and the post-configuration
handoff. Use the linked workflow to perform those actions. **Save and continue
later** only saves guidance position/method, not configuration or completion.
**Continue to Post-Configuration** links to existing configuration and pipeline
screens; it does not create or run a pipeline. See [the journey guide](start-here.md).

### Overview Dashboard

Use Dashboard as the daily operations cockpit.

Overview leads with Deploy, Configure, Recover and Monitor, followed by recorded
attention/activity and recovery preparation. Counts describe saved records, not
a live discovery or independent health assessment. Open the underlying job, drift
result or profile before acting. Expand **Platform details and advanced operational visibility** for
the retained framework, evidence, schedule and storage panels described below.

Key functions:

| Area | Function |
|---|---|
| Refresh | Manually reloads dashboard data. The screen also refreshes periodically. |
| Readiness Layers | Shows ZTF and NKP readiness signals so operators can see whether the required framework pieces are configured. |
| Deployment Inventory | Summarizes saved profiles, configs, executions, and discovered operational records. |
| Operations Queue | Highlights active, queued, running, failed, interrupted, or long-running jobs that need attention. |
| Governance | Shows pending approvals and policy pressure. |
| Validation Evidence | Indicates whether evidence packages have been captured for recent work. |
| Schedules | Shows enabled schedules, next-run information, and recent schedule failures. |
| Storage | Shows backend mode and backup posture, including PostgreSQL backup signals when applicable. |
| Quick Actions | Routes operators to common starting points without hunting through the full sidebar. |

Use Dashboard first when you need a fast answer to "is the orchestrator ready,
busy, blocked, or waiting on governance?"

### Setup & Install

Use Setup & Install to install or detect ZeroTouch Framework runtimes from the
UI. Select **ZTF 1.x Legacy** for the existing workflow/script catalog, or
**ZTF 2.x IaC** for the separate plan/apply runtime.

Key functions:

| Function | Purpose |
|---|---|
| Runtime selector | Chooses the ZTF 1.x or ZTF 2.x setup lane. |
| System check | Verifies that required local tools and selected runtime paths are available. |
| Install framework | Clones or installs the selected ZeroTouch Framework runtime from the configured source. |
| Installation output | Shows install progress and command output for troubleshooting. |
| Settings handoff | Directs operators to Settings when paths or framework location need adjustment. |

ZTF 2.x installs into its own checkout and CLI runtime. After installation, an
admin still controls whether the runtime is available for jobs from **Settings >
Runtime**. This screen is for bootstrap and remediation. Once the framework is
detected, most day-to-day work starts in Operations and Automation. Advanced and optional
tools remain available in their expandable groups.

### Workflows 1.x

Use **Workflows 1.x** for the existing ZTF 1.x workflow/script catalog. These
workflows generate legacy config YAML, support dry-run preflight where defined,
and execute through the guarded `python main.py --workflow` path.

### Workflows 2.x

ZTF 2.x console execution is retired. Retained templates, state, approvals and jobs are historical records. New plan, apply and destroy requests are rejected. Use supported ZTF 1.x workflows for new pipeline work. See [console retirement](console-retirement.md).

## Configure Menu

### Global Config

Use Global Config to build and save `global.yml`, the shared ZeroTouch Framework
configuration file.

Tabs and functions:

| Tab | Function |
|---|---|
| Credentials | Defines named credential references such as `pc_user`, `foundation_central`, `pe_user`, `ncm_user`, and `cvm_credential`. Workflow YAML uses these references instead of embedding usernames everywhere. |
| Vault Settings | Local is the default for new configurations. Expand **Advanced credential sources** for environment-backed, configured or adapter-target options. Saved provider selections open the section automatically and are retained. Adapter targets require a compatible, validated execution adapter. |
| IPAM | Selects the address source of truth. Built-in options include static and CSV/reservation-file allocation; configured and adapter-target options include NetBox, Nautobot, phpIPAM, Infoblox, BlueCat, EfficientIP, Microsoft DHCP/IPAM, and a custom API profile. |
| YAML Preview | Shows the generated `global.yml` content before saving or downloading. |

Actions:

| Action | Function |
|---|---|
| Show/Hide Passwords | Temporarily reveals or masks credential passwords in the browser. |
| Add Credential | Adds another named credential reference. |
| Delete credential row | Removes an unused credential reference from the generated config. |
| Download | Downloads the generated `global.yml`. |
| Save to ZTF | Saves the generated global configuration through the backend. |

Administrators can use Add group to create a datacenter/cluster or shared-service
group. Assign existing references and purposes, then Save grouping. This saves
labels only; Save to ZTF separately persists credential definitions and provider
settings. Group removal never deletes credentials. See [credential groups](credential-groups.md).

Use this page before running workflows that reference credentials, vaults, or
IPAM settings.

Provider selections marked as configuration targets write provider metadata into
`global.yml`; they do not imply that live credential retrieval or mutating IP
allocation is enabled. Live provider operations depend on the corresponding
adapter being configured, permitted, and validated for the environment.

### Config Files

Select a datacenter, cluster or shared group using the same catalogue as Global
Config credentials. Search by filename, cluster, datacenter or purpose. Open a
file, choose File group and Purpose, then Save grouping. Existing files remain
Ungrouped until assigned. New files/uploads inherit the selected group and
purpose; an All files or datacenter selection leaves them ungrouped. Grouping
never renames files or changes YAML. See [the grouping procedure](config-file-groups.md).

![Configuration grouping with simulated labels](assets/guide/v1.8.5-rc1/config-groups.png)


Use Config Files to manage saved YAML and JSON configuration files used by
workflows, scripts, schedules, pipelines, drift checks, and evidence
records.

Key functions:

| Function | Purpose |
|---|---|
| File list | Shows available saved config files. |
| New file | Creates an empty YAML or JSON config file. |
| Upload | Imports an existing config from the workstation. |
| Editor | Lets operators edit selected config content directly. |
| Save | Writes the current content. Existing files are backed up before overwrite. |
| Download | Downloads the selected config. |
| Delete | Removes a selected config after confirmation. |
| History | Shows recent automatic backups, including timestamp and size. |
| Restore | Restores a prior version. The current file is backed up first. |
| Open YAML Studio | Routes to YAML Studio for guided generation. |

Use Config Files as the shared config library for repeatable, reviewable work.

### YAML Studio

Use YAML Studio to create, edit, validate, and save ZTF-compatible Nutanix YAML
without executing anything. The page is organized as a guided authoring
workspace: choose a template, edit YAML, review field guidance, confirm
readiness, and inspect the runtime command preview before saving.

Modes:

| Mode | Function |
|---|---|
| Native Foundation Deploy | Starts a Dell iDRAC controlled-UAT deployment intent template and highlights credential refs, adapter readiness, and runtime handoff. |
| Cluster Create | Starts a ZTF 1.x Foundation Central cluster creation config. |
| Global Config | Produces starter credential, vault, and IPAM target configuration content. |
| ZTF 2.x IaC | Produces preview `input.yml` content for the domains model. |
| Blank YAML | Starts from an empty file while still using validation, field guidance, and command preview. |

Actions:

| Action | Function |
|---|---|
| Generate YAML | Builds YAML from the selected workflow/script wizard fields. |
| Revalidate | Sends YAML to the backend for parser and shape validation. |
| Save to ZTF | Saves generated YAML into Config Files using existing backup behavior. |
| Download | Downloads a bundle containing YAML and validation metadata. |

Readiness indicators:

| Indicator | Meaning |
|---|---|
| YAML valid | The current editor content parses as YAML. |
| Credentials resolved | Referenced credential keys were found in Global Config when available. |
| Workflow runnable | The YAML maps to a known workflow or script command after validation. |
| Adapter ready | Native Foundation adapter handoff is detected when relevant. |

YAML Studio is intentionally non-mutating. It does not run ZTF, NKP, Prism, or
Foundation Central operations. Execution remains behind Workflows, Scripts, NKP
Framework, approvals, confirmations, and durable jobs.

### Workflow Catalog

Use Workflows 1.x and Workflows 2.x to browse and launch prebuilt ZTF workflow
families. Workflows 1.x runs guarded legacy workflow jobs. Workflows 2.x
generates governed ZTF 2.x IaC plan jobs that can later be used as the source
for approval-bound apply or destroy requests.

The catalogs are grouped by category and include Infrastructure, Configuration,
Prism Central, Pod Operations, Workloads, Services, and System workflows where
templates exist. Selecting a workflow opens its detail page.

Workflow detail functions:

| Function | Purpose |
|---|---|
| Configure tab | Presents guided fields for the selected workflow. Specialized workflows use specialized forms. Generic workflows use a shared config form. |
| YAML Preview tab | Shows the active generated or imported YAML. |
| Import Config | Imports an existing YAML or JSON file for the selected workflow, with basic shape checks. |
| Download Config | Downloads the active YAML. |
| Dry Run | Validates the config and performs non-destructive readiness or connectivity checks where supported. Approval is not required for dry run. |
| Approved Request selector | Lets operators bind a matching approved request when the workflow is approval-mandatory. |
| Run Workflow | Submits a Workflows 1.x item through the governed legacy execution path. Standalone FCA workflows require an exact destructive acknowledgement phrase before submission. Classic Foundation VM cluster-create requires an administrator, an exact `DEPLOY FOUNDATION VM` confirmation, normal approval policy, and a valid Foundation VM intent. |
| Run Plan | Submits a Workflows 2.x item through the ZTF 2.x IaC plan path. Apply and destroy remain approval-bound from the ZTF 2.x IaC page. |

Native Foundation Deploy has a separate read-only planning and review surface.
It is distinct from the three Foundation service handoff workflows above and
from the retired Native pipeline executor. Planning results do not enable an
adapter, deploy hardware or establish completed acceptance. Use the
[Native Foundation architecture and detailed review references](architecture/native-foundation-engine.md)
for the technical API and evidence contracts. The separate controlled-UAT
adapter path retains its own runtime gates, exact intent approval and target
validation. Do not use the historical integration catalogue as a general launch path.

Workflows 1.x catalog:

| Workflow | Category | Function |
|---|---|---|
| Cluster Create | Infrastructure | Creates clusters using Foundation Central with node imaging and cluster formation through the legacy ZTF workflow lane. |
| Cluster Create (Standalone FCA) | Infrastructure | Builds and submits standalone Foundation Central Appliance Lifecycle cluster-create requests after read-only inventory validation and explicit acknowledgement. |
| Cluster Create (Foundation VM) | Infrastructure | Builds the classic Foundation VM native payload, inventories/stages images, validates node and network input, tests IPMI credentials read-only, and can submit controlled `ipmi_config` and `image_nodes` operations when explicitly enabled. |
| Imaging Only | Infrastructure | Images nodes without forming a cluster. Useful for bare-metal preparation or re-imaging. |
| Imaging Only (Standalone FCA) | Infrastructure | Images nodes through standalone Foundation Central Appliance Lifecycle APIs after guarded validation. |
| Pod Imaging | Pod Operations | Runs a pod-oriented imaging and cluster creation flow. |
| Pod Imaging (Standalone FCA) | Pod Operations | Runs pod imaging through standalone Foundation Central Appliance Lifecycle APIs. |
| Site Deploy | Infrastructure | Handles multi-site deployment input for imaging, cluster creation, and basic configuration. |
| Site Deploy (Standalone FCA) | Infrastructure | Builds standalone FCA site deployment intents and submits guarded Lifecycle requests. |
| Native Foundation Deploy | Infrastructure | Plans Orchestrator-owned multi-site, heterogeneous cluster deployment intents for HCI, compute-only, storage-only, and mixed topology design. Execution is disabled until native adapters are validated. |
| Configure Cluster | Configuration | Applies day-1 or day-2 Prism Element configuration such as AD, storage, networks, NTP, DNS, and HA settings. |
| Post-Foundation Baseline | Configuration | Plans and applies verified post-foundation Prism Element baseline operations where safe mappings exist. |
| PE Monitoring Baseline | Configuration | Plans monitoring, alerting, and validation evidence checks. Some controls are evidence-only or blocked until mappings are verified. |
| AHV Security Hardening | Configuration | Builds a checklist-driven hardening plan for Prism Element, CVM, and AHV controls. Only verified operations execute. |
| PE Network Baseline | Configuration | Plans and applies guarded VM network creation where mapped scripts are verified. |
| PE Certificate Baseline | Configuration | Plans certificate validation, CSR, and replacement work. Validation can be evidence-only where mutation is not mapped. |
| Hardware OOB Baseline | Configuration | Plans hardware out-of-band inventory and vendor API baseline tasks. Mutation remains blocked until vendor-supported mappings are confirmed. |
| Deploy Prism Central | Prism Central | Deploys Prism Central VM instances on target clusters. |
| Configure Prism Central | Prism Central | Configures Prism Central services such as identity, SAML, Objects, NKE, Flow, DR, and policies. |
| Pod Config | Pod Operations | Configures pod-level or edge-site infrastructure at scale. |
| Deploy Management PC | Pod Operations | Deploys Prism Central and NCM management-plane components. |
| Configure Management PC | Pod Operations | Initializes and configures management Prism Central and NCM. |
| Calm VM Workloads | Workloads | Deploys VM workloads through Calm DSL blueprint inputs. |
| Edge AI Workload | Workloads | Deploys Edge AI application workloads using workload-specific Calm inputs. |
| NDB Deploy | Services | Deploys and configures Nutanix Database Service profiles and registrations. |
| LCM Update | System | Runs lifecycle management update workflows with reviewed YAML and approval-gated execution. |

Post-foundation baseline workflows classify controls as `apply`, `evidence`,
`manual`, or `blocked`. Only verified `apply` mappings execute. Evidence-only,
manual, and blocked items are retained for review without silently mutating the
environment.

### Scripts 1.x

Use Scripts 1.x to browse and run allowlisted atomic ZeroTouch Framework 1.x
scripts.

Key functions:

| Function | Purpose |
|---|---|
| Search | Finds scripts by name or description. |
| Category filter | Limits the list to categories such as Authentication, Networking, Storage, Compute, Images, Security, Kubernetes, Database, Services, Prism Central, Prism Element, or System. |
| Select script | Adds a script to the queue. Selecting it again removes it. |
| Script Queue | Shows the ordered script list that will be passed to ZTF. |
| Move up/down | Reorders queued scripts before launch. |
| Clear | Removes all queued scripts. |
| Shared Configuration | Supplies one YAML or JSON config file to all queued scripts. |
| Script Config Wizard | Generates shared config content for selected scripts where schema support exists. |
| Run | Submits the selected script or ordered script sequence as one execution. Destructive scripts require an exact confirmation phrase. |
| Terminal output | Shows streaming execution output during the browser-bound run path. |

Use Scripts 1.x when a full workflow is too broad and an operator needs a
specific legacy ZTF script or a carefully ordered script sequence.

### Scripts 2.x

This console integration is retired. Current ZTF 1.x workflows and scripts remain the supported pipeline execution path. Retained ZTF 2.x templates, state metadata, approvals and jobs are historical records; they do not provide a current plan, apply or destroy option. New mutating requests to the retired integration are rejected with HTTP 410. Preserve existing records and follow [console retirement](console-retirement.md) when reviewing older configurations.

## Execute Menu

### Execution History

Use Execution History to review previous workflow and script submissions.

Key functions:

| Function | Purpose |
|---|---|
| Refresh | Reloads execution records. |
| Filters | Switches between all, successful, and failed executions. |
| Expand row | Shows command, config path, return code, failure diagnostics, stderr, and stored config details where available. |
| Re-run | Starts a new run using the stored config content from a prior execution. |
| Clear All | Clears execution history after confirmation. Use carefully, because this is an operational record. |

Execution History is best for completed-run review, troubleshooting, and
repeat execution from known-good or known-failed configs.

### Jobs / Queue

Use Jobs / Queue to monitor durable background jobs.

Key functions:

| Function | Purpose |
|---|---|
| Metrics | Shows active, queued, running, failed, and interrupted job counts. |
| Filters | Switches between all, active, queued, running, failed, success, cancelled, and interrupted jobs. |
| Auto-refresh | Refreshes job state periodically. |
| Expand row | Shows worker timestamps, return code, log event count, progress, diagnostics, trace metadata, schema status, linked profile/config/approval IDs, and detected Nutanix task IDs. |
| Persisted Job Log | Displays saved stdout, stderr, start, error, and progress events. |
| Cancel | Lets admins and operators cancel queued or running jobs. |
| Delete Queue Record | Lets admins remove terminal queue records after review. Execution history and audit logs are retained. |

Use Jobs / Queue while work is running or when investigating why a job is
queued, stuck, cancelled, interrupted, or failed.

### Pipelines

Use Pipelines to chain workflows into a named, sequential deployment process.

Key functions:

| Function | Purpose |
|---|---|
| New Pipeline | Opens the pipeline builder. |
| Pipeline Name | Names the reusable sequence. |
| Add Step | Adds a workflow and optional config-file pair. |
| Workflow selector | Chooses the workflow for a step. |
| Config selector | Binds a saved config file to the step. |
| Move up/down | Reorders steps. |
| Edit | Modifies an existing pipeline definition. |
| Delete | Removes a pipeline definition. |
| Run | Starts the pipeline execution modal. |

Pipeline steps run in order. A step starts only after the prior step succeeds.
Failures halt the pipeline and remaining steps are skipped.

### Schedules

Use Schedules to automate recurring workflow or script runs.

Key functions:

| Function | Purpose |
|---|---|
| New Schedule | Creates a named recurring run. |
| Workflow / Script | Selects the workflow or script to run. |
| Cron Expression | Defines the schedule using a 5-field cron expression in UTC. |
| Presets | Inserts common cron expressions such as hourly or daily at 02:00. |
| Config | Stores YAML content to pass to the scheduled run. |
| Enabled | Turns a schedule on or off without deleting it. |
| Run now | Triggers the schedule immediately. |
| Delete | Removes the schedule. |
| Last Run / Status | Shows recent execution timestamp and result. |

Scheduled runs are useful for repeatable health checks, periodic validation, or
controlled recurring workflows. Workflows that require mandatory approvals may
be rejected from automation paths until a governance binding exists for that
surface.

### Parallel Exec

Use Parallel Exec to run the same workflow against multiple sites at the same
time.

Key functions:

| Function | Purpose |
|---|---|
| Workflow selector | Chooses the workflow each site will run. |
| Site entries | Captures labels and per-site YAML config content. |
| Add/remove site | Adjusts the set of target sites. |
| Run Parallel | Starts concurrent execution across the configured sites. |
| Per-site output | Shows terminal output for each target site independently. |
| Overall status | Summarizes the run as success, partial, or failed. |

Parallel execution is intended for repeatable multi-site work where each target
has its own reviewed config. It does not prove production completion by itself;
site-level validation and evidence remain required.

### NKP Framework

NKP console setup and execution are retired. Saved profiles, binary records, historical jobs and approvals remain available for authenticated review where retained read endpoints allow it. Do not launch safe phases, upload binaries, create profiles or submit new NKP jobs from earlier instructions. New mutating requests to the retired integration are rejected with HTTP 410. Retaining an NKP runtime in an appliance is separate from offering an executable console integration. See [console retirement](console-retirement.md).

## Govern Menu

### Approvals

Use Approvals to create, approve, reject, and review governance requests.

Key functions:

| Function | Purpose |
|---|---|
| New Request | Creates an approval request with workflow, config, requester notes, and context. |
| Active | Shows pending approval requests. |
| History | Shows approved, rejected, expired, or completed decisions. |
| All | Shows every approval record. |
| Status filters | Narrows the list by request state. |
| Expand row | Shows full request details and decision notes. |
| Approve | Admin decision action that allows matching governed execution. |
| Reject | Admin decision action that blocks the request. |
| Delete | Removes an approval request after confirmation. |

Approval requests are used by supported workflow detail pages
when mandatory approval policy is enabled.

Unreleased source addition: the [configuration comparison and recovery
review](approval-change-review.md) guide explains operator-supplied baselines,
before/after diffs, site recovery steps and exact-packet acknowledgement.
These are offline review evidence, not live target reads or automatic rollback.

### Appliance Ops

Use Appliance Ops to track appliance artifacts, first-boot/runtime state,
compatibility, NKP readiness, and connected or air-gapped update packages.

Major areas:

| Area | Function |
|---|---|
| Runtime and first boot | Shows appliance runtime checks, host layout state, data paths, and compatibility status. |
| Artifact archive | Records AHV appliance artifact metadata such as profile, version, checksum, and storage location. |
| Update manager | Checks GitHub update metadata, imports offline manifests, imports offline update packages, verifies package integrity, stages host-side update requests, marks updates applied, and deletes update records. |
| NKP readiness | Checks whether selected appliance profiles and framework paths are ready for NKP usage. |
| Compatibility | Displays whether configured ZTF and NKP framework paths match the supported orchestration mode. |

Actions:

| Action | Function |
|---|---|
| Refresh | Reloads appliance status and update inventory. |
| Create Artifact | Adds an archive record for a versioned appliance artifact. |
| Verify Artifact | Verifies an archive record's referenced metadata or checksum where available. |
| Delete Artifact | Admin cleanup for obsolete artifact records. |
| Check GitHub Update | Looks for connected update metadata from GitHub. |
| Import Manifest | Imports an offline update manifest. |
| Import Package | Imports an offline update package ZIP. |
| Verify Update | Validates update package metadata and integrity before staging. |
| Stage | Writes an appliance update request for host-side application. |
| Mark Applied | Records that the host-side update was applied and reviewed. |
| Delete Update | Admin cleanup for update records. |

Staging an update is not the same as applying it on the host. Host-side update
application remains an appliance operation that must be validated after the
service restarts.

### Upgrade Advisor

Use Upgrade Advisor for read-only Nutanix upgrade risk assessment. See the
[temporary PE/PC TLS controls](upgrade-advisor-tls.md) for administrator exceptions
and the warning retained with unverified inventory.

Key functions:

| Function | Purpose |
|---|---|
| Collect inventory | Reads PE AOS/AHV versions and, where available, the PC HTTPS product header. PE verification defaults off for administrator collection; PC verification defaults on. Administrators may select audited per-collection exceptions and must retain the recorded policy. Partial failures remain Unknown. |
| Current Versions | Captures the versions currently running in the environment. |
| Target Versions | Captures proposed target versions. |
| Evidence toggles | Records whether LCM prechecks, release notes, compatibility review, Prism Central context, dark-site bundle review, or other supporting evidence has been completed. |
| Run Assessment | Produces findings classified as blocked, warning, review, unknown, or clear. |
| Readiness actions | Lists unresolved findings and the next required action. |
| Save assessment | Preserves the assessed inputs, collection provenance, manual overrides, findings, creator and timestamp. |
| Saved assessments | Reopens a saved assessment without recomputing its historical findings. |
| Source Packs | Lets operators enable, disable, import, or delete curated rule packs. |
| Export | Downloads assessment output as an evidence bundle. |

Upgrade Advisor does not run LCM or mutate clusters. It is a structured
pre-change review tool.

1. Enter a PE and/or PC HTTPS endpoint and an existing credential reference.
   Ensure the appliance trusts its certificate and the endpoint matches its SAN.
2. Select **Collect inventory**. Review partial errors and the collection time.
   PC's product header is not proof of authenticated API permissions.
3. Verify or manually enter NCC, LCM, firmware and Foundation versions. These
   components are not collected automatically.
4. Enter proposed target versions and record independently verified evidence.
5. Select **Run Assessment**, then review every readiness action and source.
6. Select **Save assessment** and **Export** for the change record. Changed
   inputs mark the result outdated; reassess before saving another record.
7. Use **Open** in Saved assessments to review historical evidence. Refresh
   inventory and reassess separately before a new change window.

Collection and saving require admin or operator access; viewers can review
saved assessments. Each archive is limited to 200 records, with no automatic
deletion. Collection metadata and assessed inputs may contain private endpoint
and cluster details; protect exports accordingly. No upgrade is authorized or
executed by these controls.

### NKP Validation Evidence (Preview)

Use Validation Evidence for supported ZTF pack results and historical downloads. The former NKP evidence source is retired for new submissions. Existing NKP results are historical records and do not establish current live compatibility.

### Drift Detection

For current **Live Prism Element** DNS/NTP/Pulse collection, schedule editing
and Unknown diagnostics, follow [live PE drift monitoring](live-pe-drift-monitoring.md).
It fetches fresh data on every run; stored-baseline comparison does not. Configure
[persistent certificate trust](pe-certificate-trust.md) before live collection.

Use Drift Detection to compare intended configuration against a baseline.

Key functions:

| Function | Purpose |
|---|---|
| Config File | Selects the desired saved YAML or JSON config. |
| Workflow | Optionally associates the drift check with a known workflow. |
| Last Applied baseline | Compares the desired config to the last successful applied config known to the app. |
| Snapshot baseline | Compares the desired config to pasted current-state JSON or YAML from Prism Central, Foundation Central, or another source. |
| Run Drift Check | Records a new comparison. |
| Latest summary | Shows matched, changed, missing, and unexpected counts. |
| History | Stores prior drift runs for later review. |
| Clear | Admin action to clear drift history. |

Finding states:

| State | Meaning |
|---|---|
| Matched | Desired and observed values align. |
| Changed | The same field exists but differs. |
| Missing | Desired content is absent from the observed baseline. |
| Unexpected | Observed content was not expected by the desired config. |
| Unknown | The baseline is unavailable or the comparison cannot be made confidently. |

Use this screen before or after changes to understand whether intended
configuration still matches the known or observed environment.

### Audit Log

Use Audit Log for admin-only operational event review.

Tabs and filters:

| View | Function |
|---|---|
| Operations | Shows normal operator actions without raw routine HTTP noise. |
| Auth | Focuses on login and identity events. |
| Jobs | Focuses on job and execution activity. |
| Governance | Focuses on approval and controlled-change events. |
| Config | Focuses on config-file and YAML activity. |
| Backups | Focuses on backup and restore activity. |
| System | Includes routine system events. |
| Raw HTTP | Includes raw request-style records for debug review. |

Other functions:

| Function | Purpose |
|---|---|
| Refresh | Reloads audit data. |
| Search | Filters records by text. |
| Expand row | Shows additional structured fields for a record. |

Use Audit Log when investigating who changed settings, created approvals,
triggered jobs, changed configs, performed backups, or accessed sensitive paths.

## Admin Menu

### Users

Use Users to manage local ZTF-Orchestrator accounts and roles.

Key functions:

| Function | Purpose |
|---|---|
| User list | Shows username, role, creation timestamp, and account metadata. |
| Create User | Adds a new local account with a selected role. |
| Reset password | Opens an inline password reset form for the selected user. |
| Delete user | Removes an account after exact username confirmation. |
| Refresh | Reloads account records. |

Use admin accounts sparingly. Operators should have operator role unless they
need user management, backup restore, audit, or destructive record cleanup.

### Settings

Use Settings to configure runtime paths, storage, connection profiles,
governance policies, notifications, and installed-build traceability.

Tabs and functions:

| Tab | Function |
|---|---|
| Runtime | Configures the ZTF framework path, Python executable, config directory, NKP path, and NKP repository URL. |
| Storage | Shows backend mode, data directory or database location, retention settings, and PostgreSQL backup inventory. Admins can create, download, and restore logical backups. |
| Connections | Manages reusable connection profiles for Prism Central, Foundation Central, Prism Element/CVM, NCM/Calm, directory services, IPAM, DNS, NTP, timezone, and site defaults. |
| Governance | Selects which workflows require mandatory approved request IDs before direct execution. |
| Notifications | Configures outbound completion webhook URL. |
| About | Shows UI version and Installed Build metadata, including source ref, commit, build date, container image, and update package when reported. |

Connection profile functions:

| Function | Purpose |
|---|---|
| Add | Creates a new connection profile. |
| Duplicate | Copies the current profile as a starting point. |
| Delete | Removes the current profile after confirmation. |
| Test Connection | Tests TCP reachability for Prism Central, Foundation Central, Prism Element, NCM, directory, or IPAM endpoints. |
| Copy YAML | Copies generated ZTF defaults for the active profile. |

Storage functions:

| Function | Purpose |
|---|---|
| Refresh | Reloads health and backup inventory. |
| Create Backup | Creates a PostgreSQL logical backup when PostgreSQL storage is active. |
| Download backup | Downloads a stored backup. |
| Open Restore Confirmation | Starts a guarded restore flow. |
| Create Safety Backup and Restore | Creates a safety backup first, then restores the selected backup after exact confirmation. |

About functions:

| Function | Purpose |
|---|---|
| Refresh | Reloads runtime health and installed build details. |
| Copy Build Info | Copies version, ref, commit, image, and update-package metadata for support or UAT records. |
| Open Applied Release | Opens the release URL when an applied update reports one. |

Use Installed Build from Settings > About when confirming exactly which patch,
container image, or appliance update is running. The footer version alone may
not distinguish patched builds that share the same UI version.

## Safety And Governance Notes

ZTF-Orchestrator is designed for trusted internal networks, not direct internet
exposure. Use a TLS reverse proxy and environment-specific hardening before
team or UAT use.

Execution paths enforce workflow and script allowlists, session authentication,
role checks, approval gates where enabled, YAML parsing, confirmation prompts
for destructive actions, and durable job records. These controls reduce the
chance of accidental mutation but do not replace customer-specific UAT,
backups, change approval, or infrastructure rollback planning.

Standalone Foundation Central Appliance workflows submit Lifecycle requests to
FCA after validation and acknowledgement. An accepted handoff means the request
was accepted by the FCA lane; operators must still monitor Foundation Central
and collect evidence for actual imaging or cluster-completion status.

Cluster Create (Foundation VM) targets the classic Foundation VM web service on
port 8000, not Prism Central Foundation Central and not standalone FCA Lifecycle
v4 APIs. Dry Run validates the saved intent, credential references, cluster and
node shape, node positions and roles, the 20 GB CVM-memory minimum, image
selection, TCP reachability, `/foundation/version`, and the available Foundation
image inventory. The form can also test each node's IPMI credential using a
read-only Redfish request. These checks do not image, reboot, or reconfigure a
node.

The backend translates the reviewed intent into Foundation's native `blocks`
and `clusters` payload. It resolves hypervisor, cluster, and per-node IPMI
credential references only at execution time, redacts those secrets from logs,
and records a payload SHA-256 for traceability. Foundation image upload uses a
bounded temporary staging file, a checksum, restricted filename and image-type
validation, and removes the staging file after the upload attempt.

Check the effective Foundation mutation gate in the actual deployment profile:
the server fallback and Docker Compose substitutions can differ. Live submission
still requires administrator access, normal approval policy, intent validation
and the exact `DEPLOY FOUNDATION VM` confirmation. Set the flag to `false` to
keep live Foundation VM submission disabled:

```text
ZTF_FOUNDATION_VM_ENABLE_MUTATION=false
ZTF_FOUNDATION_VM_ENABLE_IMAGE_UPLOAD=true
```

The first flag controls whether an administrator can submit `image_nodes` after
entering the exact `DEPLOY FOUNDATION VM` confirmation. `ipmi_config` is called
first only for nodes whose **Configure IPMI network** option is selected. The
second flag independently allows administrator-only image upload; discovery and
use of images already present on Foundation do not require it. Set
`ZTF_FOUNDATION_VM_IMAGE_MAX_UPLOAD` to the maximum accepted upload size in
bytes; the default is 20 GiB.

Jobs poll `/foundation/progress`, persist progress and sanitized response logs,
and expose normal queue cancellation. Cancelling a running Foundation VM job
requests `/foundation/abort_session`. A failed, cancelled, or interrupted
Foundation VM job can be restarted by an administrator with the exact `RESTART FOUNDATION VM`
confirmation; the new job records its source job ID. Jobs found active after an
Orchestrator restart are marked interrupted and may be reviewed and restarted
instead of being silently resumed.

The Foundation VM form includes an **AHV ISO Checksum** field beside the
ISO selector. Deployment status is available in the execution dialog and saved
Jobs / Queue records. Expand each phase or Node Overview to inspect reported
node progress. Missing telemetry stays **Not reported**; aggregate completion
does not fabricate historical phases. Classic Foundation imaging responses show
a grouped **Node imaging / configuration** phase and matched cluster status,
instead of separate AHV/AOS milestones that the response does not expose.
The overall result follows the execution outcome, including for saved jobs.
For classic responses, grouped completion also follows Foundation's console
contract: imaging stopped, no session abort, aggregate progress at 100%, and
the individual row at 100%, without overriding explicit failed or pending states.
Aggregate completion
does not prove that every phase or cluster health check completed. Connection
loss and stale updates retain the last reported state. Saved jobs refresh every
five seconds; their existing Cancel and guarded Restart controls are unchanged.
Use the download icon for sanitized execution logs or Open Foundation for the
appliance console. Phase/node compatibility must be verified against the actual
Foundation VM response during controlled UAT.

The checksum field exports as `aos_hypervisor_images.hypervisor_checksum` and
is preserved when importing YAML, validating the native payload, and submitting
to Foundation. Supplied values must be hexadecimal MD5 (32 characters), SHA-1
(40 characters), or SHA-256 (64 characters); use the digest expected by the
target Foundation appliance. An empty field leaves the digest unspecified.

The Foundation VM form captures the classic Foundation wizard decisions as
structured intent: hardware platform, RDMA passthrough, host/CVM LAG mode,
installer IP review values, AOS package reference, hypervisor type and ISO,
DNS/NTP, host/CVM/IPMI gateway and netmask values, optional VLAN IDs, node
block and node serials, node positions and roles, host/CVM/IPMI addresses, IPMI
credential references, optional IPMI reconfiguration, hostnames, CVM RAM,
cluster VIP, redundancy factor, timezone, cluster security controls, and image
choices. These values are persisted in
`create_foundation_vm_cluster.yml` under `foundation_vm_options`,
`aos_hypervisor_images`, `common_network_settings`, and `create_clusters` so the
intent and generated native payload can be reviewed before a controlled live
Foundation handoff.

Native Foundation Deploy has a separate read-only planning and review surface.
It is distinct from the three Foundation service handoff workflows above and
from the retired Native pipeline executor. Planning results do not enable an
adapter, deploy hardware or establish completed acceptance. Use the
[Native Foundation architecture and detailed review references](architecture/native-foundation-engine.md)
for the technical API and evidence contracts. The separate controlled-UAT
adapter path retains its own runtime gates, exact intent approval and target
validation. Do not use the historical integration catalogue as a general launch path.

## Where To Look During An Incident

| Symptom | First screens to check |
|---|---|
| Framework not detected | Dashboard, Setup & Install, Settings > Runtime, Appliance Ops. |
| Workflow cannot run | Workflow detail page, Settings > Governance, Approvals, Config Files, Jobs / Queue. |
| Job appears stuck | Jobs / Queue expanded log, detected task IDs, Audit Log, target Nutanix task UI. |
| Approval missing | Approvals, Settings > Governance, Workflow detail approved request selector. |
| Config changed unexpectedly | Config Files history, Drift Detection, Audit Log > Config. |
| Appliance update uncertain | Appliance Ops update record, Settings > About Installed Build, Settings > Storage backup state. |
| NKP preview evidence missing | Advanced Automation > NKP Validation Evidence (Preview); use Execution History and Jobs / Queue for general execution records. |

## Cluster aware configuration selection

In a pipeline editor, expand Filter config files by datacenter / cluster. Cluster
filters include shared files. Show all files restores the complete library.
Existing selections remain selected outside the filter and are labelled as such;
a filter does not replace or validate the target configuration.

![Scoped pipeline config selection using simulated records](assets/guide/v1.8.5-rc1/pipeline-config-groups.png)

In a workflow, expand Load a saved configuration by datacenter / cluster. Choose
the file and Load into form; confirm replacement of unsaved form changes. The
normal import size/schema checks still apply. Loading never executes or grants
approval. Review YAML, Dry Run, exact targets and a matching approval before Run.

## Prism Element login title

Use Scripts > Prism Element > Set Prism Login Title (PE), or select that script
as a pipeline action. Supply the existing PE credential reference, cluster name
and title; retain TLS verification and trusted certificates. The action changes
only the login-screen title and verifies it with a fresh read-back. It does not
rename the cluster or CVMs. See [the compatibility and YAML procedure](pe-login-title.md).

![PE login title configuration with simulated records](assets/guide/v1.8.5-rc1/pe-login-title.png)

## Current PE TLS options and virtual switch creation

The per-operation [PE TLS options](pe-tls-options.md) allow an explicitly reviewed HTTPS certificate-verification exception for supported PE operations. HTTPS encryption is retained; the PE server certificate does not authenticate identity while verification is bypassed. Prefer verification whenever the PE certificate is trusted. Saved plans retain their reviewed policy, changing it requires a fresh plan and approval, and an HTTPS exception never bypasses PC or SSH trust.

[Create Virtual Switch](create-virtual-switch.md) is a separate action under Configure. It creates empty cluster-local OVS bridges through pinned CVM SSH, reports observed MTU, and moves no physical NICs. Use its read-only preflight, independently approved exact plan, exact confirmation and per-host readback. Packaged builds enable reviewed creation by default; explicit false overrides retain planning mode. Validate the exact target before production use. To attach NICs later, use the separate [AHV Uplink Migration](ahv-uplink-migration.md) workflow with its own preflight and approval.
