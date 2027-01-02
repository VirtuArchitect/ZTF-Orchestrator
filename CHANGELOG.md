# Changelog

## Unreleased

- Refresh current release and package guidance for the published `v1.8.5-07e8f11`
  cumulative update, correct stale RC/stable markers and factory-download links,
  and retain dated documentation and media provenance.

Cumulative packages can include entries below while retaining application version
1.8.5. The published package baseline is `v1.8.5-07e8f11`; see
[current package status](docs/current-status.md) for its source and receipt.
Later source changes require their own package publication.

- Update the locked js-yaml dependency to 4.3.3 to address the resource-consumption advisory. Retain the existing dependency range and application version; no new dependency is added.

- Add a clearly labelled, browser-only approval baseline simulation to the static demo. Load a fixed anonymous NTP example, simulate collection and preview the before-and-after diff. Bind previews to fresh fictional captures, reject other inputs and disable approval submission. No cluster/backend connection or installed collection API change is included.

- Add administrator-triggered, verified-HTTPS baseline collection for one config-cluster PE DNS/NTP/Pulse proposal. Check the expected UUID before/after GET-only readback, retain exact-proposal-bound evidence, reject partial/unsupported scope and expire captures after ten minutes. Preserve manual baselines, existing execution gates and static-demo isolation; no appliance deployment or rollback execution is included.

- Add retained approval configuration comparisons with operator-supplied baseline provenance, normalised secret-masked before/after views, workflow-specific manual recovery guidance and site recovery steps. Bind administrator acknowledgement to the exact review packet and proposed configuration. Missing baselines remain unknown; no live collection, automatic rollback, permission expansion or legacy execution-policy change is introduced.

- Replace branch-name slashes with hyphens in appliance-kit archive filenames and quote the output path. Manual packaging now supports branch refs such as `fix/example` while retaining existing tag filenames, the named ZIP artifact and package contents. No application or installed appliance changes are included.

- Refresh CI, Pages, container and appliance publishing Actions to verified, commit-pinned Node.js 24 releases. Use Node.js 24 for frontend builds and retain named ZIP artifacts, existing publication gates and release channels. No application, production appliance or native replacement changes are included.

- Add a browser-only deployment rehearsal to the static demo Start Here page: four-minute Foundation VM installation with six phases and node progress, followed by the 42-second, 14-step ATLAS post-configuration pipeline with DC1/DC2 storage names. Include simulated review/confirmation and reset controls. No infrastructure, credentials or appliance execution is connected.

- Identify John Goulden as the sole ZTF-Orchestrator contributor and maintainer in project attribution, the Settings About panel, package/container metadata, support guidance and future documentation metadata. Refresh four source-aligned PDF editions and provenance while preserving their historical copies, MIT permissions, third-party notices and historical release records.

- Add administrator removal of managed cluster workspace records with exact-name confirmation, current-revision checks and preserved linked automation, approvals and recovery history. Keep recovery dialog headers and a labelled Close footer visible while long profile contents scroll.

- Add the Fleet Operations and Deployment Handover operational guide with the approved ZTF cover, editable Word and PDF editions, actual light-mode console illustrations and a captioned tutorial with eight chapters. Explain saved-record check limits, actual internal names, explicit anonymised sharing, retained recovery evidence and clear PDF export settings. Existing runtime and infrastructure controls are unchanged.

- Retain handover stage receipts independently of current pipeline links and preserve supported recovery checkpoint states in reports. Current requested configuration and historical recorded pipelines remain distinct.

- Improve handover print clarity by embedding the original lossless 1836 x 2376 ZTF cover instead of the website thumbnail. Retain selectable PDF body text, existing page format and print colours, and clarify print settings.

- Add administrator deployment handover reporting with the approved ZTF document cover and format, printable HTML/PDF layout and JSON evidence checksum. Internal reports show actual pipeline/workflow names and per-stage configuration filenames; explicit external-sharing anonymisation replaces them with aliases. Separate requested, recorded, observed and unverified information; retain existing execution, credential references, approvals and recovery state without infrastructure calls or new runtime dependencies.

- Add administrator Fleet Operations with datacentre and cluster filtering, explicit saved job/approval associations, retained completion evidence, selection review and bounded saved-record checks for up to 50 targets. Checks make no infrastructure/vault calls and persist no results. Preserve credential references, roles, pipelines, approvals, recovery progress and the eligible step 08-only retry.

- Add administrator Start Here setup guidance and datacentre/cluster selection with read-only recorded progress, linked job/approval review and preserved URL context. Keep guidance position and unassessed readiness separate from execution evidence, remove blanket Good-health wording, and retain credential references, roles, pipelines, approvals, recovery progress and the eligible step 08-only retry.

- Simplify Global Config credential-source selection: keep Local as the default for new configurations and place alternative sources in an expandable Advanced credential sources section. Retain saved provider selections, credential references and provider settings. Expanding or collapsing performs no save. Pipelines, approvals, recovery progress and the eligible step 08-only retry are unchanged.

- Add a cluster-centred administrator workspace with datacenter/cluster navigation, recorded deployment and pipeline results, recovery context, next-review links and local handover summaries. Preserve existing scoped-role boundaries, pipelines, approval records, completed work and the eligible step 08-only recovery retry. Viewing or refreshing this workspace submits no infrastructure work and rewrites no operational records.


## [1.8.5] - 2026-12-08

- Use narrator-neutral public tutorial and documentation copy. Preserve the approved recordings and voice identifiers, update media metadata/checksums and prevent named narrator credits in future authored text. Runtime APIs, pipelines, approvals and recovery behavior are unchanged.
- Update editable console copy, messages and documentation to use standard punctuation. Retain historical binary media and unchanged Markdown-exported PDFs, and add copy-style regression checks. Pipelines, approvals, completed recovery work and the eligible step 08-only retry are unchanged.

- Publish the Connection Profiles operational guide with the standard ZTF cover, editable Word companion, anonymised console examples, field references and explicit diagnostic and pipeline-preservation boundaries. Add a separate light-mode English narration tutorial with English captions, nine chapters and direct guide downloads; retain the existing tutorial series and ZIP editions.

- Refresh the stable documentation library, formatted Administrator and User Guide, console screenshots and 25 captioned tutorials. Preserve historical editions, approved English narration, workflow approvals and release acceptance exceptions. Publish separate guide and media downloads without changing application execution or stored state.

- Resolve build-only Vite, source-map-js and selector-parser advisories with compatible locked development-tool updates; runtime dependency versions are unchanged.
- Promote cumulative v1.8.5-rc1 source to the stable channel with explicit owner-accepted site-UAT and soak exceptions; preserve original RC artifacts and provenance.
- Exercise PostgreSQL 16 persistence and legacy-session migration in CI; retain the account belonging to the migrated synthetic session instead of weakening authentication.
- Preserve pipeline definitions, approvals, completed recovery work and the eligible step 08-only retry. No runtime dependency or storage migration is introduced by this promotion.

### Changes accumulated during the candidate cycle
- Add version-7 PC 2024.2.0.5+ v3 name-only corrections for seven existing reviewed entity types and acknowledged powered-off ordinary AHV VM CPU/memory changes. Require exact identity, ownership, spec_version, complete name inventories, cold-VM eligibility, task and protected readback. Preserve prior plan/approval contracts, pipelines and recovery progress. NCM, category/group overwrites, IAM and topology/policy changes remain separate or manual; fixture validation only.
- Add explicit PC 2024.2.0.5+ v3 checked creation for named Workflow 1.x entities, category/image compatibility paths, durable request evidence and version-6 description-only reviews. Preserve legacy YAML, approval bytes, pipelines and recovery retry boundaries; keep NCM and product-specific provisioning separate. Fixture validation only.
- Clarify the Review Existing Objects introduction for operational teams: select an exact object, preview a supported change, approve where required, apply and verify without rerunning deployment or changing completed work.
- Stage the checked-image helper before runtime patching in clean Docker builds; verify every patcher sidecar is copied before execution.
- Add version-5 explicit powered-off ordinary VM resource reductions and UUID-bound VM/VLAN/image name corrections, with repeated complete collision checks, exact acknowledgements/confirmations, unchanged Governance, conditional task verification and protected readback. Preserve prior plan/approval bytes, pipelines and recovery retry boundaries. Persist non-secret checked-image submission evidence before mutation to block interrupted import replay; no live hardware validation claimed.
- Add opt-in PC image upload checks using PC-wide identity, complete inventories, independent SHA256/size/type/description/placement evidence, one v4 create per missing image and task/readback verification. Preserve legacy configuration behavior, approvals, pipelines and recovery records. Expand the console matrix to identify each remaining unsupported entity family; this does not complete issue #131.
- Add opt-in PC-wide USER-category creation checks: exact PC UUID and key/value, explicit scope acknowledgement, complete uncached inventory, verified skips and single synchronous creates with readback. No overwrite, write replay, pipeline/recovery rewrite, migration or dependency; hardware UAT remains separate.
- Add a separately reviewed PC-wide disk/ISO image description adapter with exact identity, explicit scope acknowledgement, checksum/ETag evidence, version-4 plans, conditional task verification and protected-property readback. Import sources are never replayed or exported. Existing plan/approval bytes, pipelines and recovery progress remain unchanged; hardware UAT remains separate.
- Add a separately reviewed PC-wide USER-category description adapter with exact PC/category UUID and key/value, explicit scope acknowledgement, ETag protection, unchanged ownership/associations, synchronous acknowledgement/readback verification and no write replay. New version-3 plans preserve version-1/2 approval bytes, existing pipelines, approvals, completed recovery work and the step 08-only retry. No migration or runtime dependency; hardware UAT remains separate.
- Expand Review Existing Objects: separately reviewed powered-off ordinary PC VM CPU/memory increases and PC VLAN-subnet descriptions, with versioned plans, operation-specific confirmation, unchanged Governance, ETag protection, task/readback verification and no automatic write replay. Clarify creation-only manual reconciliation. Preserve pipelines, approvals, completed recovery work and the step 08-only retry. Fixture validation only; hardware UAT remains separate.
- Add opt-in `existing_entity_policy: verify-or-create` for pinned ZTF 1.x PE/PC VM and VLAN subnet creation and PE containers. Read complete scoped inventories before creation, skip only verified matches, reject conflicting/ambiguous state, verify results and serialize checked creation processes on the appliance. Add authoring controls and reject unsupported or unpatched runtime execution. Preserve existing YAML, approvals, pipelines and recovery records; no overwrite, replacement, automatic write retry, migration or runtime dependency. Creation-only/readback limits and external concurrency remain explicit.
- Add the Connectivity operator walkthrough, updated source-aligned guide PDFs and Part 24 tutorial with English narration, light-mode simulated controls, captions, chapters and evidence exports. Preserve earlier documentation/video editions and leave unconfirmed reply handling visible.
- Add the administrator Connectivity Calculator with all 1,484 source entries, guided deployment and reply-handling inputs, exact ZTF paths, LCM Darksite URL/interface selection, local network profiles and exhaustive matrix/source/gap exports. Preserve unresolved vendor questions and unsupported stateless designs. Reconcile scoped Nutanix port requirements, retain original source records and correct PC 7.x versus PC 2024.x proxy-port applicability. Add regression tests and a separate optional light-mode Docker console; no new runtime dependencies, infrastructure calls, database migration or execution permissions.
- Refresh User Guide Videos Parts 05 and 18-21 with approved English narration, light-mode illustrations, English captions and speech-aligned chapters. Publish a new complete 23-part ZIP with LF checksum lists for Windows/Linux verification; retain other recordings and dated archives. No runtime or infrastructure changes.
- Publish verified Build #72 Standard, Airgap and Minimal QCOW2 links and checksums. Refresh affected operator PDFs, first-boot/update guidance and scoped role summaries; clearly flag dated video transport/default narration while retaining original media and download provenance. No application behavior or data migration.
- Enable Foundation VM deployment in newly generated Standard, Airgap and Minimal appliance configurations. Preserve explicit opt-outs, existing installations and interrupted-bootstrap settings; retain administrator access, exact confirmation, configured approvals, preflight and separate image-upload policy. No automatic deployment, data migration or new dependency.
- Give fresh appliance builds a shared immutable source/version identity. Pass Docker build metadata, retain verified baked images on first boot, obtain only source-verified Minimal images, forbid Airgap image pulls and report matching Compose identity for guided update/rollback. Preserve existing installations and interrupted-bootstrap credentials; no application data migration or new runtime dependency.
- Add reusable Viewer/Operator permission profiles, bulk account assignment, searchable datacentre/cluster selection, fixed selections and explicit future-cluster inheritance. Resolve execution identity internally and retain exact pipeline review, existing approvals and completed recovery work.
- Restrict Operators and Viewers to a deny-default Operations workspace with explicit target scopes, safe status summaries and separate reviewed pipeline delegation. Add administrator Access Control, optional planning/request capabilities, fresh role checks and revocation. Preserve existing administrator pipelines, approvals, completed recovery work and the step 08-only retry; sensitive scripts and destructive recovery stay administrator-only. No new runtime dependency.
- Load pipeline action availability from current server Governance policy; retain Configure Cluster when allowed, explain approval-blocked choices, exclude retired ZTF 2.x options and preserve unsupported saved action labels without silent substitution.
- Organise Pipelines by existing Global Config datacenter/cluster groups, create within the selected cluster, retain legacy pipelines under Ungrouped and keep YAML targets, approvals and recovery execution unchanged.
- Do not gate AHV uplink discovery, preflight or per-host verification on aggregate PE cluster/host health. Shared empty-switch and VS0 MTU network inventory uses the same policy. Bootstrap licensing/default-password alerts remain for operators to address; identity, complete inventory, operational links, redundancy, pinned SSH, exact approvals and readback checks remain enforced. DARE and recovery health gates are unchanged.
- Consolidate recovery progress, next-action guidance, recorded failure stages, readable pipeline steps and a safe plain-text handover export; retain action-specific approvals, health checks, completed jobs and the eligible step 08-only retry.
- Use Windows 11-style neutral charcoal dark surfaces, readable neutral text and native dark controls; retain the existing light palette, brand/status accents and saved theme/system preference.
- Select uplink PE/PC and CVM credentials from saved Global Config references with usernames. CVM choices match the required nutanix account; missing references and unavailable catalogues block discovery without replacing drafts or changing approvals. The admin-only catalogue returns no secrets.
- Explain disabled uplink assignment, show discovery Running/Passed/Failed with elapsed time, per-host inventory and HTTP errors, and clear stale inventory before a refresh. Existing approvals and execution gates remain unchanged.


