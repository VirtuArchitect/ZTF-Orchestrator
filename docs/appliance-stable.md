# Stable AHV appliance downloads and deployment

**v1.8.5**, source `3f280710941a11c015dc724138caeba756259a7c`.
All three factory profiles completed successfully in
[build run 48022451641](https://github.com/VirtuArchitect/ZTF-Orchestrator/actions/runs/48022451641)
on 8 December 2026. The matching
[release receipts](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/AHV-APPLIANCE-ARTIFACTS-v1.8.5.md)
and checksums are published with the stable release. Build success is not a fresh
AHV import, first-boot, guided-update or rollback acceptance test at your site.

## Choose a profile

| Profile | Use case | Verified artifact link |
|---|---|---|
| Standard | Normal appliance deployment with application/supporting images preloaded. | [Standard QCOW2 artifact](https://github.com/VirtuArchitect/ZTF-Orchestrator/actions/runs/48022451641/artifacts/16152554458) |
| Airgap | Disconnected deployment using the packaged preloaded images and reviewed local inputs. External Foundation/Nutanix media and site services remain separate. | [Airgap QCOW2 artifact](https://github.com/VirtuArchitect/ZTF-Orchestrator/actions/runs/48022451641/artifacts/16152796931) |
| Minimal | Smaller factory bootstrap disk where approved registry/network access is available at first boot. | [Minimal QCOW2 artifact](https://github.com/VirtuArchitect/ZTF-Orchestrator/actions/runs/48022451641/artifacts/16152017009) |

These are GitHub Actions artifact archives, not direct QCOW2 Release assets.
GitHub sign-in is required. The recorded artifact expiry is 8 March 2027;
maintain an approved durable internal copy. Extract the archive before importing
the disk. Build #72 remains a historical factory image with its own source.

## Verify the disk

Download the checksum matching your profile:
[Standard](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/SHA256SUMS-standard-v1.8.5.txt),
[Airgap](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/SHA256SUMS-airgap-v1.8.5.txt),
[Minimal](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/SHA256SUMS-minimal-v1.8.5.txt).
The recorded QCOW2 SHA-256 values are:

| Profile | SHA-256 |
|---|---|
| Standard | `4777ed96e1894bde24c1231e7430dc10b6f90150ae9becbf2342dac3a143532f` |
| Airgap | `694aa229a7460942855c0f3d6dd2ff7b8334eb3a4a31a5a751096481ca36d8fe` |
| Minimal | `3e1c622843899f4cd50b19b586c56d61a545af0594a6f888f465f7549e83203e` |

The checksum lists use `output/<disk-name>.qcow2` paths. Run verification from
the extracted archive root with that directory present, or compare the digest
of the extracted disk directly. Do not compare the archive ZIP hash with the
QCOW2 hash. This documentation check verified the CI metadata and receipts;
it did not download and rehash all three multi-gigabyte disks locally.

## Deploy and complete first boot

1. Import the verified QCOW2 as a disk image in Prism. Create the appliance VM
   using the sizing, boot and network requirements in the
   [installation guide](installation-guide.md). Keep it powered off while
   preparing access and cloud-init guest customisation.
2. Provision the approved Linux administrator account and its SSH public key.
   Keep the private key on the authorised workstation. Arrange a usable Prism
   console login if static addressing must be configured there. Linux access and
   the Orchestrator web administrator are separate accounts.
3. Configure the management network and DHCP or approved static-address inputs.
   Minimal needs its documented first-boot download access. Standard/Airgap do
   not make Foundation images, credentials, DNS, NTP or external repositories
   available automatically.
4. Start the VM. Follow the [bootstrap identity procedure](appliance-bootstrap-identity.md).
   Verify the exact versioned image and running build, service health, host
   helper installation and recorded rollback baseline. No manual image retagging
   should be needed on these fresh source-pinned builds.
5. Retrieve or reset the separate web-admin credential using the documented
   [installation procedure](installation-guide.md), sign in and rotate the
   generated password. Keep SSH host identity verification and site hardening.
6. Configure reviewed credential references, datacenter/cluster groups and
   intended pipelines. Check approvals and confirmation behaviour before a
   deployment. First boot starts the console; it does not deploy a cluster.

Factory Foundation VM deployment defaults on, retaining administrator access,
exact confirmation, configured approvals and explicit disabled overrides.
Initial Host & CVM Password Setup retains its separate validation gate.

## Updates, rollback and building another disk

The [consolidated Ubuntu update ZIP](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/download/v1.8.5/ztf-update-v1.8.5.zip)
is a different deliverable from the factory QCOW2s. It preserves existing
configuration and environment overrides, pipelines, approvals and recovery
progress; it does not rerun factory bootstrap. Follow
[guided updates](guided-appliance-updates.md), check readiness and retain a
verified database/data backup pair and the previous application image.
Guided application rollback changes the recorded image only; it does not
automatically restore PostgreSQL or undo target-side infrastructure changes.

For source builds, use the tagged workflow and
[Packer appliance instructions](../appliance/README.md) at the reviewed source.
Do not treat a successful build or an isolated fixture as completed host cutover
and recovery testing. Rehearse on a disposable appliance; retain the
[stable release acceptance exceptions](releases/v1.8.5-readiness.md).
