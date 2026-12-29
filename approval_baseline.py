"""Read-only, identity-checked PE approval baselines. No execution operations."""
import hashlib
import json
import re
import uuid
from datetime import datetime, timedelta, timezone

import pe_direct
import prism_drift
import yaml
from pc_unregistration import cluster_uuid, endpoint
from approval_review import ReviewLoader, _normalise, _text

TTL_MINUTES = 10
MAX_CAPTURES = 50


class CollectionError(ValueError):
    pass


def now():
    return datetime.now(timezone.utc)


def proposal(workflow, filename, content, expected_uuid):
    if workflow != 'config-cluster':
        raise ValueError('Automatic baseline collection supports config-cluster DNS, NTP and Pulse settings only')
    _text(filename, 'Configuration filename', 300)
    _normalise(content)  # Bound and validate before resolving credentials or opening connections.
    config = yaml.load(content, Loader=ReviewLoader)
    if not isinstance(config, dict) or set(config) != {'clusters'}:
        raise ValueError('Use a clusters-only proposal for automatic baseline collection')
    clusters = config['clusters']
    if not isinstance(clusters, dict) or len(clusters) != 1:
        raise ValueError('Collect one Prism Element cluster per approval request')
    address, fields = next(iter(clusters.items()))
    if not isinstance(fields, dict) or set(fields) - {'name', 'pe_credential', *prism_drift.SETTINGS}:
        raise ValueError('The proposal contains settings without automatic readback support; use a supplied baseline or a separately scoped proposal')
    url = endpoint(prism_drift.endpoint(address))
    identity = cluster_uuid(expected_uuid)
    ref = fields.get('pe_credential')
    if not isinstance(ref, str) or not re.fullmatch(r'[A-Za-z0-9_.-]{1,128}', ref):
        raise ValueError('Use a saved PE credential reference')
    if 'name' in fields:
        _text(fields['name'], 'Expected cluster name', 128, required=True)
    settings = prism_drift.targets(config)[0][2]
    return url, identity, ref, fields.get('name'), settings


def collect(workflow, filename, content, expected_uuid, owner, lookup):
    url, identity, ref, expected_name, desired = proposal(workflow, filename, content, expected_uuid)
    started = now()
    try:
        username, password, error = lookup(ref)
        if error or not isinstance(username, str) or not username or ':' in username or not isinstance(password, str) or not password:
            raise ValueError()
        connection = dict(mode='pe-direct', pe_endpoint=url, pe_credential=ref,
                          cluster_uuid=identity, verify_tls=True, tls_bypass_reason='')
        client = pe_direct.Client(connection, (username, password))
        def verify_identity():
            body = client.request('GET', '/cluster/')
            if cluster_uuid(body.get('uuid')) != identity:
                raise ValueError()
            name = _text(body.get('name'), 'Observed cluster name', 128, required=True)
            if expected_name is not None and name != expected_name:
                raise ValueError()
            return name
        name = verify_identity()
        # Fixed GET-only setting readers. Resolve the saved credential once in memory.
        observed = {key: prism_drift.read_setting(url, ref, key, lambda _: (username, password, '')) for key in desired}
        if verify_identity() != name:
            raise ValueError()
        _normalise(json.dumps({'clusters': {url: observed}}))
        _normalise(json.dumps({'clusters': {url: desired}}))
    except Exception:
        raise CollectionError('PE baseline collection failed. No baseline was saved. Check verified HTTPS, saved credentials, cluster identity and readback support.') from None
    completed = now()
    if completed - started > timedelta(minutes=2):
        raise CollectionError('PE collection exceeded its freshness window. No baseline was saved.')
    return dict(id=str(uuid.uuid4()), owner=owner, workflow=workflow, configFile=filename,
                proposedSha256=hashlib.sha256(content.encode()).hexdigest(),
                target=url, clusterUuid=identity, clusterName=name, settings=sorted(desired),
                startedAt=started.isoformat(), capturedAt=completed.isoformat(),
                expiresAt=(completed + timedelta(minutes=TTL_MINUTES)).isoformat(),
                observed={'clusters': {url: observed}}, proposed={'clusters': {url: desired}})


def validate_capture(record, owner, workflow, filename, content):
    _text(content, 'Proposed configuration', 32768, required=True)
    if (not record or record.get('owner') != owner or record.get('workflow') != workflow
            or record.get('configFile') != filename
            or record.get('proposedSha256') != hashlib.sha256(content.encode()).hexdigest()):
        raise ValueError('Collect a new baseline for this exact user, workflow, filename and proposed configuration')
    if datetime.fromisoformat(record['expiresAt']) <= now():
        raise ValueError('Collected baseline has expired. Collect again and create a fresh request')
    return record