### Documentation
- Add extended Part 23 with actual Orchestrator deployment/pipeline UI, anonymised simulated telemetry, English narration, English captions and separate prerelease video/companion downloads. Preserve Parts 00–22, their archived ZIP, existing approvals and all runtime behavior.
- Publish the verified 22 November Administrator and User Guide Word/PDF as dated prerelease assets with SHA-256 checksums. Update the primary README, landing-page, video-page and guide-index download links while retaining historical assets and repository/PDF preview copies. Guide contents and formatting are unchanged.
- Refresh the maintained Administrator and User Guide Word/PDF with the exact operator-reported statement, all three Foundation deployment workflows and revised video ZIP links. Preserve the 156-page layout, 54 tables, 83 illustrations and stable download URLs; 152 published pages remain pixel-identical.
- Publish the revised 23-part English narration video series and complete offline ZIP with the exact operator-reported deployment/recovery statement, all three Foundation deployment paths, anonymised examples, English captions and 125 aligned chapters. Preserve stable video URLs and the prior release download.
- Enable reviewed AHV Uplink Migration, Create Virtual Switch, DARE and VS0 MTU application in packaged Docker/appliance deployments; honor explicit planning-mode overrides and preserve approvals, pipelines and step 08-only recovery.

- Publish dated Administrator and User Guide PDF/Word release assets and checksums; point README, landing page, video page and manual index downloads to the verified release files while retaining repository copies.
- Link the updated Administrator and User Guide PDF and Word from the README, light landing page and User Guide Videos page; retain existing manual filenames and video links.
- Link all 23 corrected tutorials, the complete offline ZIP and checksum from the maintained Administrator and User Guide Word/PDF; preserve the 156-page layout and existing download paths.
- Publish the verified complete 23-part video ZIP and checksum as release assets; link the offline player, transcripts, English captions and chapters from the video page, README and light landing page.
- Audit the remaining 22 tutorials for visual/narration alignment; correct unrelated controls, recovery branches, specialist plans, Netplan trial timing and disk-size examples while preserving narration audio, English caption sources, chapters and stable links.
- Correct Part 06 visuals to show Appliance Ops / Updates, storage readiness, exact-version approval, stage progress, image verification and rollback; preserve narration audio, captions, chapter timing and existing links.
- Repair missing/stale burned-in captions in 20 User Guide Videos by applying subtitles after frame expansion; preserve audio and chapter timing, audit every cue and speech gap, and add a real FFmpeg caption-render regression check.
- Expand User Guide Video Part 02 and deployment guidance to compare all three Create Cluster services, their use cases, matching configuration schemas, validation and post-configuration handoff; retain the existing Part 02 URL and filename.
- Publish the refreshed 23-part light-mode User Guide Videos with English narration, English captions, updated YAML Studio/recovery coverage and five specialist configuration chapters; preserve existing part links and current Parts 16–17.
- Refresh the formatted Administrator and User Guide Word/PDF with current light-mode console captures, YAML Studio, governed recovery, PE diagnostics and PE-direct configuration boundaries; retain stable download links and historical provenance.
- Align the README with the refreshed light project site, current ZTF 1.x execution, YAML Studio, recovery and PE-direct workflow boundaries; retain dated screenshots as historical references.
- Refresh the light project site with the reviewed f33c9ed console status, YAML Studio, governed recovery, PE-direct configuration and current operator links. Distinguish source, immutable packages and simulated demo evidence.
All notable changes to ZTF-Orchestrator are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versioning follows [Semantic Versioning](https://semver.org/).

---

## [Unreleased]

- Add read-only reviewed-object plans and a separate, single-use PC v4.0 VM description update workflow with ETag protection, configured Governance approvals, typed confirmation, task/readback verification and reconciliation evidence. Preserve legacy creation policies, pipelines, approvals and completed recovery work; explicitly list unsupported coverage. No new runtime dependency or database migration.

- Remove the public website header from the simulated console demo, retaining the console sidebar and simulation banner.

- Use the matching outline network icon for Connectivity in the console sidebar.

- Accept and verify the PC VM wizard's explicit `hardware_clock_timezone: UTC` in existing-object checks. Reject unsupported timezone requests before creation and stop on missing or conflicting timezone readback. Add a generated-wizard-to-runtime smoke contract; preserve non-opt-in execution, approvals, pipelines and recovery progress. No new runtime dependency or migration.

- Add a separate Create Virtual Switch action with PE-direct preflight, pinned CVM SSH, exact independent approval and per-host verification. Empty bridges can be handed to the existing uplink migration action; partial creations require a fresh reviewed plan. Live writes default off.

- Extend explicit PE TLS exceptions to DARE, PC-managed PE clients (including MTU), storage, post-deployment, health/recovery collection and YAML-based PE scripts/monitoring. Preserve PC trust, approvals, existing plan settings and step 08-only recovery.

- New AHV Uplink Migration PE-direct drafts use an audited per-run deployment/recovery TLS exception by default; certificate verification remains optional, saved choices and independent approval/SSH/identity checks are preserved.

- Block equivalent IP spellings from overlapping password pipelines, fail closed on unreadable recovery journals, and align submission/recovery lock ordering.

- Add Generate YAML and preserve password-setup form values across preview navigation; label its independent approval as always required in Governance and explain which preparation actions need no approval.

- Keep Download Config visible in Initial Host & CVM Password Setup, disabled with guidance until valid YAML is available; preserve reviewed filenames when downloading.

### Added
- Add optional Initial Host & CVM Password Setup after the existing PE admin pipeline step, using reference-only intent, pinned SSH, observed AOS/AHV minimums, independent exact-plan approval, durable per-target checkpoints and reconciliation before resume. Existing pipelines and registration-only recovery retry remain unchanged; live writes default off pending lab validation.
- Add operational YAML Studio with datacenter/cluster context, guided task fields, explicit policy choices, task-specific authoring checks and reviewed append-only pipeline handoff. Preserve execution approval policies, existing steps and recovery snapshots.
- Add PE-direct AHV uplink migration through pinned CVM SSH and PE-direct DARE with Local KMS, with per-run approval-bound TLS exceptions, audit records and fresh verification. Existing PC paths, ZTF 1.x pipelines and recovery gates remain available; live writes stay disabled by default.
- Show the current pending approval count beside Approvals in expanded and compact navigation, with refresh after approval changes.
- Add a Recover Cluster entry with existing-run resumption, recovery stage status, completed pipeline jobs and guidance through reconciliation and step 08-only retry.

- Retire Native pipeline opt-in, NKP and ZTF 2.x console execution while preserving ZTF 1.x pipelines and recovery.

### Fixed
- Keep the Approvals count visible as a blue bubble with a white zero when no requests are pending, in light, dark and compact navigation.
- Load complete job logs when expanding Jobs / Queue records and show saved recovery failure details inline.
- Put the next recovery action before collapsed stage and pipeline details, and hide configuration controls after early deployment failures.
- Identify pipeline steps by their configuration filename in the running header, progress rail and log.
- Distinguish unverified BMC credentials caused by direct Orchestrator connectivity or Redfish errors from authentication failures, and identify the test source.
- Show individual Foundation VM action results, BMC credential test outcomes, and the reported imaging phase and percentage.
- List wrapped Foundation VM AOS inventory and retain those results when the hypervisor inventory lookup fails.
- Select an existing AOS installer from refreshed Foundation VM inventory and include it in the cluster workflow configuration.
- Show framework status as checking until the runtime responds, with a separate unavailable result for failed checks.
- Clarify Overview attention and empty cluster states, and show the last recorded stage on failed jobs.
- Sync saved global configuration before starting a ZTF 1.x pipeline so it uses the current credential references.
- Keep workflow actions visible on narrow screens, retain imported generic workflow YAML, and validate Site Deploy and Management Prism Central inputs against the bundled framework.
- Recovery profile creation and editing accept a dedicated Set Prism Login Title (PE) step after health verification. The editor identifies the failing pipeline step and shows why profile deletion is unavailable.

### Added
- Add Recover Infrastructure to Start Here and guide first-time recovery setup through datacenters, prerequisite reviews, and draft profiles.
- Add an administrator-only VS0 MTU workflow with read-only preflight, exact-plan approval, per-host verification, and a separately approved rollback. Live writes default to disabled.
- Administrator post-deployment checks for cluster FQDN, managed-cluster LCM inventory, installed PE certificate verification, CVM rename planning and read-only acceptance. FQDN and inventory submission require separate exact-plan approvals and default to disabled. Certificate replacement, CVM renames and final workload signoff remain supervised.
- Durable post-deployment sequence with supervised certificate and CVM checkpoints, approval-bound FQDN and LCM stages, opt-in pinned-SSH NCC, and explicit reconciliation for interrupted or unverified jobs.
- Administrator-only DARE wizard for cluster-wide software encryption with Native KMS (Local). Includes trusted read-only Prism preflight, independent exact-plan approval and task plus configuration verification. Live enablement defaults to off.
- AHV Uplink Migration wizard for read-only discovery and preflight, exact-plan approvals, and per-host uplink verification through Prism v4.2. Live application requires explicit host-side enablement after hardware validation.
- Recovery profile management: visible revision-based editing, blocking-run links, reversible archive/restore and admin-only deletion of unused, unreferenced profiles. Existing run history, configuration files and pipelines are preserved; lifecycle actions require exact confirmation, notes and current revision metadata. Abandoned prepared runs can be closed without submitting jobs; submitted work still requires reconciliation.
- Cluster Storage Standard: three per-cluster YAML container definitions, read-only numeric-suffix default discovery, exact-identity independent approval, verified provisioning and conservative dependency-gated cleanup. Standalone post-deployment workflow; no live validation or new released version is implied.
- Administrator-only Unregister PE from PC wizard with reference-only YAML, strict HTTPS identity lookup, dependency acknowledgement, mandatory independent exact-content approval and single-use durable jobs. Vendor preflight and task/PC-inventory verification fail closed; PE-side cleanup remains separate. No live-target validation or new released appliance version is implied.

### Operations
- PE health collection now reports safe, stage-specific certificate trust/SAN, credential resolution, HTTP authentication/authorization, DNS, timeout and routing errors. Verified TLS and the two fixed GETs remain mandatory; no raw exception, response body or credential is returned.
- Distinguish expired PE evidence, failed collection, future/invalid evidence timestamps and dashboard refresh failures. Evidence age uses appliance time and monotonic elapsed display time; a separate browser/appliance clock warning does not invalidate a fresh valid readback. Existing read-only/TLS and recovery gates remain unchanged.
- Add managed-cluster records linking saved configurations, pipelines and recovery
  profiles without rewriting automation or credential references.
- Retain observed failed/interrupted jobs in a revision-checked attention register
  with ownership, review notes, explicit resolution and audit logging.
- Add explicit read-only, verified-HTTPS PE identity, complete membership and
  reported-health checks. Missing evidence stays unknown; results stale after
  15 minutes and never replace recovery/NCC/acceptance gates.
- Show appliance health, backup-record age, update-service availability and reported
  build identity without presenting a backup record as restore verification.
- Surface failed recovery refreshes, honour Retry-After and pause hidden-tab
  polling; existing-run links never replay imaging or configuration.

### Added
- Upgrade Advisor offers separate PE/PC Verify TLS certificate controls, enabled
  by default. Temporary administrator-only exceptions reset after collection,
  are audited, and remain visible in saved inventory and assessment reports.
  Other workflow and drift TLS policies are unchanged.


### Documentation
- Refresh active guides and formatted Word/PDF manuals for consolidated build
  v1.8.5-rc1-636f191, including generic current screenshots, credential/config
  grouping, scoped config selection, PE login title and colored update progress.
  Preserve dated evidence and historical release provenance.


### Added
- Config Files now reuse datacenter/cluster and shared credential groups, with purpose labels, search and filtered pipeline/workflow pickers. Labels never rename files or alter YAML execution references.

- Datacenter/cluster and shared-service credential groups with masked local
  definitions, search, purposes and revision-checked administrator metadata saves.
  Reference lookup remains flat; removing a group never removes credentials.
- Guided appliance update stages now display green completed checks, blue active
  work, grey pending work, red failures and amber interruptions from host history.
- Set Prism Login Title (PE) script/pipeline action and title-only Configure
  Cluster dispatch, with selected-vault credential checks, strict TLS by default,
  idempotent single-setting updates and mandatory fresh read-back verification.
  Legacy UI API compatibility requires validation against the target AOS version.
- Administrator-only Users > Sessions panel for unexpired server-side sign-ins,
  distinct user/session counts, five-minute recent activity and confirmed audited
  UUID revocation. Trusted visible console interactions report at most once per
  30 seconds; polling does not count and expiry is never extended. Legacy activity
  remains Not tracked. In-flight requests may finish; durable jobs continue.
- Session management procedure and updated operator/manual references, including
  additive PostgreSQL metadata migration preserving existing sessions and
  compatible-image rollback guidance. Fresh generic panel/revocation captures
  are included; Part 11 predates
  the panel and videos are retained unchanged.
- Current 144-page administrator/user manual, refreshed console screenshot galleries
  and a 15-part narrated GitHub Pages guide beginning with Overview 00. Simulated
  examples and preview boundaries remain explicit; published demo identity is recorded.
- Guided appliance ZIP updates with administrator approval, conservative disk-space
  readiness, reviewed cache/backup cleanup and restart-independent progress reports.
  An optional root-installed host service executes fixed operations without giving
  the application Docker access. Verified quiescent backups exclude imported update
  caches and preload bundles. Explicit compatible-image rollback remains separate
  from database restoration. Existing CLI staging is retained.
- Offline bundles can include a separately checksummed host-service bootstrap kit.
  Its Compose migration preserves existing ports, TLS mounts and named volumes;
  host installation and application activation remain explicit separate steps.

### Fixed
- Foundation VM deployment guidance uses the neutral Implemented status, reflecting
  established production deployment use without a controlled-UAT label.
- Static demo file metadata and audit fields match their screens, avoiding NaN file
  sizes, missing pipeline file choices and invalid audit dates. Release-document
  wording distinguishes successful production use from candidate/stable status.
- Clarify Monitor & Verify navigation: use execution history/logs for cluster
  journeys and label NKP Validation Evidence as Preview under Advanced Automation.
  Preserve existing evidence URLs, records, both export sources and permissions.
- Allow strictly scoped, separately approved recovery password/EULA/Pulse
  bootstrap before PE health verification. Retain exact confirmations, immutable
  snapshots, sequential job verification and no-replay reconciliation. Collect
  verified-HTTPS PE identity/membership/reported-health readbacks after bootstrap;
  incomplete evidence blocks remaining configuration. Show HTTP status for
  non-JSON recovery errors without exposing server response bodies.
- Keep local Docker rebuild identity aligned with source: versioned Compose image,
  forwarded metadata, early rejection of stale version overrides and regression
  checks for Docker/Compose/example-environment consistency. Exclude local Compose
  overrides from Git and Docker contexts.
- Report safe CreateLocalUsersPe stages and error categories without exposing
  credentials or API bodies; prefer explicit PE user evidence over generic
  vault/password keyword classification. Preserve fail-closed execution.

### Added
- Streamlined operations Overview and a saved recovery cluster-profile view, with
  existing tools retained in collapsible navigation and platform details. No
  backend API, approval, execution or saved-data changes.
- Disaster Recovery section with datacenters, immutable reviewed Foundation VM
  recovery profiles, separate observed imports, exact-content execution approval,
  endpoint/node ownership, sequential post-configuration jobs, explicit health
  evidence, acceptance, reconciliation and rehearsal history. Existing execution
  and approval policy remain authoritative; VM restore stays with the backup
  platform. Additive JSON storage/API; single application process coordination.
- Start Here landing page with four operator outcomes, per-user browser landing
  preference, seven-stage deployment guidance and a post-configuration handoff.
  Guide bookmarks never execute or establish readiness. Retain Overview, group
  specialist tools under Advanced Automation, explain workflow prerequisites and
  show descriptive pipeline action names.
- Create Local Users (PE) in Scripts and pipelines, with eight named-admin
  credential references by default, administrator-only execution, exact
  confirmation, verified HTTPS, non-mutating dry run, fresh role verification
  and explicit partial-provisioning recovery boundaries.

### Documentation
- Publish an illustrated Disaster Recovery setup procedure with generic simulated
  screenshots, PDF and Word editions, provenance and checksums. Cover datacenter
  creation, Foundation VM/pipeline links and baseline review without deployment;
  link it from the administrator/user guides and manual index. No release promotion.
- Derive the static demo's simulated installed-build and appliance release labels
  from the frontend version instead of showing stale v1.8.4 metadata. This does
  not change live installed-build reporting or promote any release channel.
- Refresh the illustrated Administrator and User Guide in its retained format,
  publish its Word edition and current simulated screen gallery, and align
  operator/installation procedures with Start Here, Docker build identity,
  PE user diagnostics, account verification and persistent certificate trust.
- Add a standalone GitHub Pages release-document index and commit-pin archived
  document links, preserving the clean repository root and release channels.
- Link directly to the v1.8.5-rc1 prerelease while preserving v1.8.4 as the
  stable release; refresh the public screenshot gallery with versioned,
  simulated-demo captures and explicit provenance.
- Archive historical release notes and installation checklists under
  `docs/releases/archive/`, retain current RC instructions at their existing
  paths, and stop tracking generated TypeScript build caches.

### Fixed
- Scope Foundation review caching to each standalone review as well as full
  packets, avoiding repeated planning work without retaining results across calls.
- Require successful authentication with the replacement PE admin credential,
  hand its session to subsequent configuration, and stop on unverified changes.
  Omitted password-change requests now report SKIP without password API calls.
  Verify explicitly requested container properties, not just existence; missing
  readback fields and mismatches fail without modifying existing containers.
  Pipeline gates also reject zero-exit FAIL and sensitive CAN'T VERIFY results.
- Fail RegisterToPc jobs and pipeline steps when registration reports FAIL or
  CAN'T VERIFY despite a zero exit code. Bundled runtime verification exceptions
  now include their type and redacted details at the normal log level.
- Distinguish live PE drift certificate trust, hostname/IP SAN mismatch,
  certificate validity, TLS configuration/handshake and network connection
  failures with sanitized operator guidance; failures remain Unknown and
  verified HTTPS remains mandatory.
- Disable Docker metadata's automatic `latest` flavor, leaving stable-channel
  promotion exclusively to the explicit stable-version tag rule. This is a
  publication-policy correction; the v1.8.5-rc1 application image is unchanged.

## [1.8.5-rc1] - 2026-10-17

Release candidate for controlled UAT. Final release requires the RC-specific
validation and operational soak recorded in `docs/releases/v1.8.5-rc1-readiness.md`.

### Added
- Upgrade Advisor operational snapshots, bounded verified-HTTPS PE/PC inventory
  collection, explicit unknown versions and actionable readiness findings.
  No upgrade execution or automatic compatibility certification is introduced.
- Read-only live Prism Element DNS, NTP and Pulse drift collection on every run,
  with verified TLS, credential references, scoped findings and explicit unknown
  collection states. Existing stored-baseline comparisons remain available.
- Visible drift schedule edit controls and UTC schedule labels.

### Fixed
- Pin the appliance backup/restore client tools to PostgreSQL 16, matching the
  bundled database and preventing restore failures on `transaction_timeout`
  emitted by newer client tools in fresh base images.
- Configure Cluster now edits native per-cluster ZTF settings, including new
  admin credential references, EULA, enable_pulse, directory services, containers,
  HA objects and nested VLAN IP configuration. Native imports retain per-cluster
  and advanced values; unsupported legacy form keys are rejected explicitly.
- Guarded the bundled PE role-mapping script when optional AD settings are absent.
- Foundation VM status normalization recognizes classic node statuses and cluster
  records. Classic imaging uses an honest grouped imaging/configuration phase;
  completed execution outcomes no longer display an unknown overall status.

- Viewer assessment responses redact saved Prism target endpoints while retaining
  inventory provenance and collection errors.

### Added

- Added controlled-UAT CVM `nutanix` and Dell iDRAC password rotation scoped to
  AOS 7.5.1.8, with existing-runtime SSH, pinned host keys, verified TLS,
  administrator execution, exact-intent single-use approval, read-only preflight,
  replacement-login checks, and explicit manual IPMI metadata follow-up.

- Exposed Change Default Admin Password (PE) in Scripts with a credential-reference
  wizard and as an explicitly confirmed pipeline script step. Existing pipeline
  workflow steps retain their execution path; password changes do not rotate AHV,
  CVM, or iDRAC accounts or automatically update saved credentials.
- Foundation VM deployment telemetry panels in live execution and saved jobs,
  including per-node progress, explicit unknown states, stale/connection-loss
  indicators, and sanitized log downloads. Phase completion is not inferred
  from aggregate progress. Live Foundation response compatibility requires UAT.

- Added a bundled Native Foundation site-deploy adapter wrapper that converts
  `native-foundation-deploy` intent into the embedded ZTF 1.x Foundation
  Central `site-deploy` workflow when the real-adapter runtime gate is enabled.

### Changed
- Redesigned YAML Studio into a guided operational workspace with templates,
  readiness indicators, field guidance, grouped validation results, runtime
  command preview, and script-generated workflow runnability detection.
- Updated Native Foundation UI readiness badges so mutating capability is
  shown as an amber operator-caution state while actual adapter readiness stays
  green.
- Refreshed Native Foundation and YAML Studio documentation and screenshots to
  distinguish the controlled-UAT Dell iDRAC adapter path from public demo and
  production-support boundaries.

### Fixed
- Added a Foundation VM ISO checksum field and preserved it through YAML import,
  export, native validation, and submission, with hexadecimal digest validation.
- Always include the checksum field in classic Foundation VM hypervisor image
  payloads, including an empty value when no checksum is configured.
- Aligned the Dockerfile default `ZTF_ORCHESTRATOR_VERSION` with the v1.8.4
  runtime so local container builds report the correct Installed Build.
- Serialized classic Foundation VM DNS and NTP server values using the native
  comma-separated string format expected by Foundation 5.11, preventing
  `image_nodes` submissions from failing schema validation with HTTP 422.

---

## [1.8.4] - 2026-09-21

### Summary
Patch release adding automated Drift Detection policies and aligning appliance
update metadata with the current release baseline.

### Added
- Added scheduled Drift Detection policies with create, edit, enable, pause,
  delete, run-now, scheduler execution, last-run status, and notification
  targeting metadata.
- Added Drift Detection automation controls in the UI so operators can schedule
  desired-state comparisons instead of running every check manually.
- Added demo-mode support and API coverage for drift policy lifecycle and
  scheduled drift runs.

### Changed
- Updated runtime, demo, appliance, and documentation release markers to the
  `v1.8.4` baseline.

### Fixed
- Made appliance artifact archive tests date-safe so release validation does
  not fail when a previously hard-coded expiry date becomes stale.

---

## [1.8.3] - 2026-09-15

### Summary
Patch release fixing Native Foundation Deploy execution details readability in
the light theme.

### Fixed
- Kept Native Foundation Deploy event detail panes light and readable by
  replacing remapped gray utility colors with explicit slate and white surfaces.

---

## [1.8.2] - 2026-09-15

### Summary
Patch release improving Native Foundation Deploy operator visibility and marking
early ZTF 2.x navigation areas as Preview.

### Added
- Added an FCA-style live progress panel for Native Foundation Deploy runs,
  mapping execution logs into workflow validation, Dell iDRAC provider checks,
  image validation, AHV install, AOS install, and cluster formation phases.
- Added compact Preview badges for Workflows 2.x and Scripts 2.x sidebar
  entries so operators can distinguish work-in-progress areas from the stable
  1.x execution lanes.

### Changed
- Unified the sign-in page into a responsive enterprise-style panel with
  ZTF-Orchestrator branding, documentation access, and accessible password
  visibility and error controls. Authentication behavior is unchanged.
- Kept imported workflow YAML on the Configure tab so operators can continue
  editing after importing a configuration.

### Security
- Updated the locked js-yaml dependency from 4.3.1 to 4.3.2 to address
  GHSA-2883-xcg3-v3hh (excessive CPU use from empty YAML merge sources).

---

## [1.8.1] - 2026-09-04

### Summary
Patch release hardening the Native Foundation Deploy validation path for Dell
AHV HCI controlled UAT workflows.

### Added
- Added a first-class `native-foundation-deploy` workflow template with
  operator-facing fields for Foundation runner identity, image repository,
  AOS/AHV image sources and checksums, Dell iDRAC nodes, Prism Element
  validation, dry-run evidence, and unsupported-path controls.
- Added UI support for selecting repository image sources through browse/upload
  controls while preserving explicit operator-supplied artifact policy.
- Added dry-run validation coverage that rejects placeholder and incomplete
  Native Foundation Deploy input before any mutating execution can be attempted.

### Changed
- Updated Native Foundation engine contract markers, demo metadata, appliance
  docs, operator docs, and tracked build assets to the `v1.8.1` baseline.
- Kept Dell AHV HCI deployment in controlled UAT scope with fail-closed behavior
  for unsupported FCA/Dell HCI paths.

### Security
- Native Foundation Deploy still resolves secrets by reference rather than
  requiring cleartext credentials in public workflow YAML.
- Mutating Foundation adapter execution remains gated by the controlled UAT
  enablement, runner, evidence, and approval controls.

---

## [1.8.0] - 2026-08-31

### Summary
Feature release adding a separate governed ZTF 2.x IaC runtime lane while
preserving the legacy ZTF 1.x workflow and script launcher.

### Added
- Added Admin Settings runtime availability controls for the separate ZTF 2.x
  checkout, command, and project directory.
- Added ZTF 2.x IaC plan/refresh/apply/destroy job submission with
  approval-bound apply and destroy checks.
- Added Workflows 1.x / Workflows 2.x navigation separation and initial ZTF 2.x
  workflow templates for category, project, subnet, image, VM, security group,
  protection policy, and recovery plan intents.
- Added Scripts 1.x / Scripts 2.x navigation separation and converted ZTF 2.x
  plan actions for safe declarative script patterns.
- Added Setup & Install support for selecting and installing either ZTF 1.x
  Legacy or ZTF 2.x IaC runtime lanes.

### Changed
- Docker and appliance builds now bake ZTF `v1.5.2` for legacy execution and a
  separate ZTF `v2.0.0` IaC runtime by default.
- Updated README, installation, appliance, demo, runbook, validation, security,
  and governance documentation to match the current dual-runtime status.
- Rebuilt the tracked production frontend bundle for the new version and
  runtime/workflow/script surfaces.

### Security
- ZTF 2.x `apply` and `destroy` remain approval-bound and require a successful
  source plan job plus matching plan/input/global/state hashes.
- ZTF 2.x checkouts remain blocked from the legacy workflow/script launcher.
- Live ZTF 2.x resource behavior remains environment-specific UAT scope before
  production claims.

---

## [1.7.12] - 2026-08-26

### Summary
Patch release for standalone FCA handoff labeling and dashboard navigation.
Keeps accepted Lifecycle submissions visibly distinct from completed cluster or
imaging work across all standalone FCA workflows.

### Fixed
- Labeled successful standalone FCA durable jobs as **FCA handoff accepted** for
  cluster create, imaging only, pod imaging, and site deployment workflows.
- Updated frontend execution status helpers so Jobs, Executions, and run modals
  show handoff wording for all standalone FCA workflows.
- Made the top-left ZeroTouch brand link navigate back to Dashboard Overview.

### Changed
- Updated runtime, demo, operator documentation, runbook, appliance, and issue
  template release markers to `v1.7.12`.
- Rebuilt the tracked production frontend bundle for the updated navigation and
  workflow status behavior.

### Security
- No new infrastructure mutation behavior was added. Standalone FCA workflows
  still require the exact operator acknowledgement before Lifecycle submission.

---

## [1.7.11] - 2026-08-26

### Summary
Patch release for the Standalone FCA site deployment form. Adds the missing
node-level IPMI and CVM memory fields and publishes a versioned appliance update
baseline for operators.

### Fixed
- Added **IPMI IP** and **CVM RAM (GB)** controls to the
  `site-deploy-standalone-fca` node row so Site Deploy matches the Standalone
  FCA cluster-create node inputs.
- Preserved imported `cvm_ram_gb` values and generated node-level
  `ipmi_ip` / `cvm_ram_gb` YAML for the standalone FCA site deployment payload.

### Changed
- Updated runtime, demo, operator documentation, runbook, appliance, and issue
  template release markers to `v1.7.11`.
- Rebuilt the tracked production frontend bundle for the updated workflow UI.

### Security
- No new execution path or infrastructure mutation behavior was added. The
  change is limited to frontend input capture, YAML generation, and release
  metadata alignment.

---

## [1.7.10] - 2026-08-25

### Summary
Appliance runtime sanitization follow-up for the post-cluster hardening release.
Keeps repository meta-docs out of the container image and removes lab-shaped
demo addresses from the bundled demo metadata.

### Changed
- Excluded root repository guidance and README files from the appliance Docker
  context because they are not required at runtime.
- Replaced demo-mode cluster, Prism, and DNS address examples with reserved
  documentation hostnames before rebuilding the shipped frontend bundle.

### Security
- Verified the appliance image does not include repository meta-docs, source,
  tests, legacy static assets, generated output folders, release artifacts, or
  local recovery notes.

---

## [1.7.9] - 2026-08-25

### Summary
Privacy and appliance packaging correction for the post-cluster hardening
release. Keeps appliance images focused on runtime files and removes static
maintainer identity from shipped metadata.

### Changed
- Updated the runtime version identity to `v1.7.9` for the corrected appliance
  update package.
- Replaced static maintainer identity in package, Docker, README, and Settings
  About metadata with neutral project maintainer wording.
- Kept the appliance Docker build context constrained so docs, tests, source
  TypeScript, generated outputs, release artifacts, and local notes are not
  copied into the shipped image.

### Security
- Reduced risk of embedding local names, paths, lab evidence, or generated
  artifacts in appliance update images by relying on the runtime-only Docker
  context.

---

## [1.7.8] - 2026-08-25

### Summary
Post-cluster configuration and installed-build traceability release. Adds a
checklist-driven AHV security hardening wizard, keeps hardening controls
non-mutating unless verified mappings exist, and exposes exact installed
build/update identity in the UI and health APIs.

### Added
- Added a sanitized post-cluster control registry for post-foundation,
  monitoring, AHV/CVM security hardening, network, certificate, and hardware
  baseline workflows. The registry is seeded from an operator checklist shape
  without embedding site IPs, hostnames, domains, serial numbers, or other
  environment-specific values.
- Reworked the PE Security Hardening workflow into the AHV Security Hardening
  wizard with checklist sections, risk badges, control modes, planned command
  hints, evidence checks, and generated YAML that classifies each selected
  control as apply, evidence, manual, or blocked.
- Added installed build metadata to `/health`, `/api/health/details`, and the
  Appliance Update Manager status API. Settings > About now shows Installed
  Build, source ref/patch, commit, build date, container image, update package,
  applied update timestamp, and a Copy Build Info action.
- Added a documentation archive index and current-scope guidance for
  installation, appliance, and update-manager docs so historical validation
  evidence is separated from current operator procedures.
- Added workflow-level config import so operators can load an existing
  YAML/JSON file on each workflow detail page, review it in YAML Preview, and
  use it for Dry Run or Run Workflow without re-entering every field.
- Added a separate `cluster-create-standalone-fca` workflow and
  `create_fca_cluster.yml` builder for standalone Foundation Central Appliance
  cluster-create intent, including read-only Lifecycle v4.3 dry-run checks for
  hardware providers, connections, nodes, and images.
- Added standalone Foundation Central Appliance variants for imaging-only,
  pod imaging, and site deployment with dedicated config filenames and
  read-only Lifecycle v4.3 dry-run validation.

### Fixed
- Manual post-cluster checklist controls can now be planned and recorded without
  being treated as failed executable operations. Unsupported controls still fail
  closed if an operator or imported YAML attempts to promote them to apply.
- Treat standalone FCA Lifecycle submissions that are still non-terminal after
  the local status watch window as successful handoffs instead of failed
  Orchestrator jobs, while preserving terminal FCA failures as failures.
- Kept GitHub Pages demo builds isolated in `dist-demo` so Docker/local
  deployments continue to serve root-relative production assets from `dist`.
- Hydrated the Cluster Create Configure tab from imported upstream-schema YAML
  so imported configs can be reviewed and edited in the guided form, not only
  in YAML Preview.
- Hydrated imported imaging-only and site-deploy configs into their Configure
  tabs, including standalone FCA provider, connection, image, node, and site
  fields.

### Security
- AHV/CVM hardening commands are surfaced as planned/manual controls until a
  supported, tested executor is added. Blocked controls remain non-mutating and
  high-risk controls retain explicit review acknowledgements.
- Installed-build reporting redacts secrets and reports only release/build
  identity metadata such as version, source ref, commit, image tag, and update
  package ID.
- Standalone FCA Run Workflow remains fail-closed until the destructive
  Lifecycle API deployment/action sequence is implemented and validated.

---

## [1.7.7] - 2026-08-14

### Summary
Foundation Central target-mode release for distinguishing integrated Prism
Central Foundation Central from standalone Foundation Central Appliance.

### Added
- Added an explicit Foundation Central target selector to Cluster Create:
  Integrated Prism Central Foundation Central or Standalone Foundation Central
  Appliance.
- Added Orchestrator-only YAML metadata for the selected target and stripped
  that metadata before integrated-mode configs are passed to upstream ZTF.

### Fixed
- Dry-run, queued execution, and scheduled config-content execution now block
  Standalone Foundation Central Appliance configs before launching the bundled
  ZTF `cluster-create` workflow, which only supports the integrated PC FC API
  path.
- Standalone FCA attempts now fail with a clear compatibility message instead
  of a confusing runtime `404 /api/fc/v1/imaged_nodes/list` error.

### Security
- No credential storage, authentication, authorization, or dependency changes.
- The new target metadata is non-secret and removed before upstream ZTF runtime
  execution.

---

## [1.7.6] - 2026-08-14

### Summary
Foundation Central credential clarity release for Cluster Create and imaging
workflows.

### Fixed
- Added a dedicated `foundation_central` credential reference to default Global
  Config entries and workflow credential selectors.
- Updated Cluster Create, Imaging Only, and Site Deploy forms to label the
  Foundation Central credential separately from Prism Central credentials while
  still emitting upstream ZTF's required `pc_credential` YAML key.
- Added preflight validation for workflow credential references so missing or
  empty Foundation Central credentials are reported before the ZTF runtime call
  fails with HTTP 401.

### Security
- No new credential storage mechanism or authentication boundary changes.
- Preflight now confirms referenced credentials exist and are populated without
  logging secret values.

---

## [1.7.5] - 2026-08-14

### Summary
Global Config compatibility release for ZTF workflows that require an `ipam`
mapping even when static IP allocation is selected.

### Fixed
- Added `ipam.method` to generated `global.yml` for both static and Infoblox
  IPAM modes.
- Normalized older saved `global.yml` files before mirroring them into the ZTF
  runtime path, preventing the runtime `'ipam'` key error during Cluster Create.
- Preserved existing top-level Infoblox settings while also copying them into
  the runtime-required `ipam` mapping.

### Security
- No credential, authorization, session, or config path boundary changes.

---

## [1.7.4] - 2026-08-14

### Summary
Cluster Create node serial compatibility release for upstream ZTF validation.

### Fixed
- Added `node_serial` to generated `create_clusters[].nodes_list[]` entries so
  runtime ZTF accepts Cluster Create configs that target Foundation Central.
- Added a Node Serial field to the Cluster Create workflow form.
- Updated Cluster Create preflight to require `node_serial`, `cvm_ip`, and
  `host_ip` per node before runtime execution.
- Extended compatibility normalization so saved configs using `serial` or
  `nodeSerial` are rewritten to upstream `node_serial`.

### Security
- No credential, authorization, or path handling changes.

---

## [1.7.3] - 2026-08-13

### Summary
Cluster Create upstream field-name correction release for appliance upgrades
from v1.7.2.

### Fixed
- Fixed Cluster Create YAML generation to emit the exact upstream ZTF keys
  `common_network_settings.dns_servers`,
  `common_network_settings.ntp_servers`, and `create_clusters[].nodes_list`.
- Fixed Cluster Create preflight to validate those same upstream field names
  before runtime execution.
- Extended Cluster Create compatibility normalization so v1.7.2-generated
  `name_servers_list`, `ntp_servers_list`, and `nodes` keys are rewritten to
  the upstream schema before execution.

### Security
- Preserved existing YAML safe-loading and config path containment controls
  while adding compatibility key normalization.

---

## [1.7.2] - 2026-08-13

### Summary
Cluster Create compatibility release, aligning generated workflow YAML and
dry-run preflight validation with the upstream ZeroTouch Framework schema.

### Fixed
- Fixed Cluster Create YAML generation to emit `common_network_settings` and
  `create_clusters` so runtime ZTF validation no longer rejects generated
  `create_cluster.yml` files for missing required fields.
- Fixed Cluster Create dry-run preflight to validate the same upstream schema
  used by the runtime workflow, including required cluster and node fields.
- Added compatibility normalization for legacy Orchestrator `fc_ip` and
  `clusters` workflow files before direct, streaming, or scheduled execution.

### Security
- Preserved safe YAML parsing and existing safe config path handling while
  normalizing legacy Cluster Create input keys.

---

## [1.7.1] - 2026-08-13

### Summary
Light-theme dashboard readability and operator documentation hardening release,
with refreshed architecture, governance, testing, UAT, and demo documentation
plus a rebuilt appliance update package.

### Added
- Added architecture, governance, testing, UAT, and demo documentation indexes
  for clearer operator-controlled validation boundaries.
- Added visual regression coverage for the dashboard drift attention banner in
  light mode.

### Fixed
- Fixed the dashboard drift baseline warning colours in light mode so yellow
  drift messages remain readable.

---

## [1.7.0] - 2026-08-06

### Summary
Nutanix YAML Studio release, adding an operator workbench for generating,
validating, saving, and exporting ZTF-compatible Nutanix YAML before any
approval-gated execution path.

### Added
- Added the YAML Studio page at `/yaml-studio` with tabs for Cluster Baseline,
  Workflow YAML, Global Config, and Upgrade Rules.
- Added a conservative Cluster Baseline generator for Prism Element DNS, NTP,
  storage containers, subnets, HA reservation, Pulse, and EULA settings.
- Reused the existing script configuration schema catalogue inside YAML Studio
  so operators can generate script/workflow YAML from the same guarded wizard
  contracts used elsewhere in the UI.
- Added YAML Studio API endpoints for validation, saving generated YAML into
  Config Files, and exporting a ZIP bundle with YAML plus validation metadata.
- Added release-distinct appliance documentation, release notes, and air-gapped
  checklist references for the `v1.7.0` line.

### Fixed
- Fixed destructive-script warning contrast in light mode so high-risk YAML
  generator warnings remain readable.

### Security
- Kept YAML Studio generation read-only: it validates, saves, and exports YAML
  but does not execute workflows or mutate Nutanix infrastructure.
- Added server-side YAML parsing, profile-specific validation, role guards, and
  explicit filename traversal rejection for YAML Studio saves.

---

## [1.6.0] - 2026-08-05

### Summary
Read-only Nutanix Upgrade Advisor release, adding pre-upgrade risk assessment,
curated source packs, evidence export, and appliance/image documentation for
the `v1.6.0` release line.

### Added
- Added the Upgrade Advisor page for manual current/target Nutanix component
  version assessment with evidence-backed findings.
- Added bundled Nutanix upgrade guardrail rules for LCM prechecks,
  release-note review, compatibility review, Prism Central context, dark-site
  bundle review, Community Edition review, and AOS major-version planning.
- Added curated Source Packs so operators can import customer-owned KB
  summaries, release-note findings, support-case notes, lab findings, or
  internal standards as local advisor rules.
- Added Upgrade Advisor evidence export as a ZIP containing `assessment.json`
  and `assessment.md`.
- Added documentation for source-pack usage, information-source boundaries, and
  the planned live Prism/LCM inventory enrichment phase.

### Fixed
- Preserved the left navigation scroll position across route changes so lower
  menu items do not jump back to the top after selection.

### Documentation
- Updated AHV appliance build guidance, install guidance, README versioning, and
  release artifacts for `v1.6.0`.
- Updated DEV_LAB validation status after a fresh PE/PC redeploy confirmed
  `DeployPC`, `RegisterToPc`, `CreateContainerPe`, and `DeleteContainerPe`
  through ZTF-Orchestrator job execution.
- Recorded the remaining Prism Central category mutation limitation where PC
  category reads succeed but the v4 batch operations endpoint returns `503
  SERVICE UNAVAILABLE` in the lab.

---

## [1.5.6] - 2026-07-22

### Summary
DEV_LAB validation hardening release for Prism Element script execution,
covering real disposable storage-container create/delete behaviour, PE wizard
schema compatibility, and stronger destructive-action safeguards.

### Added
- Documented sanitized Nutanix Community Edition lab evidence for successful
  Prism Central software upload and VM deployment with `pc.2024.3.1.14`.
- Added DEV_LAB validation evidence and a disposable storage-container
  validation runbook for `CreateContainerPe` followed by `DeleteContainerPe`.
- Added script wizard schema-contract coverage proving all 75 examples generate
  parseable YAML and PE examples emit runtime-compatible cluster keys.

### Fixed
- Fixed Deploy Prism Central YAML generation to emit the upstream ZTF 1.x
  `pc_configs` contract with cluster-level PE and CVM credential references.
- Made the PC version editable in the Deploy Prism Central form and added
  `pc.2024.3.1.14` as a suggested version.
- Marked queued ZTF jobs as failed when process output contains ZTF `[ERROR]`
  or `[CRITICAL]` lines even if the runtime exits with status code `0`.
- Mirrored the durable `global.yml` into the bundled ZTF runtime path before
  workflow execution and surfaced mirror permission failures.
- Patched bundled ZTF DeployPC helpers for top-level CVM credential fallback and
  metadata-file download verification.
- Fixed PE script wizard output to use `clusters.<pe_ip>.name` rather than the
  stale `cluster_name` key rejected by ZTF runtime schema validation.
- Fixed `CreateRoleMappingPe` wizard YAML to include the full schema-required
  `directory_services` block.
- Fixed `DeleteContainerPe` and `DeleteSubnetsPe` wizard YAML so ZTF
  create-style schema requirements are satisfied before delete execution.
- Changed PE container wizard examples to default to `replication_factor: 1`
  with guidance to match the production cluster's RF policy.

### Security
- Expanded destructive-script backend enforcement and regression coverage so
  delete and high-risk PE/PC actions require explicit confirmation through both
  immediate execution and queued jobs.

---

## [1.5.5] - 2026-07-06

### Summary
Operator-safety release for the script wizard and air-gapped upgrade flow,
adding generated guidance, stronger failed-run diagnostics, destructive action
confirmation, and a repeatable offline package builder.

### Added
- Added generated per-script YAML example values and required-field guidance to
  the script configuration wizard.
- Added failed-run diagnostics that persist the redacted command, config file,
  config path, return code, stderr/stdout tails, failure category, evidence, and
  likely fix in jobs and execution history.
- Added destructive script metadata and confirmation handling for delete,
  destroy, disconnect, update, and power-transition style operations.
- Added a one-command air-gapped release helper that runs release checks, builds
  the UI and image, smoke-tests `/health`, verifies runtime patches, exports the
  image tar, and creates the offline update ZIP with checksums.
- Added a full validation test plan for proving all 75 script wizard schemas
  against real ZeroTouch Framework behavior.

### Changed
- Improved the script page workflow so destructive queued scripts require an
  exact operator confirmation phrase before submission.
- Improved execution and job detail views with actionable diagnostics instead
  of requiring operators to inspect raw logs first.

### Security
- Enforced destructive-script acknowledgement on the backend so API clients
  cannot bypass the UI prompt.
- Redacted sensitive command and diagnostic values for common password, token,
  secret, and API-key markers before persistence/display.

---

## [1.5.4] - 2026-07-02

### Summary
Patch release for v1.5.3 follow-up hardening, aligning script execution labels
with real ZeroTouch Framework class names and reducing manual air-gapped update
packaging errors.

### Added
- Added explicit Prism Element and Prism Central script entries for operations
  whose legacy UI aliases were ambiguous, including VM create/delete/power
  operations.
- Added release consistency and script-catalogue validation coverage.
- Added an offline update package generator for producing a manifest, image
  tar, checksum file, and zip package from a reviewed container image tar.
- Added a script configuration wizard that generates starter YAML for common
  ZTF script operations from operator-friendly form inputs.

### Changed
- Updated the in-app logo and SVG favicon to adapt to dark and light modes.
- Excluded exported `.tar`, `.tar.gz`, and `.zip` artifacts from Docker build
  context.

### Fixed
- Fixed backend `/health` version reporting so the API, UI, package metadata,
  README, and changelog agree on the release version.
- Fixed stale script aliases such as `CreateVm` by using real ZTF v1.5.2 script
  class names such as `CreateVmPe` and `CreateVmsPc`.
- Rejected ambiguous legacy script aliases with operator guidance instead of
  guessing PE versus PC behavior.
- Patched the bundled ZTF v1.5.2 PC entity list helper during image build so
  `CreateVmsPc` filter-based VM lookups no longer raise `KeyError: 'filter'`.
- Fixed the `CreateVmsPc` wizard output to use the runtime's expected
  `network`, `ip_endpoint_list`, and `num_vcpus_per_socket` fields.
- Patched the bundled ZTF v1.5.2 PC VM payload helper during image build so
  `CreateVmsPc` uses the requested VM name instead of the helper template's
  default `test-payload` name.

---

## [1.5.3] - 2026-07-01

### Summary
Patch release for appliance update safety after AHV UAT upgrade validation,
ensuring future in-place upgrades create host-side state backups before restart.

### Added
- Added mandatory pre-update PostgreSQL dump creation to the appliance update
  helper.
- Added a pre-update `/var/lib/ztf-orchestrator` data directory snapshot to the
  appliance update helper.
- Added post-upgrade state validation and recovery checks to the Appliance
  Update Manager guide.

### Changed
- Updated the validated AHV appliance air-gapped upgrade documentation for the
  v1.5.3 state-preservation flow.
- Improved image upload behavior and dashboard description copy.

### Fixed
- Reduced risk of execution history, config, approval, or backup inventory loss
  during future appliance image updates by failing closed when pre-update state
  backups cannot be created.

---

## [1.5.2] - 2026-06-30

### Summary
Patch release for production hardening after UAT workflow validation, adding
mandatory approval policy controls, file-backed job persistence hardening, and
separate validation records for PostgreSQL restore, non-NKP evidence,
Foundation Central imaging, and ZTF 2.x planning.

### Added
- Added configurable mandatory approval policies for high-impact ZTF workflows.
- Added Settings > Governance controls for selecting approval-mandatory
  workflows.
- Added approval ID support to direct workflow execution.
- Added sanitized UAT evidence guidance for non-NKP workflows.
- Added a safe PostgreSQL backup/restore drill record pattern.
- Added a separate Foundation Central cluster-create and imaging validation
  path.
- Added a separate ZTF 2.x plan/apply roadmap.

### Changed
- Schedules, pipelines, and parallel runs now reject workflows marked as
  approval-mandatory until those automation surfaces have explicit approval
  binding.

### Fixed
- Hardened file-backed JSON persistence with per-file write locks and bounded
  `os.replace` retry handling for transient Windows file locks.

---

## [1.5.1] - 2026-06-25

### Summary
Patch release for the v1.5 appliance update line, adding community project
metadata and fixing bodyless artifact verification requests in the Appliance
Operations UI.

### Fixed
- Fixed Appliance artifact verification returning HTTP 415 when the UI posted
  to the verify endpoint without a JSON body.
- Hardened file-backed JSON writes to avoid partial reads while background
  workers update job state.

### Added
- Added a repository Code of Conduct.
- Added contributor guidance covering development setup, testing expectations,
  security review triggers, appliance changes, and release/version alignment.
- Added a GitHub pull request template aligned with the repository definition
  of done.

---

## [1.5.0] - 2026-06-24

### Summary
Minor release adding enterprise air-gapped update package handling for
ZTF-Orchestrator appliance updates.

### Added
- Added offline update package import for zip packages containing
  `manifest.json` and checksum-verified container image or framework archive
  artifacts.
- Extended staged update requests and the host helper to carry verified
  artifact paths, validate SHA-256 checksums, load offline container image
  tars, and apply framework archives with a host-side backup.
- Added Appliance Operations UI controls for importing offline update packages
  and viewing staged package artifacts.

### Security
- Update package extraction now rejects traversal paths, enforces configured
  upload and extraction size limits, stores artifacts in appliance data
  staging, and cleans failed imports.

---

## [1.4.1] - 2026-06-22

### Summary
Patch release that aligns the runtime, documentation, and container package
version with the post-v1.4.0 update-management and light-theme fixes already
present on `main`.

### Fixed
- Improved light theme contrast for workflow cards, category badges, muted
  helper text, form labels, secondary controls, alert panels, inline code chips,
  accent status text, and tab states across the main application pages.

### Added
- Added an Appliance Update Manager for connected GitHub release discovery,
  offline update manifest import, verification, staging, applied-state tracking,
  and host-side update request generation.
- Added a privileged appliance host helper script for applying staged
  ZTF-Orchestrator container updates with `.env` backup and optional offline
  Docker image tar loading.
- Extended the Appliance Update Manager to stage ZeroTouch Framework and NKP
  Framework git checkout updates from allowlisted repositories.

---

## [1.4.0] - 2026-06-20

### Summary
Operational appliance management release: adds an appliance operations surface
for AHV artifact retention, first-boot validation, NKP readiness review, ZTF
compatibility visibility, and optional visual smoke testing.

### Added
- Appliance artifact archive manager for standard, airgap, and minimal AHV
  QCOW2 records, including archive location, SHA-256 checksum, expiry,
  verification status, and RBAC-protected CRUD APIs.
- First-boot appliance status checks for expected source, install, Compose,
  environment, firstboot log, NKP framework, and NKP bundle paths.
- Guided NKP deployment readiness checklist view that runs the existing
  server-side profile readiness evaluation from a dedicated appliance page.
- ZTF compatibility mode endpoint and UI showing current legacy ZTF 1.x support
  and the planned separate ZTF 2.x plan/apply mode boundary.
- Optional Playwright visual smoke tests for login rendering, dashboard theme
  toggle, and Appliance Operations navigation.

---

## [1.3.1] - 2026-06-20

### Summary
Follow-up release for the v1.3 appliance line: adds dashboard theme selection
and documents how to retain generated AHV QCOW2 artifacts outside GitHub
Actions before artifact expiry.

### Added
- Added an optional System/Dark/Light dashboard theme selector with persisted
  user preference and early page bootstrap to avoid a flash of the wrong theme.
- Documented the recommended durable archive process for standard, airgap, and
  minimal AHV QCOW2 artifacts generated by GitHub Actions.

---

## [1.3.0] - 2026-06-19

### Summary
AHV appliance distribution release: the project now supports named appliance
artifact profiles, a successful AHV QCOW2 build workflow, and a documented
import/configuration runbook for connected and air-gapped use.

### Added
- AHV appliance artifact profiles for `standard`, `airgap`, and `minimal`
  builds, plus an `all` workflow option that publishes multiple QCOW2 variants
  as separate GitHub Actions artifacts.
- Successful prebuilt AHV QCOW2 appliance path with baked ZTF-Orchestrator,
  ZeroTouch Framework v1.5.2, PostgreSQL image preload, and optional NKP
  framework staging for disconnected-site preparation.
- Dedicated AHV appliance import and configuration guide covering artifact
  download, checksum verification, Prism image upload, VM sizing, administrator
  access, firstboot checks, UI login, NKP path registration, and
  troubleshooting.
- NKP Deployment Template Packs for Management Cluster, Workload Cluster, and
  Air-Gapped / Local Registry profile starts, including required fields,
  optional fields, and operator preflight checklists.
- Template-aware NKP YAML previews, persisted template metadata, and readiness
  rules for management, workload, and air-gapped deployment packs.
- NKP example discovery, schema inference from installed `configs/environments`
  examples, schema validation for generated YAML, and example-to-profile import.
- NKP deployment profile versioning with append-only revision history and
  restore-to-new-revision support.
- Execution traceability for NKP jobs, linking queue records to profile ID,
  profile revision, template, generated config, approval ID, schema status, and
  detected Nutanix task IDs where available.
- Admin delete action for terminal Jobs / Queue records, with active queued or
  running jobs protected from deletion.
- NKP v2.17 alignment matrix documenting supported areas, partial areas,
  planned gaps, and required infrastructure UAT before production claims.
- NKP CLI compatibility checker for registered binaries, including version,
  Nutanix cluster creation help, Image Builder help, and bundle push help.
- Expanded NKP deployment profiles with proxy/no-proxy, air-gapped registry
  metadata, and Nutanix Image Builder planning fields.
- Readiness checks for proxy no-proxy coverage, air-gapped registry TLS/CA
  handling, and Image Builder input completeness.
- Validation Evidence page and APIs for timestamped NKP readiness evidence,
  generated YAML snapshots, schema validation, optional CLI compatibility
  output, approval/job/task references, and downloadable ZIP bundles.
- Dashboard validation evidence signals showing total records, latest status,
  latest run, and records needing review.
- Admin-only PostgreSQL backup restore flow with typed confirmation, automatic
  pre-restore safety backup, audit logging, and restart guidance.
- Restore maintenance lock that rejects new workflow/NKP job submissions,
  prevents queued jobs from starting during restore, and refuses restore while
  jobs are already running or cancelling.
- ZeroTouch Framework major-version detection. ZTF 2.x checkouts are now
  reported as incompatible for the current legacy workflow/script launcher.

### Fixed
- Avoided release asset collisions in tag-triggered multi-profile AHV appliance
  builds by publishing profile-specific checksum files and attaching release
  assets from one post-matrix job.
- Made the AHV release publisher checkout the repository and pass an explicit
  GitHub repository to `gh release` commands.
- Replaced the custom AHV release upload shell with `softprops/action-gh-release`
  so tag builds publish downloaded QCOW2 artifacts through a maintained release
  uploader.
- Kept large QCOW2 images as GitHub Actions artifacts and published only
  checksum/manifest metadata to GitHub Releases to avoid the 2 GiB per-file
  Release asset limit.
- Added small per-profile release metadata artifacts so the release publisher
  does not need to download multi-gigabyte QCOW2 images.

### Changed
- The AHV appliance workflow now uses key-based Packer SSH, installs the QEMU
  ISO tooling required by cloud-init media generation, captures failure
  diagnostics, waits for cloud-init/apt locks, and names artifacts by appliance
  profile.
- Default ZeroTouch Framework install, Docker build, and container publishing
  paths now pin ZTF `v1.5.2` because upstream ZTF v2.0.0 replaces the legacy
  `main.py --workflow/--script` CLI with a new `ztf plan/apply` model.
- NKP CLI compatibility checks are restricted to admin/operator roles, and
  validation evidence recomputes readiness/schema/compatibility server-side
  instead of trusting client-supplied attestations.

### Documentation
- Documented the v1.3.0 AHV appliance profiles and clarified that v1.2.x remains
  the prior single-appliance workflow line.
- Refreshed NKP v2.17 alignment notes after local validation with real NKP
  v2.17.1 bundles staged under `C:\Share`.
- Refreshed the repository security assessment notes to cover PostgreSQL
  restore, NKP safe-phase execution, and current release-validation scope.
- Documented the ZeroTouch Framework v2.0.0 compatibility boundary and the
  current requirement to use ZTF 1.x for legacy workflows.

---

## [1.2.9] - 2026-06-13

### Added
- Initial safe-phase NKP Framework integration for
  `VirtuArchitect/nkp-zerotouch-framework`, including settings, status,
  install/update, and Jobs / Queue submission for non-apply phases.
- NKP Deployment Profile Builder with Prism Central, NKP binary, cluster,
  network, DNS/NTP, credential reference, and node inventory fields.
- NKP profile validation and YAML generation into the existing Config Files
  workflow for safe-phase execution.
- Operational visibility summary API and Dashboard deployment-readiness panel
  covering ZTF/NKP readiness, NKP profiles, generated configs, queue pressure,
  governance attention, schedules, storage backend, and backup posture.
- NKP deployment readiness validation with profile scoring, pass/warning/fail
  checks, subnet and duplicate-IP validation, VLAN range checks, generated YAML
  parsing, and pre-queue YAML validation for NKP safe-phase jobs.
- Approval-gated NKP execution for controlled phases (`prepare`, `generate`,
  `registry`, and `deploy`), including request metadata, linked job IDs, and
  self-approval prevention.
- Nutanix task UUID extraction from observable ZTF/NKP output, surfaced in Jobs
  / Queue job details when the underlying framework prints task IDs.
- NKP Binary Manager for registering staged NKP binary paths, uploading smaller
  binary bundles, tracking version/source/checksum/default status, and applying
  managed binary paths to deployment profiles.
- Appliance distribution kit for Linux VM/AHV deployments, including an
  appliance Compose file, first-boot scripts, systemd units, cloud-init
  examples, and a reference Packer QCOW2 template.
- GitHub workflow to publish the ZTF-Orchestrator container image to GitHub
  Container Registry.
- GitHub workflow to package appliance kit artifacts for release/tag/manual
  runs.
- Dashboard and health readiness signals for registered NKP binaries, including
  available/default binary counts alongside ZTF and NKP framework status.

### Changed
- Docker build context now excludes appliance build assets.
- Version references, package metadata, appliance examples, and validation
  documentation now reflect v1.2.9.

---

## [1.2.8] - 2026-06-09

### Summary
Execution visibility release: workflow and script jobs now expose conservative,
phase-based estimated progress in the live execution modal and Jobs / Queue.

### Added
- Estimated job progress metadata with phase, percentage, detail, and update
  timestamp.
- Live estimated progress bar in the execution modal.
- Estimated progress display on Jobs / Queue rows and expanded job details.
- Tests for queued, cancelled, completed, and output-derived progress states.

### Changed
- Job streams now emit updated job snapshots when progress changes.
- Documentation clarifies that percentages are orchestration estimates based on
  queue state, process launch, and observable ZTF output. Real Nutanix task IDs
  remain a future enhancement if the underlying workflow output exposes them.

---

## [1.2.7] - 2026-06-02

### Summary
Enterprise reliability release: PostgreSQL is now the default Docker backend,
Dashboard health exposes the active state backend, and workflow/script
executions now run through a durable background job worker.

### Added
- Default Docker PostgreSQL service with persistent `ztf-postgres` volume.
- Standalone `docker-compose.file.yml` for file-backed local testing.
- Durable execution jobs with queued/running/success/failed/cancelled states.
- Background execution workers controlled by `ZTF_EXEC_WORKERS`.
- Job APIs for submit, list, detail, stream, and cancellation.
- Job queue health in `/health`.
- `jobs.json` migration/import and retention support.

### Changed
- `/api/execute` keeps the existing streaming behavior but now streams from the
  persisted job log instead of owning the subprocess lifecycle.
- PostgreSQL-backed deployments persist users, sessions, settings, executions,
  approvals, schedules, pipelines, drift data, jobs, and audit events.
- Dashboard System Status shows the active state backend and database location.

---

## [1.2.6] - 2026-05-31

### Summary
Feature release: Scheduled Executions, Parallel Multi-Site Execution, and
Execution Approval Gates. Also adds the LCM Update workflow, nginx TLS and
systemd deployment guides, and new data-store files for each feature.

### Added

#### Scheduled Executions
- **`scheduler.py`** - APScheduler-backed cron engine (degrades gracefully to
  threading-based polling if APScheduler is not installed). Persists schedules
  to `schedules.json`; restores all enabled jobs on restart.
- **Schedules page** - create, edit, toggle, delete, and run-now named
  schedules; 5-field cron expressions with preset shortcuts; YAML config
  content stored per schedule; last-run status badge.
- **API** - `GET/POST /api/schedules`, `GET/PUT/DELETE /api/schedules/<id>`,
  `POST /api/schedules/<id>/run-now`. Viewer role can list; admin/operator
  can create and modify; only admin can delete.
- Scheduled runs are recorded in `history.json` and fire the webhook on
  completion.

#### Parallel Multi-Site Execution
- **`parallel_exec.py`** - `ThreadPoolExecutor`-based engine. Runs the same
  workflow against up to 10 sites simultaneously; per-site output buffers and
  status tracking; overall status `success` / `partial` / `failed`.
- **Parallel Execution page** - build a run with 2–10 labelled sites (each
  with its own YAML config), submit, and watch per-site progress in real time
  (3 s poll while running). Per-site terminal output expandable inline.
- **API** - `GET /api/parallel-runs`, `POST /api/parallel-runs` (rate-limited
  5/min), `GET/DELETE /api/parallel-runs/<id>`.

#### Execution Approval Gates
- **`approvals.py`** - state machine: `pending → approved / rejected / expired`.
  `threading.Event` for blocking pipeline integration. 24-hour auto-expire via
  daemon timer. Webhook notification on request creation and decision.
- **Approvals page** - operators submit approval requests with workflow, YAML
  config, and notes; admins approve or reject with an optional decision note;
  status-filter tabs (pending / approved / rejected / expired); pending-count
  badge on sidebar item.
- **API** - `GET/POST /api/approvals`, `GET /api/approvals/<id>`,
  `POST /api/approvals/<id>/approve` (admin only),
  `POST /api/approvals/<id>/reject` (admin only),
  `DELETE /api/approvals/<id>` (admin only).

#### LCM Update Workflow
- `lcm-update` added to `ALLOWED_WORKFLOWS` (Life Cycle Manager firmware and
  software update workflow).

#### Deployment Guides
- **`docs/nginx-tls.md`** - nginx reverse proxy guide: TLS 1.2+, HSTS,
  SSE-safe proxy settings, rate limiting, UFW firewall rules, BSI
  IT-Grundschutz alignment table.
- **`docs/systemd.md`** - systemd unit file with `NoNewPrivileges`,
  `PrivateTmp`, `ProtectSystem=strict`, `CapabilityBoundingSet=`, resource
  limits (`MemoryMax=512M`, `CPUQuota=80%`), journald logging, update
  procedure, BSI IT-Grundschutz alignment table.

### Changed
- `requirements.txt` - added `apscheduler==3.10.4`
- `server.py` - added `SCHEDULES_FILE`, `PARALLEL_FILE`, `APPROVALS_FILE`
  constants; engines initialised at startup via `_init_engines()`; atexit
  shutdown hook for scheduler
- `src/components/Sidebar.tsx` - added Schedules (Clock), Parallel Exec
  (Layers), and Approvals (ShieldCheck) nav items; version bumped to v1.2.6
- `src/types.ts` - added `Schedule`, `ParallelRun`, `ParallelSiteResult`,
  `ParallelSiteInput`, `ApprovalRequest`, `ApprovalStatus` interfaces

## [Unreleased]

### Added
- Drift Detection page and API for comparing saved desired configuration against
  the last successful applied config or a pasted current-state snapshot.
- Drift results are persisted in `drift.json` with matched, changed, missing,
  unexpected, and unknown baseline states.

---

## [1.2.5]  2026-05-31

### Summary
Patch release for Setup page session state and release metadata.

### Fixed
- Setup prerequisite check results now persist while navigating during the same app session.
- Successful prerequisite checks keep Step 1 marked complete when returning to Setup & Install.

---

## [1.2.4]  2026-05-21

### Summary
Feature release: Multi-script composition and Audit Log UI. Closes both
remaining explicit gaps from the architecture document.

### Added

#### Multi-Script Composition
- **Script queue** - clicking a script now toggles it in an ordered queue;
  numbered badges show queue position directly in the list
- **Reordering** - up/down arrows within the queue panel
- **Execution** - Run passes the full queue to ZTF as
  `--script A,B,C` in a single invocation; ZTF executes scripts sequentially
- **Backend** - `script` parameter now accepts a JSON array or a
  comma-separated string; every ID is validated against the allowlist
  before execution

#### Audit Log UI
- **`GET /api/audit-log`** - reads `ztf-orchestrator.log`, parses
  structured JSON lines, returns last N entries (default 200, max 1000);
  supports `?level=`, `?user=`, `?action=` query filters; admin-only
- **Audit Log page** - newest-first list with timestamp, level badge,
  message, user, IP, and status; expandable rows show all additional
  structured fields; free-text search and level filter buttons
  (ALL / INFO / WARNING / ERROR)
- Sidebar nav item (ScrollText icon) between Pipelines and Users

### Tests
- 6 new tests: multi-script array and comma-string acceptance, unknown
  script rejection, audit log RBAC (viewer and operator get 403)
- Coverage maintained at 74% (78 tests total)

---

## [1.2.3]  2026-05-21

### Summary
Feature release: Pipeline Builder. Operators can now chain workflows
sequentially with automatic pass/fail gates, enabling fully unattended
end-to-end Nutanix site deployments.

### Added

#### Pipeline Builder
- **Pipelines page** - create, edit, delete, and run named pipelines
  from the sidebar. Each pipeline is an ordered list of workflow + config
  file pairs stored in `~/.ztf-ui/pipelines.json`.
- **Builder UI** - per-step workflow selector (all 13 workflows) and
  config file picker, with up/down reordering and add/remove controls.
- **Sequential execution engine** - `POST /api/pipelines/<id>/run`
  chains ZTF subprocess invocations inside a single SSE stream. Each
  step only starts if the previous step exited with return code 0. On
  first failure, remaining steps are marked skipped and the stream closes.
- **Step progress rail** - the execution modal shows all steps with live
  status: pending → running (spinner) → success / failed / skipped.
  Terminal output is combined with step-separator headers between steps.
- **History integration** - pipeline runs recorded with `type: pipeline`,
  full `steps[]` result array, and webhook notification on completion.
- **RBAC** - admin and operator can create/edit/delete/run; viewer can
  list only.

#### API
- `GET/POST /api/pipelines` - list and create
- `GET/PUT/DELETE /api/pipelines/<id>` - read, update, delete
- `POST /api/pipelines/<id>/run` - SSE execution stream

### Changed
- Sidebar: Pipelines nav item (GitBranch icon) between Executions and Users
- Coverage: 72% → 74% (13 new tests in `tests/test_pipelines.py`)

---

## [1.2.2]  2026-05-21

### Summary
Feature and polish release. Adds execution re-run directly from history,
fixes the favicon, and corrects the sidebar version string.

### Added
- **Execution re-run** expand any row in Execution History to see a
  **Re-run** button alongside the config filename. Clicking fires the
  workflow or script immediately using the original stored YAML no
  form re-entry required. The config is saved with each execution record
  going forward; older records without stored config do not show the button.
  History reloads automatically when the re-run modal closes.

### Fixed
- **Favicon not displaying** `favicon.png` was placed in `static/` (not
  served at `/`) and `index.html` still referenced `/favicon.svg`. Moved to
  `public/` so Vite copies it into `dist/` on build; updated the `<link>`
  to `type="image/png" href="/favicon.png"`.
- **Sidebar version string** the bottom-left sidebar showed `ZTF UI v1.0.0`
  regardless of the installed version. Updated to `v1.2.2` and aligned with
  the other version strings in `server.py`, `package.json`, and `Settings.tsx`.
- **`backup_config` Windows compatibility** - `Path.rename()` raises
  `FileExistsError` on Windows when the `.bak.1` target already exists.
  Replaced with `Path.replace()`, which is atomic and overwrites on all
  platforms.

### Changed
- Execution history records now include `configContent` and `configFile`
  fields to support re-run. Existing records without these fields are
  unaffected.

---

## [1.2.1]  2026-05-21

### Summary
Bug-fix and security patch release. Resolves three functional regressions
in the 1.2.0 UI, patches seven CVEs in Python dependencies, fixes the
CI pipeline, and adds webhook notifications.

### Fixed

#### UI
- **Global Config round-trip** - opening the Global Config page no longer
  resets all fields to defaults. The fetched `global.yml` is now parsed back
  into form state: vault type, IP allocation method, credentials, CyberArk
  settings, and Infoblox settings all populate correctly on load.
- **Config backup restore unreachable** - the server-side `.bak.N` backup
  files created on every config overwrite were previously inaccessible from
  the UI. A **History** button now appears when backups exist; clicking it
  shows all versions with timestamps and sizes, each with a **Restore**
  action (the current file is backed up before restoring).
- **Dashboard no auto-refresh** - the dashboard fetched system checks and
  execution history once on mount and never updated. It now polls every
  30 seconds and includes a manual **Refresh** button with a spinner.

#### CI / Build
- `npm ci` was failing with a peer dependency conflict: `@vitejs/plugin-react@4.x`
  declares `vite@"^4–7"` as its peer but the lockfile had `vite@8`. Upgraded
  to `@vitejs/plugin-react@^6.0.2` which targets `vite@^8`.
- `tests/conftest.py` - `admin_token` fixture referenced `isolated_data_dir`
  without declaring it as a parameter, causing pytest to inject the raw fixture
  function instead of the resolved `Path`. Fixed parameter declaration; added
  `server._ensure_default_admin()` call after module reload so `users.json`
  exists before any test reads it.
- Four POST path-traversal test assertions updated to accept HTTP 405 alongside
  400/404 - Werkzeug normalises `../../etc/passwd` URLs before routing, landing
  on the GET-only SPA fallback.
- Added 11 targeted tests (backup list/restore, executions, global config,
  user role update) to restore coverage above the 70% CI gate.

### Added
- **Webhook notifications** - set a URL in **Settings → Notifications** to
  receive a `POST` on every workflow or script completion. Payload includes
  `workflow`, `status`, `returnCode`, `user`, `timestamp`, and `executionId`.
  Fired in a daemon thread using stdlib `urllib` (no new dependency); failures
  are logged and never interrupt an execution.
- **Favicon** - `static/favicon.png`: dark-navy background with a faceted
  teal prism and automation arc.

### Security
- `flask` upgraded `3.0.3 → 3.1.3` - resolves **CVE-2026-27205**.
- `flask-cors` upgraded `4.0.1 → 6.0.2` - resolves **CVE-2024-6844**,
  **CVE-2024-6866**, **CVE-2024-6839**, **PYSEC-2024-71**, **PYSEC-2024-260**.
  `PYSEC-2024-271` (CRLF log injection in debug mode, no fix available in any
  release) suppressed in `pip-audit` with documented justification; app binds
  to localhost only and debug logging is off by default.

### Changed
- `.gitignore` expanded to exclude `__pycache__/`, `*.pyc`, `.coverage`,
  `.pytest_cache/` - generated artefacts are no longer committable.
- `dist/` rebuilt against `@vitejs/plugin-react@6` and new frontend changes.

---

## [1.2.0] 2026-05-20

### Summary
Production hardening release. Replaces the shared API key with a full
username/password authentication system, adds role-based access control,
structured logging, rate limiting, execution timeout, concurrency locking,
config file versioning, a Docker deployment model, a CI pipeline, and a
pytest test suite.

### Added

#### Authentication & Authorisation
- User authentication: bcrypt-hashed passwords stored in `users.json`
- Session tokens (64-char hex, 8-hour TTL) returned on `POST /api/auth/login`
- `POST /api/auth/logout` invalidates the current session token
- `GET /api/auth/me` returns current user info
- Three roles: `admin`, `operator`, `viewer` enforced on every endpoint
- Role matrix:
  - **admin** - full access including settings, global config, and user management
  - **operator** - execute workflows, manage config files, read executions
  - **viewer** - read-only access to configs, executions, and system check
- User management endpoints (`GET/POST /api/users`, `PUT/DELETE /api/users/:username`) - admin only
- First-run default admin account created automatically; credentials printed to console

#### Reliability
- Execution timeout: configurable via `ZTF_EXEC_TIMEOUT` (default 3600s); hung ZTF processes are killed automatically
- Concurrency lock: one execution per workflow at a time; HTTP 409 returned if already running
- Config file backup: last 5 versions retained before any overwrite (`config.yml.bak.1` … `.bak.5`)
- Subprocess killed on client disconnect (`GeneratorExit` handling in SSE generator)

#### Observability
- Structured JSON logging to stderr and `$ZTF_DATA_DIR/ztf-orchestrator.log`
- Every request logged with method, path, user, and remote IP
- Execution events logged: start, complete, timeout, cancel, error
- `/health` endpoint (public, no auth) - returns `status`, `ztf_installed`, `version`; used by Docker `HEALTHCHECK` and load balancers

#### Security
- Rate limiting via Flask-Limiter: 10/min on `/api/auth/login` (brute force protection), 10/min on `/api/execute`, 2/min on `/api/install`
- `Content-Security-Policy` header added to all responses
- `Permissions-Policy` header added (`geolocation`, `microphone`, `camera` denied)
- `Referrer-Policy: strict-origin-when-cross-origin` added
- Execution history expanded to 1000 records; records now include username

#### Configuration
- All paths, ports, timeouts, and TTLs configurable via environment variables
- No hardcoded `~` home directory paths - use `ZTF_DATA_DIR` instead
- `.env.example` documents every supported environment variable

#### Deployment
- `Dockerfile` - non-root `ztf-svc` service account, `HEALTHCHECK`, all config via env
- `docker-compose.yml` - persistent named volumes, localhost-only port binding, log rotation
- `start.sh` superseded by Docker and systemd (see README)

#### Testing
- `tests/conftest.py` - isolated temp directory fixtures; no tests touch `~/.ztf-ui`
- `tests/test_auth.py` - login/logout/token lifecycle, public health endpoint
- `tests/test_validation.py` - allowlist injection, path traversal (8 variants), YAML bombs, body size, settings key filtering
- `tests/test_api.py` - RBAC enforcement per role, config CRUD, backup verification, user management, security headers

#### CI Pipeline
- `.github/workflows/ci.yml`:
  - `pip-audit` vulnerability scan against `requirements.txt`
  - `pytest` with coverage report (`--cov-fail-under=70`)
  - `npm audit --audit-level=high`
  - `tsc --noEmit` TypeScript check
  - `npm run build` frontend build verification
  - Docker image build + `/health` smoke test (on `main` only)

### Changed
- `requirements.txt` - pinned to exact versions; added `bcrypt==4.2.1` and `flask-limiter==3.8.0`
- `package.json` - bumped to `1.2.0`; removed `concurrently`, `express`, `cors` dev dependencies
- `src/store.ts` - replaced `apiKey` field with `sessionToken` + `user` object (persisted to localStorage)
- `src/utils/api.ts` - `apiFetch()` now sends `Authorization: Bearer <token>` instead of `X-API-Key`
- `src/components/Header.tsx` - shows logged-in username, role badge, and logout button
- `src/pages/Settings.tsx` - removed API key field; settings are read-only for non-admin roles
- `src/App.tsx` - added `RequireAuth` guard; unauthenticated users redirected to `/login`
- Execution history limit increased from 100 to 1000 records
- `ZTF_DATA_DIR` now used for all file I/O (was hardcoded `~/.ztf-ui`)

### Removed
- `server.js` - duplicate Express.js backend deleted; Flask (`server.py`) is the single canonical backend
- Shared API key authentication - replaced by per-user session tokens
- `apiKey` field from `Settings` type and Zustand store

---

## [1.1.0] 2026-05-20

### Summary
Security remediation release. Addressed all critical and high severity
vulnerabilities identified in the initial validation review.

### Fixed

#### Critical
- **Command injection** - all subprocess calls converted from `shell=True` + string
  concatenation to argument lists. `workflow` and `script` values validated against
  hardcoded allowlists (`ALLOWED_WORKFLOWS`, `ALLOWED_SCRIPTS`) before any subprocess
  call. Applies to both `server.py` and `server.js`.
- **Path traversal** - config file names resolved and checked to remain within the
  configured `configs` directory using `Path.resolve()` + `relative_to()` before any
  read, write, or delete operation.

#### High
- **Missing authentication** - all API endpoints protected by `X-API-Key` header
  validation using `secrets.compare_digest()` (Python) / `crypto.timingSafeEqual()`
  (Node.js). Key auto-generated as 64-char hex on first start, stored at
  `$ZTF_DATA_DIR/.api_key` (0600 permissions).
- **Unrestricted CORS** - replaced `CORS(app)` / `cors()` (wildcard) with explicit
  localhost-only origin lists.

#### Medium
- **Exception leakage** - full exception stack traces no longer sent to browser via
  SSE. Full detail logged server-side; generic message sent to client.
- **Insecure file permissions** - `~/.ztf-ui/` created with 0700; all files within
  created with 0600 on every write.
- **Sensitive execution history** - full command strings and config file paths removed
  from `history.json`.
- **YAML injection** - `yaml.safe_load()` validation applied to all user-submitted
  YAML content before acceptance.
- **Arbitrary repo clone** - `ALLOWED_REPOS` set enforces only the official ZTF
  GitHub URL during install.

#### Low
- **Request body size** - 1 MB cap enforced via `before_request` hook (Flask) and
  `express.json({ limit: '1mb' })` (Node.js).
- **Security headers** - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Cache-Control: no-store` added to all responses.
- **Server bind address** - Flask bound to `127.0.0.1` only (was `0.0.0.0`).

### Added
- `src/utils/api.ts` - `apiFetch()` wrapper injects `X-API-Key` on every request
- `apiKey` field in `Settings` type and Zustand store (stored in localStorage only,
  never sent to server as part of the settings payload)
- API Key field in Settings page with show/hide toggle
- `select` module replaced with two thread readers + `queue.Queue` for
  cross-platform subprocess output streaming (Windows compatibility)

### Changed
- `server.py` - `shell=True` removed from all subprocess calls
- `server.js` - `spawn('bash', ['-c', cmd])` replaced with `spawn(args[0], args.slice(1))`
- All frontend `fetch()` calls replaced with `apiFetch()`
- `README.md` - added Security Model section, deployment boundaries table,
  updated first-time setup instructions

---

## [1.0.0] 2026-05-16

### Summary
Initial release. Web-based graphical interface for the
[Nutanix ZeroTouch Framework](https://github.com/nutanixdev/zerotouch-framework),
replacing GitHub Actions and CLI-based configuration management with a visual
operator interface.

### Added
- React 18 + TypeScript frontend (Vite, Tailwind CSS, Zustand)
- Flask 3.0 backend (`server.py`) and Express.js backend (`server.js`)
- 13 workflow forms: Cluster Create, Imaging Only, Pod Imaging, Site Deploy,
  Configure Cluster, Deploy/Configure Prism Central, Pod Config,
  Deploy/Configure Management PC, Calm VM Workloads, Edge AI Workload, NDB Deploy
- Script library: 61 ZTF scripts across 12 categories, searchable and executable
- Live YAML preview with download for all workflow configurations
- Real-time execution output via Server-Sent Events (SSE)
- Execution history with status filtering
- Global Config page: vault (Local/CyberArk) and IPAM (Static/Infoblox) configuration
- Config Files page: browse, create, edit, delete YAML/JSON configs
- Setup page: prerequisites check and one-click ZTF installation
- Dashboard: system health, recent executions, quick-action buttons
- Settings page: ZTF path, Python executable, config directory

---

[1.8.4]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.8.3...v1.8.4
[1.8.3]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.8.2...v1.8.3
[1.8.2]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.8.1...v1.8.2
[1.8.1]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.8.0...v1.8.1
[1.8.0]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.7.12...v1.8.0
[1.7.12]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.7.11...v1.7.12
[1.2.5]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.2.4...v1.2.5
[1.2.4]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.2.3...v1.2.4
[1.2.3]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.2.2...v1.2.3
[1.2.2]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.2.1...v1.2.2
[1.2.1]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/VirtuArchitect/ZTF-Orchestrator/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.0.0
