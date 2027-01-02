# ZTF Orchestrator Documentation Collection

## Historical Build #72 operator update - 26 November 2026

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


This collection brings the maintained operator guides, task procedures, runbooks, architecture, governance and API references into one PDF library. The collection retains per-document source and review dates. Affected appliance and operator guides were refreshed on 26 November 2026 against source `f9eee7e`; unchanged documents retain their earlier review evidence. v1.8.5 is now stable with [documented acceptance exceptions](current-status.md). The November editions retain their RC provenance. Match each document to the exact installed build.

Use Getting started to choose an outcome, then choose the relevant task or operational runbook. Technical and Native Foundation references describe their stated interfaces and review boundaries. A planning review is not hardware execution or production acceptance. Native Foundation Deploy is distinct from the retired Native pipeline executor option. NKP and ZTF 2.x console setup and execution are retired.

The collection preserves the ZTF cover and document format, source identifiers, original review boundaries, and labelled simulated figures. Earlier manuals and retired integration references remain in the historical filter. An older edition is not silently presented as current. Private configuration packs, dated lab results and superseded publication evidence are excluded from current guidance. The source register records their disposition.

## Reading and download choices

The [Connectivity Calculator guide](firewall-planner.md) adds the 30 November
2026 operator walkthrough for a saved site profile, Foundation Central, ZTF,
Prism Central, a Windows jump server and LCM Darksite. It explains required inputs,
genuine documentation gaps, TCP/IPv4 ping reply confirmation and matrix/source/gap
exports. The new source guide and PDF are separate from frozen historical manuals.

Browse the [documentation website](https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/) to search by title, task, topic or API name. Open a PDF in the embedded reader or use its Open PDF and Download PDF links. Use the PDF viewer's Find command for text inside the selected document. The separate [video tutorial collection](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/) remains available.

## Current source documents

### Architecture

- [Data Flow](architecture/DATA-FLOW.md)
- [Deployment Boundaries](architecture/DEPLOYMENT-BOUNDARIES.md)
- [Native Foundation Engine Architecture](architecture/native-foundation-engine.md)
- [Security Boundary](architecture/SECURITY-BOUNDARY.md)

### Cluster operations

- [AHV Uplink Migration](ahv-uplink-migration.md)
- [Change Virtual Switch MTU](change-virtual-switch-mtu.md)
- [Cluster Storage Standard](cluster-storage-standard.md)
- [Cluster-focused operations](cluster-operations.md)
- [Create Virtual Switch](create-virtual-switch.md)
- [Enable Data-at-Rest Encryption (DARE)](dare-workflow.md)
- [Initial Cluster Configuration](cluster-initial-configuration.md)
- [PE Post-Configuration Verification](pe-post-configuration-verification.md)
- [Post-deployment checks](post-deployment-checks.md)

### Dedicated operations

- [AHV Uplink Migration Quick Guide](quick-guides/operations/ahv-uplink-migration.md)
- [Change Virtual Switch MTU Quick Guide](quick-guides/operations/change-virtual-switch-mtu.md)
- [Create Virtual Switch Quick Guide](quick-guides/operations/create-virtual-switch.md)
- [Enable Data at Rest Encryption Quick Guide](quick-guides/operations/dare.md)
- [Guided Appliance Update Quick Guide](quick-guides/operations/guided-appliance-update.md)
- [Post Deployment Checks and Sequence Quick Guide](quick-guides/operations/post-deployment.md)
- [Recover Infrastructure and Resume Recovery Quick Guide](quick-guides/operations/recover-infrastructure.md)
- [Run a Reviewed Pipeline Quick Guide](quick-guides/operations/pipelines.md)
- [Upgrade Risk Advisor Quick Guide](quick-guides/operations/upgrade-advisor.md)

### Development and support

- [Contributing to ZTF-Orchestrator](../CONTRIBUTING.md)
- [Release Checklist](../RELEASE.md)
- [Security Policy](../SECURITY.md)
- [TESTING_GUIDE.md](../TESTING_GUIDE.md)
- [ZTF-Orchestrator Appliance Update Console Recovery](../appliance-update-console-recovery.md)

### Getting started

