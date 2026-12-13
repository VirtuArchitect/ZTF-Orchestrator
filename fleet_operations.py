"""Read-only fleet records and bounded checks of saved appliance metadata.

No secret resolution, infrastructure clients, execution or persistence callbacks.
"""
from collections import defaultdict
from datetime import datetime, timezone

from cluster_operations import observation_diagnostics
from cluster_workspace import ACTIVE, project, timestamp
from disaster_recovery import RecoveryError

MAX_SELECTION = 50


def index_records(rows):
    indexed = {row['id']: row for row in rows}
    if len(indexed) != len(rows):
        raise ValueError('Ambiguous saved record IDs')
    return indexed


def build(state, pipelines, recovery, jobs, approvals):
    """Index durable associations once; filenames never assign jobs to a cluster."""
    index_records(state['clusters'])
    pipelines_by_id = index_records(pipelines)
    profiles = index_records(recovery['profiles'])
    jobs_by_id = index_records(jobs)
    runs_by_profile, approvals_by_pipeline, approvals_by_job = (defaultdict(list) for _ in range(3))
    approvals_by_id = index_records(approvals)
    for run in recovery['runs']:
        runs_by_profile[run['profileId']].append(run)
    for approval in approvals:
        if approval.get('pipelineId'):
            approvals_by_pipeline[approval['pipelineId']].append(approval)
        if approval.get('jobId'):
            approvals_by_job[approval['jobId']].append(approval)
    collected = datetime.now(timezone.utc).isoformat()
    all_active, all_pending, rows = set(), set(), []
    for cluster in state['clusters']:
        pipeline = pipelines_by_id.get(cluster.get('pipelineId'))
        profile = profiles.get(cluster.get('recoveryProfileId'))
        runs = runs_by_profile.get(profile['id'], []) if profile else []
        job_ids = {value for run in runs for value in (run.get('deploymentJobId'), run.get('currentJobId')) if value}
        job_ids.update(s['jobId'] for run in runs for s in run.get('steps', []) if s.get('jobId'))
        linked_jobs = [jobs_by_id[j] for j in job_ids if j in jobs_by_id]
        linked_approvals = {a['id']: a for a in approvals_by_pipeline.get((pipeline or {}).get('id'), [])}
        for job in job_ids:
            linked_approvals.update((a['id'], a) for a in approvals_by_job.get(job, []))
        for run in runs:
            if run.get('approvalId') in approvals_by_id:
                a = approvals_by_id[run['approvalId']]
                linked_approvals[a['id']] = a
        view = project(cluster['id'], {'clusters': [cluster]}, [pipeline] if pipeline else [],
                       {'profiles': [profile] if profile else [], 'runs': runs}, linked_jobs, list(linked_approvals.values()))
        active = {j['id'] for j in linked_jobs if j.get('status') in ACTIVE | {'pending', 'starting'}}
        pending = {a['id'] for a in linked_approvals.values() if a.get('status') == 'pending'
                   and (not timestamp(a.get('expiresAt')) or timestamp(a['expiresAt']) >= timestamp(collected))}
        all_active.update(active)
        all_pending.update(pending)
        run = view['recoveryRun']
        open_recovery = bool(run and run['status'] not in {'accepted', 'closed_reconciled'} and run['status'] not in ACTIVE)
        missing_links = bool((cluster.get('pipelineId') and not pipeline) or (cluster.get('recoveryProfileId') and not profile))
        state_label = (run['status'].replace('_', ' ') if run else 'Linked jobs active' if active else
                       'Awaiting approval' if pending else 'Saved definition' if pipeline else 'No linked pipeline')
        rows.append({
            'id': cluster['id'], 'name': cluster['name'], 'datacenter': cluster.get('datacenter', ''),
            'owner': cluster.get('owner', ''), 'state': state_label,
            'needsReview': bool(pending or open_recovery or missing_links),
            'activeJobIds': sorted(active), 'pendingApprovalIds': sorted(pending),
            'pipeline': ({k: view['pipeline'][k] for k in ('id', 'name', 'source', 'completedStages')}
                         | {'totalStages': len(view['pipeline']['stages'])}) if view['pipeline'] else None,
            'recoveryRun': ({k: run[k] for k in ('id', 'status', 'completedSteps', 'totalSteps')} if run else None),
            'deploymentStatus': (view['deployment'] or {}).get('status') or 'not_recorded',
            'evidence': observation_diagnostics(cluster.get('observation'), collected),
            'nextReview': view['nextAction'],
        })
    return {'revision': state['revision'], 'collectedAt': collected, 'clusters': rows,
            'summary': {'clusters': len(rows), 'needsReview': sum(r['needsReview'] for r in rows),
                        'activeJobs': len(all_active), 'pendingApprovals': len(all_pending)}}


