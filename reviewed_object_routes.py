"""Administrator-only, durable, single-use reviewed-object jobs and evidence."""
import time
import uuid

from flask import jsonify, request

import reviewed_objects as ops


def records(server):
    path = server.CONFIG_DIR / 'reviewed_object_updates.json'
    value = server._storage.read_json(path, None)
    if value is None and not (server._storage.name == 'file' and path.exists()):
        return []
    if not isinstance(value, list) or any(not isinstance(row, dict) for row in value):
        raise ops.ReviewError('Reviewed-update evidence is unreadable. Restore or reconcile it before proceeding.')
    return value


def save(server, rows):
    server._storage.write_json(server.CONFIG_DIR / 'reviewed_object_updates.json', rows)


def find(server, identity):
    rows = records(server)
    matches = [row for row in rows if row.get('id') == identity]
    if len(matches) != 1:
        raise ops.ReviewError('The reviewed plan was not found or is ambiguous.')
    return rows, matches[0]


def event(server, identity, state, **details):
    with ops.LOCK:
        rows, row = find(server, identity)
        row.update(state=state, **details)
        row.setdefault('events', []).append({'at': time.time(), 'state': state, **details})
        save(server, rows)


def client(server, plan):
    return ops.Client(plan['intent'], server._pe_login_title_resolver({}))


def check(server, row, actor, job_id=None):
    if row['actor'] != actor or (server._find_user(actor) or {}).get('role') != 'admin':
        raise ops.ReviewError('Only the requesting administrator may execute this reviewed plan.')
    if time.time() >= row['expiresAt']:
        raise ops.ReviewError('The plan expired. Generate and review a new plan.')
    if job_id is not None and row.get('jobId') != job_id:
        raise ops.ReviewError('This plan is not bound to this job. Automatic replay is blocked.')
    required = bool(row.get('approvalId')) or row['plan']['approvalRequired'] or server._workflow_requires_approval(ops.WORKFLOW)
    if required:
        approval = server._approval_manager.get_approval(row.get('approvalId', ''))
        error = server._workflow_approval_error(approval, ops.WORKFLOW, ops.FILENAME, ops.canonical(row['plan']))
        if error or not approval or approval.get('configContent') != ops.canonical(row['plan']):
            raise ops.ReviewError('A current approval for this exact plan is required by Governance.')
        if (not approval.get('decidedBy') or approval['decidedBy'].casefold() == actor.casefold()
                or approval.get('requestedBy') != actor
                or (server._find_user(approval['decidedBy']) or {}).get('role') != 'admin'
                or not server._parse_iso_datetime(approval.get('expiresAt'))
                or approval.get('jobId') != job_id):
            raise ops.ReviewError('A different current administrator must approve this unused exact plan.')