- [Current documentation and appliance build](current-status.md)
- [Start Here and cluster deployment guidance](start-here.md)
- [Streamlined operations console](streamlined-console.md)
- [Using the quick guides](quick-guides/using-the-guides.md)
- [ZTF-Orchestrator Admin Guide](admin-guide.md)
- [ZTF-Orchestrator User Guide](user-guide.md)

### Installation and updates

- [AHV HCI cluster deployment process](cluster-deployment-process.md)
- [Appliance Update Manager](appliance-update-manager.md)
- [Docker build identity](docker-build-identity.md)
- [Guided appliance updates](guided-appliance-updates.md)
- [systemd Service Unit](systemd.md)
- [ZTF-Orchestrator Installation Guide](installation-guide.md)

### Native Foundation reference

- [Dell XC770 AHV HCI Deployment Requirements](foundation-engine/dell-xc770-hci-deployment-requirements.md)
- [Native Foundation Adapter Activation Review](foundation-engine/adapter-activation-review.md)
- [Native Foundation Adapter Allow-List Review](foundation-engine/adapter-allow-list-review.md)
- [Native Foundation Adapter Command Invocation Review](foundation-engine/adapter-command-invocation-review.md)
- [Native Foundation Adapter Contracts](foundation-engine/adapter-contracts.md)
- [Native Foundation Adapter Credential Handoff Review](foundation-engine/adapter-credential-handoff-review.md)
- [Native Foundation Adapter Enablement Review](foundation-engine/adapter-enablement-review.md)
- [Native Foundation Adapter Execution Preflight Review](foundation-engine/adapter-execution-preflight-review.md)
- [Native Foundation Adapter Load Plan Review](foundation-engine/adapter-load-plan-review.md)
- [Native Foundation Adapter Output Evidence Review](foundation-engine/adapter-output-evidence-review.md)
- [Native Foundation Adapter Package Provenance Review](foundation-engine/adapter-package-provenance-review.md)
- [Native Foundation Adapter Promotion Review](foundation-engine/adapter-promotion-review.md)
- [Native Foundation Adapter Readiness](foundation-engine/adapter-readiness.md)
- [Native Foundation Adapter Runtime Admission Review](foundation-engine/adapter-runtime-admission-review.md)
- [Native Foundation Adapter Runtime Isolation Review](foundation-engine/adapter-runtime-isolation-review.md)
- [Native Foundation Adapter SBOM Review](foundation-engine/adapter-sbom-review.md)
- [Native Foundation Adapter Target Connectivity Review](foundation-engine/adapter-target-connectivity-review.md)
- [Native Foundation Adapter UAT Rehearsal](foundation-engine/adapter-uat-rehearsal.md)
- [Native Foundation Approval Binding Review](foundation-engine/approval-binding-review.md)
- [Native Foundation Backup/Restore Review](foundation-engine/backup-restore-review.md)
- [Native Foundation Cluster Formation Plan](foundation-engine/cluster-formation-plan.md)
- [Native Foundation Controlled UAT Completion Review](foundation-engine/controlled-uat-completion-review.md)
- [Native Foundation Controlled UAT Entry Issuance Review](foundation-engine/controlled-uat-entry-issuance-review.md)
- [Native Foundation Controlled UAT Entry Persistence Admission Review](foundation-engine/controlled-uat-entry-persistence-admission-review.md)
- [Native Foundation Controlled UAT Entry Review](foundation-engine/controlled-uat-entry-review.md)
- [Native Foundation Controlled UAT Execution Authorization Review](foundation-engine/controlled-uat-execution-authorization-review.md)
- [Native Foundation Controlled UAT Hardware Reservation Review](foundation-engine/controlled-uat-hardware-reservation-review.md)
- [Native Foundation Controlled UAT Lane Persistence Admission Review](foundation-engine/controlled-uat-lane-persistence-admission-review.md)
- [Native Foundation Controlled UAT Lane Selection Review](foundation-engine/controlled-uat-lane-selection-review.md)
- [Native Foundation Controlled UAT Operations Review](foundation-engine/controlled-uat-operations-review.md)
- [Native Foundation Controlled UAT Reservation Persistence Admission Review](foundation-engine/controlled-uat-reservation-persistence-admission-review.md)
- [Native Foundation Controlled UAT Runbook Review](foundation-engine/controlled-uat-runbook-review.md)
- [Native Foundation Controlled UAT Runner Admission Review](foundation-engine/controlled-uat-runner-admission-review.md)
- [Native Foundation Controlled UAT Runner Persistence Admission Review](foundation-engine/controlled-uat-runner-persistence-admission-review.md)
- [Native Foundation Controlled UAT Scope Review](foundation-engine/controlled-uat-scope-review.md)
- [Native Foundation Controlled UAT Security Review](foundation-engine/controlled-uat-security-review.md)
- [Native Foundation Controlled UAT Signoff Review](foundation-engine/controlled-uat-signoff-review.md)
- [Native Foundation Controlled UAT Start Persistence Admission Review](foundation-engine/controlled-uat-start-persistence-admission-review.md)
- [Native Foundation Controlled UAT Start Readiness Review](foundation-engine/controlled-uat-start-readiness-review.md)
- [Native Foundation Deployment Policy](foundation-engine/deployment-policy.md)
- [Native Foundation Deployment Scheduler Review](foundation-engine/deployment-scheduler-review.md)
- [Native Foundation Deployment Type Support Review](foundation-engine/deployment-type-support-review.md)
- [Native Foundation Deployment Wave Authorization Review](foundation-engine/deployment-wave-authorization-review.md)
- [Native Foundation Deployment Wave Gates](foundation-engine/deployment-wave-gates.md)
- [Native Foundation Deployment Wave Rehearsal](foundation-engine/deployment-wave-rehearsal.md)
- [Native Foundation Deployment Window Reservation Review](foundation-engine/deployment-window-reservation-review.md)
- [Native Foundation Discovery Contract](foundation-engine/discovery-contract.md)
- [Native Foundation Discovery Preview](foundation-engine/discovery-preview.md)
- [Native Foundation Discovery Reconciliation](foundation-engine/discovery-reconciliation.md)
- [Native Foundation Dry-Run Ledger](foundation-engine/dry-run-ledger.md)
- [Native Foundation Evidence Pack Approval Review](foundation-engine/evidence-pack-approval-review.md)
- [Native Foundation Evidence Packs](foundation-engine/evidence-packs.md)
- [Native Foundation Execution Adapter Contract](foundation-engine/execution-adapter-contract.md)
- [Native Foundation Execution Admission Review](foundation-engine/execution-admission-review.md)
- [Native Foundation Execution Audit Plan](foundation-engine/execution-audit-plan.md)
- [Native Foundation Execution Graph](foundation-engine/execution-graph.md)
- [Native Foundation Execution Lock Plan](foundation-engine/execution-lock-plan.md)
- [Native Foundation Execution Permit Review](foundation-engine/execution-permit-review.md)
- [Native Foundation Execution Readiness](foundation-engine/execution-readiness.md)
- [Native Foundation Execution Request Review](foundation-engine/execution-request-review.md)
- [Native Foundation Execution Retention Plan](foundation-engine/execution-retention-plan.md)
- [Native Foundation Execution Submission Review](foundation-engine/execution-submission-review.md)
- [Native Foundation Image Sources](foundation-engine/image-sources.md)
- [Native Foundation Intent Schema](foundation-engine/intent-schema.md)
- [Native Foundation Job State Plan](foundation-engine/job-state-plan.md)
- [Native Foundation Mutating Adapter Binding Review](foundation-engine/mutating-adapter-binding-review.md)
- [Native Foundation Mutating Enablement Review](foundation-engine/mutating-enablement-review.md)
- [Native Foundation Network Manifest](foundation-engine/network-manifest.md)
- [Native Foundation Node Imaging Plan](foundation-engine/node-imaging-plan.md)
- [Native Foundation Phase Advancement Review](foundation-engine/phase-advancement-review.md)
- [Native Foundation Phase Catalog](foundation-engine/phase-catalog.md)
- [Native Foundation Plan And Approval Binding](foundation-engine/plan-approval-binding.md)
- [Native Foundation Post-Create Validation Plan](foundation-engine/post-create-validation-plan.md)
- [Native Foundation Provider Adapters](foundation-engine/provider-adapters.md)
- [Native Foundation Provider Operation Admission Review](foundation-engine/provider-operation-admission-review.md)
- [Native Foundation Provider Operation Catalog](foundation-engine/provider-operation-catalog.md)
- [Native Foundation Provider Operation Queue Admission Review](foundation-engine/provider-operation-queue-admission-review.md)
- [Native Foundation Provider Operation Queue Plan](foundation-engine/provider-operation-queue-plan.md)
- [Native Foundation Provider Preflight](foundation-engine/provider-preflight.md)
- [Native Foundation Provider/Topology Matrix](foundation-engine/provider-topology-matrix.md)
- [Native Foundation Queue Persistence Review](foundation-engine/queue-persistence-review.md)
- [Native Foundation Recovery Plan](foundation-engine/recovery-plan.md)
- [Native Foundation Restart/Resume Review](foundation-engine/restart-resume-review.md)
- [Native Foundation Resume Checkpoint](foundation-engine/resume-checkpoint.md)
- [Native Foundation Retained Evidence Export Review](foundation-engine/retained-evidence-export-review.md)
- [Native Foundation Review Job](foundation-engine/review-job.md)
- [Native Foundation Review Packet](foundation-engine/review-packet.md)
- [Native Foundation Runner Readiness](foundation-engine/execution-runner-readiness.md)
- [Native Foundation Secret Audit Persistence Review](foundation-engine/secret-audit-persistence-review.md)
- [Native Foundation Secret Lease Execution Review](foundation-engine/secret-lease-execution-review.md)
- [Native Foundation Secret References](foundation-engine/secret-references.md)
- [Native Foundation Secret Resolution Plan](foundation-engine/secret-resolution-plan.md)
- [Native Foundation Secret Store Binding Review](foundation-engine/secret-store-binding-review.md)
- [Native Foundation Secret Store Provider Contract Review](foundation-engine/secret-store-provider-contract-review.md)
- [Native Foundation Support Matrix](foundation-engine/support-matrix.md)
- [Native Foundation Topology Rules](foundation-engine/topology-rules.md)
- [Native Foundation UAT Checklist](foundation-engine/uat-checklist.md)
- [Native Foundation UAT Evidence Acceptance Review](foundation-engine/uat-evidence-acceptance-review.md)

