# Fleet Operations and Deployment Handover Operational Guide

ZTF-Orchestrator v1.8.5, application source 0251e74. Reviewed 13 December 2026.

Use this guide to review saved work across datacentres, inspect the correct
cluster and produce an evidence-based handover. These features require an
administrator account. Operator and Viewer permissions remain unchanged in the
assigned-cluster Operations workspace.

The examples use the actual console in light mode with fictional records.
They demonstrate the interface, not a live deployment, recovery rehearsal,
hardware acceptance or fresh Prism health assessment.

## 1. Before you start

1. Confirm the installed build includes Fleet Operations and deployment handover reporting.
2. Sign in as an administrator. Select light mode if you want to follow the illustrations.
3. Open **Clusters** and locate the existing managed cluster record.
4. Confirm its saved datacentre, pipeline and recovery profile associations through the existing record editor when needed. A saved association is not independent proof of an infrastructure target.
5. Keep existing execution controls in place. Opening a page, selecting clusters or generating a report does not approve or submit an action.

Fleet and handover views read saved appliance records. They do not resolve
credentials, connect to Prism or Foundation, collect health, run a deployment,
approve an action or retry a recovery stage. Their use does not change credential
references, pipelines, approvals, completed work or the eligible final registration retry.

## 2. Open and understand Fleet Operations

Open **Workspace > Fleet Operations**. The totals show managed clusters,
clusters requiring review, distinct linked active jobs and distinct linked
pending approvals. A shared job or approval is counted once in fleet totals,
although its association may appear under several clusters.

| Information | How to interpret it |
| --- | --- |
| Saved definition | Requested pipeline stages are available, without durable completion receipts for this cluster. |
| Recovery snapshot | Stage sequence and recorded results come from the retained recovery run. |
| Not recorded | A durable record is unavailable. This does not mean success or failure. |
| Evidence time or age | Time associated with retained observations, not the result of a fresh health collection. |
| Suggested review | A link to an existing review destination, not an instruction that has already been executed. |

Filename matches do not establish ownership, execution or completion. Do not
infer that a successful job with a matching file completed this cluster's stage.

## 3. Filter the fleet

1. Choose **Datacentre** to focus on one site, or retain **All datacentres**.
2. Use **Show** to select all clusters, needs review, linked active jobs or linked pending approvals.
3. Enter a cluster name or owner under **Find a cluster**.
4. Read the resulting rows and the recorded retrieval time.
5. Use **Refresh saved records** when the saved information needs reloading. This does not contact infrastructure.

Filters and cluster selection are represented in the URL and survive browser
refresh. Check results do not survive refresh and must be requested again.

## 4. Select targets and run saved record checks

1. Select the required cluster rows. Up to 50 clusters may be checked in one request.
2. Read the selection count. A count **outside this view** means selected clusters are hidden by the current filters.
3. Choose **Review selected targets** and verify every selected cluster name and datacentre.
4. Clear unwanted selections before continuing. Selection does not grant execution approval.
5. Choose **Run saved record checks** above the cluster table after reviewing the selection.
6. Read each result and its explanation. Inspect missing or stale information in the linked original record.

Checks inspect saved pipeline/recovery links, referenced configuration file
availability, recorded PE reference/baseline presence and retained evidence age.
They do not read secret values, authenticate, test connectivity, validate raw
configuration content or establish readiness for an infrastructure change.

| Result | Operator response |
| --- | --- |
| Pass | The stated saved-record condition passed. Read its scope before drawing a conclusion. |
| Review or missing information | Inspect the saved association or evidence in its existing operational screen. |
| Not checked | The check did not establish the condition. Arrange separate verification when required. |
| Records changed or became unavailable | Refresh the fleet, review the exact selection again and repeat the checks. |
| More than 50 selected | Reduce the selection and run separate batches. Targets are not silently truncated. |

General health advisories, including licensing and initial password warnings,
are not a blanket configuration blocker. The existing action-specific preflight
still determines whether a particular change can proceed.

## 5. Follow the existing review destination

Use the suggested review to open the existing cluster workspace, pipeline,
Approval Gates or retained recovery run. This navigation does not submit work.

For a recovery showing seven of eight stages recorded complete, inspect the
retained run. Do not create a replacement run or replay successful stages just
to obtain a report. The existing eligible final registration retry remains
subject to reconciliation, required evidence and the existing approval checks.

## 6. Generate an internal deployment handover

1. Open **Clusters > Open workspace** for the selected cluster.
2. Inspect **Activity & evidence** to understand the linked jobs and approvals.
3. Choose **Generate deployment handover** in the cluster workspace. This opens the report screen; it does not submit a deployment.
4. Leave **Anonymise names, configuration filenames and record references for external sharing** unchecked for an internal identified report.
5. Leave **Linked recovery run reference (optional)** blank to use the latest linked run by recorded timestamp. To inspect earlier work, enter a run reference linked to the same recovery profile.
6. Choose **Generate deployment handover** and inspect the preview.