def register_routes(app, require_role, limiter, server):
    @app.after_request
    def no_store(response):
        if request.path.startswith('/api/reviewed-objects'):
            response.headers['Cache-Control'] = 'no-store'
        return response

    def body(keys):
        value = request.get_json(silent=True)
        if not isinstance(value, dict) or set(value) != set(keys):
            raise ops.ReviewError('Provide only the fields required by this reviewed-plan operation.')
        return value

    def actor():
        return request.current_user['username']

    def owner(row):
        if row['actor'] != actor():
            raise ops.ReviewError('Use the plan created by your administrator session.')

    def maintenance():
        if server._maintenance_active():
            raise ops.ReviewError('Appliance maintenance is active. No update was submitted.')

    @app.route('/api/reviewed-objects', methods=['GET'])
    @require_role('admin')
    def capabilities():
        with ops.LOCK:
            response = jsonify({'coverage': ops.COVERAGE,
                'creationReadbackLimits': ops.READBACK_LIMITS,
                'workflow1xBaseline': 'PC 2024.2.0.5+', 'ncmScope': 'separate',
                'approvalRequired': server._workflow_requires_approval(ops.WORKFLOW),
                'unsupportedCreationActions': sorted(server.ALLOWED_SCRIPTS - {'CreateVmPe', 'CreateVmsPc', 'CreateSubnetPe', 'CreateSubnetsPc', 'CreateContainerPe', 'CreateCategoryPc', 'PcImageUpload', 'CreateAddressGroups', 'CreateServiceGroups', 'CreateNetworkSecurityPolicy', 'CreateProtectionPolicy', 'CreateRecoveryPlan', 'CreateVPC'}),
                'plans': records(server)[-50:]})
        response.headers['Cache-Control'] = 'no-store'
        return response

    @app.route('/api/reviewed-objects/plan', methods=['POST'])
    @require_role('admin')
    @limiter.limit('6 per minute')
    def plan_update():
        try:
            selected = ops.intent(body({'intent'})['intent'])
            if selected.get('source_job_id'):
                source_job = server._job_manager.get_job(selected['source_job_id'], include_logs=False)
                if not source_job or source_job.get('status') not in server._job_manager.TERMINAL:
                    raise ops.ReviewError('An earlier job reference must identify an existing terminal job. It never authorizes or restarts that job.')
            with ops.LOCK:
                rows = records(server)
                if len(rows) >= 500:
                    raise ops.ReviewError('The reviewed-plan evidence limit was reached; archive evidence before creating more plans.')
                if any(row['plan']['intent']['expected_pc_uuid'] == selected['expected_pc_uuid']
                       and row['plan']['objectUuid'] == ops.object_uuid(selected)
                       and row['state'] in {'queued', 'running', 'uncertain'} for row in rows):
                    raise ops.ReviewError('This object has an active or uncertain reviewed update. Reconcile its recorded evidence first.')
                plan = ops.build_plan(selected, ops.Client(selected, server._pe_login_title_resolver({})))
                plan['approvalRequired'] = server._workflow_requires_approval(ops.WORKFLOW)
                identity = str(uuid.uuid4())
                row = {'id': identity, 'actor': actor(), 'plan': plan, 'state': 'review',
                       'expiresAt': time.time() + ops.TTL, 'approvalId': '', 'jobId': None, 'events': []}
                rows.append(row)
                save(server, rows)
                server.log.info('reviewed_object_plan', extra={'user': actor(), 'workflow': ops.WORKFLOW,
                    'action': 'reviewed_object_plan', 'planId': identity, 'verifyTls': selected['verify_tls']})
                return jsonify(row), 201
        except ops.ReviewError as error:
            return jsonify({'error': str(error)}), 400
        except Exception:
            return jsonify({'error': 'Cannot verify the exact target or persist its review evidence.'}), 400

    @app.route('/api/reviewed-objects/approval', methods=['POST'])
    @require_role('admin')
    @limiter.limit('5 per minute')
    def request_approval():
        try:
            maintenance()
            identity = body({'planId'})['planId']
            server._require_engines()
            with ops.LOCK:
                rows, row = find(server, identity)
                owner(row)
                if row['state'] != 'review' or time.time() >= row['expiresAt']:
                    raise ops.ReviewError('Review a fresh, unused plan before requesting approval.')
                fresh = ops.build_plan(row['plan']['intent'], client(server, row['plan']))
                fresh['approvalRequired'] = row['plan']['approvalRequired']
                if fresh != row['plan']:
                    raise ops.ReviewError('The target changed after review. Generate a new plan.')
                if not row.get('approvalId'):
                    approval = server._approval_manager.create_request(ops.WORKFLOW, ops.FILENAME,
                        ops.canonical(row['plan']), actor(), notes='Review the selected operation, exact identity, before/after, ETag and per-run TLS policy.')
                    row['approvalId'] = approval['id']
                    save(server, rows)
                return jsonify({'id': row['approvalId']}), 201
        except ops.ReviewError as error:
            return jsonify({'error': str(error)}), 409
        except Exception:
            return jsonify({'error': 'The exact plan could not be approved. No update was submitted.'}), 400

    @app.route('/api/reviewed-objects/apply', methods=['POST'])
    @require_role('admin')
    @limiter.limit('5 per minute')
    def apply_update():
        try:
            maintenance()
            data = body({'planId', 'confirmation'})
            server._require_engines()
            with ops.LOCK:
                rows, row = find(server, data['planId'])
                owner(row)
                if row.get('jobId'):
                    # A lost acknowledgement must return the original job, never submit another.
                    return jsonify({'id': row['jobId']}), 202
                if row['state'] != 'review':
                    raise ops.ReviewError('This plan has been consumed. Reconcile before creating another.')
                if data['confirmation'] != ops.confirmation(row['plan']):
                    raise ops.ReviewError('Type the exact operation confirmation shown in the reviewed plan.')
                check(server, row, actor())
                row['state'] = 'queued'
                save(server, rows)  # Consume before submitting; failure cannot silently restore a reusable plan.
                job = server._job_manager.submit({'workflow': ops.WORKFLOW, 'framework': ops.WORKFLOW,
                    'reviewedPlanId': row['id'], 'trace': {'kind': 'reviewed-object-correction', 'sourceJobId': row['plan']['intent'].get('source_job_id', '')},
                    'configContent': ops.canonical(row['plan']),
                    'configFile': ops.FILENAME, 'approvalId': row['approvalId']}, actor())
                row['jobId'] = job['id']
                if row['approvalId']:
                    server._approval_manager.link_job(row['approvalId'], job['id'])
                save(server, rows)
                return jsonify({'id': job['id']}), 202
        except ops.ReviewError as error:
            return jsonify({'error': str(error)}), 409
        except Exception:
            return jsonify({'error': 'Submission acknowledgement is uncertain. Check recorded plans and Jobs before retrying.'}), 409

    @app.route('/api/reviewed-objects/reconcile', methods=['POST'])
    @require_role('admin')
    @limiter.limit('6 per minute')
    def reconcile():
        try:
            identity = body({'planId'})['planId']
            with ops.LOCK:
                _, row = find(server, identity)
                if row['state'] in {'queued', 'running'} and not row.get('requestId'):
                    jobs = [job for job in server._job_manager._load_jobs() if job.get('payload', {}).get('reviewedPlanId') == identity]
                    if any(job.get('status') not in server._job_manager.TERMINAL for job in jobs):
                        return jsonify({'state': row['state'], 'message': 'The admitted job is still active; no update was resubmitted.'})
                    event(server, identity, 'reconciled', reconciledBy=actor(), result='NO_RECORDED_TARGET_SUBMISSION')
                    return jsonify(find(server, identity)[1])
                if (row['state'] == 'uncertain' and ops.operation(row['plan']['intent']) == ops.CATEGORY
                        and row.get('responseVerified') is True):
                    job = server._job_manager.get_job(row.get('jobId', ''), include_logs=False)
                    if not job or job.get('status') not in server._job_manager.TERMINAL:
                        raise ops.ReviewError('Wait for the original job to finish before reconciling its acknowledged update.')
                    current, _ = client(server, row['plan']).snapshot()
                    ops.verify_readback(row['plan'], None, current)
                    event(server, identity, 'reconciled', reconciledBy=actor(),
                          result='SYNCHRONOUS_READBACK_VERIFIED', requestedPropertiesMatch=True)
                    return jsonify(find(server, identity)[1])
                if row['state'] != 'uncertain' or not row.get('taskId'):
                    raise ops.ReviewError('No monitorable uncertain task is recorded. Inspect target activity manually; no replay is permitted.')
                target = client(server, row['plan'])
                state = target.task(row['taskId'])
                if state not in {'SUCCEEDED', 'FAILED', 'CANCELED', 'CANCELLED'}:
                    return jsonify({'state': 'uncertain', 'message': 'Task is unfinished or unknown; no update was resubmitted.'})
                if ops.operation(row['plan']['intent']) in {ops.IMAGE} | ops.EXTENDED:
                    job = server._job_manager.get_job(row.get('jobId', ''), include_logs=False)
                    if not job or job.get('status') not in server._job_manager.TERMINAL:
                        raise ops.ReviewError('Wait for the original job to finish before reconciling its image update.')
                    if state != 'SUCCEEDED':
                        raise ops.ReviewError('The image task did not succeed. Inspect target activity manually; no replay is permitted.')
                    current, _ = ops.readback_snapshot(row['plan'], target)
                    if ops.operation(row['plan']['intent']) in ops.RENAMES:
                        target.check_name(readback=True)
                    ops.verify_readback(row['plan'], None, current)
                    event(server, identity, 'reconciled', reconciledBy=actor(), taskState=state,
                          requestedPropertiesMatch=True, protectedPropertiesMatch=True)
                    return jsonify(find(server, identity)[1])
                current, _ = target.snapshot()
                event(server, identity, 'reconciled', reconciledBy=actor(), taskState=state,
                      requestedPropertiesMatch=ops.managed_properties(row['plan']['intent'], current)[0] == row['plan']['after'],
                      **({'requestedDescriptionMatches': current.get('description') == row['plan']['after']['description']}
                         if 'description' in row['plan']['after'] else {}))
                _, row = find(server, identity)
                return jsonify(row)
        except ops.ReviewError as error:
            return jsonify({'error': str(error)}), 409
        except Exception:
            return jsonify({'error': 'Task reconciliation could not be verified. No update was submitted.'}), 409