### Operational runbooks

- [RB-001 - Start, Stop, Restart](runbooks/RB-001-start-stop-restart.md)
- [RB-002 - Backup and Restore](runbooks/RB-002-backup-restore.md)
- [RB-003 - Upgrade and Rollback](runbooks/RB-003-upgrade-rollback.md)
- [RB-004 - ZTF Workflow Execution](runbooks/RB-004-ztf-workflow-execution.md)
- [RB-005 - Failed Job Recovery](runbooks/RB-005-failed-job-recovery.md)
- [RB-006 - Emergency Stop](runbooks/RB-006-emergency-stop.md)
- [RB-007 - Air-Gapped Update](runbooks/RB-007-airgapped-update.md)
- [RB-009 - User and RBAC Management](runbooks/RB-009-user-rbac-management.md)
- [RB-010 - Database Recovery](runbooks/RB-010-database-recovery.md)
- [RB-011 - Security Incident](runbooks/RB-011-security-incident.md)
- [RB-012 - Decommission](runbooks/RB-012-decommission.md)
- [RB-013: Test FCA Port 8000 From a CVM](runbooks/RB-013-test-fca-port-from-cvm.md)

### Recovery and data

- [Disaster Recovery: datacenters and cluster rebuilds](disaster-recovery.md)
- [Illustrated Disaster Recovery setup](disaster-recovery-setup.md)
- [Infrastructure Recovery Preparation and Rebuild](infrastructure-recovery.md)
- [PostgreSQL Backend](postgresql-backend.md)
- [PostgreSQL Backup and Restore Drill](postgresql-backup-restore-drill.md)
- [Recovery profile management](recovery-profile-management.md)
- [Recovery Rehearsal Checklist](recovery-rehearsal-checklist.md)

