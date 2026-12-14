# ZTF-Orchestrator Installation Guide

## Stable documentation edition - 8 December 2026

This edition follows **v1.8.5**, application source `3f28071`. Use the
[stable release](https://github.com/VirtuArchitect/ZTF-Orchestrator/releases/tag/v1.8.5)
and the [current source and acceptance status](current-status.md).
Site UAT and the working-day soak were accepted as documented exceptions; stable
publication does not record those checks as completed. Dated build and media
sections below retain their original identities and are historical references.

Current operations include datacenter/cluster pipeline organisation, reusable
Operator/Viewer permission profiles and bulk cluster selection, credential
dropdowns, network-specific preflight and the separate Review Existing Objects
workflow. Saved pipelines, approval records and completed recovery work are
preserved. The narrowly eligible final registration retry retains its existing
reconciliation and approval checks. No documentation update executes a workflow.

All three Create Cluster paths retain distinct uses: Foundation Central for its
managed service, FCA for its supported appliance API, and classic Foundation VM
for local imaging. Factory Foundation VM enablement retains administrator access,
exact confirmation, configured approvals and explicit opt-outs. Initial Host &
CVM Password Setup retains its own validation gate. DARE retains licensing,
health and supported-state checks; general PE alerts alone do not gate uplink
migration or the supported MTU operation. PE TLS exceptions never bypass PC TLS
or pinned CVM SSH identity checks. Built-in SSO/MFA remains an optional roadmap
enhancement and a release requirement only where organisational policy demands it.

Fresh console figures and refreshed tutorial visuals use light mode and
anonymised simulated data at the stable source. They show the actual console
layout, not website navigation, and do not establish hardware acceptance.

Current stable release: **v1.8.5**. Review the [release decision and accepted site-UAT/soak exceptions](releases/v1.8.5-readiness.md) and [stable installation checklist](../install-checklist-v1.8.5.md). Historical build instructions below retain their exact image identities.

## Build #72 operator update - 26 November 2026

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


Earlier application baseline: `a3c9c79`; historical appliance bundle
`v1.8.5-rc1-636f191` (not Build #72). See [current build and documentation status](current-status.md).

For source-derived v1.8.5-rc1 rebuilds, follow [Docker build identity](docker-build-identity.md)
and use the approved versioned image. v1.8.5 is the stable release with the documented exceptions above. After cutover,
verify the actual image and `/health` installed identity, then open
[Start Here](start-here.md). See the [illustrated PDF manual](manuals/README.md)
for the complete administrator/operator reference.

Before appliance updates, check free space for both the data/database backup and
image extraction. Legacy backup helpers may include imported update caches in data snapshots.
The matching current host-service kit excludes reproducible imported packages
and preload bundles; retain those sources separately. Keep a verified
complete backup pair and rollback image; do not disable required backups to work
around a full filesystem. See [update preparation](appliance-update-manager.md).

Persistent PE trust must be configured in the Compose file actually used by the
appliance update helper, as described in [certificate trust](pe-certificate-trust.md).

This guide expands the installation options from the main README into
step-by-step deployment procedures.

Current ZTF-Orchestrator release for this source tree: `v1.8.5`.

## Current Scope

| Item | Current guidance |
| --- | --- |
| Current release baseline | `v1.8.5` |
| Existing appliance update method | Appliance update package plus host-side helper |
| Full QCOW2 appliance image | GitHub Actions artifact or durable internal artifact storage, not a GitHub Release binary |
| ZTF runtime | Legacy ZeroTouch Framework `v1.5.2` for Workflows 1.x/Scripts 1.x, with a separate guarded ZTF `v2.0.0` runtime for ZTF 2.x IaC |
| Historical docs | See [Documentation Archive](archive/README.md); archived procedures are traceability records, not current install paths |

ZTF-Orchestrator keeps the legacy ZeroTouch Framework 1.x workflow/script CLI
separate from the ZTF 2.x `ztf plan/apply` model. Keep `ZTF_REF` pinned to
`v1.5.2` for Workflows 1.x and Scripts 1.x. Use the separate ZTF 2.x runtime
(`ZTF2_REF`, `ZTF2_PATH`, and `ZTF2_COMMAND`) for ZTF 2.x IaC, Workflows 2.x,
and Scripts 2.x. ZTF 2.x checkouts remain blocked from the legacy
workflow/script launcher.

For operator controlled/UAT-ready deployments, complete the relevant procedures
in the [runbook index and control matrix](runbooks/README.md), capture evidence
with the [UAT evidence checklist](uat-evidence-checklist.md), and keep the
[production readiness boundary](production-readiness-boundary.md) with the
deployment record.

## Installation Options

| Option | Best For | Storage | ZTF Location |
|---|---|---|---|
| One-command Linux/macOS | Quick host install | File backend | `$ZTF_INSTALL_DIR/zerotouch-framework` |
| One-command Windows | Quick workstation install | File backend | `%USERPROFILE%\ztf\zerotouch-framework` |
| Docker Compose | Recommended server install | PostgreSQL | `/opt/zerotouch-framework` and `/opt/zerotouch-framework-2x` inside the container |
| Docker Compose file backend | Local/simple Docker testing | File backend | `/opt/zerotouch-framework` and `/opt/zerotouch-framework-2x` inside the container |
| Appliance | VM/AHV deployment | PostgreSQL | `/opt/zerotouch-framework` and `/opt/zerotouch-framework-2x` inside the container |
| Manual | Development or custom layout | File backend by default | Configured by `ZTF_PATH` |
| Kubernetes | Starter cluster deployment | PostgreSQL | `/opt/zerotouch-framework` inside the container |
| Air-gapped | Disconnected environments | PostgreSQL or file | Prebuilt image or local clone |

## Common First-Login Flow

1. Start ZTF-Orchestrator.
2. Watch the terminal, Docker logs, or service journal for the first-run
   credential block.
3. Open the app in a browser.
4. Sign in as `admin` with the generated password.
5. Go to **Settings > Users** and create named admin/operator/viewer accounts.
6. Store the generated password securely or rotate it immediately.

If the first-run password is missed in a file-backed deployment, delete
`users.json` from `ZTF_DATA_DIR` and restart the app. For PostgreSQL-backed
deployments, reset the admin password from a trusted maintenance procedure
rather than deleting database data.

Before controlled UAT, create named users for the required admin, operator, and
viewer roles, then rehearse [RB-001 start/stop/restart](runbooks/RB-001-start-stop-restart.md),
[RB-002 backup/restore](runbooks/RB-002-backup-restore.md), and
[RB-006 emergency stop](runbooks/RB-006-emergency-stop.md).

## Option A: One-Command Linux/macOS

Use this when you want a quick install directly on a Linux or macOS host.

### Prerequisites

1. Python 3.10 or newer.
2. `pip`.
3. `git`.
4. Network access to GitHub and PyPI, unless using internal mirrors.
5. Access from the host to the Nutanix systems that ZTF workflows will target.

### Install

1. Choose an install directory. The default is:

   ```bash
   ~/ztf
   ```

2. Run the installer:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/VirtuArchitect/ZTF-Orchestrator/main/install.sh | bash
   ```

3. For a custom port or install directory, run:

   ```bash
   ZTF_PORT=8080 ZTF_INSTALL_DIR=/opt/ztf ZTF_REF=v1.5.2 bash install.sh
   ```

4. Confirm the installer created:

   ```text
   <install-dir>/ZTF-Orchestrator
   <install-dir>/zerotouch-framework
   <install-dir>/venv
   ```

5. Open:

   ```text
   http://localhost:5001
   ```

   Use the custom port if you set `ZTF_PORT`.

### Restart Later

1. Activate the shared virtual environment:

   ```bash
   source ~/ztf/venv/bin/activate
   ```

2. Start the server:

   ```bash
   ZTF_PATH=~/ztf/zerotouch-framework \
   ZTF_PYTHON=~/ztf/venv/bin/python3 \
   python ~/ztf/ZTF-Orchestrator/server.py
   ```

### Validate

1. Open `/health`:

   ```bash
   curl http://localhost:5001/health
   ```

2. In the UI, open **Setup & Install** or **Settings** and confirm the runtime
   paths:
   - **ZTF 1.x Legacy** points to the local `zerotouch-framework` checkout for
     Workflows 1.x and Scripts 1.x.
   - **ZTF 2.x IaC** points to the separate ZTF 2.x checkout and `ztf` command
     before using ZTF 2.x IaC, Workflows 2.x, or Scripts 2.x.

## Option B: One-Command Windows PowerShell

Use this when running ZTF-Orchestrator locally on a Windows workstation.

### Prerequisites

1. Python 3.10 or newer on `PATH`.
2. `pip`.
3. Git for Windows on `PATH`.
4. PowerShell.
5. Network access to GitHub and PyPI, unless using internal mirrors.

### Install

1. Open PowerShell as your normal user.
2. Optional: avoid the common Hyper-V reserved range around port `5001`:

   ```powershell
   $env:ZTF_PORT = "8080"
   ```

3. Run:

   ```powershell
   iex ((New-Object Net.WebClient).DownloadString('https://raw.githubusercontent.com/VirtuArchitect/ZTF-Orchestrator/main/install.ps1'))
   ```

4. The installer creates:

   ```text
   %USERPROFILE%\ztf\ZTF-Orchestrator
   %USERPROFILE%\ztf\zerotouch-framework
   %USERPROFILE%\ztf\venv
   ```

5. Open:

   ```text
   http://localhost:5001
   ```

   Use the custom port if you set `ZTF_PORT`.

### Restart Later

1. Open PowerShell.
2. Activate the virtual environment:

   ```powershell
   & "$env:USERPROFILE\ztf\venv\Scripts\Activate.ps1"
   ```

3. Start the server:

   ```powershell
   $env:ZTF_PATH = "$env:USERPROFILE\ztf\zerotouch-framework"
   $env:ZTF_PYTHON = "$env:USERPROFILE\ztf\venv\Scripts\python.exe"
   python "$env:USERPROFILE\ztf\ZTF-Orchestrator\server.py"
   ```

### Validate

1. Open:

   ```text
   http://localhost:<port>/health
   ```

2. Confirm **Settings > ZTF Installation Path** points to:

   ```text
   C:\Users\<you>\ztf\zerotouch-framework
   ```

## Option C: Docker Compose with PostgreSQL

Use this for the recommended server deployment. The app container bakes in
ZeroTouch Framework at build time under `/opt/zerotouch-framework`.

### Prerequisites

1. Docker Engine or Docker Desktop.
2. Docker Compose plugin.
3. Network access to GitHub during image build, unless using an internal mirror.
4. Network access to Docker Hub for `postgres:16-alpine`, unless using an
   internal registry.

### Install

1. Clone the repository:

   ```bash
   git clone https://github.com/VirtuArchitect/ZTF-Orchestrator.git
   cd ZTF-Orchestrator
   ```

2. Create `.env`:

   ```bash
   cp .env.example .env
   ```

3. Edit `.env` and set a unique password:

   ```text
   POSTGRES_PASSWORD=<unique-password>
   ZTF_DATABASE_URL=postgresql://ztf:<unique-password>@postgres:5432/ztf_orchestrator
   ZTF_REF=v1.5.2
   ZTF_HOST_PORT=15001
   ```

4. Build and start:

   ```bash
   docker compose up -d --build
   ```

5. Watch logs and copy the first-run admin password:

   ```bash
   docker compose logs -f ztf-orchestrator
   ```

6. Open:

   ```text
   http://localhost:15001
   ```

### Validate

1. Check containers:

   ```bash
   docker compose ps
   ```

2. Check health:

   ```bash
   curl http://localhost:15001/health
   ```

3. Confirm the baked frameworks:

   ```bash
   docker exec -it ztf-orchestrator ls -la /opt/zerotouch-framework
   docker exec -it ztf-orchestrator ls -la /opt/zerotouch-framework-2x
   ```

4. Confirm the baked framework runtime dependencies:

   ```bash
   docker exec -w /opt/zerotouch-framework ztf-orchestrator \
     /opt/ztf-python/bin/python -c "import rainbow_logging_handler; import ntnx_iam_py_client; import scrypt; import framework.helpers.log_utils"
   docker exec -w /opt/zerotouch-framework ztf-orchestrator \
     /opt/ztf-python/bin/python main.py --help
   docker exec -w /opt/zerotouch-framework-2x ztf-orchestrator \
     /opt/ztf2-python/bin/ztf --help
   ```

5. Confirm persistent data volume:

   ```bash
   docker volume ls | grep ztf
   ```

### Stop and Restart

```bash
docker compose stop
docker compose start
```

To stop and remove containers while keeping volumes:

```bash
docker compose down
```

Do not remove volumes unless you intend to delete users, history, configs, and
database data.

## Option C2: Docker Compose File Backend

Use this for simple local Docker testing when PostgreSQL is not required.

### Install

1. Clone the repository:

   ```bash
   git clone https://github.com/VirtuArchitect/ZTF-Orchestrator.git
   cd ZTF-Orchestrator
   ```

2. Start the file-backed stack:

   ```bash
   ZTF_REF=v1.5.2 docker compose -f docker-compose.file.yml up -d --build
   ```

3. Read the generated admin password:

   ```bash
   docker compose -f docker-compose.file.yml logs -f ztf-orchestrator
   ```

4. Open:

   ```text
   http://localhost:15001
   ```

### Validate

```bash
docker compose -f docker-compose.file.yml ps
curl http://localhost:15001/health
docker exec -it ztf-orchestrator ls -la /opt/zerotouch-framework
```

## Option D: Appliance Deployment

Use the [AHV Appliance Deployment Quick Guide (PDF)](manuals/ZTF-Orchestrator-AHV-Appliance-Deployment-Quick-Guide.pdf) for the first-time operator walkthrough. It shows how to provision `ztfadmin` with an SSH key before power-on, verify SSH and sudo, and retrieve the separate web admin password.

Watch [Part 16 : AHV Appliance Deployment and SSH Setup](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/?part=16) for the same first-boot sequence with English captions.

Use this for a small Linux VM on AHV or another virtualization platform. The
appliance Compose file pulls the published container image and starts a local
PostgreSQL container.

For a pre-built AHV-importable QCOW2 workflow, see
[Appliance Kit](../appliance/README.md). The repository includes a
**Build AHV Appliance Image** GitHub Actions workflow and a local
`appliance/scripts/build-ahv-qcow2.sh` wrapper for Packer/QEMU builds.

### Prerequisites

1. Ubuntu Server 24.04 LTS VM for the reference appliance path.
2. 2 vCPU, 4-8 GB RAM, and 80-100 GB disk.
3. Network access to GitHub and a container registry, unless using internal
   mirrors or a preloaded image.
4. Network access from the VM to Prism Central, Prism Element, Foundation
   Central, DNS, NTP, and other deployment services.
5. `sudo` access.

### Install on a Fresh VM

1. Install basic packages:

   ```bash
   sudo apt-get update
   sudo apt-get install -y git curl ca-certificates
   ```

2. Clone the source:

   ```bash
   git clone https://github.com/VirtuArchitect/ZTF-Orchestrator.git /opt/ztf-orchestrator-source
   ```

3. Run first boot:

   ```bash
   sudo bash /opt/ztf-orchestrator-source/appliance/scripts/firstboot.sh
   ```

4. To pin a released image:

   ```bash
   sudo ZTF_ORCHESTRATOR_VERSION=<version> \
     bash /opt/ztf-orchestrator-source/appliance/scripts/firstboot.sh
   ```

5. Open:

   ```text
   http://<vm-ip>:5001
   ```

### Validate

1. Check service status:

   ```bash
   sudo systemctl status ztf-orchestrator
   ```

2. Watch logs:

   ```bash
   sudo journalctl -u ztf-orchestrator -f
   ```

3. Check Compose:

   ```bash
   cd /opt/ztf-orchestrator
   sudo docker compose --env-file /opt/ztf-orchestrator/.env \
     -f /opt/ztf-orchestrator/appliance/docker-compose.appliance.yml ps
   ```

4. Confirm health:

   ```bash
   curl http://localhost:5001/health
   ```

### TLS Recommendation

For shared team access, place nginx, a load balancer, or another TLS reverse
proxy in front of the appliance. Do not expose port `5001` directly to
untrusted networks.

### Pre-Built QCOW2 Summary

1. Run **Actions > Build AHV Appliance Image** in GitHub, or run the local
   Packer wrapper from a Linux build host.
   The default QCOW2 build locally builds the ZTF-Orchestrator container image
   inside the appliance and bakes ZeroTouch Framework `v1.5.2` into
   `/opt/zerotouch-framework` plus ZeroTouch Framework `v2.0.0` into
   `/opt/zerotouch-framework-2x` inside that container.

   The GitHub **Run workflow** button is only visible to repository users with
   permission to manually dispatch workflows, typically write-level access or
   higher. Public and read-only users should download published artifacts, ask
   John Goulden to run the workflow, or open the **AHV appliance build request**
   issue template. This is a GitHub permission rule rather than a
   ZTF-Orchestrator workflow setting.

   John Goulden can run the workflow from the GitHub CLI:

   ```bash
   gh workflow run ahv-appliance-image.yml \
     -f artifact_profile=standard \
     -f source_ref=main \
     -f image_version=latest \
     -f ztf_framework_ref=v1.5.2
   ```

   Pushing a version tag matching `v*` automatically builds all appliance
   profiles and publishes release checksum/manifest metadata.

2. Download the `.qcow2` and checksum artifact from the workflow run. GitHub
   Releases publish checksum and manifest metadata only because QCOW2 files can
   exceed the GitHub Release 2 GiB per-file asset limit.
3. Upload the `.qcow2` into Prism Central or Prism Element image management.
4. Create a VM with 2 vCPU, 4-8 GB RAM, and 80-100 GB disk.
5. Attach a management VLAN and provide cloud-init or image-process credentials.
6. Boot the VM and wait for `ztf-orchestrator-firstboot` to complete.
7. Retrieve the generated admin password from:

   ```bash
   sudo journalctl -u ztf-orchestrator -n 200 --no-pager
   ```

## Option E: Manual Install

Use this for development, custom service managers, or environments where Docker
is not available.

### Prerequisites

1. Python 3.10 or newer.
2. `pip`.
3. Git.
4. A ZeroTouch Framework 1.x checkout, preferably `v1.5.2`.

### Install

1. Clone ZTF-Orchestrator:

   ```bash
   git clone https://github.com/VirtuArchitect/ZTF-Orchestrator.git
   cd ZTF-Orchestrator
   ```

2. Clone ZeroTouch Framework:

   ```bash
   git clone --depth 1 --branch v1.5.2 https://github.com/nutanixdev/zerotouch-framework.git ../zerotouch-framework
   ```

3. Create a virtual environment:

   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

   On Windows:

   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```

4. Install ZTF-Orchestrator dependencies:

   ```bash
   pip install -r requirements.txt
   ```

5. Install ZeroTouch Framework dependencies. The exact requirements file depends
   on the checked-out ZTF version:

   ```bash
   pip install -r ../zerotouch-framework/requirements/prod.txt
   ```

   If that file is not present, inspect the framework `requirements/` directory
   and install the appropriate requirements file for your workflow set.

6. Start the server:

   ```bash
   ZTF_PATH="$(pwd)/../zerotouch-framework" \
   ZTF_PYTHON="$(pwd)/venv/bin/python3" \
   python server.py
   ```

   On Windows:

   ```powershell
   $env:ZTF_PATH = (Resolve-Path ..\zerotouch-framework).Path
   $env:ZTF_PYTHON = (Resolve-Path .\venv\Scripts\python.exe).Path
   python server.py
   ```

7. Open:

   ```text
   http://localhost:5001
   ```

### Validate

```bash
curl http://localhost:5001/health
```

In the UI, confirm **Settings > ZTF Installation Path** points to the cloned
framework.

## Option F: Kubernetes Starter Manifests

Use this only as a starter deployment. Execution workers currently run inside
the Flask process, so the starter manifests intentionally use one replica.

### Prerequisites

1. A Kubernetes cluster.
2. A namespace where you can create Deployments, Services, Secrets, and PVCs.
3. A container image available to the cluster.
4. PostgreSQL from the included manifest or a managed PostgreSQL endpoint.

### Install

1. Build and publish an image accessible to the cluster, or use the published
   image if your cluster can reach it.
2. Edit `k8s/secret.example.yaml` and set production secrets.
3. Apply manifests:

   ```bash
   kubectl apply -f k8s/namespace.yaml
   kubectl apply -f k8s/secret.example.yaml
   kubectl apply -f k8s/configmap.yaml
   kubectl apply -f k8s/postgres.yaml
   kubectl apply -f k8s/deployment.yaml
   kubectl apply -f k8s/service.yaml
   ```

4. If using managed PostgreSQL, omit `postgres.yaml` and set
   `ZTF_DATABASE_URL` to the managed endpoint.

5. Expose the service through your preferred internal ingress or port-forward
   for testing:

   ```bash
   kubectl -n ztf-orchestrator port-forward svc/ztf-orchestrator 5001:5001
   ```

6. Open:

   ```text
   http://localhost:5001
   ```

### Validate

```bash
kubectl -n ztf-orchestrator get pods
kubectl -n ztf-orchestrator logs deploy/ztf-orchestrator
curl http://localhost:5001/health
```

## Air-Gapped Installation

Use this when the target site cannot reach GitHub, GHCR, Docker Hub, or PyPI.
The most reliable approach is to build and verify artifacts in a connected
staging environment, then transfer them into the disconnected site.

### Connected Staging Environment

1. Clone the repository:

   ```bash
   git clone https://github.com/VirtuArchitect/ZTF-Orchestrator.git
   cd ZTF-Orchestrator
   ```

2. Build the application image with ZTF 1.x `v1.5.2` and ZTF 2.x `v2.0.0`
   baked in:

   ```bash
   docker build \
     --build-arg ZTF_REPO_URL=https://github.com/nutanixdev/zerotouch-framework.git \
     --build-arg ZTF_REF=v1.5.2 \
     --build-arg ZTF2_REPO_URL=https://github.com/nutanixdev/zerotouch-framework.git \
     --build-arg ZTF2_REF=v2.0.0 \
     -t ztf-orchestrator:airgap-<version> .
   ```

3. Pull the PostgreSQL image if using the PostgreSQL Compose deployment:

   ```bash
   docker pull postgres:16-alpine
   ```

4. Export images:

   ```bash
   docker save ztf-orchestrator:airgap-<version> -o ztf-orchestrator-airgap-<version>.tar
   docker save postgres:16-alpine -o postgres-16-alpine.tar
   ```

5. Export the repository content needed for Compose files and docs:

   ```bash
   git archive --format=tar.gz --output ZTF-Orchestrator-source.tar.gz HEAD
   ```

6. If using NKP features, stage the NKP framework and NKP bundle separately.
   Large NKP bundles should be copied to persistent storage on the target VM and
   registered by path in **NKP Framework > Binaries**.

7. Transfer these files using your approved removable-media or artifact process:

   ```text
   ztf-orchestrator-airgap-<version>.tar
   postgres-16-alpine.tar
   ZTF-Orchestrator-source.tar.gz
   NKP framework archive, if used
   NKP bundle/artifacts, if used
   ```

### Connected Staging for a Portable AHV Appliance

Use this path when the disconnected site should receive a ready-to-import QCOW2
rather than container tar files.

Current AHV appliance builds use named artifact profiles. Older single-image
workflow lines are historical and should not be used for current appliance
builds.

1. Choose the QCOW2 build path.

   GitHub Actions inputs:

   ```text
   artifact_profile: standard, airgap, minimal, or all
   source_ref: main or a release tag
   image_version: latest or the release tag
   qemu_accelerator: tcg
   build_container_image: true
   pull_container_images: true
   ztf_framework_ref: v1.5.2
   bake_nkp_framework: true
   nkp_framework_ref: main
   nkp_bundle_urls: optional comma-separated bundle URLs
   ```

   Profiles:

   ```text
   standard: connected staging appliance with baked app, PostgreSQL, ZTF, and NKP framework
   airgap: portable disconnected-site appliance with baked app, PostgreSQL, ZTF, and NKP framework
   minimal: smaller bootstrap appliance; defers image pulls and NKP staging
   all: builds standard, airgap, and minimal artifacts in one workflow run
   ```

   The workflow installs QEMU plus `xorriso`; Packer uses `xorriso` to create
   the temporary cloud-init ISO attached during image customization.

2. Optional: include NKP bundle artifacts before a local build.

   Copy local files into:

   ```text
   appliance/preload/bundles/
   ```

   Or provide connected staging URLs:

   ```bash
   ZTF_NKP_BUNDLE_URLS="https://mirror.example/nkp-bundle.tar.gz"
   ```

   If you need to use a reviewed local NKP framework checkout instead of
   cloning from Git, copy it into:

   ```text
   appliance/preload/nkp-zerotouch-framework/
   ```

3. Build the QCOW2 from GitHub Actions or a connected Linux build host.

   A local Linux build host needs Packer, QEMU, and an ISO creation tool such
   as `xorriso` or `mkisofs`.

   Local Linux build host:

   ```bash
   cd appliance
   VERSION=<version> \
   ZTF_ORCHESTRATOR_VERSION=<version> \
   ZTF_BUILD_CONTAINER_IMAGE=true \
   ZTF_PULL_CONTAINER_IMAGES=true \
   ZTF_FRAMEWORK_REF=v1.5.2 \
   ZTF_BAKE_NKP_FRAMEWORK=true \
   ZTF_NKP_FRAMEWORK_REF=main \
   QEMU_ACCELERATOR=kvm \
   scripts/build-ahv-qcow2.sh
   ```

4. Verify the checksum:

   ```bash
   cd appliance/packer/output
   sha256sum -c SHA256SUMS
   ```

5. Transfer only the appliance artifacts required by the site:

   ```text
   ztf-orchestrator-appliance-<version>.qcow2
   SHA256SUMS
   ```

6. Archive the generated QCOW2 packages outside GitHub Actions.

   GitHub Actions artifacts are retained only for the workflow artifact
   retention period. For a durable release archive, download the profile ZIPs
   and release metadata, verify checksums, and store them together in Nutanix
   Files, an internal artifact repository, object storage, OneDrive/SharePoint
   release storage, or offline transfer media.

   Retain:

   ```text
   ztf-orchestrator-ahv-qcow2-standard-<version>.zip
   ztf-orchestrator-ahv-qcow2-airgap-<version>.zip
   ztf-orchestrator-ahv-qcow2-minimal-<version>.zip
   AHV-APPLIANCE-ARTIFACTS-<version>.md
   SHA256SUMS-standard-<version>.txt
   SHA256SUMS-airgap-<version>.txt
   SHA256SUMS-minimal-<version>.txt
   ```

7. Record archive status in **Appliance Ops**.

   After login, open **Appliance Ops** from the sidebar and create one archive
   record for each retained profile. Record the durable archive location,
   checksum file, SHA-256 digest, workflow/release links, and artifact expiry
   timestamp. Mark each record verified after checksum validation.

   The same page also provides first-boot path checks, NKP profile readiness
   review, and ZeroTouch Framework compatibility mode status.

The appliance includes the ZTF-Orchestrator source checkout and a Docker image
with ZTF 1.x baked into `/opt/zerotouch-framework` and ZTF 2.x baked into
`/opt/zerotouch-framework-2x` inside the container. The ZTF 2.x command path is
`/opt/ztf2-python/bin/ztf`. The first boot can therefore start without GitHub
Container Registry access for the application image. PostgreSQL is also
preloaded when `ZTF_PULL_CONTAINER_IMAGES=true` succeeds during the connected
build. When `ZTF_BAKE_NKP_FRAMEWORK=true`, the NKP framework is staged on the
appliance host and mounted into the container at:

```text
/var/lib/ztf-orchestrator/nkp-zerotouch-framework
```

Preloaded NKP bundles are mounted into:

```text
/var/lib/ztf-orchestrator/bundles
```

### Disconnected AHV Appliance Import

1. Download and extract the GitHub Actions artifact from the successful
   **Build AHV Appliance Image** run.

   The matching GitHub Release contains checksum files and an artifact manifest,
   but the QCOW2 images are downloaded from the Actions run artifacts because
   GitHub Release assets have a 2 GiB per-file limit.

   Artifact names include the selected appliance profile:

   ```text
   ztf-orchestrator-ahv-qcow2-standard-<ref>
   ztf-orchestrator-ahv-qcow2-airgap-<ref>
   ztf-orchestrator-ahv-qcow2-minimal-<ref>
   ```

   Expected files inside the artifact:

   ```text
   ztf-orchestrator-appliance-<profile>-<ref>.qcow2
   SHA256SUMS-<profile>-<ref>.txt
   ```

2. Verify the checksum.

   ```bash
   cd <artifact-directory>
   sha256sum -c SHA256SUMS-<profile>-<ref>.txt
   ```

3. Upload the QCOW2 into Prism Central or Prism Element image management.

   Use **Image Configuration** or **Infrastructure > Compute & Storage >
   Images**, depending on the Prism version.

   Recommended settings:

   ```text
   Image type: Disk
   Source: uploaded QCOW2
   Storage container: site-approved container
   ```

4. Create a VM from the image with 2 vCPU, 4-8 GB RAM, the imported QCOW2 disk,
   and the target management network.

5. Provide site-approved administrator access.

   The sealed image locks the temporary Packer `ubuntu` build account. Inject an
   administrator SSH key or account using cloud-init, AHV guest customization,
   or your image process.

   Minimal cloud-init example:

   ```yaml
   #cloud-config
   users:
     - name: ztfadmin
       groups: sudo
       shell: /bin/bash
       sudo: ALL=(ALL) NOPASSWD:ALL
       ssh_authorized_keys:
         - ssh-ed25519 <public-key> <owner>
   ssh_pwauth: false
   ```

6. Boot the VM and wait for first boot:

   ```bash
   sudo systemctl status ztf-orchestrator-firstboot
   sudo systemctl status ztf-orchestrator
   cd /opt/ztf-orchestrator
   sudo docker compose --env-file /opt/ztf-orchestrator/.env \
     -f /opt/ztf-orchestrator/appliance/docker-compose.appliance.yml ps
   ```

   The first-boot script creates `/opt/ztf-orchestrator/.env` and the systemd
   service passes it explicitly to Docker Compose with `--env-file`. Do not copy
   this secret-bearing file into `/opt/ztf-orchestrator/appliance/`.

7. Retrieve the generated application admin password:

   ```bash
   sudo journalctl -u ztf-orchestrator -n 300 --no-pager
   ```

   If needed, inspect the container logs:

   ```bash
   cd /opt/ztf-orchestrator
   sudo docker compose --env-file /opt/ztf-orchestrator/.env \
     -f /opt/ztf-orchestrator/appliance/docker-compose.appliance.yml logs ztf-orchestrator
   ```

8. Open the UI and complete initial configuration:

   ```text
   http://<appliance-ip>:5001
   ```

   Sign in as `admin`, rotate credentials, create named users, and restrict
   access to the management network or a TLS reverse proxy.

9. Validate the baked app image, ZTF framework, and NKP preload:

   ```bash
   cd /opt/ztf-orchestrator
   sudo docker image ls | grep ztf-orchestrator
   sudo docker image ls | grep postgres
   sudo docker compose --env-file /opt/ztf-orchestrator/.env \
     -f /opt/ztf-orchestrator/appliance/docker-compose.appliance.yml exec ztf-orchestrator \
     ls -la /opt/zerotouch-framework
   sudo docker compose --env-file /opt/ztf-orchestrator/.env \
     -f /opt/ztf-orchestrator/appliance/docker-compose.appliance.yml exec ztf-orchestrator \
     ls -la /var/lib/ztf-orchestrator/nkp-zerotouch-framework
   sudo docker compose --env-file /opt/ztf-orchestrator/.env \
     -f /opt/ztf-orchestrator/appliance/docker-compose.appliance.yml exec ztf-orchestrator \
     ls -la /var/lib/ztf-orchestrator/bundles
   curl http://localhost:5001/health
   ```

10. Confirm the NKP Framework UI can see the preloaded paths:

   ```text
   /var/lib/ztf-orchestrator/nkp-zerotouch-framework
   /var/lib/ztf-orchestrator/bundles/
   ```

11. In the UI, register the NKP framework path and any NKP binary or bundle
    paths under **NKP Framework > Binaries**. Use **Check CLI Compatibility**
    after registration.

12. Configure site integrations:

    ```text
    Global Config: Prism Central, Foundation Central, DNS/NTP/IPAM, registry
    Config Files: site YAML profiles and environment files
    Users: named operators and admin accounts
    Schedules/Approvals: maintenance windows and approval gates
    Validation Evidence: deployment evidence retention
    ```

13. Troubleshoot first boot if needed:

    ```bash
   sudo journalctl -u ztf-orchestrator-firstboot -n 300 --no-pager
   sudo journalctl -u ztf-orchestrator -n 300 --no-pager
   cd /opt/ztf-orchestrator
   sudo docker compose --env-file /opt/ztf-orchestrator/.env \
     -f /opt/ztf-orchestrator/appliance/docker-compose.appliance.yml ps
   sudo docker compose --env-file /opt/ztf-orchestrator/.env \
     -f /opt/ztf-orchestrator/appliance/docker-compose.appliance.yml logs --tail=200
   sudo ls -l /opt/ztf-orchestrator/.env
   sudo grep -E '^(ZTF_ORCHESTRATOR_VERSION|ZTF_HOST_BIND|ZTF_LOG_LEVEL)=' /opt/ztf-orchestrator/.env
   ```

   Keep `/opt/ztf-orchestrator/.env` local to the appliance because it contains
   the generated database password. Do not copy it into
   `/opt/ztf-orchestrator/appliance/`.

### Disconnected Target Environment

1. Install Docker Engine and the Compose plugin using your site-approved
   offline package process.

2. Load images:

   ```bash
   docker load -i ztf-orchestrator-airgap-<version>.tar
   docker load -i postgres-16-alpine.tar
   ```

3. Extract the source archive:

   ```bash
   mkdir -p /opt/ztf-orchestrator
   tar -xzf ZTF-Orchestrator-source.tar.gz -C /opt/ztf-orchestrator
   cd /opt/ztf-orchestrator
   ```

4. Create `.env`:

   ```bash
   cp .env.example .env
   ```

5. Edit `.env`:

   ```text
   POSTGRES_PASSWORD=<unique-password>
   ZTF_DATABASE_URL=postgresql://ztf:<unique-password>@postgres:5432/ztf_orchestrator
   ZTF_REF=v1.5.2
   ```

6. Update `docker-compose.yml` to use the loaded image tag, or retag the loaded
   image as the Compose default:

   ```bash
   docker tag ztf-orchestrator:airgap-<version> ztf-orchestrator:latest
   ```

7. Start:

   ```bash
   docker compose up -d
   ```

8. Check logs:

   ```bash
   docker compose logs -f ztf-orchestrator
   ```

9. Validate the baked frameworks:

   ```bash
   docker exec -it ztf-orchestrator ls -la /opt/zerotouch-framework
   docker exec -it ztf-orchestrator ls -la /opt/zerotouch-framework-2x
   docker exec -w /opt/zerotouch-framework-2x ztf-orchestrator \
     /opt/ztf2-python/bin/ztf --help
   curl http://localhost:5001/health
   ```

10. Open:

    ```text
    http://<host-ip>:5001
    ```

### Air-Gapped Internal Mirrors

If your disconnected environment has internal mirrors rather than no network at
all, use these settings:

```text
ZTF_REPO_URL=<internal Git mirror for zerotouch-framework>
ZTF_REF=v1.5.2
ZTF2_REPO_URL=<internal Git mirror for zerotouch-framework>
ZTF2_REF=v2.0.0
```

For manual installs, use a local PyPI mirror or pre-downloaded wheelhouse:

```bash
pip install --no-index --find-links /path/to/wheelhouse -r requirements.txt
```

For the in-app Setup page, use an internal Git mirror URL. The backend allowlist
for install sources must include that mirror before operators can clone from it.

### Air-Gapped NKP Notes

1. Stage the NKP framework under a persistent path such as:

   ```text
   /var/lib/ztf-orchestrator/nkp-zerotouch-framework
   ```

2. Set **Settings > NKP Framework Path** or `ZTF_NKP_PATH` to that path.
3. Stage the NKP CLI/bundle on the VM or inside a mounted persistent volume.
4. In **NKP Framework > Binaries**, register the server-visible path.
5. Run **Check CLI Compatibility** before generating or submitting NKP phases.

## Post-Install Hardening Checklist

1. Create named admin/operator/viewer users and rotate the initial admin
   password.
2. Keep the app on an internal management network.
3. Put nginx or another TLS reverse proxy in front for team access.
4. Restrict access to admins and operators who are authorized to run Nutanix
   workflows.
5. Configure `ZTF_DATA_DIR` backups or PostgreSQL backups.
6. Validate `/health`.
7. Confirm `ZTF_PATH` points to a ZeroTouch Framework 1.x checkout.
8. Run a non-production smoke workflow before using live Nutanix targets.
9. Record the deployment version, ZTF ref, storage backend, and backup plan.
