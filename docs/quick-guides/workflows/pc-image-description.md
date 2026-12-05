# PC-wide image description quick guide

Reviewed: 05 December 2026. Controlled-UAT source addendum; this does not replace the dated PDF collection. Version-specific hardware acceptance remains separate from fixture tests.

1. Sign in as an administrator and open **Configure → Review Existing Objects**.
2. Select **PC-wide image description**. Enter the PC HTTPS endpoint, a saved PC credential reference, exact PC UUID, exact image UUID and expected image name.
3. Acknowledge the PC-wide scope. Categories and images belong to Prism Central across clusters; a cluster UUID does not narrow this image operation.
4. Enter the requested description (up to 1,000 characters). Keep TLS verification enabled, or record the existing audited per-run exception. An optional terminal job reference links evidence without restarting that job.
5. Choose **Preview changes (read-only)** and review the exact before/after description, identity, ETag and expiry. Preview saves local review evidence but does not modify the target.
6. Obtain the exact-plan approval from a different current administrator when Governance requires it. Old approvals cannot authorize a different intent.
7. Type `UPDATE PC IMAGE DESCRIPTION <image UUID>` and apply once. Monitor Jobs / Queue and verify the task plus description/protected-property readback. A matching description reports ALREADY_CONFIGURED without a write.
8. For uncertain results, inspect the recorded plan/job. Reconcile only the recorded task after the original job finishes. Lost acknowledgement, failed tasks or protected-property drift require investigation; never repeat an uncertain update merely because the browser disconnected.

Readable disk/ISO type, checksum, positive size, owner, categories, locations and ETag are required. Content/checksum, source, owner, categories and locations must remain unchanged. The adapter does not upload, import, replace or rename an image and is not an image-creation duplicate guard. Existing pipelines, approvals, completed recovery work and the eligible step 08-only retry are retained.

See the [current support matrix](../../../README.md#reviewed-existing-object-updates) and [security review](../../security/pc-image-description-review.md). The existing [Review Existing Objects quick guide](review-existing-objects.md) and its 04 December PDF retain their original dated VM-description scope.