### Script quick guides

- [Accept EULA (PC) Quick Guide](quick-guides/scripts/AcceptEulaPc.md)
- [Accept EULA (PE) Quick Guide](quick-guides/scripts/AcceptEulaPe.md)
- [Add AD Server (PC) Quick Guide](quick-guides/scripts/AddAdServerPc.md)
- [Add AD Server (PE) Quick Guide](quick-guides/scripts/AddAdServerPe.md)
- [Add Directory Services (PC) Quick Guide](quick-guides/scripts/AddDirectoryServices.md)
- [Add DNS Servers (PC) Quick Guide](quick-guides/scripts/AddNameServersPc.md)
- [Add DNS Servers (PE) Quick Guide](quick-guides/scripts/AddNameServersPe.md)
- [Add Local Users (PC) Quick Guide](quick-guides/scripts/AddLocalUsers.md)
- [Add NTP Servers (PC) Quick Guide](quick-guides/scripts/AddNtpServersPc.md)
- [Add NTP Servers (PE) Quick Guide](quick-guides/scripts/AddNtpServersPe.md)
- [Add Roles (PC) Quick Guide](quick-guides/scripts/AddRoles.md)
- [Add User Groups (PC) Quick Guide](quick-guides/scripts/AddUserGroups.md)
- [Change Default Admin Password (PE) Quick Guide](quick-guides/scripts/ChangeDefaultAdminPasswordPe.md)
- [Configure NDB Quick Guide](quick-guides/scripts/NdbConfig.md)
- [Connect Availability Zone (PC) Quick Guide](quick-guides/scripts/ConnectToAz.md)
- [Create Address Groups (PC) Quick Guide](quick-guides/scripts/CreateAddressGroups.md)
- [Create Bucket (PC) Quick Guide](quick-guides/scripts/CreateBucket.md)
- [Create Category (PC) Quick Guide](quick-guides/scripts/CreateCategoryPc.md)
- [Create Local Users (PE) Quick Guide](quick-guides/scripts/CreateLocalUsersPe.md)
- [Create NKE Cluster (PC) Quick Guide](quick-guides/scripts/CreateKarbonClusterPc.md)
- [Create Object Store (PC) Quick Guide](quick-guides/scripts/CreateObjectStore.md)
- [Create Protection Policy (PC) Quick Guide](quick-guides/scripts/CreateProtectionPolicy.md)
- [Create Recovery Plan (PC) Quick Guide](quick-guides/scripts/CreateRecoveryPlan.md)
- [Create Role Mapping (PC) Quick Guide](quick-guides/scripts/CreateRoleMappingPc.md)
- [Create Role Mapping (PE) Quick Guide](quick-guides/scripts/CreateRoleMappingPe.md)
- [Create SAML IDP (PC) Quick Guide](quick-guides/scripts/CreateIdp.md)
- [Create Security Policy (PC) Quick Guide](quick-guides/scripts/CreateNetworkSecurityPolicy.md)
- [Create Service Groups (PC) Quick Guide](quick-guides/scripts/CreateServiceGroups.md)
- [Create Storage Container (PE) Quick Guide](quick-guides/scripts/CreateContainerPe.md)
- [Create Subnet (PE) Quick Guide](quick-guides/scripts/CreateSubnetPe.md)
- [Create Subnets (PC) Quick Guide](quick-guides/scripts/CreateSubnetsPc.md)
- [Create VM (PE) Quick Guide](quick-guides/scripts/CreateVmPe.md)
- [Create VMs (PC) Quick Guide](quick-guides/scripts/CreateVmsPc.md)
- [Create VPC (PC) Quick Guide](quick-guides/scripts/CreateVPC.md)
- [Delete Address Groups (PC) Quick Guide](quick-guides/scripts/DeleteAddressGroups.md)
- [Delete Category (PC) Quick Guide](quick-guides/scripts/DeleteCategoryPc.md)
- [Delete Image (PC) Quick Guide](quick-guides/scripts/PcImageDelete.md)
- [Delete Object Store (PC) Quick Guide](quick-guides/scripts/DeleteObjectStore.md)
- [Delete OVA (PC) Quick Guide](quick-guides/scripts/PcOVADelete.md)
- [Delete Protection Policy (PC) Quick Guide](quick-guides/scripts/DeleteProtectionPolicy.md)
- [Delete Recovery Plan (PC) Quick Guide](quick-guides/scripts/DeleteRecoveryPlan.md)
- [Delete Security Policy (PC) Quick Guide](quick-guides/scripts/DeleteNetworkSecurityPolicy.md)
- [Delete Service Groups (PC) Quick Guide](quick-guides/scripts/DeleteServiceGroups.md)
- [Delete Storage Container (PE) Quick Guide](quick-guides/scripts/DeleteContainerPe.md)
- [Delete Subnets (PC) Quick Guide](quick-guides/scripts/DeleteSubnetsPc.md)
- [Delete Subnets (PE) Quick Guide](quick-guides/scripts/DeleteSubnetsPe.md)
- [Delete VM (PC) Quick Guide](quick-guides/scripts/DeleteVmPc.md)
- [Delete VM (PE) Quick Guide](quick-guides/scripts/DeleteVmPe.md)
- [Delete VPC (PC) Quick Guide](quick-guides/scripts/DeleteVPC.md)
- [Deploy Prism Central Quick Guide](quick-guides/scripts/DeployPC.md)
- [Disable Microsegmentation (PC) Quick Guide](quick-guides/scripts/DisableMicrosegmentation.md)
- [Disable Network Controller (PC) Quick Guide](quick-guides/scripts/DisableNetworkController.md)
- [Disconnect Availability Zone (PC) Quick Guide](quick-guides/scripts/DisconnectAz.md)
- [Enable DR (PC) Quick Guide](quick-guides/scripts/EnableDR.md)
- [Enable Foundation Central (PC) Quick Guide](quick-guides/scripts/EnableFC.md)
- [Enable Marketplace (PC) Quick Guide](quick-guides/scripts/EnableMarketplace.md)
- [Enable Microsegmentation (PC) Quick Guide](quick-guides/scripts/EnableMicrosegmentation.md)
- [Enable Network Controller (PC) Quick Guide](quick-guides/scripts/EnableNetworkController.md)
- [Enable NKE (PC) Quick Guide](quick-guides/scripts/EnableNke.md)
- [Enable Objects (PC) Quick Guide](quick-guides/scripts/EnableObjects.md)
- [Generate FC API Key Quick Guide](quick-guides/scripts/GenerateFcApiKey.md)
- [Import Users (PC) Quick Guide](quick-guides/scripts/ImportUsers.md)
- [Power On VM (PC) Quick Guide](quick-guides/scripts/PowerOnVmPc.md)
- [Power Transition VM (PE) Quick Guide](quick-guides/scripts/PowerTransitionVmPe.md)
- [Register NDB Cluster Quick Guide](quick-guides/scripts/RegisterInitClusterNdb.md)
- [Register PE to PC Quick Guide](quick-guides/scripts/RegisterToPc.md)
- [Set HA Reservation (PE) Quick Guide](quick-guides/scripts/HaReservation.md)
- [Set Prism Login Title (PE) Quick Guide](quick-guides/scripts/SetPrismLoginTitlePe.md)
- [Set Rebuild Capacity (PE) Quick Guide](quick-guides/scripts/RebuildCapacityReservation.md)
- [Share Bucket (PC) Quick Guide](quick-guides/scripts/ShareBucket.md)
- [Unregister PE from PC Quick Guide](quick-guides/scripts/UnregisterPeFromPc.md)
- [Update CVM Foundation Quick Guide](quick-guides/scripts/UpdateCvmFoundation.md)
- [Update DSIP (PE) Quick Guide](quick-guides/scripts/UpdateDsip.md)
- [Update Pulse (PC) Quick Guide](quick-guides/scripts/UpdatePulsePc.md)
- [Update Pulse (PE) Quick Guide](quick-guides/scripts/UpdatePulsePe.md)
- [Update VPC (PC) Quick Guide](quick-guides/scripts/UpdateVPC.md)
- [Upload Image (PC) Quick Guide](quick-guides/scripts/PcImageUpload.md)
- [Upload Image (PE) Quick Guide](quick-guides/scripts/UploadImagePe.md)
- [Upload OVA (PC) Quick Guide](quick-guides/scripts/PcOVAUpload.md)

