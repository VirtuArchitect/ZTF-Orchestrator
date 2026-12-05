# Review Existing Objects Quick Guide

Guide ID: `QG-W-review-existing-objects`. Reviewed: 05 December 2026. Image-description addendum follows the current controlled-UAT source.

Status: Current source addendum. PC v4.0 VM descriptions, eligible powered-off VM resource increases, VLAN subnet descriptions and PC-wide USER-category/image descriptions. This is separate from the preserved November Word/PDF collection.

## Purpose

Review exact differences and apply a separately confirmed supported PC metadata correction or eligible powered-off VM resource increase. Existing creation checks, YAML, pipelines, approvals and completed recovery work remain unchanged. This workflow does not rewind a pipeline or broaden the eligible step 08-only recovery retry.

## Prerequisites

Use an Orchestrator administrator and a saved PC credential with permissions for the selected operation. Confirm your PC supports its v4.0 API and returns an ETag. Real PC/AOS interoperability and lab acceptance remain separate from fixture tests. Read [Using the quick guides](../using-the-guides.md) before execution.

## Required inputs

Provide the HTTPS PC endpoint, saved credential reference, exact PC UUID, cluster UUID, VM UUID, expected VM name and requested description. A name alone cannot identify a target. Optionally reference an existing terminal job to link evidence without restarting it. TLS verification defaults on; an exception needs an explicit per-run reason included in the reviewed plan.

## Procedure

1. Open Configure > Review Existing Objects, or the matching Workflows entry.
2. Select the update operation and saved credential reference, then supply its exact target identities and requested values. No password is entered into the plan.
3. Choose Preview changes (read-only). Review the before/after description, scope, decision, ETag and expiry. The preview reads the target and saves local review evidence; it does not modify the VM.
4. If Settings > Governance requires approval, request approval for this exact plan from a different current administrator. Existing approvals cannot authorize a different plan.
5. Type the displayed operation-specific confirmation and exact object UUID. Apply once and monitor Jobs / Queue. A lost acknowledgement must be resolved using the recorded plan/job, not a second update.
6. Verify task success and the description readback. Download the reviewed evidence if required by your operating procedure.

## Validation and expected result

A matching description returns ALREADY_CONFIGURED without a write. A successful correction returns UPDATED_AND_VERIFIED after task/readback checks. Only the operations in the current support matrix are enabled; destructive replacement is unsupported. The public demo is simulated and cannot approve or apply changes.

## Failure and recovery

An expired plan, changed target, rejected ETag or changed approval requires fresh review. An uncertain submission remains consumed: use Reconcile task (read-only) to inspect its recorded task. Missing task identity requires manual target investigation. There is no automatic write replay, rollback, pipeline restart or reuse of completed recovery approval.

## Evidence to capture

Retain exact target UUIDs, reviewed before/after values, ETag, plan/job/approval IDs, TLS policy, task result and final readback. Keep passwords outside exported evidence. The following light-mode example was captured 04 December 2026 from application source `2b92faa`. It uses synthetic records with external networking blocked and is not evidence of a successful run.

![Simulated Review Existing Objects workspace in light mode](../../assets/quick-guides/2026-12-04/workflows-review-existing-objects.png)

## References

- [Supported scope and safeguards](../../../README.md#reviewed-existing-object-updates)
- [Quick guide index](../README.md)

## PC-wide image description

Select **PC-wide image description**. Enter the exact PC UUID, image UUID and expected
image name, then acknowledge the PC-wide scope. Use a saved PC credential and keep
TLS verification enabled, or record the normal per-run exception. Preview and review
the description change; obtain an exact-plan approval when Governance requires it.
Type `UPDATE PC IMAGE DESCRIPTION <image UUID>` and apply once. Verify the task and
readback. Readable disk/ISO type, checksum, positive size, owner, categories, locations
and ETag are required. Content, source, owner, category and location drift blocks
verification. The adapter does not upload, import, replace or rename an image and
is not an image-creation duplicate guard. Existing completed work is never replayed.
Version-specific hardware acceptance remains separate from fixture tests.
