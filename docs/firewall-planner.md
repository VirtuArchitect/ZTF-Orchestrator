# Connectivity Calculator

Administrators open **Operations → Connectivity** at `/firewall-planner`.
Select the deployment and infrastructure, enter the actual endpoint addresses and
network zones, answer the guided configuration questions, then export the matrix.
The application does not implement firewall rules or manage requests or approvals.

## What it calculates

Every calculation classifies all **1,484 original entries across 77 product
sections**, plus explicit ZTF, cluster-to-BMC, local repository and company
requirements. Every source is included, excluded with a reason or unresolved.
Complete accounting does not mean every entry applies or every version is supported.
AHV is the supported host profile; other hypervisor profiles cannot claim completeness.

The four views are **Deployment & services**, **Addresses**,
**Configuration questions**, and **Rules & gaps**. Plain-language help explains
what each field requires. Host, CVM, BMC, VIP, Prism Central node/backplane,
bootstrap and shared-service addresses stay distinct. Same-zone flows remain
visible; identical source/destination addresses do not create a network rule.

Choose the exact Foundation method and versions, management instance, enabled
services, administrative access, DHCP/relay topology and hardware paths. Six
ZTF paths collect actual callers, targets, ports, access phase and configuration
references. No assumed ZTF listener or callback is silently added. Company-specific
requirements need explicit source/destination roles, protocol, ports and evidence.

## LCM and Darksite

Select connected, Darksite web repository or direct-upload operation. Darksite
requires the LCM version, actual HTTP/HTTPS repository URL, any redirect URL,
repository endpoint/zone, exact downloading CVM and PC node interfaces and
configuration evidence. Ports come from the configured URLs. VIP addresses are
not implicitly used as downloaders. Public repository entries are excluded for
Darksite/direct-upload operation; PC/PE control traffic is evaluated independently.
The host/BMC link-local path needs its own enforcement declaration; filtered or
unknown designs remain unresolved rather than opening an entire link-local subnet.

