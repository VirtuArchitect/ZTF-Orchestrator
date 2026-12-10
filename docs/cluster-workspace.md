# Cluster-centred operational workspace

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
