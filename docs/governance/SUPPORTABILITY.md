# Supportability

Current release marker: `v1.8.5` stable. Site UAT and the working-day soak remain documented release exceptions; procedure-specific acceptance and support boundaries still apply. See [current release status](../current-status.md).

ZTF-Orchestrator is independently owned and developed by John Goulden, its
sole contributor and maintainer. It is not affiliated with or supported by Nutanix.

## Support Boundary

| Area | Support expectation |
|---|---|
| ZTF-Orchestrator code/docs | Best-effort support from John Goulden |
| Nutanix products | Nutanix support contracts and normal vendor channels |
| Deployment environment | Local platform/operations team |
| Enterprise identity/TLS/proxy | Local security/platform owners |
| PostgreSQL backups | Local DBA/platform owner |

## Escalation Rules

- Escalate target-side Nutanix errors through the appropriate Nutanix or local
  platform support path.
- Escalate app authentication, storage, backup, and job-queue failures through
  the ZTF-Orchestrator operator runbooks first.
- Do not represent simulator or local test evidence as vendor support evidence.