Architecture references: [LCM FAQ](https://www.nutanix.com/products/life-cycle-manager/lcm-faq),
[Nutanix LCM API example](https://www.nutanix.dev/2024/09/02/nutanix-lcm-v4-apis-and-ncm-self-service-integration-update/)
and [PC Infrastructure Guide](https://www.nutanix.com/content/dam/nutanix/documents/certifications/prism-central-infrastructure.pdf).
Exact downloader interfaces, URLs and redirects are supplied configuration facts.

## TCP 2106 and release-specific documentation

Original records csv-0038, csv-0399 and csv-1299 retain their published fields.
The authenticated [LCM table and Ports Diagram](https://portal.nutanix.com/page/documents/ports-and-protocols?productType=LCM)
show PC → PE TCP 2106; the duplicate
[PC table](https://portal.nutanix.com/page/documents/ports-and-protocols?productType=Prism%20Central)
marks traffic two-way. A traffic marker alone does not prove independent reverse
TCP initiation. [Nutanix KB 20680](https://portal.nutanix.com/kb/000020680) explicitly
includes PE CVM → PCVM checks and bidirectional permission for Mercury/LCM
workflows on PC >= 7.3. The calculator retains both TCP 2106 initiating legs for
PC >= 7.3 with AOS >= 7.3; older or unrecognised combinations remain unresolved
until release-specific Nutanix evidence is supplied. The KB warns that a netcat
probe may be refused even when network permission exists.

PC 7.3+ proxy entries are not numerically treated as older than PC 2024.3.
The semantic release profile retains scoped 9361/9362/9463 listeners using the
PC table and [KB 12044](https://portal.nutanix.com/kb/000012044); unverified
semantic releases below 7.3 require clarification. Calendar releases keep their
explicit PC 2024.3 minimum. These are source reconciliations, not a vendor erratum
or compatibility certification. Other scoped resolutions cover the AOS 7.5+
Narsil 2121 exemption, published TCP/UDP 9440, Foundation HTTP image paths and
UDP DHCP. Original text and reference links remain in the exported evidence.

## Exactly what to enter for reply handling

Open **Configuration questions → Does the firewall track connections and matching
replies?** Keep **Not sure yet** until the firewall owner confirms TCP connection
tracking **and** matching IPv4 Echo replies across every firewall, router/switch
ACL, host firewall and microsegmentation policy on the selected paths.

Only after confirmation select **Stateful : tracks TCP connections and matching
ICMP Echo replies**, then complete the confirmation reference field:

```text
Scope: <cluster, endpoint pairs, zones and every enforcement point>.
Confirmed by: <team/reviewer>, <review date>.
Devices/policies: <device and rule IDs, including other ACLs>.
TCP: matching established replies tracked and allowed to the original client source port.
IPv4 ICMP: type 8/code 0 requests and matching type 0/code 0 replies tracked and allowed.
Routing/NAT/HA: <checked behaviour>; no uncovered stateless filter.
Evidence: <ticket/design/configuration reference>; live tests: <pending or actual results reference>.
```

Replace every placeholder. Selecting Stateful or pasting an unanswered template
cannot complete the matrix. Before deployment, policy/configuration review may
support confirmation while live tests honestly remain pending. The application
records the supplied statement; it does not authenticate it or run live tests.
For the example diagnostic requirement choose **IPv4 ping only**. TCP replies
return to the original client source port; they do not justify opening the server
service port on the client. Matching Echo Reply is type 0/code 0, not all ICMP.

If any filter is stateless or mixed, select **Stateless / ACL** and identify its
exact return directions, addresses, TCP server source port, actual client port
range and ICMP types/codes for a separately reviewed design. Automatic completion
remains blocked; no broad ephemeral range is guessed. Download the cluster-specific
firewall-team checklist from the same question.

## Saved profiles and exports

**Load company / site network profile** applies a bounded network profile containing shared
service endpoints, directory mode, scope/reference and reply-handling facts.
Check that its scope covers the current site and path. Profiles do not copy
cluster node inventory or source decisions. Unknown facts remain unknown.

- **Export matrix CSV:** generated address-set rules and completeness status,
  exact ports/ICMP, phase, direction, source IDs, requirement basis and reply basis.
- **Export full source coverage:** every original and supplementary entry, its
  classification/reason and unchanged source fields.
- **Export missing details:** configuration and vendor gaps.
- **Save configuration / Open configuration:** bounded JSON with inputs, source
  fingerprints, evidence and current decisions. Evaluator version 11 invalidates
  older source decisions while preserving inventory. File size and fields are
  validated; export cells neutralise spreadsheet formula injection.

Treat configurations and matrix exports as network inventory and store them in
your approved location. Credentials, keys and full packet captures are not needed.
Existing legacy request-format helpers remain compatibility code and are not the
current operator workflow. No server API, database migration or permission grant
is introduced; the existing administrator route boundary remains in force.

## Operator walkthrough: Foundation Central and ZTF

Use this sequence for a new cluster. **Load example** provides reserved addresses
for practice; **Load company / site network profile** loads your approved shared
network settings. Neither button confirms a real firewall path.

| View | What the operator enters | Why it is needed |
|---|---|---|
| Deployment & services | AHV and exact AOS/PC/Foundation versions; Foundation Central method; Prism Central, ZTF, jump-server and LCM selections | Selects the product and release conditions that apply. |
| Addresses | Separate host, CVM, BMC and VIP inventories; PC nodes/backplane; execution and web endpoints; jump server; services and zones | Gives each flow its actual callers and destinations. A VIP does not replace node interfaces. |
| Configuration questions | Site-profile scope; DNS/NTP/directory choices; DHCP/relay and hardware topology; Darksite URLs/downloaders; six ZTF paths; company requirements | Resolves configuration facts that a port list cannot supply. |
| Rules & gaps | Review the generated matrix, exclusions and outstanding inputs/vendor questions | Shows which permissions follow from the supplied configuration and what remains incomplete. |

For practice, retain AOS 7.6 and PC 7.3 in the supplied simulated example. Enter
the installed versions for a real deployment. The example includes these distinct
address groups; all are reserved documentation addresses:

| Component | Example addresses |
|---|---|
| CVMs / AHV hosts | 198.51.100.11–13 / 198.51.100.21–23 |
| PE VIP / data-services address | 198.51.100.10 / 198.51.100.30 |
| PC nodes / PC VIP | 192.0.2.21–23 / 192.0.2.20 |
| BMCs | 203.0.113.31–33 |
| ZTF execution / published UI | 192.0.2.50 / 192.0.2.51 |
| Windows jump server / Darksite repository | 192.0.2.70 / 192.0.2.80 |

The practice Darksite URL is `http://192.0.2.80/release`; verify any redirects and
download interfaces in the question. For a real site, copy the actual URL and
redirect configuration, including a non-default port if configured. Select the
exact CVM/PC interfaces that fetch the repository; do not use a VIP by assumption.

Answer each ZTF path separately. A configured integration does not establish that
every available path is used:

| Guided path | Supply when used |
|---|---|
| ZTF to Prism Element API | Execution caller, configured PE target and TCP port |
| ZTF to Prism Central API | Execution caller, configured PC target and TCP port |
| ZTF to Foundation API | Caller, target matching Foundation Central/VM/standalone FCA, and configured TCP port |
| ZTF to CVM SSH | Exact CVM/bootstrap targets, SSH port and required access phase |
| ZTF to BMC Redfish | Exact BMC targets and configured HTTPS port |
| Jump server to ZTF web interface | Approved jump source and published UI listener/port |

Each used path also requires a zone, access phase and configuration reference.
Mark unused paths explicitly. Use the section tooltips to identify the correct
system or interface; passwords and private keys are not required.

Leave reply handling **Not sure yet** for this walkthrough until a real scoped
confirmation exists. Download the checklist and give it to the firewall owner.
Missing configuration is information your team supplies; unresolved release-specific
vendor evidence is a different gap and must not be replaced by an invented answer.

## What the network team receives

Export the three CSVs together and retain the saved configuration internally:

| File | What it tells the network team |
|---|---|
| Matrix CSV | Source/destination address sets and zones, protocol, ports or ICMP types, direction, access phase, source IDs, requirement/reply basis and completeness status |
| Full source coverage | Every catalogue entry and supplementary requirement, its included/excluded/unresolved classification and reason, with original source fields |
| Missing details | Unanswered configuration questions and remaining documentation gaps |

A matrix exported while reply handling is unknown remains explicitly incomplete.
After the firewall owner confirms the full scope, enter its actual evidence and
re-export. A calculated complete matrix describes required permission; it does
not prove implementation, rule ordering, routing or successful live traffic.
The application does not submit anything to the network team or open a change.

## Example and verification limits

**Load example** uses reserved documentation addresses, simulated configuration
references, Foundation Central, ZTF-Orchestrator, PC 7.3/AOS 7.6, a Windows jump
server and an LCM Darksite repository. Reply handling starts unconfirmed. Enter
your actual builds and configuration; do not change versions merely to clear a gap.
Neither this example nor source accounting certifies product interoperability,
appliance installation or live firewall connectivity.

## Optional isolated Docker console

`npm run build:connectivity` builds a static light-mode calculator. Copy its
`connectivity.html` to `web/index.html` and its assets to `web/assets` alongside
`docker/connectivity-console`, then run `docker compose up -d --build` there.
This optional console binds loopback port 15210, runs unprivileged with read-only
storage and dropped capabilities, and has no host mounts or cluster API access.
The integrated application/appliance calculator remains at `/firewall-planner`.

## Maintainer verification

Run `node --test tests/firewall/*.test.cjs`, `npm run build`,
`npm run build:demo`, `npm run build:connectivity`, release-integrity pytest and
`tests/visual/connectivity-calculator.spec.ts` plus
`tests/visual/firewall-planner-access.spec.ts` against a non-demo local build.
Browser tests use reserved data and mocked authentication, not live credentials
or infrastructure. The public CI runs the catalogue/evaluator regression tests.
