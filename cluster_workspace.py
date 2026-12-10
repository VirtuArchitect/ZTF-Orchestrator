"""Read-only cluster-centred projection of existing operational records.

No configuration, credential, approval or execution writes belong in this module.
Filename associations are navigation hints, never proof of target ownership.
"""
from datetime import datetime, timezone


ACTIVE = {'queued', 'running', 'cancelling', 'deploying', 'configuring', 'verifying', 'stopping'}
COMPLETE = {'success', 'completed'}


def fields(record, names):
    return {name: record.get(name) for name in names}


def timestamp(value):
    try:
        return datetime.fromisoformat(str(value).replace('Z', '+00:00')).timestamp()
    except (ValueError, TypeError, OverflowError):
        return 0


def project(identity, state, pipelines, recovery, jobs, approvals):
    cluster = next((c for c in state['clusters'] if c['id'] == identity), None)
    if cluster is None:
        return None
    pipeline = next((p for p in pipelines if p['id'] == cluster.get('pipelineId')), None)
    profile = next((p for p in recovery['profiles'] if p['id'] == cluster.get('recoveryProfileId')), None)
    runs = sorted((r for r in recovery['runs'] if profile and r['profileId'] == profile['id']),
                  key=lambda r: timestamp(r.get('updatedAt')), reverse=True)
    run = runs[0] if runs else None
    # A recorded snapshot keeps its own sequence even when a pipeline is edited.
    saved = bool(run and profile and pipeline and profile.get('pipelineId') == pipeline['id']
                 and isinstance(run.get('snapshot'), dict) and isinstance(run['snapshot'].get('steps'), list))
    sequence = run['snapshot']['steps'] if saved else (pipeline or {}).get('steps', [])
    receipts = {s['index']: s for s in (run or {}).get('steps', []) if type(s.get('index')) is int} if saved else {}
    stages = []
    for index, step in enumerate(sequence):
        receipt = receipts.get(index, {})
        stages.append({'index': index, **fields(step, ('workflow', 'configFile')),
                       'status': receipt.get('status') or 'not_recorded', 'jobId': receipt.get('jobId') or ''})
    explicit = set()
    for item in runs:
        explicit.update(v for v in (item.get('deploymentJobId'), item.get('currentJobId')) if v)
        explicit.update(s['jobId'] for s in item.get('steps', []) if s.get('jobId'))
    config_files = set(cluster.get('configFiles', []))
    config_files.update(s.get('configFile') for s in (pipeline or {}).get('steps', []) if s.get('configFile'))
    related = []
    for job in sorted(jobs, key=lambda j: timestamp(j.get('updatedAt')), reverse=True):
        if job['id'] in explicit or (job.get('configFile') and job['configFile'] in config_files):
            related.append({**fields(job, ('id', 'workflow', 'configFile', 'status', 'updatedAt')),
                            'association': 'recovery_record' if job['id'] in explicit else 'filename'})
    related_ids = {j['id'] for j in related if j['association'] == 'recovery_record'}
    approval_rows = []
    for item in approvals:
        if ((pipeline and item.get('pipelineId') == pipeline['id'])
                or (item.get('jobId') and item['jobId'] in related_ids)
                or (run and item.get('id') == run.get('approvalId'))):
            row = fields(item, ('id', 'workflow', 'status', 'requestedAt', 'decidedAt'))
            if row['status'] in {'pending', 'approved'} and timestamp(item.get('expiresAt')) and timestamp(item['expiresAt']) < datetime.now(timezone.utc).timestamp():
                row['status'] = 'expired'
            approval_rows.append(row)
    def next_action(title, detail, target, record_id=''):
        return {'title': title, 'detail': detail, 'target': target, 'recordId': record_id}
    if run and run.get('status') not in {'accepted', 'closed_reconciled'}:
        next_step = next_action('Review the existing recovery run',
                                'Use the retained run to inspect its current stage and eligible next action. Completed work must not be replayed.', 'recovery', run['id'])
        if run.get('status') in {'needs_reconciliation', 'stopping'}:
            next_step['title'] = 'Reconcile the interrupted recovery run'
    elif any(a['status'] == 'pending' for a in approval_rows):
        next_step = next_action('Review the pending approval', 'Review the exact request in Approval Gates before any execution.', 'approvals')
    elif pipeline:
        next_step = next_action('Review the linked configuration pipeline',
                                'Open its saved definition and recorded results before choosing an operation.', 'pipeline', pipeline['id'])
        if stages and all(s['status'] in COMPLETE for s in stages):
            next_step = next_action('Review the handover evidence', 'The saved recovery sequence is complete. Review acceptance and remaining operational tasks.', 'history')
    else:
        next_step = next_action('Link this cluster to its automation', 'Use the existing cluster record editor to link a pipeline and recovery profile.', 'records')
    safe_run = None
    if run:
        safe_run = {**fields(run, ('id', 'status', 'mode', 'updatedAt', 'deploymentJobId', 'currentJobId')),
                    'completedSteps': sum(s.get('status') in COMPLETE for s in run.get('steps', [])),
                    'recordedSteps': len(run.get('steps', [])),
                    'totalSteps': len((run.get('snapshot') or {}).get('steps', []))}
    deployment = next((j for j in jobs if run and j['id'] == run.get('deploymentJobId')), None)
    return {
        'collectedAt': datetime.now(timezone.utc).isoformat(),
        'clusters': [fields(c, ('id', 'name', 'datacenter')) for c in state['clusters']],
        'cluster': {**fields(cluster, ('id', 'name', 'datacenter', 'owner', 'pipelineId', 'recoveryProfileId')),
                    'nodeCount': len(cluster.get('expectedNodes', [])), 'configFiles': cluster.get('configFiles', []),
                    'observedStatus': (cluster.get('observation') or {}).get('status', 'unknown'),
                    'observedAt': (cluster.get('observation') or {}).get('collectedAt')},
        'pipeline': ({'id': pipeline['id'], 'name': pipeline['name'], 'stages': stages,
                      'source': 'recovery_snapshot' if saved else 'saved_definition',
                      'completedStages': sum(s['status'] in COMPLETE for s in stages)} if pipeline else None),
        'recoveryProfile': ({**fields(profile, ('id', 'name', 'archivedAt')),
                             'reviewed': bool((profile.get('revisions') or [{}])[-1].get('approvedBy'))}
                            if profile else None),
        'recoveryRun': safe_run,
        'deployment': fields(deployment, ('id', 'status', 'updatedAt')) if deployment else None,
        'jobs': related[:100], 'approvals': approval_rows[:100], 'nextAction': next_step,
    }


def register_routes(app, service, require_role, limiter, read_approvals, read_recovery):
    from flask import jsonify

    @app.get('/api/operations/clusters/<identity>/workspace')
    @require_role('admin')
    @limiter.limit('30 per minute')
    def cluster_centre(identity):
        try:
            with service.lock:
                # load() validates without summary()'s attention reconciliation writes.
                state = service.load()
                value = project(identity, state, service.s['pipelines'](), read_recovery(),
                                service.s['jobs'](), read_approvals())
            if value is None:
                return jsonify({'error': 'Cluster record not found.'}), 404
            return jsonify(value)
        except (ValueError, KeyError, TypeError, AttributeError, OSError):
            return jsonify({'error': 'Cluster workspace records unavailable. Existing records were not changed.'}), 503