### Security and access

- [Create Local Users (PE)](pe-local-users.md)
- [Credential groups by datacenter and cluster](credential-groups.md)
- [CVM and Dell iDRAC password rotation](credential-rotation.md)
- [Initial Host & CVM Password Setup](initial-host-cvm-password-setup.md)
- [nginx Reverse Proxy with TLS](nginx-tls.md)
- [PE TLS options for deployment and recovery](pe-tls-options.md)
- [Persistent PE Certificate Trust in Docker](pe-certificate-trust.md)
- [Prism Element Admin Password Change](pe-admin-password-change.md)
- [Session management](session-management.md)
- [Set Prism Login Title (PE)](pe-login-title.md)
- [Upgrade Advisor: temporary TLS exceptions](upgrade-advisor-tls.md)

### Technical reference

- [Config files by datacenter and cluster](config-file-groups.md)
- [Console integration retirement](console-retirement.md)
- [Create Virtual Switch security review](audits/create-virtual-switch-security-review.md)
- [DEV_LAB Disposable Container Validation Runbook](dev-lab-disposable-container-runbook.md)
- [Live Prism Element drift monitoring](live-pe-drift-monitoring.md)
- [Native Foundation Engine Roadmap](foundation-engine-roadmap.md)
- [Nutanix Upgrade Risk Advisor](nutanix-upgrade-risk-advisor.md)
- [PE health reporting: evidence age and collection outcomes](pe-health-reporting.md)
- [PE TLS options security review](audits/pe-tls-options-security-review.md)
- [Prism Central Simulator](prism-central-simulator.md)
- [Unregister PE from PC](unregister-pe-from-pc.md)

