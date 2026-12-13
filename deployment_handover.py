"""Read-only deployment handover. Never resolve credentials or execute workflows."""
import base64
from datetime import datetime, timezone
import hashlib
from html import escape
import json
from pathlib import Path
import re

from cluster_workspace import project
from disaster_recovery import RecoveryError, PROFILE_BLOCKING, PROFILE_TERMINAL
from fleet_operations import index_records, observation_diagnostics

COVER = Path(__file__).parent / 'public/documentation/covers/ztf-standard-cover-print.png'
STATUSES = {'success', 'completed', 'failed', 'running', 'queued', 'pending', 'approved',
            'rejected', 'expired', 'cancelled', 'accepted', 'closed_reconciled',
            'needs_reconciliation', 'awaiting_acceptance', 'interrupted', 'not_good',
            'good', 'unknown', 'not_recorded', 'deploying', 'configuring', 'verifying',
            'stopping', 'cancelling', 'recovery', 'baseline'} | PROFILE_BLOCKING | PROFILE_TERMINAL


class UnlinkedRun(ValueError):
    pass


def status(value):
    return value if value in STATUSES else 'not_recorded'


def stamp(value):
    try:
        parsed = datetime.fromisoformat(str(value).replace('Z', '+00:00'))
        return parsed.astimezone(timezone.utc).isoformat() if parsed.tzinfo else None
    except (ValueError, TypeError, OverflowError):
        return None


def canonical(report):
    return json.dumps(report, sort_keys=True, ensure_ascii=True, separators=(',', ':')).encode('utf-8')