def check_records(cluster, pipelines, recovery, config_exists, reference):
    checks = []

    def add(identity, label, status, detail):
        checks.append({'id': identity, 'label': label, 'status': status, 'detail': detail})

    pipeline = next((p for p in pipelines if p['id'] == cluster.get('pipelineId')), None)
    add('pipeline', 'Saved pipeline link', 'pass' if pipeline else 'review' if cluster.get('pipelineId') else 'not_checked',
        'The linked definition exists. Targets and execution approval still require workflow review.' if pipeline else
        'The linked definition is unavailable; review the saved cluster link.' if cluster.get('pipelineId') else 'No pipeline is linked.')
    names = set(cluster.get('configFiles', []))
    names.update(s['configFile'] for s in (pipeline or {}).get('steps', []) if s.get('configFile'))
    missing = sum(not config_exists(name) for name in names)
    add('configs', 'Saved configuration files', 'review' if missing else 'pass' if names else 'not_checked',
        f'{missing} of {len(names)} referenced files are unavailable. Retained recovery snapshots are unchanged.' if missing else
        f'{len(names)} referenced files exist. Contents, targets, checksums and runtime validity were not tested.' if names else
        'No saved filenames are linked. Inline configuration has not been validated.')
    profile = next((p for p in recovery['profiles'] if p['id'] == cluster.get('recoveryProfileId')), None)
    add('recovery', 'Saved recovery profile link', 'review' if (cluster.get('recoveryProfileId') and not profile) or (profile and profile.get('archivedAt')) else 'pass' if profile else 'not_checked',
        'The linked profile is archived; review the existing record.' if profile and profile.get('archivedAt') else
        'The linked profile exists. This check does not rehearse, reconcile, resume or retry it.' if profile else
        'The linked profile is unavailable.' if cluster.get('recoveryProfileId') else 'No recovery profile is linked.')
    baseline = bool(cluster.get('expectedUuid') and cluster.get('expectedNodes'))
    add('baseline', 'PE observation baseline', 'pass' if baseline else 'review',
        'An expected UUID and node baseline are recorded; identity was not independently verified by this check.' if baseline else
        'A complete expected identity baseline is not recorded. Review it before PE collection; this is not a blanket configuration blocker.')
    add('credentials', 'PE credential reference', 'pass' if cluster.get('peCredential') else 'review',
        'A reference is recorded. Provider resolution, account permissions and authentication were not tested.' if cluster.get('peCredential') else
        'No PE credential reference is recorded. Existing references were not changed.')
    evidence = observation_diagnostics(cluster.get('observation'), reference)
    add('evidence', 'Saved PE evidence age', 'pass' if evidence['state'] == 'fresh' else 'advisory', evidence['message'])
    add('live', 'Action-specific live checks', 'not_checked',
        'No PE, PC, CVM, Foundation or vault was contacted. Use the existing workflow checks for authentication, connectivity and exact-action prerequisites. Licensing/default-password advisories are not a blanket Good-health gate.')
    return {'id': cluster['id'], 'name': cluster['name'], 'datacenter': cluster.get('datacenter', ''), 'checks': checks}


def register_routes(app, service, require_role, limiter, read_approvals, read_recovery, config_exists):
    from flask import jsonify, request

    def reply(value, status=200):
        response = jsonify(value)
        response.status_code = status
        response.headers['Cache-Control'] = 'no-store'
        return response

    def records():
        return service.load(), service.s['pipelines'](), read_recovery(), service.s['jobs'](), read_approvals()

    @app.get('/api/operations/fleet')
    @require_role('admin')
    @limiter.limit('20 per minute')
    def fleet():
        try:
            with service.lock:
                value = build(*records())
            return reply(value)
        except (ValueError, KeyError, TypeError, AttributeError, OSError, RecoveryError):
            return reply({'error': 'Fleet records unavailable. Existing records were not changed.'}, 503)

    @app.post('/api/operations/fleet/checks')
    @require_role('admin')
    @limiter.limit('10 per minute')
    def checks():
        body = request.get_json(silent=True)
        if not isinstance(body, dict) or set(body) != {'clusterIds', 'revision'} or type(body.get('revision')) is not int:
            return reply({'error': 'Supply the saved fleet revision and selected cluster IDs only.'}, 400)
        identities = body.get('clusterIds')
        if (not isinstance(identities, list) or not 1 <= len(identities) <= MAX_SELECTION
                or any(not isinstance(i, str) or not 1 <= len(i) <= 128 for i in identities)
                or len(set(identities)) != len(identities)):
            return reply({'error': 'Select 1 to 50 unique managed clusters.'}, 400)
        try:
            with service.lock:
                state = service.load()
                if body['revision'] != state['revision']:
                    return reply({'error': 'Cluster records changed. Refresh the fleet and review the selection before checking again.'}, 409)
                selected = index_records(state['clusters'])
                if any(i not in selected for i in identities):
                    return reply({'error': 'A selected cluster is unavailable. Refresh and review the selection.'}, 404)
                pipelines, recovery = service.s['pipelines'](), read_recovery()
                index_records(pipelines)
                index_records(recovery['profiles'])
                reference = datetime.now(timezone.utc).isoformat()
                results = [check_records(selected[i], pipelines, recovery, config_exists, reference) for i in identities]
            return reply({'revision': state['revision'], 'checkedAt': reference, 'scope': 'saved_records_only', 'results': results})
        except (ValueError, KeyError, TypeError, AttributeError, OSError, RecoveryError):
            return reply({'error': 'Saved record checks unavailable. No infrastructure was contacted and no records were changed.'}, 503)