Internal reports show the actual saved pipeline and workflow names plus each
stage's configuration filename. Repeated **Configure Cluster** stages remain
distinguishable by filename. Do not enable sharing mode when you need these
operational names.

The selected run supplies its retained execution sequence even when the current
pipeline was edited, deleted or relinked. The report distinguishes that historical
sequence from the current requested definition. Receipts from different runs are
not combined into an invented successful sequence.

## 7. Interpret the handover evidence

| Report information | Meaning and limit |
| --- | --- |
| Requested configuration | Saved associations and definitions. These are not proof that the settings were applied. |
| Recorded execution | Explicit linked job and stage receipts for the selected run. Missing receipts stay unrecorded. |
| Retained observations | Previously saved evidence with its timestamp. This is not a new infrastructure assessment. |
| Recorded acceptance | A dated operator attestation, when present. It is not fresh technical verification. |
| Outstanding review | Information or acceptance that still needs independent operational review. |

A successful job does not establish operational acceptance. Workload restore,
licensing, credential custody and site acceptance require the responsible teams'
separate review. The handover generator does not record acceptance.

## 8. Prepare an externally shareable report

1. Enable **Anonymise names, configuration filenames and record references for external sharing**.
2. Generate a new report. Changing options discards the previous preview and download snapshot.
3. Confirm aliases such as **Pipeline 1**, **Workflow 1** and **Configuration file 1** replace the internal fields.
4. Review the report before sharing. Dates, statuses and other operational metadata can still be sensitive.

Both modes exclude raw YAML, passwords, credential references, endpoint addresses,
logs and free-text acceptance notes. Internal mode still includes selected names,
configuration filenames and owner details. Anonymisation is not a substitute for
the organisation's information-sharing review.

## 9. Download HTML, JSON and PDF

1. Generate the required report with the correct options.
2. Choose **Download branded HTML** for a self-contained report.
3. Choose **Download JSON evidence** for the companion structured evidence from the same snapshot.
4. Retain the displayed **JSON evidence SHA-256** with the files. It identifies the canonical exported JSON evidence and is not a digital signature. Reformatting the JSON file can change its ordinary file checksum.
5. Choose **Print / Save as PDF**. Set paper to **Letter**, scale to **100%**, background graphics **on**, and browser headers/footers **off**.
6. Inspect all pages before saving. Keep the approved ZTF cover, document headers, footers, navy tables and page numbers. Body text remains selectable.
7. Store the report and companion evidence with the approved change or handover record.

The cover uses the original lossless 1836 x 2376 artwork, equivalent to 216 dpi
on Letter paper. The report does not use a website thumbnail as its printed cover.

## 10. Troubleshooting

| Symptom | Recommended action |
| --- | --- |
| Fleet or report unavailable to an Operator or Viewer | Use the assigned-cluster Operations workspace. These administrator views do not broaden role permissions. |
| Cluster absent | Inspect the managed record and associations through Clusters. Do not infer the target from a filename. |
| No recorded deployment or stages | Check explicit linked jobs and durable receipts. Generation cannot create missing execution evidence. |
| Pipeline 1 and Workflow 1 instead of actual names | Sharing mode is enabled. Disable anonymisation and regenerate for an internal identified report. |
| Same workflow repeated | Read the configuration filename for each internal report stage. Repeated workflows can perform different saved actions. |
| Run reference rejected | Use a run linked to this cluster's recovery profile, or leave the field blank for the latest linked run. |
| Saved record checks unavailable or conflicting | Refresh, review the exact targets and retry the record checks. No infrastructure action was submitted. |
| Report generation fails | Resolve the saved-record issue and regenerate. Do not retry a deployment to repair a report preview. |
| Cover or print output unclear | Use Letter, 100% scale, background graphics on and browser headers/footers off; inspect the saved PDF at normal viewing size. |

## 11. Operational handover checklist

- Confirm the cluster, datacentre, selected run and report generation time.
- Distinguish current requested configuration from retained execution receipts.
- Read unrecorded conditions and outstanding review items.
- Review any acceptance statement and its recorded date.
- Confirm internal or anonymised sharing mode is appropriate.
- Retain HTML, JSON and PDF from the same report snapshot.
- Keep recovery reconciliation, approvals and completed work in their existing workflows.

## Console illustrations

The following captures show the actual local Docker console with fictional records.
No live infrastructure is connected.

![Fleet overview and saved associations](assets/fleet-handover/fleet-overview.png)

![Review the exact selected clusters](assets/fleet-handover/exact-selection.png)

![Saved record checks and their scope](assets/fleet-handover/saved-checks.png)

![Internal report with workflow names and distinct filenames](assets/fleet-handover/handover-stages.png)

![Explicit anonymised sharing mode with aliases](assets/fleet-handover/handover-aliases.png)

## Source and verification

Reviewed against application commit 0251e748ccb02e2cef3326b6ae19f45979343b04:
FleetOperations.tsx, ClusterCentre.tsx, DeploymentHandover.tsx,
fleet_operations.py and deployment_handover.py. Automated source/API/browser
checks and local Docker verification are separate from live site validation.