def build(identity, state, pipelines, recovery, jobs, approvals, metadata, anonymise=False, run_id=None):
    """Export whitelisted fields from one snapshot and one explicitly linked run."""
    for rows in (state['clusters'], pipelines, recovery['profiles'], recovery['runs'], jobs, approvals):
        index_records(rows)
    cluster = next((c for c in state['clusters'] if c['id'] == identity), None)
    if cluster is None:
        return None
    profile = next((p for p in recovery['profiles'] if p['id'] == cluster.get('recoveryProfileId')), None)
    runs = [r for r in recovery['runs'] if profile and r['profileId'] == profile['id']]
    if run_id is not None and not any(r['id'] == run_id for r in runs):
        raise UnlinkedRun('Run is not linked to this cluster profile')
    # project() must see only the chosen run, never mix receipts across runs.
    selected = next((r for r in runs if r['id'] == run_id), None) if run_id else max(runs, key=lambda r: stamp(r.get('updatedAt')) or '', default=None)
    indices = [s.get('index') for s in (selected or {}).get('steps', [])]
    if any(type(i) is not int or i < 0 for i in indices) or len(indices) != len(set(indices)):
        raise ValueError('Ambiguous stage receipts')
    view = project(identity, state, pipelines, {**recovery, 'runs': [selected] if selected else []}, jobs, approvals)
    generated = datetime.now(timezone.utc).isoformat()
    aliases = {}

    def label(value, kind):
        if not value:
            return 'Not recorded'
        if not anonymise:
            return str(value)[:255].replace('\u2014', ',')
        key = (kind, str(value))
        if key not in aliases:
            aliases[key] = f'{kind} {1 + sum(k[0] == kind for k in aliases)}'
        return aliases[key]

    def receipt(item, kind):
        return {'reference': label(item.get('id'), kind), 'status': status(item.get('status')),
                'at': stamp(item.get('updatedAt') or item.get('decidedAt') or item.get('requestedAt'))}

    pipeline = view['pipeline']
    snapshot = (selected or {}).get('snapshot') or {}
    retained_sequence = snapshot.get('steps')
    has_snapshot = isinstance(retained_sequence, list)
    if has_snapshot:
        # A retained execution snapshot owns its sequence even if the current
        # pipeline was deleted, edited, or replaced on the cluster record.
        if any(i >= len(retained_sequence) for i in indices):
            raise ValueError('Stage receipt outside retained sequence')
        receipts = {step['index']: step for step in (selected or {}).get('steps', [])}
        stages = [{'index': i, 'workflow': step.get('workflow'), 'configFile': step.get('configFile'),
                   'status': receipts.get(i, {}).get('status') or 'not_recorded',
                   'jobId': receipts.get(i, {}).get('jobId') or ''}
                  for i, step in enumerate(retained_sequence)]
    else:
        stages = (pipeline or {}).get('stages', [])
    historical_name = snapshot.get('pipelineName') if has_snapshot else (pipeline or {}).get('name')
    evidence = observation_diagnostics(cluster.get('observation'), generated)
    acceptance = bool(selected and selected.get('status') == 'accepted' and isinstance(selected.get('acceptance'), dict)
                      and stamp(selected['acceptance'].get('at')))
    report = {
        'schemaVersion': 1, 'generatedAt': generated, 'anonymised': anonymise,
        'scope': 'Saved records only. No infrastructure was contacted and no acceptance or execution state was changed.',
        'source': {k: str(metadata.get(k) or 'Not recorded')[:180] for k in ('version', 'sourceRef', 'commit', 'buildDate')},
        'cluster': {'reference': label(identity, 'Cluster reference'), 'name': label(cluster.get('name'), 'Cluster'),
                    'datacenter': label(cluster.get('datacenter'), 'Datacenter'), 'owner': label(cluster.get('owner'), 'Owner')},
        'requested': {'source': 'Saved linked records; targets and actual settings are not independently verified.',
                      'pipeline': label((pipeline or {}).get('name'), 'Pipeline'),
                      'expectedNodeCount': len(cluster.get('expectedNodes', [])),
                      'identityBaselineRecorded': bool(cluster.get('expectedUuid')),
                      'settings': 'Raw YAML, credential references, endpoint addresses and configuration values are excluded.'},
        'recorded': {'runSelection': 'Explicit linked run' if run_id else 'Latest linked profile run by recorded timestamp' if selected else 'No linked run',
                     'association': 'A saved profile link is not independent proof of the infrastructure target.',
                     'run': receipt(selected, 'Run') if selected else None,
                     'deployment': receipt(view['deployment'], 'Job') if view['deployment'] else None,
                     'pipeline': label(historical_name, 'Pipeline'),
                     'sequenceSource': 'recovery_snapshot' if has_snapshot else (pipeline or {}).get('source', 'not_recorded'),
                     'stages': [{'number': s['index'] + 1,
                                 'workflow': label('Configure Cluster' if s.get('workflow') == 'config-cluster' else s.get('workflow'), 'Workflow'),
                                 'workflowId': label(s.get('workflow'), 'Workflow identifier'),
                                 'configFile': label(s.get('configFile'), 'Configuration file'),
                                 'status': status(s.get('status')), 'job': label(s.get('jobId'), 'Job')}
                                for s in stages],
                     'approvals': [receipt(a, 'Approval') for a in view['approvals']],
                     'approvalNote': 'Up to 100 associated approval records are historical context, not approval for a new action.'},
        'observed': {'at': stamp(view['cluster'].get('observedAt')), 'status': status(view['cluster'].get('observedStatus')),
                     'evidenceAge': evidence['state'], 'detail': evidence['message'],
                     'source': 'Retained PE observation only; not refreshed by report generation.'},
        'acceptance': {'state': 'Recorded operator acceptance' if acceptance else 'Acceptance not evidenced',
                       'at': stamp(selected['acceptance'].get('at')) if acceptance else None,
                       'detail': 'Successful jobs do not establish production readiness, workload restoration or customer acceptance.'},
        'unverified': ['Requested settings versus actual deployed configuration have not been compared.',
                       'Current connectivity, authentication and action-specific prerequisites were not checked.',
                       'Licensing, password rotation, workload restoration and site acceptance require independent review.',
                       'No execution ownership or completion is inferred from configuration filenames.'],
        'handoverTasks': ['Review the selected run and its retained receipts with the operational owner.',
                          'Confirm configuration, licensing, credential custody and workload validation through approved procedures.',
                          'Record acceptance in the existing workflow where applicable. This report does not grant acceptance.',
                          'Retain completed recovery work. Existing reconciliation, approvals and eligible final-step-only retry rules still apply.'],
    }
    fingerprint = hashlib.sha256(canonical(report)).hexdigest()
    return {'report': report, 'fingerprint': fingerprint, 'html': render(report, fingerprint)}