### Testing and governance

- [Disaster Recovery of ZTF-Orchestrator](governance/DISASTER-RECOVERY.md)
- [Evidence Mapping](governance/EVIDENCE-MAPPING.md)
- [Foundation Central Validation Path](foundation-central-validation.md)
- [Limitations](governance/LIMITATIONS.md)
- [Operator Controlled UAT Readiness](operator-controlled-uat-readiness.md)
- [PE-direct configuration validation](testing/pe-direct-configuration.md)
- [Production Readiness Boundary](production-readiness-boundary.md)
- [Production Readiness Boundary](governance/PRODUCTION-READINESS-BOUNDARY.md)
- [Regression Guards](testing/REGRESSION-GUARDS.md)
- [Sanitized UAT Evidence Record Pattern](sanitized-uat-evidence-record.md)
- [Script Wizard Validation Test Plan](script-wizard-validation-test-plan.md)
- [Supportability](governance/SUPPORTABILITY.md)
- [Testing Matrix](testing/TESTING-MATRIX.md)
- [UAT Cases](uat/UAT-CASES.md)
- [UAT Evidence](uat/UAT-EVIDENCE.md)
- [UAT Evidence Checklist](uat-evidence-checklist.md)
- [UAT Plan](uat/UAT-PLAN.md)
- [Validation Status](validation-status.md)

