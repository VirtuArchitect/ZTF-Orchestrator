# Production Readiness Boundary

Current appliance downloads: [Stable Standard, Airgap and Minimal](appliance-stable.md),
built 8 December 2026 at source `3f28071`. Earlier [Build #72 disks](appliance-build-72.md) retain source `f9eee7e`. Historical package reference:
`a3c9c79` / `v1.8.5-rc1-636f191` (not the current QCOW2 build). See [current build and documentation status](current-status.md).

Current release marker: `v1.8.5` stable. Site UAT and the working-day soak remain documented release exceptions; procedure-specific acceptance and support boundaries still apply. See [current release status](current-status.md).

Operators report successful production AHV cluster deployments with pipeline
post-configuration. This document distinguishes that operational use from broad
product certification: hardware/API compatibility and each enabled capability
still require environment-specific evidence and operational acceptance.

## Valid Claims

It is reasonable to say:

- ZTF-Orchestrator is an internal operations console for guided ZeroTouch
  Framework 1.x workflows and safe NKP deployment preparation.
- The application provides RBAC, approvals, durable jobs, schedules, audit
  history, drift checks, validation evidence, YAML Studio, and appliance update
  surfaces.
- YAML Studio is non-mutating.
- ZTF 1.x workflow/script actions use the legacy CLI; Foundation VM and selected
  PE extensions use explicit Orchestrator integrations. ZTF 2.x and NKP retain
  their separate documented execution and preview boundaries.
- Operator controlled/UAT-ready use requires runbooks, backups, approvals,
  validation, evidence capture, and recovery paths.

## Claims That Require More Evidence

The CVM & Dell iDRAC password rotation workflow has local mocked transport and
browser coverage. Live password mutation, CVM synchronization, and iDRAC firmware
compatibility require environment-specific validation. Nutanix host IPMI metadata
synchronization remains manual; see the [rotation guide](credential-rotation.md).

Do not claim broadly production-validated status until evidence exists for the
specific deployment, target environment, and workflows. The following require
environment-specific proof:

- Foundation Central create/imaging production execution.
- Prism Central or Prism Element mutations beyond already evidenced lab paths.
- Full NKP deployment lifecycle execution.
- Disaster recovery under real operational recovery objectives.
- Security assurance beyond repository review and configured deployment
  hardening.
- External exposure, multi-team tenancy, or enterprise identity integration.

## Evidence Categories

| Category | Meaning | Production Claim Allowed |
|---|---|---|
| Local unit/integration test | Code behavior in local test harness | No |
| Frontend/build check | UI/build integrity | No |
| Simulator proof | API-shaped local simulation | No |
| DEV_LAB proof | Lab target validation | Lab-scoped only |
| Controlled UAT | Approved scenario in representative environment | Scenario-scoped only |
| Production validation | Approved production-like run with target evidence | Scope-specific |

## Unsupported or Out-of-Scope Areas

- Internet exposure without reverse proxy, TLS, and environment hardening.
- Uncontrolled destructive NKP actions.
- Ungoverned ZTF 2.x `apply`/`destroy` execution or use of ZTF 2.x through the
  legacy workflow/script launcher.
- Direct infrastructure mutation from YAML Studio.
- Claims that this project is supported by Nutanix.

## Required Before Stronger Production Positioning

- Complete P1 runbooks in `docs/runbooks/`.
- Controlled UAT evidence packages for intended workflows.
- Backup and restore drill for the deployment mode.
- Failed-job recovery evidence.
- Emergency stop exercise.
- Security review for the deployed environment.
- Clear owner for operating, approving, and recovering the platform.

## Review Cadence

Review this boundary before every release, after major workflow additions, and
after any incident, failed job, restore, or security-sensitive change.
