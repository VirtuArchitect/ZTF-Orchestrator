# Streamlined operations console

New source adds [managed-cluster records and persistent attention](cluster-operations.md).
Overview links these records to automation and optional PE readbacks. The existing
recovery-profile list remains available; it is separate from the explicit managed
cluster catalogue. Older screenshots below retain their documented provenance.

Current appliance downloads: [Stable Standard, Airgap and Minimal](appliance-stable.md),
built 8 December 2026 at source `3f28071`. Earlier [Build #72 disks](appliance-build-72.md) retain source `f9eee7e`. Historical package reference:
`a3c9c79` / `v1.8.5-rc1-636f191` (not the current QCOW2 build). See [current build and documentation status](current-status.md).

Overview centres on four tasks: **Deploy a Cluster**, **Configure a Cluster**,
**Recover Infrastructure**, and **Monitor & Verify**. These links open the
existing guidance, workflows and recovery screens. They do not submit work,
grant approval, change a saved configuration or bypass verification.

The summary uses recorded jobs, approvals, drift checks and recovery metadata.
Cluster-profile and datacenter counts come from Disaster Recovery records, not
live discovery. The **Clusters** page filters those saved profiles by datacenter
and name. Other cluster YAML remains accessible in Config Files.

Recent activity says **Job succeeded**, not **Verified**, unless independent
verification has actually been recorded elsewhere. A job link opens that job
in Jobs / Queue. A newer matched drift result supersedes an older result for
the same configuration/workflow in the attention panel. Failed reads show
unavailable/stale guidance rather than asserting that the environment is healthy.

## Existing functionality remains accessible

- **Workspace:** Start Here, Overview and Clusters.
- **Operations:** deployment/configuration guidance, Disaster Recovery and monitoring guidance.
- **Automation:** Pipelines, Jobs / Queue and Approvals.
- **Advanced Automation:** Workflows, Scripts, YAML Studio, Config Files,
  Executions, Schedules, Parallel Exec, Recovery Runs, Rehearsals, Drift Detection,
  Upgrade Advisor and **NKP Validation Evidence (Preview)**.
- **Optional Integrations:** NKP Framework, Workflows 2.x, Scripts 2.x and ZTF 2.x IaC.
- **Administration:** Setup & Install, Global Config, Appliance Ops, Users,
  Audit Log and Settings, subject to the existing role restrictions.

The three specialist groups collapse by default and expand when an existing
destination inside them is opened. Their routes, APIs, runtimes and saved data
are retained. Collapsing navigation is a presentation choice, not a server-side
feature-disable or authorization control. Existing bookmarks still work.

Monitor & Verify uses the same name in Start Here, the page heading and navigation.
Its third shortcut opens **Execution History & Logs**, not NKP preview evidence.
The deployment handoff and configuration guidance also use execution records.
The evidence page keeps both NKP and existing ZTF UAT pack sources, saved records
and exports at the original URL, with an explicit preview/scope explanation.

![Monitor and Verify with execution history shortcut](assets/monitor-preview/monitor-verify.png)

![Preview evidence under Advanced Automation with existing ZTF UAT packs](assets/monitor-preview/evidence-preview.png)

These captures show the implemented frontend with isolated simulated records.
They are not live infrastructure validation or evidence of completed deployment.

All former dashboard panels remain under **Platform details and advanced
operational visibility**. Theme selection, compact/mobile navigation and the
per-user Start Here/Overview landing preference remain available. Existing
execution approvals, exact confirmations and infrastructure validation gates
are unchanged. There is no new backend API, storage migration or dependency.

This source update does not promote the release candidate or establish new
live infrastructure compatibility. Local uncommitted preview images must carry
a distinct local tag and must not be represented as published release bundles.

![Streamlined Overview with generic simulated records](assets/streamlined-console/overview.png)

Screenshot from isolated browser tests, not live infrastructure evidence. The
running console displays its own recorded data; the pictured counts are examples.

## Current screen examples

Refreshed 2 November 2026 from the isolated v1.8.5-rc1 frontend; records are simulated.

![Overview with deployment, configuration, recovery and monitoring](assets/guide/v1.8.5-rc1/dashboard.png)

![Saved cluster profiles grouped by datacenter](assets/guide/v1.8.5-rc1/clusters.png)

![Monitor & Verify with execution history rather than NKP evidence](assets/guide/v1.8.5-rc1/monitor-verify.png)

[Capture provenance](assets/guide/v1.8.5-rc1/README.md) and
[Overview 00 and the full video series](user-guide-videos.md).
