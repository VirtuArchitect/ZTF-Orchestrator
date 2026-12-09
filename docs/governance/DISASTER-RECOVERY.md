# Disaster Recovery of ZTF-Orchestrator

Current release marker: `v1.8.5` stable. Site UAT and the working-day soak remain documented release exceptions; procedure-specific acceptance and support boundaries still apply. See [current release status](../current-status.md).

This procedure covers recovering the Orchestrator application and its operational
state. Using the Orchestrator to rebuild affected Nutanix infrastructure is a
separate use case: see the [Infrastructure Recovery Guide](../infrastructure-recovery.md)
and [Recovery Rehearsal Checklist](../recovery-rehearsal-checklist.md).

For suspected compromise, establish a trusted recovery host, runtime artifacts,
and credentials before resuming execution. Review restored users, sessions,
approvals, configs, queued jobs, and schedules before enabling workers or
triggers; a restored database is not evidence that its contents are trustworthy.
Follow [RB-011 Security Incident](../runbooks/RB-011-security-incident.md) and
the organization's incident response process.

Disaster recovery is required for a production-assessable ZTF-Orchestrator
deployment because the platform stores operational state: users, sessions,
settings, jobs, approvals, schedules, configs, validation evidence, audit
events, and backups.

## Minimum DR Objectives

Define these per deployment:

- Recovery Point Objective (RPO).
- Recovery Time Objective (RTO).
- Backup location and retention.
- Restore environment.
- Secret rotation requirements.
- Evidence retention requirements.
- Owner and escalation path.

## Recovery Sources

| Source | Purpose |
|---|---|
| PostgreSQL logical backup | Restore users, sessions, jobs, approvals, evidence, and audit records |
| VM/container backup | Restore runtime host or appliance state |
| Git tag/image artifact | Rebuild the application version |
| Offline update package | Rebuild in disconnected environments |
| Exported evidence packs | Preserve UAT/change evidence outside the app |

## DR Procedure Summary

1. Declare incident and freeze new workflow execution.
2. Preserve the current failed state where possible.
3. Select restore point and validate approval.
4. Rebuild or restore the runtime.
5. Restore database or file-backed state.
6. Restart and validate `/health`.
7. Validate login, users, jobs, approvals, audit log, configs, and evidence.
8. Record data loss window and residual risks.

Use [RB-002 Backup and Restore](../runbooks/RB-002-backup-restore.md) and
[RB-010 Database Recovery](../runbooks/RB-010-database-recovery.md) for detailed
operator procedures.
