# Checked PC image uploads

Source addendum. Automated verification uses isolated fixtures; no hardware acceptance is claimed. This extends creation checks, not the standalone image-description update.

In **Scripts 1.x > Upload Image (PC) > Config Wizard**, provide the PC credential reference, image name, HTTP(S) source, image type and explicit placement cluster names. Obtain the source file's SHA256 and size independently. Enable **Check existing objects before creation**, enter the exact PC UUID and acknowledge PC-wide scope. TLS verification defaults on; a per-run exception requires a reason. Generate and review YAML before normal submission and approvals.

```yaml
existing_entity_policy: verify-or-create
expected_pc_uuid: 00000000-0000-4000-8000-000000000001
acknowledge_pc_wide: true
verify_tls: true
pc_ip: pc.example.com
pc_credential: pc_admin
images:
  - name: tutorial-disk
    image_type: DISK_IMAGE
    url: https://images.example.com/tutorial.qcow2
    cluster_name_list: [cluster-01]
    # Replace these illustrative values with independently verified evidence.
    sha256: aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
    size_bytes: 4096
```

The guard requires the PC v4.0 image, cluster inventory and task APIs. It reads complete uncached inventories, binds PC identity and resolves placement names uniquely. A same-name image is skipped only when checksum, byte size, type, description and exact cluster locations match and identity/ownership are readable. Duplicate names, conflicting content or incomplete evidence stop before upload.

All inputs and existing matches are checked before the first creation. Missing images receive one v4 create request with a unique request identifier, followed by task completion and independent content readback. The guard does not overwrite or delete images, reimport content, replay a failed request, download the source itself or roll back unrelated work. On uncertainty, reconcile the recorded task and target image before any new run. Rechecking cannot eliminate races with another appliance or external writer; uniqueness is not guaranteed by this appliance's process lock.

Without the policy, existing saved configurations retain their original execution path. No pipeline, approval or recovery document is migrated. Completed work and the existing step 08-only recovery retry are not replayed or widened.

The console's supported-scope table separately identifies VPC/overlay, security policies, users/roles, protection policies/recovery plans and NCM/Calm gaps. Those creation/update adapters, broader VM/network/container updates and whole-pipeline reconciliation are not implemented by this addition. Exact PC and NCM versions are needed to validate version-specific contracts. Vendor-protected categories remain blocked.

API reference: [Nutanix v4.0 Image model](https://developers.nutanix.com/api/v1/sdk/namespaces/main/vmm/versions/v4.0/languages/python/ntnx_vmm_py_client.models.vmm.v4.content.Image.html).
