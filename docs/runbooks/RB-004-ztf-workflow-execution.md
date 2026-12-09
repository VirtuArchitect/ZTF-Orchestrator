# RB-004 - ZTF Workflow Execution

Current release marker: `v1.8.5` stable. Site UAT and the working-day soak remain documented release exceptions; procedure-specific acceptance and support boundaries still apply. See [current release status](../current-status.md).

## Metadata

| Field | Value |
|---|---|
| Runbook ID | RB-004 |
| Title | ZTF workflow execution |
| Version | 1.0 |
| Owner | Platform operations |
| Approver | Platform lead |
| Classification | Internal operational procedure |
| Status | Approved |

## Purpose

Execute an allowlisted ZeroTouch Framework workflow, script, or ZTF 2.x IaC
plan/apply action through ZTF-Orchestrator with validation, approval, job
tracking, and evidence capture.

## Scope

Covers Workflows 1.x, Workflows 2.x, Scripts 1.x, and Scripts 2.x converted
actions exposed in the ZTF-Orchestrator catalog. It does not cover direct CLI
execution outside the application or uncontrolled destructive actions. ZTF 2.x
`plan/apply` jobs use the separate guarded IaC surfaces: **ZTF 2.x IaC**,
**Workflows 2.x**, and **Scripts 2.x**. They require Admin Settings runtime
enablement.

Standalone Foundation Central Appliance intents use dedicated workflows and
config files: `cluster-create-standalone-fca` with `create_fca_cluster.yml`,
`imaging-only-standalone-fca` with `imaging_only_fca.yml`,
`imaging-standalone-fca` with `pod-deploy-fca.yml`, and
`site-deploy-standalone-fca` with `sites-deploy-fca.yml`. Their Dry Run checks
are read-only and validate Lifecycle v4.2.a2 inventory and input shape. Run
Workflow submits guarded Lifecycle API execution requests only after the
operator enters the exact standalone FCA acknowledgement phrase shown in the UI.
If the target appliance requires a different Lifecycle submit or status path,
set `fca_execution.submit_path` and `fca_execution.status_path_template` in the
workflow YAML before execution.

ZTF 2.x IaC operation:

- Generate or import `input.yml` and `global.yml` through **Workflows 2.x**,
  **Scripts 2.x**, YAML Studio, or the ZTF 2.x IaC page.
- For operator templates or converted actions, select a catalog item from
  **Workflows 2.x** or **Scripts 2.x**, review the generated `input.yml` and
  editable `global.yml`, then select **Run Plan**.
- Retain the successful source plan job ID and plan evidence.
- Create an approval request for `ztf2:apply` or `ztf2:destroy` with metadata
  matching the plan ID, input hash, global hash, and state path.
- Submit apply/destroy only with the source plan job ID and approval ID from the
  ZTF 2.x IaC page.

For standalone FCA Run Workflow, Orchestrator watches the returned Lifecycle
status endpoint for a short local window. A terminal FCA failure still fails the
Orchestrator job. If FCA remains non-terminal after the local watch window,
Orchestrator records the job as a successful handoff and includes the last
observed FCA status in diagnostics; continue tracking the deployment in the FCA
Deployment History view.

## Preconditions

- Orchestrator is healthy.
- ZTF runtime is installed and verified through **Setup & Install**. Select
  **ZTF 1.x Legacy** for Workflows 1.x and Scripts 1.x, or **ZTF 2.x IaC** for
  ZTF 2.x IaC, Workflows 2.x, and Scripts 2.x plan/apply jobs.
- ZTF path and Python runtime are configured. ZTF 2.x uses the configured
  `ztf2Path`, `ztf2Command`, and project directory rather than the legacy
  `ztfPath`.
- Target Nutanix endpoints are reachable.
- YAML/config validation passes.
- Required approval is approved and unexpired.
- Backup exists for high-risk configuration changes.

## Required Role/RBAC

Operator or admin to submit allowed work. Approver/admin for approval-gated
workflows.

## Required Inputs

- Workflow or script ID.
- Validated YAML/config file.
- Target environment.
- Approval ID where required.
- Backup reference where applicable.

## Dependencies

- ZeroTouch Framework 1.x checkout.
- Config Files and YAML Studio for generated or edited YAML.
- Jobs / Queue background worker.
- Approvals, Audit Log, and Validation Evidence.

## Risk/Impact

ZTF workflows can mutate Nutanix infrastructure. A failed or cancelled workflow
may leave target state partially changed, so rerun decisions require triage.

## Procedure

1. Confirm `/health` is healthy and the dashboard has no blocking readiness
   warnings.
2. Generate, import, or review the YAML/config file in the workflow page,
   **YAML Studio**, or **Config Files**.
3. If importing a workflow config, confirm the imported YAML/JSON matches the
   selected workflow and review the **YAML Preview** before execution.
4. Run server-side validation.
5. Confirm the target environment and operator intent.
6. Request approval when the workflow policy requires it.
7. Select the approved workflow or script.
8. Attach the validated config and approval ID.
9. Submit the job.
10. Monitor **Jobs / Queue** until it reaches a terminal state.
11. Capture validation evidence from job output, audit events, config hash, and
    target-side checks.

## Validation

- Job status is completed.
- No unresolved execution errors remain.
- Expected target-side state is observed in Prism Central, Prism Element,
  Foundation Central, or another approved target system.
- Validation Evidence includes job, approval, config, and operator references.

## Expected Result

The intended allowlisted workflow completes with traceable evidence and no
unresolved target-side discrepancy.

## Failure Conditions

- YAML/config validation fails.
- Required approval is missing, rejected, or expired.
- Job fails, is cancelled, or has unknown status.
- Target-side state does not match expected state.

## Recovery/Rollback

Do not blindly rerun. Use [RB-005](RB-005-failed-job-recovery.md) to determine
what completed, whether the workflow is idempotent, and whether remediation or
rollback is required.

## Evidence To Capture

- Job ID.
- Operator.
- Approver and approval ID.
- Timestamp.
- YAML/config filename and hash.
- Target system.
- Execution log.
- Validation result.
- Relevant audit events.
- Target-side confirmation.

## Audit Requirements

Workflow evidence must connect the operator, approver, config, job, validation
result, and target-side confirmation.

## Escalation

Escalate before rerun when a workflow mutates infrastructure and completion
state is unclear.

## References

- [UAT Evidence Checklist](../uat-evidence-checklist.md)
- [Validation Status](../validation-status.md)
- [Runbook Index](README.md)

## Evidence Mapping

| Evidence | Source | Required |
|---|---|---|
| Config hash | Config Files/YAML Studio | Yes |
| Approval | Approvals | Conditional |
| Job output | Jobs / Queue | Yes |
| Target confirmation | Nutanix target | Yes |
