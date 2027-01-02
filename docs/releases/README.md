# Release Directory

Public entry point: [Release documents](https://virtuarchitect.github.io/ZTF-Orchestrator/releases/).
Use that address for future public references; it is separate from the demo UI.

## Verified appliance builds

[Stable Standard, Airgap and Minimal downloads](../appliance-stable.md)
use stable source `3f28071`. The earlier
[Build #72 Standard, Airgap and Minimal downloads](../appliance-build-72.md)
use source `f9eee7e` and include matching checksums. GitHub sign-in and Actions
artifact retention apply. These are full new-VM disks, separate from offline
application update ZIPs. Review the recorded first-boot and guard-check boundaries.

## Stable Channel

**[v1.8.5](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.8.5)**
is the latest stable release, promoted on 8 December 2026 with
[documented release-owner exceptions](v1.8.5-readiness.md) for site UAT and soak.
Stable is a release channel, not certification of every Nutanix integration.
Configured approvals, confirmations, verification and site acceptance still apply.

- [Release notes](../../release-notes-v1.8.5.txt)
- [Installation checklist](../../install-checklist-v1.8.5.md)
- [Release decision and exceptions](v1.8.5-readiness.md)
- [Latest cumulative update and exact source receipt](../current-status.md):
  `v1.8.5-07e8f11`, published 1 January 2027. Earlier stable packages remain unchanged.

The release contains separately identified container, consolidated update ZIP and
Standard/Airgap/Minimal QCOW2 deliverables. Check each checksum and source receipt;
publication does not establish a successful installation on your appliance.

## Historical Candidate

[v1.8.5-rc1](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.8.5-rc1)
and commit-specific RC bundles remain unchanged. The
[original readiness checklist](v1.8.5-rc1-readiness.md) retains its historical gates;
unchecked items are not retroactively passed. Existing
[screenshots](../assets/readme/v1.8.5-rc1/README.md), PDF/Word documents and videos
retain their recorded versions and simulated-data boundaries.

## Historical Records

Historical notes and checklists were moved here unchanged to reduce root-folder
clutter. Their versions and original instructions are intentionally preserved;
they are not current installation guidance. Original root paths remain available
in historical Git tags and commits. External links targeting an old file on
`main` need to use a commit-pinned link below instead. GitHub does not redirect
individual moved repository files; this index cannot repair previously shared
`/blob/main/` or raw-file URLs.

The links below pin the archived snapshot to commit
`ba57890fae90a0bc5938140afc32753dfe871656`. They preserve the document contents
at archive time, not a claim that those contents match the original release tag.
Do not replace the SHA with `main` or rewrite historical records when adding a release.

| Version | Release Notes | Installation Checklist |
|---|---|---|
| v1.8.4 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.8.4.txt) | Not supplied |
| v1.8.3 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.8.3.txt) | Not supplied |
| v1.8.2 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.8.2.txt) | Not supplied |
| v1.8.1 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.8.1.txt) | Not supplied |
| v1.7.7 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.7.7.txt) | [Checklist](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/install-checklist-v1.7.7.md) |
| v1.7.4 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.7.4.txt) | [Checklist](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/install-checklist-v1.7.4.md) |
| v1.7.3 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.7.3.txt) | [Checklist](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/install-checklist-v1.7.3.md) |
| v1.7.1 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.7.1.txt) | [Checklist](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/install-checklist-v1.7.1.md) |
| v1.7.0 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.7.0.txt) | [Checklist](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/install-checklist-v1.7.0.md) |
| v1.6.0 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.6.0.txt) | [Checklist](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/install-checklist-v1.6.0.md) |
| v1.5.6 | [Notes](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/release-notes-v1.5.6.txt) | [Checklist](https://github.com/VirtuArchitect/ZTF-Orchestrator/blob/ba57890fae90a0bc5938140afc32753dfe871656/docs/releases/archive/install-checklist-v1.5.6.md) |

Historical audit screenshots under `docs/audits/`, earlier unversioned README
media and the earlier product video are retained as historical records. They
must not be relabelled as v1.8.5-rc1 captures. The main README uses the versioned
RC gallery instead. No tags, releases, deployment records or Git history were
deleted by this cleanup.

## Maintaining The Web Index

`public/releases/index.html` is a standalone, script-free document. The Pages
workflow moves the built release index from the demo output to the public
`/releases/` route. Keep current channel
labels and the historical link sets aligned with this directory; release-integrity
tests check both. Update the indexes for a new release without changing existing
historical SHA links. No root compatibility stubs are required.
