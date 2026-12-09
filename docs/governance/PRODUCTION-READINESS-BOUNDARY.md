# Production Readiness Boundary

Current release marker: `v1.8.5` stable. Site UAT and the working-day soak remain documented release exceptions; procedure-specific acceptance and support boundaries still apply. See [current release status](../current-status.md).

Operators report successful production AHV cluster deployments and pipeline
post-configuration. Procedures, approvals, backups, evidence capture and recovery
paths remain necessary in each environment. It
should not be described as broadly production validated without
environment-specific proof.

## Valid Claims

- Internal operations console for guided ZTF 1.x workflows and governed dedicated operations.
- RBAC, approvals, durable jobs, schedules, audit history, drift checks,
  validation evidence, YAML Studio, and appliance update surfaces are present.
- YAML Studio is non-mutating.
- ZTF 1.x workflow/script actions use the legacy CLI; Foundation VM and selected
  PE extensions use explicit Orchestrator integrations. Native pipeline execution, ZTF 2.x and NKP console actions are retired; retained records do not provide an execution option.

## Claims Requiring More Evidence

- Foundation Central create/imaging production execution.
- Full NKP deployment lifecycle execution.
- Production disaster recovery under agreed RPO/RTO.
- External exposure and enterprise identity assurance.
- Nutanix-supported product status.

## Evidence Categories

| Category | Meaning | Production claim allowed |
|---|---|---|
| Local test | Unit/integration/build proof | No |
| Simulator | API-shaped local simulation | No |
| DEV_LAB | Controlled lab proof | Lab-scoped only |
| Controlled UAT | Approved representative environment proof | Scenario-scoped |
| Production validation | Accepted production-like target proof | Scope-specific |

The prior root-level [Production Readiness Boundary](../production-readiness-boundary.md)
is retained for compatibility; this folder is the canonical governance index.
