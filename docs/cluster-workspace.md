# Cluster Workspace Operational Guide

Updated source adds **Clusters > Open workspace** for each managed cluster
record. Administrators can select a datacenter and cluster, then inspect its
deployment, linked configuration pipeline, recovery context, activity and
approval associations together. The Overview page's managed-cluster table also
links to the workspace.

The next-action panel opens the existing review screen. It does not submit a
workflow, decision, retry or health collection. The cluster and selected tab
are retained in the URL, including after a browser refresh.

## Recorded results and unknown states

- Register and link a cluster through the existing cluster record editor.
- Pipeline stages come from the linked saved definition. If the linked recovery
  run has a saved sequence for that pipeline, its retained sequence and recorded
  results are displayed instead, explicitly labelled as a recovery snapshot.
- A successful job with the same configuration filename is a navigation hint,
  not proof that this cluster or pipeline stage completed. Missing durable
  receipts remain **Not recorded**.
- Deployment status comes only from an explicitly linked recovery deployment
  job. Unlinked deployments are not automatically inferred or attached.
- PE observations retain their recorded time; this workspace neither refreshes
  PE health nor uses general cluster alerts to gate configuration.
- Approval associations do not authorise a new action. Expiry is calculated for
  display without rewriting the existing approval record.
- Missing records and refresh failures remain visible. Review stale information
  in its original operational screen before proceeding.

## Existing actions and handover

For the branded ZTF report, choose **Generate deployment handover** in the cluster
workspace. The [Fleet Operations and Deployment Handover Operational Guide](fleet-operations-handover.md)
explains internal names, explicit anonymised sharing, selected recovery runs,
HTML/JSON downloads and Letter PDF export. This is separate from the short text
summary below. Both read saved records without submitting infrastructure actions.

Open saved pipelines, job details, Approval Gates or the retained recovery run
from their links. These destinations retain their existing permissions,
confirmations and approval checks. The pipeline link focuses its existing
definition; it never opens an execution modal automatically.

**Activity & evidence > Download handover summary** produces a local text
summary of recorded status and the suggested next review. It excludes raw YAML,
credential references, job output and endpoint credentials. It is not a fresh
health report, acceptance record or workload-restoration result.

## Preservation and access

The additive GET endpoint reads existing records without creating a migration,
rewriting pipeline definitions, refreshing recovery state or replaying stages.
Completed recovery work, approval records and the eligible step 08-only
registration retry remain under the existing recovery service.

This administrator view does not broaden Operator or Viewer permissions. Those
roles continue to use their assigned clusters and reviewed actions in the scoped
Operations workspace. No live infrastructure request occurs on navigation.

## Quick start

1. Sign in as an administrator and open Clusters.
2. Locate the managed record. If absent, use Add cluster record and link the existing pipeline and recovery profile. Keep the existing automation definitions intact.
3. Choose Open workspace beside the cluster. Select its datacenter and cluster from the controls.
4. Review Overview and the suggested next review. Unknown deployment status means no deployment job is explicitly linked; it does not mean deployment failed.
5. Open Configuration pipeline. A saved definition supplies the stage list; retained recovery receipts supply completion where available.
6. Open Recovery to inspect the saved run and follow Review existing recovery run when reconciliation is required. Do not start a replacement run to recover the view.
7. Open Activity & evidence to follow linked jobs and approval records or download the handover summary.
8. Refresh the browser to retain the selected cluster and tab. Explicitly opening an existing action still requires its usual review and approval process.

## Troubleshooting

| What you see | Meaning and operator response |
| --- | --- |
| No managed clusters | Add a cluster record through Clusters and link existing automation. This is a local record, not a deployment. |
| No pipeline or recovery profile linked | Edit the managed record. The workspace does not guess ownership from names or files. |
| Not recorded | No durable stage receipt is available. Review the originating job and recovery run; do not mark a stage complete from a matching filename. |
| Unknown deployment | No explicitly linked deployment job is available. Inspect the retained run and job records. |
| Previously displayed records may be stale | Retry Refresh records when the application is available. Review the original operational screen before proceeding. |
| Cluster record no longer available | Return to Clusters and select a current record. Existing automation is not deleted by navigation. |
| Operator or Viewer cannot open this page | Use the assigned-cluster Operations workspace. This administrator view does not broaden permissions. |

## Console examples

These are actual light-mode console captures with anonymised simulated records.
No live cluster is connected and no workflow is submitted.

![Cluster workspace overview](assets/cluster-workspace/overview.png)

![Saved configuration pipeline and recorded results](assets/cluster-workspace/pipeline.png)

![Retained recovery run](assets/cluster-workspace/recovery.png)

![Activity and handover evidence](assets/cluster-workspace/history.png)