### Workflow quick guides

- [AHV Security Hardening Quick Guide](quick-guides/workflows/pe-security-hardening.md)
- [Calm VM Workloads Quick Guide](quick-guides/workflows/calm-vm-workloads.md)
- [Cluster Create (Foundation VM) Quick Guide](quick-guides/workflows/cluster-create-foundation-vm.md)
- [Cluster Create (Standalone FCA) Quick Guide](quick-guides/workflows/cluster-create-standalone-fca.md)
- [Cluster Create Quick Guide](quick-guides/workflows/cluster-create.md)
- [Cluster Storage Standard Quick Guide](quick-guides/workflows/cluster-storage-standard.md)
- [Configure Cluster Quick Guide](quick-guides/workflows/config-cluster.md)
- [Configure Management PC Quick Guide](quick-guides/workflows/config-management-pc.md)
- [Configure Prism Central Quick Guide](quick-guides/workflows/config-pc.md)
- [CVM & iDRAC Password Rotation Quick Guide](quick-guides/workflows/cvm-idrac-password-rotation.md)
- [Deploy Management PC Quick Guide](quick-guides/workflows/deploy-management-pc.md)
- [Deploy Prism Central Quick Guide](quick-guides/workflows/deploy-pc.md)
- [Edge AI Workload Quick Guide](quick-guides/workflows/calm-edgeai-vm-workload.md)
- [Hardware OOB Baseline Quick Guide](quick-guides/workflows/hardware-out-of-band-baseline.md)
- [Imaging Only (Standalone FCA) Quick Guide](quick-guides/workflows/imaging-only-standalone-fca.md)
- [Imaging Only Quick Guide](quick-guides/workflows/imaging-only.md)
- [Initial Host & CVM Password Setup Quick Guide](quick-guides/workflows/initial-host-cvm-password-setup.md)
- [LCM Update Quick Guide](quick-guides/workflows/lcm-update.md)
- [Native Foundation Deploy Quick Guide](quick-guides/workflows/native-foundation-deploy.md)
- [NDB Deploy Quick Guide](quick-guides/workflows/ndb.md)
- [PE Certificate Baseline Quick Guide](quick-guides/workflows/pe-certificate-baseline.md)
- [PE Monitoring Baseline Quick Guide](quick-guides/workflows/pe-monitoring-baseline.md)
- [PE Network Baseline Quick Guide](quick-guides/workflows/pe-network-baseline.md)
- [Pod Config Quick Guide](quick-guides/workflows/pod-config.md)
- [Pod Imaging (Standalone FCA) Quick Guide](quick-guides/workflows/imaging-standalone-fca.md)
- [Pod Imaging Quick Guide](quick-guides/workflows/imaging.md)
- [Post-Foundation Baseline Quick Guide](quick-guides/workflows/post-foundation-baseline.md)
- [Site Deploy (Standalone FCA) Quick Guide](quick-guides/workflows/site-deploy-standalone-fca.md)
- [Site Deploy Quick Guide](quick-guides/workflows/site-deploy.md)
- [Unregister PE from PC Quick Guide](quick-guides/workflows/unregister-pe-from-pc.md)


