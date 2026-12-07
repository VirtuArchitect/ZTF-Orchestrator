# Workflow 1.x existing-object checks: PC 2024.2.0.5+

Source addendum. NCM Self-Service/Calm is a separate scope. Validation uses isolated
fixtures, not a live Prism Central or a completed hardware acceptance test.

## Operational contract

Checking is opt-in. Existing saved YAML, pipeline definitions, approvals and completed
jobs are not rewritten. Without `existing_entity_policy`, legacy execution is retained.
With it, an absent object may be created, an exact readable match is skipped, and
different, ambiguous, changing or unreadable evidence stops execution. A matching
name alone never permits a skip or overwrite. Check each creation step; this does
not make password changes, imaging or an entire pipeline safe to replay.

| Creation action | Checked contract |
|---|---|
| PE/PC VMs, PE/PC cluster VLAN subnets, PE containers | Existing managed-property guards; creation-only fields still require manual reconciliation |
| PC USER categories | Explicit v3 key/value contract or existing v4.0 contract; protected keys are blocked |
| PC images | Explicit v3 or existing v4.0 contract; independent SHA256, exact byte size, type and placement readback required |
| PC address/service groups | v3 synchronous acknowledgement plus full requested-property readback |
| PC security policies | Pinned Workflow 1.x v3 rule model, exact list/rule comparison; no implicit rule update |
| PC protection policies/recovery plans | v3 spec/status comparison; exact readable dependencies and remote PC identities required |
| Regular PC VPCs | v3 name/description, IPv4 routable prefixes and DNS IPs; unsupported properties stop execution |

Only v3 is offered for the newly guarded named-entity actions. Select it before
execution; there is no fallback after a rejected request. The target must provide
readable PC UUID/version evidence, complete paginated inventories and the documented
response contract. Missing fields or unsupported features fail closed. New checked
actions serialize within the appliance; another appliance/external writer can still
race an inventory read. Readback detects collisions; this is not a distributed lock.

## Prepare a checked step

In **Scripts 1.x > Config Wizard**, select **Check existing objects before creation**.
For PC-wide actions, choose **v3: PC 2024.2.0.5+**, enter the actual PC UUID,
acknowledge the scope, generate and review YAML, then use normal Governance and
execution confirmation. Example additions:

```yaml
existing_entity_policy: verify-or-create
pc_api_version: v3
expected_pc_uuid: 00000000-0000-4000-8000-000000000001
acknowledge_pc_wide: true
verify_tls: true
```

TLS defaults on. An exception requires a per-run reason in the reviewed YAML.
The image contract still requires target-readable SHA256 evidence: a source checksum
alone or a target reporting only SHA1/MD5 cannot establish a verified image match.
For cross-PC protection/recovery inputs, each `remote_azs` entry also needs its own
`expected_pc_uuid` alongside the existing credential reference. Ambiguous local or
remote cluster/group names stop execution before creation.

**Configure Prism Central** accepts the policy only for creation settings:
`categories`, `address_groups`, `service_groups`, `security_policies`,
`protection_rules`, `recovery_plans` and their remote-site references. Keep passwords,
identity changes, service enablement and other product operations in separate steps.
Mixed checked inputs are rejected rather than silently dropping settings. VPC
creation uses its separate script. Previously saved Configure PC files are unchanged.

## Optional reviewed correction

In **Configure > Review Existing Objects**, select **PC 2024.2.0.5+ description (v3)**.
Choose VM, subnet, image, VPC, security policy, protection policy or recovery plan.
Supply exact PC/object UUIDs and current name, acknowledge the PC-wide scope and
preview. The adapter requires a complete current object and integer `spec_version`.
Only description changes; the fetched specification, ownership and associations are
preserved. Obtain exact-plan approval where Governance requires it and type
`UPDATE PC V3 DESCRIPTION <object UUID>`. Task completion and protected-property
readback are mandatory. New version-6 plans cannot use old approvals. Existing v4
plans and their limits remain unchanged.

Select **PC 2024.2.0.5+ name (v3)** for a name-only correction of the same seven
entity types. Supply the new name and acknowledge external name-based references;
they are not rewritten. Complete PC-wide inventories must be readable and settled,
with no current/requested-name collisions, before preview, submission and readback.
Confirm with `RENAME PC V3 OBJECT <object UUID>`.

Select **PC 2024.2.0.5+ powered-off VM CPU / memory (v3)** for an ordinary AHV VM.
Supply its exact cluster UUID, CPU sockets, cores per socket and memory in whole
GiB (entered as MiB). Increases and explicitly acknowledged reductions are supported;
confirm with `RESIZE PC V3 POWERED-OFF VM <object UUID>`. The VM must already be OFF,
unprotected, and have readable standard CPU/NUMA, GPU, vTPM, agent and memory-overcommit
evidence. Missing safety evidence blocks execution. No shutdown or power action is
performed. Disk/NIC identities, topology, ownership and the rest of the fetched
specification are preserved. Coordinate with other administrators: spec_version
protects the specification, but an independent power operation is not a distributed
lock. Do not schedule simultaneous external power or configuration changes.

These new operations use version-7 plans and fresh approval where required.
No version-1 through version-6 plan/approval is converted. Creation-only guest,
image-source and power-transition inputs block the correction to prevent replay.
Existing ownership must be readable, system-defined objects are blocked, and every
write is followed by task verification and protected-property readback. A lost
acknowledgement never triggers another write. The target must expose the documented
conditional v3 update contract; local fixtures do not certify live interoperability.

This is the bounded override: it never replaces an object or automatically changes
rules, routing, retention, disk/NIC content, passwords or permissions. Such conflicts
need a separately authorized migration or administration procedure. IAM, identity
providers, Objects, NKE/NDB and other product-specific provisioning have no generic
override. NCM blueprint reconciliation remains separate.

## Interrupted execution and preservation

New PC checked creations persist hashed intent and request/task/object identity in
`runtime-state/workflow-pc-creation-journal.json` before writes. The existing image
journal is retained. These non-secret sidecars require the normal data-volume backup,
not only PostgreSQL. Lost acknowledgement, failed tasks, deleted completed objects or
changed intent block resubmission. Never delete journal entries to force a retry.
Reconcile the original task/object manually. Reviewed updates retain the existing
terminal-job reconciliation path; they never rerun the original pipeline.

Pipelines, approvals, completed recovery work and the eligible step 08-only retry are
preserved. No migration or new runtime dependency is introduced. Read-only fixture
tests do not establish interoperability with every later PC release; target
capability checks remain mandatory.

References: [Nutanix v3 API](https://www.nutanix.dev/api_reference/apis/prism_v3.html),
[Nutanix v4 version requirements](https://www.nutanix.dev/api-reference-v4/).
