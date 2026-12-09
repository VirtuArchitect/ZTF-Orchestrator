# Part 24 : Connectivity Calculator: operator walkthrough

**Approved narration script : 30 November 2026.**

Audience: cluster deployment operators and network teams. Outcome: calculate the
applicable connectivity matrix and export its evidence without inventing missing
network facts. English, approved voice matching the existing series, light mode,
1920 × 1080. Target length: about four minutes at natural speed; timings below
are provisional. All example addresses and configuration references are simulated.
Source review: application `1c64fdd`, 30 November 2026.

## Exact spoken script

You are deploying a new cluster. Which firewall rules need to be opened? Open
Operations, then Connectivity. This calculator turns your deployment choices and
addresses into a connectivity matrix. Your organisation handles firewall requests
and approvals outside the application.

We will use a simulated example with Foundation Central, ZTF-Orchestrator, Prism
Central, a Windows jump server and an LCM Darksite repository. The example does not
contact a cluster or prove that a firewall permits the traffic.

Start in Deployment and services. Select AHV and enter the actual software
versions. Choose the Foundation Central method that matches your deployment.
Enable Prism Central management, ZTF-Orchestrator, jump-server access and Darksite
updates. These choices determine which catalogue entries can apply. Do not change
a version just to make a warning disappear.

Load your company or site network profile to reuse shared services. Check its
site, scope and evidence before using it. A profile can provide DNS, time servers
and directory settings. It does not replace the new cluster's node inventory, and
an old firewall confirmation may not cover a new network path.

In Addresses, enter each host, controller virtual machine and hardware-management
address separately. Add the cluster virtual addresses, Prism Central nodes and
backplane interfaces, the jump server and the orchestrator's execution address.
Use the network zones to show where each endpoint sits. A virtual address is not
automatically the interface that starts a connection.

Configuration questions explain what is still needed in plain language. For
Darksite, supply the LCM version, repository URL, any redirect and the exact CVM
and Prism Central interfaces that download updates. The configured URLs determine
the repository ports. For each of the six ZTF paths, supply the real caller,
destination, port, access phase and configuration reference. Add any company
requirements with their own evidence.

Now consider replies. If the firewall's behaviour has not been confirmed, keep
Not sure yet. Ask the firewall team to check every enforcement point on these
paths. Does it allow matching established TCP replies back to the original client
port? Does it track matching IPv4 ping replies? Have routing, network address
translation and high-availability paths been covered?

Only select Stateful after that scope is confirmed, and record the reviewer,
date, devices, policies and evidence. Live tests may still be pending: say so.
For administrator diagnostics, select IPv4 ping only when that is the requirement.
The calculator does not need permission for every ICMP type. A stateless or mixed
path needs a separate return-traffic design; broad client-port ranges are not
guessed.

Open Rules and gaps. The calculator evaluates every original catalogue entry,
plus the additional configured requirements. Included, excluded and unresolved
entries remain traceable. A rule count is not a completeness guarantee. Missing
addresses are operator inputs; a genuine release-specific documentation ambiguity
is shown separately. For the documented modern profile, TCP port twenty-one-oh-six
retains both initiating directions between CVMs and Prism Central nodes.

Export the matrix CSV for the network team, full source coverage for the evidence,
and missing details if anything remains unresolved. Save the configuration to
continue later. These files contain network inventory, so store them in your
approved location. A complete calculation still needs your organisation's firewall
implementation and connectivity testing before deployment.

## Visual plan

| Beat | Spoken anchor | Visible change and purpose | Estimated time |
|---|---|---|---|
| 1 | You are deploying | Open Operations → Connectivity; reveal the four views | 0:00–0:30 |
| 2 | Start in Deployment | Select the example services and actual version fields | 0:30–1:00 |
| 3 | Load your company | Load a reserved-data profile; show scope, then separate cluster inventory | 1:00–1:30 |
| 4 | Configuration questions | Populate Darksite and one ZTF path; show the six-path list | 1:30–2:10 |
| 5 | Now consider replies | Keep unknown selected; expand the checklist and evidence field | 2:10–3:00 |
| 6 | Open Rules and gaps | Reveal classification, missing inputs and vendor gaps; inspect TCP 2106 | 3:00–3:35 |
| 7 | Export the matrix | Download the three CSVs and saved configuration; show the matrix columns | 3:35–4:10 |

Use real rendered calculator controls with reserved documentation data. Reveal
fields on their spoken cues; hold dense forms long enough to read. Caption timings
and chapter starts will follow the actual narration. Do not show a fabricated
firewall-team confirmation as an actual approved network fact.

## Evidence and limits

- Operator controls, export names and reply handling: [Connectivity guide](firewall-planner.md).
- Catalogue scope and example: `src/firewall/connectivity.ts`, its imported
  catalogue/evaluator modules and the calculator regression tests.
- TCP 2106 explanation is scoped to the release conditions in the guide; it does
  not certify product interoperability or all historical versions.
- This script adds a new supplement. Existing Parts 00–23 and dated downloads
  remain unchanged. Media checks and review limitations are recorded separately
  with the published tutorial assets.
