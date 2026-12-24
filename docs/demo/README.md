# ZTF-Orchestrator Demo And Simulator

The simulated console uses the application sidebar without the public website navigation bar.
Its simulated-data banner remains visible; public landing and documentation pages retain
their website navigation.

Current release marker: `v1.8.5` stable. Site-UAT and soak exceptions remain documented; simulated examples do not establish hardware acceptance.

The public demo and current screenshot galleries were reviewed on **2 November 2026**,
using application baseline `ea9dcf0` plus the demo fixture corrections in this documentation
revision. Config Files includes proper filenames/sizes and Audit Log uses valid display
fields. The fixed demonstration dataset date is not an infrastructure collection time.

Start with the [15-part video guide](../user-guide-videos.md) or
[watch Overview 00](https://virtuarchitect.github.io/ZTF-Orchestrator/tutorials/).
Guided host updates are intentionally unavailable in the public static demo;
follow the [illustrated update procedures](../guided-appliance-updates.md) for an appliance.

This folder separates demo and simulator evidence from live infrastructure
evidence. Simulator output is useful for local development and smoke testing,
but it must not be represented as production validation.

## Demo Boundary

### Timed deployment and post-configuration rehearsal

In demo builds, open **Start Here > Open deployment demo** (`/deployment-demo`
within the demo base path). Review the fixed fictional Cluster Create form and
YAML, run the simulated Dry Run, then select **Start cluster deployment** at the
top of the page. In the review dialog, acknowledge the simulated approval and type
`DEPLOY FOUNDATION VM` and select **Run Cluster Create**.

The deployment lasts 240 seconds: workflow validation (20s), image preparation
(30s), hardware configuration (30s), AHV installation (60s), AOS installation
(60s), and cluster formation (40s). The existing execution modal displays phase
and staggered per-node progress. These are accelerated presentation timings,
not estimates or telemetry from a real deployment.

After completion, close the execution modal and select **Run ATLAS
post-configuration**. Review the simulated administrative-access change and type
`RUN ChangeDefaultAdminPasswordPe`. The existing pipeline modal runs 14 stages
at three seconds each: PE admin password, EULA/Pulse, DSIP, HA, rebuild reserve,
seven DC1/DC2 containers, Prism login title and PE-to-PC registration. Example
filenames retain numbering 01–13 and 16. The pipeline is also visible in
**Pipelines** and rejects execution until this tab's deployment completes.

**Reset demo** clears the rehearsal. Re-running a completed deployment starts
a fresh four-minute run; repeated requests during an active run reattach to it.
State stays in memory in the current tab while navigating the demo. Refreshing
the tab resets it; different tabs are independent. There is no Docker or Python
server requirement on GitHub Pages.

The form and saved examples are read-only for this rehearsal. All addresses are
fictional documentation-network examples, credentials are references only,
and the downloadable Foundation YAML has live submission disabled. Requests
are handled by the static demo fetch adapter; nothing is sent to Foundation,
Prism, BMCs, vaults or a workflow executor. Simulated review and completion do
not establish real approvals, hardware support or successful infrastructure
configuration. Appliance execution paths and their confirmation gates are
unchanged.


The CVM & iDRAC Password Rotation screen is a configuration demonstration here.
Static demo output does not verify passwords or mutate CVMs, iDRACs, or Nutanix
host IPMI metadata. Live controlled-UAT requirements are in the
[credential rotation guide](../credential-rotation.md).

- Configure Cluster supports native per-cluster configuration editing and import.
  Demo password changes, EULA/Pulse actions and cluster changes remain simulated.

- Change Default Admin Password (PE) is discoverable in Scripts and pipeline
  selection. Static demo actions are simulated and never change credentials.


- Hosted static UI demo:
  <https://virtuarchitect.github.io/ZTF-Orchestrator/demo/>
- Demo and simulator paths are local or lab evidence.
- They can prove API shape, UI behavior, validation, and evidence packaging.
- They can show workflow config generation, import, preview, and guarded submit
  behavior in the browser.
- They show Native Foundation adapter readiness states as simulated UI data only;
  real Dell iDRAC Redfish deployment requires appliance/container runtime gates
  and a configured local adapter command.
- They do not prove live Prism Central, Prism Element, Foundation Central, or
  NKP deployment success.

## ZTF 2.x Demo Coverage

- **Settings > Runtime** shows ZTF 1.x legacy workflows and the separate ZTF
  2.x plan/apply runtime.
- **Setup & Install** includes a runtime selector for ZTF 1.x legacy and ZTF
  2.x IaC installation flows, with simulated install streams for both lanes.
- **Workflows 1.x** shows the legacy workflow catalog.
- **Workflows 2.x** shows ZTF 2.x workflow templates for category, project,
  subnet, image registration, VM deployment, security groups, protection
  policy, and recovery plan intents. Each template generates IaC files and
  submits simulated plan jobs from the workflow detail page.
- **Scripts 2.x** shows converted IaC actions for safe declarative script
  patterns: category, project, subnet, image, VM, security groups, protection
  policy, and recovery plan. Each action submits a simulated `ztf2:plan` job.
  Converted actions include Create Category, Create Project, Create Subnets,
  Upload Image, Create VMs, Create Security Groups, Create Protection Policy,
  and Create Recovery Plan.
- **ZTF 2.x IaC** queues simulated `ztf2:plan`, `ztf2:refresh`, `ztf2:apply`,
  and `ztf2:destroy` jobs.
- **YAML Studio** shows the guided authoring workspace, including templates,
  readiness indicators, field guidance, runtime command preview, and a ZTF 2.x
  `input.yml` template based on the `domains` model.
- **Jobs** and **Approvals** include simulated records showing a generated plan
  and an apply request bound to plan/input/global/state hashes.

These records demonstrate UI and governance behavior only. They are not live
ZeroTouch Framework 2.x or Nutanix infrastructure validation.

## Documents

The standalone [release-document index](https://virtuarchitect.github.io/ZTF-Orchestrator/releases/)
is published alongside the demo. It contains current release guidance and
commit-pinned historical documents; it does not connect to infrastructure.

| Document | Purpose |
|---|---|
| [PRISM-CENTRAL-SIMULATOR.md](PRISM-CENTRAL-SIMULATOR.md) | Simulator usage and evidence boundary |

## Related Existing Docs

- [Prism Central Simulator](../prism-central-simulator.md)
- [Sanitized UAT Evidence Record Pattern](../sanitized-uat-evidence-record.md)
- [Validation Status](../validation-status.md)


The [Connectivity Calculator](../firewall-planner.md) is an administrator source
feature with complete catalogue accounting, guided deployment/network questions
and matrix/source/gap exports. It has no request or approval steps and makes no
cluster or firewall calls. Examples use reserved addresses and simulated references.
Commit-stamped prerelease packages are separate from the frozen candidate image;
source and browser checks do not certify appliance installation, vendor build
compatibility or live firewall reachability.