def render(report, fingerprint):
    """Approved ZTF cover, Letter body geometry and existing document typography."""
    e = lambda v: escape('Not recorded' if v is None else str(v), quote=True)
    cover = base64.b64encode(COVER.read_bytes()).decode('ascii')

    def table(headers, rows):
        css = ' class="stage-table"' if headers[0] == 'Stage' else ''
        return '<table' + css + '><thead><tr>' + ''.join('<th>' + e(h) + '</th>' for h in headers) + '</tr></thead><tbody>' + ''.join('<tr>' + ''.join('<td>' + e(v) + '</td>' for v in row) + '</tr>' for row in rows) + '</tbody></table>'

    def pairs(data):
        def display(value):
            if isinstance(value, bool):
                return 'Yes' if value else 'No'
            return value.replace('_', ' ') if isinstance(value, str) and value in STATUSES | {'recovery_snapshot', 'saved_definition', 'not_checked'} else value
        rows = []
        for key, value in data.items():
            title = re.sub(r'([a-z])([A-Z])', r'\1 \2', key).capitalize()
            if isinstance(value, dict):
                rows.extend((title + ': ' + field.capitalize(), display(item)) for field, item in value.items())
            else:
                rows.append((title, display(value)))
        return table(['Evidence field', 'Recorded value'], rows)

    recorded = report['recorded']
    sections = '<h1>Deployment handover report</h1><p class="scope">' + e(report['scope']) + '</p>'
    sections += '<p>Sharing mode: ' + ('Anonymised' if report['anonymised'] else 'Internal identified report. Review before sharing.') + '</p>'
    sections += '<h2>Cluster and operational owner</h2>' + pairs(report['cluster'])
    sections += '<h2>Requested configuration</h2>' + pairs(report['requested'])
    sections += '<h2>Recorded execution</h2><p class="scope">' + e(recorded['runSelection']) + '. ' + e(recorded['association']) + '</p>'
    sections += table(['Execution record', 'Reference', 'Status', 'Recorded time'], [
        [title, item['reference'] if item else None, item['status'] if item else None, item['at'] if item else None]
        for title, item in [('Linked recovery run', recorded['run']), ('Deployment job', recorded['deployment'])]])
    sections += '<p class="scope">Recorded pipeline: ' + e(recorded['pipeline']) + '. Sequence source: ' + e(recorded['sequenceSource'].replace('_', ' ')) + '.</p>'
    sections += table(['Stage', 'Workflow / configuration file', 'Receipt status', 'Job reference'], [[s['number'], s['workflow'] + '\n' + s['configFile'], s['status'], s['job']] for s in recorded['stages']]) if recorded['stages'] else '<p>No per-stage sequence is recorded.</p>'
    sections += '<h3>Associated approvals</h3>' + (table(['Reference', 'Status', 'Recorded time'], [[a['reference'], a['status'], a['at']] for a in recorded['approvals']]) if recorded['approvals'] else '<p>No linked approval records.</p>')
    sections += '<p class="scope">' + e(recorded['approvalNote']) + '</p>'
    sections += '<h2>Observed evidence</h2>' + pairs(report['observed'])
    sections += '<div class="keep"><h2>Operational acceptance</h2>' + pairs(report['acceptance']) + '</div>'
    for key, title in [('unverified', 'Unverified information'), ('handoverTasks', 'Outstanding handover review')]:
        sections += '<h2>' + title + '</h2><ul>' + ''.join('<li>' + e(v) + '</li>' for v in report[key]) + '</ul>'
    sections += '<div class="keep"><h2>Report provenance</h2>' + pairs(report['source'])
    sections += '<p>Generated: ' + e(report['generatedAt']) + '</p><p class="provenance">JSON evidence SHA-256: ' + e(fingerprint) + '<br>Calculated from sorted-key compact ASCII-escaped UTF-8 JSON. This checksum is not a digital signature or infrastructure validation.</p></div>'
    return '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>ZTF-Orchestrator deployment handover</title><style>