def run_job(server, manager, job_id, payload, actor):
    identity = payload.get('reviewedPlanId')
    status, evidence = 'failed', {}
    admitted = False
    replayed = False
    with ops.EXECUTION_LOCK:
        try:
            # Admission holds this lock through queue publication and durable binding.
            # A worker awakened by submit() must wait for that binding before reading.
            with ops.LOCK:
                _, row = find(server, identity)
                if row.get('jobId') == job_id and row['state'] in {'verified', 'failed', 'reconciled'}:
                    replayed = True
                    return
                if row.get('jobId') != job_id or row['state'] != 'queued':
                    raise ops.ReviewError('Only the original queued job can use this single-use plan.')
                admitted = True
                plan = row['plan']
                if payload.get('configContent') != ops.canonical(plan):
                    raise ops.ReviewError('The job and reviewed intent differ.')

            def authorize():
                _, record = find(server, identity)
                if (server._maintenance_active() or manager._stop
                        or (manager.get_job(job_id, include_logs=False) or {}).get('status') != 'running'):
                    raise ops.ReviewError('Execution was stopped or blocked by maintenance. Reconcile if already submitted.')
                check(server, record, actor, job_id)

            authorize()
            event(server, identity, 'running')
            outcome = ops.execute(plan, client(server, plan), authorize,
                lambda state, **details: event(server, identity, state, **details),
                lambda: (manager.get_job(job_id, include_logs=False) or {}).get('status') != 'running')
            if outcome == 'ALREADY_CONFIGURED':
                event(server, identity, 'verified', result=outcome)
            evidence = {'planId': identity, 'result': outcome, 'sourceJobId': plan['intent'].get('source_job_id', '')}
            manager._emit(job_id, 'stdout', outcome + '; exact object identity and requested properties verified')
            status = 'success'
        except Exception as error:
            message = str(error) if isinstance(error, ops.ReviewError) else 'Reviewed update could not be verified. Reconcile before retrying.'
            evidence = {'planId': identity, 'evidence': message}
            try:
                _, row = find(server, identity)
                if admitted and row['state'] != 'uncertain':
                    event(server, identity, 'failed', evidence=message)
            except Exception:
                pass  # Never reset uncertain state on storage failures.
            manager._emit(job_id, 'error', message)
        finally:
            if not replayed:
                code = 0 if status == 'success' else 1
                manager._set_diagnostics(job_id, evidence)
                server._record_execution_history(execution_id=job_id, workflow_or_script=ops.WORKFLOW,
                    execution_type='workflow', status=status, user=actor, config_file=ops.FILENAME,
                    config_content='', return_code=code, diagnostics=evidence)
                manager._complete(job_id, status, code)
