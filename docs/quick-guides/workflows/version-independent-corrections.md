# Reviewed name and powered-off resource corrections

Source addendum. These operations reuse the existing conditional PC v4.0 endpoints. They do not require new PC/NCM version details to implement; the installed target must still support the documented v4.0 contracts. Automated acceptance is fixture-based; no live cluster or hardware validation is claimed.

Open **Configure > Review Existing Objects** and choose one of:

| Operation | Exact scope | Allowed change |
| --- | --- | --- |
| Powered-off PC AHV VM resize (including reductions) | PC, cluster and VM UUID | CPU sockets, cores per socket and memory; explicit guest/application requirements acknowledgement |
| PC AHV VM name | PC, cluster and VM UUID | Ordinary VM display name only; no guest hostname change |
| PC VLAN subnet name | PC, cluster and VLAN-subnet UUID | Display name only; no VLAN ID, IP, DHCP, routing or switch changes |
| PC-wide image name | PC and image UUID, plus PC-wide acknowledgement | Name only; checksum, content, description, owner, categories and locations remain unchanged |

1. Select the saved credential reference and exact current identity. TLS verification defaults on; a bypass reason is part of the reviewed intent.
2. For a resize, the VM must already be powered off, ordinary, unprotected and have readable standard CPU topology. Agent/infrastructure VMs, passthrough, pinning, GPU, vTPM and migration state are blocked. The workflow never shuts down or starts the VM. Verify guest/application requirements before acknowledging reductions; target capacity and guest compatibility are not inferred by the appliance.
3. For a name change, provide the new name and acknowledge external name-based references. The workflow reads complete PC-wide inventory before planning and again before submission. Case-insensitive collisions with another object's current/requested name, ambiguous identities and incomplete inventory block the operation. Cluster-scoped object selection still uses the exact cluster UUID. External references and saved configurations are not rewritten.
4. Preview the exact before/after fields. Review the impact and plan evidence. New operations use version-5 plans; old version-1/2/3/4 approvals cannot authorize them.
5. Obtain independent exact-plan approval where Governance requires it, then type the operation-specific confirmation and UUID. Existing increases-only plans retain their original limits and wording.
6. Monitor Jobs / Queue. Submission persists uncertainty before a conditional request. Task success and protected-property readback are required. No image source, VM source, guest-customisation input or power transition is replayed.
7. If monitoring is interrupted, reconcile the original task after its original job is terminal. A failed task, unknown state, drift or unreadable protected field cannot be marked successful. No update is resubmitted and historical job results are retained.

Name checks are not a distributed uniqueness transaction. Another appliance or external writer can race them; post-task inventory and readback detect conflicts and leave the operation unresolved. Very large/incompatible inventories fail closed.

## Checked image import interruption

Checked PC image upload now stores a non-secret submission journal under `ZTF_DATA_DIR/runtime-state/pc-image-creation-journal.json`. The record is durably written before submission and binds a hashed PC/name key, intent digest, request/task identity and verified image identity. Source URLs and credentials are not stored in it.

If the image remains absent after a previous submission, a subsequent run stops instead of submitting another import. A known successful original task plus exact content readback can reconcile locally without another mutation. Missing acknowledgement/task identity, failed or running tasks, changed intent/ownership or a deleted completed image require manual investigation. Do not remove journal entries to force a retry. The appliance's normal data-volume backup includes the journal; PostgreSQL-only backup does not include this runtime sidecar. Unreadable/full evidence storage fails closed.

## Preserved boundaries

Existing pipeline definitions, saved YAML, approval records, completed recovery steps and the step 08-only retry are not migrated, rewritten or replayed. The standalone review workflow remains admin-only and cannot be inserted into a pipeline. No runtime dependency is added.

Automatic shutdown, guest-customisation replay, destructive replacement and automatic whole-pipeline replay remain blocked to preserve workloads and completed work. New entity families and disk/NIC, routing, ownership/association and content operations need their own validated API/dependency contracts; these changes do not claim generic overwrite support or full issue #131 completion.

References: [VM v4.0 API](https://developers.nutanix.com/api/v1/sdk/namespaces/main/vmm/versions/v4.0/languages/python/ntnx_vmm_py_client.api.vm_api.html), [Image v4.0 model](https://developers.nutanix.com/api/v1/sdk/namespaces/main/vmm/versions/v4.0/languages/python/ntnx_vmm_py_client.models.vmm.v4.content.Image.html).