@page {size:Letter portrait;margin:70pt 51pt 50pt 49pt;
 @top-left {content:"ZTF-Orchestrator | Deployment handover";font:9pt Arial;color:#000}
 @bottom-left {content:"ZTF-Orchestrator | Deployment handover";font:8pt Arial;color:#000}
 @bottom-right {content:"Page " counter(page) " of " counter(pages);font:8pt Arial;color:#000}}
@page:first {margin:0;@top-left {content:none}@bottom-left {content:none}@bottom-right {content:none}}
* {box-sizing:border-box} body {font:11pt/1.38 Arial,sans-serif;color:#000;margin:0;background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.cover {width:8.5in;height:11in;break-after:page;page-break-after:always}.cover img {width:100%;height:100%;object-fit:contain;display:block}
h1 {font-size:20pt} h2 {font-size:15pt} h3 {font-size:12pt} h1,h2,h3 {break-after:avoid}
table {border-collapse:collapse;width:100%;font-size:10pt;margin:12pt 0;table-layout:fixed} th,td {border:1px solid #D9D9D9;padding:6pt;text-align:left;overflow-wrap:anywhere;vertical-align:top;white-space:pre-line}
th {background:#17365D;color:white} tbody tr:nth-child(even) {background:#F3F6FA} thead {display:table-header-group} tr {break-inside:avoid}
.stage-table th:first-child {width:10%}.stage-table th:nth-child(2) {width:50%}.stage-table th:nth-child(3),.stage-table th:nth-child(4) {width:20%}
.scope {font-size:10pt}.provenance {font-size:9pt;color:#33485c;overflow-wrap:anywhere} li {margin-bottom:6pt}.keep {break-inside:avoid}
@media screen {body {max-width:8.5in;margin:auto;background:#eee} main {padding:40pt;background:white}.cover {max-width:100%;height:auto;aspect-ratio:8.5/11}}
</style></head><body><div class="cover"><img alt="Approved ZTF-Orchestrator document cover" width="1836" height="2376" src="data:image/png;base64,''' + cover + '"></div><main>' + sections + '</main></body></html>'


def register_routes(app, service, require_role, limiter, read_approvals, read_recovery, metadata):
    from flask import jsonify, request

    @app.post('/api/operations/clusters/<identity>/handover')
    @require_role('admin')
    @limiter.limit('10 per minute')
    def handover(identity):
        body = request.get_json(silent=True)
        if (not isinstance(body, dict) or not set(body) <= {'anonymise', 'runId'}
                or type(body.get('anonymise')) is not bool
                or ('runId' in body and (not isinstance(body['runId'], str) or not 1 <= len(body['runId']) <= 128))):
            return jsonify({'error': 'Supply anonymise as a boolean and optionally a linked runId.'}), 400
        try:
            with service.lock:
                value = build(identity, service.load(), service.s['pipelines'](), read_recovery(),
                              service.s['jobs'](), read_approvals(), metadata(), body['anonymise'], body.get('runId'))
            if value is None:
                return jsonify({'error': 'Cluster record not found.'}), 404
            response = jsonify(value)
            response.headers['Cache-Control'] = 'no-store'
            return response
        except UnlinkedRun:
            return jsonify({'error': 'The selected run is not linked to this cluster profile.'}), 404
        except (ValueError, KeyError, TypeError, AttributeError, OSError, RecoveryError):
            return jsonify({'error': 'Handover records unavailable. Existing records were not changed.'}), 503