## Complete task collection and provided guides

- [Complete current workflow and script collection](https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/?doc=current-workflow-script-collection) has all 118 current tasks in one PDF with linked contents and bookmarks.
- [Initial host and CVM password illustrated guide](https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/?doc=initial-password-illustrated-guide) preserves the provided 13-step edition and its stated screenshot provenance.
- [Production Ubuntu VM disk expansion](https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/?doc=production-disk-expansion) preserves the provided Word body layout with the standard ZTF cover.
- [Remote AHV deployment design](https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/?doc=remote-ahv-deployment-design) describes central orchestration and site-local Foundation VM imaging, with current implementation and qualification boundaries.
- [Remote AHV pilot test plan](https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/?doc=remote-ahv-pilot-test-plan) is a source-aligned pilot template, not a completed validation record.

Address examples in current and historical downloads were anonymised on 22 November 2026. Original covers, layout, edition labels and John Goulden attribution remain; publication manifests retain the original hashes.

Superseded local variants, private configuration packs and dated lab evidence are not presented as current public operating instructions. Source provenance and dispositions are recorded in the collection register.

## Collection maintenance and simulator references

- [PDF collection maintenance](pages/documentation-library.md) explains source review, regeneration and publication checks.
- [Quick Guide validation](quick-guides/VALIDATION.md) describes current capture, source, coverage and artifact verification.
- [Prism Central simulator](demo/PRISM-CENTRAL-SIMULATOR.md) describes the separate simulated demo environment.

Packaged Docker/appliance builds enable independently reviewed application for uplink migration, empty virtual switch creation, DARE and VS0 MTU by default. Explicit false overrides retain planning mode. Direct source execution retains explicit enablement. Startup or update submits no cluster operation. See [workflow execution settings](workflow-execution-settings.md). The retained simulated screenshots show a planning-mode authoring fixture, not the capability of the installed appliance. Initial host/CVM password writes and Native Foundation adapters keep their separate gates.
