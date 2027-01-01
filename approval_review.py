"""Bounded, offline approval evidence. Never reads targets or executes rollback."""
from __future__ import annotations

import difflib
import hashlib
import json
import re
from datetime import datetime, timezone, timedelta

import yaml

MAX_CONTENT = 32768
MAX_NODES = 2000


class ReviewLoader(yaml.SafeLoader):
    """Reject ambiguous keys and aliases in review evidence."""

    def compose_node(self, parent, index):
        if self.check_event(yaml.AliasEvent):
            raise ValueError('YAML aliases are not supported in approval review')
        if len(self.marks) > 24:
            raise ValueError('Review configuration is too deeply nested')
        return super().compose_node(parent, index)

    def construct_mapping(self, node, deep=False):
        keys = set()
        for key_node, _ in node.value:
            key = self.construct_object(key_node, deep=deep)
            if not isinstance(key, str) or key in keys:
                raise ValueError('Review configuration requires unique string keys')
            keys.add(key)
        return super().construct_mapping(node, deep=deep)


def _text(value, label, limit, required=False):
    if not isinstance(value, str) or len(value) > limit or (required and not value.strip()):
        raise ValueError(f'{label} must be text of at most {limit} characters')
    if any((ord(c) < 32 and c not in '\n\r\t') or 0xD800 <= ord(c) <= 0xDFFF for c in value):
        raise ValueError(f'{label} contains unsupported control characters')
    return value.strip()


def _normalise(content):
    _text(content, 'Review configuration', MAX_CONTENT, required=True)
    if len(content.encode('utf-8')) > MAX_CONTENT:
        raise ValueError('Review configuration exceeds 32 KiB')
    try:
        value = yaml.load(content, Loader=ReviewLoader)
        if not isinstance(value, (dict, list)):
            raise ValueError()
        count = 0
        def clean(item, depth=0):
            nonlocal count
            count += 1
            if count > MAX_NODES or depth > 20:
                raise ValueError()
            if isinstance(item, dict):
                result = {}
                for key, child in item.items():
                    # Credential references remain inspectable; secret values do not.
                    secret = re.search(r'password|passwd|token|secret|private.?key|api.?key|authorization', key, re.I)
                    reference = re.search(r'(?:ref|reference)$', key, re.I)
                    result[key] = '[REDACTED]' if secret and not reference else clean(child, depth + 1)
                return result
            if isinstance(item, list):
                return [clean(child, depth + 1) for child in item]
            if isinstance(item, str):
                return re.sub(r'(https?://)[^/@\s]+:[^/@\s]+@', r'\1[REDACTED]@', item, flags=re.I)
            return item
        return json.dumps(clean(value), sort_keys=True, indent=2, ensure_ascii=False, allow_nan=False) + '\n'
    except (yaml.YAMLError, ValueError, TypeError, RecursionError):
        raise ValueError('Review configuration must be bounded YAML/JSON with unique string keys, no aliases and JSON-compatible values') from None


def rollback_guidance(workflow):
    common = ['Stop further changes and inspect retained job output and actual target state before retrying.',
              'Use an independently reviewed, workflow-specific recovery procedure. These steps do not execute rollback.']
    if workflow in {'cluster-create', 'cluster-create-foundation-vm', 'cluster-create-standalone-fca',
                    'imaging-only', 'imaging-only-standalone-fca', 'imaging', 'imaging-standalone-fca',
                    'site-deploy', 'site-deploy-standalone-fca', 'native-foundation-deploy'}:
        return {'category': 'Destructive imaging / deployment', 'automatic': False, 'steps': common + [
            'Imaging may overwrite disks. Reversing YAML does not restore the previous cluster or its data.',
            'Confirm recovery ownership, tested backups, node identities and vendor-supported rebuild/restore procedures before approval.',
            'Recover infrastructure and verify health separately from restoring production workloads.']}
    if workflow in {'config-cluster', 'config-pc', 'post-foundation-baseline', 'pe-network-baseline'}:
        return {'category': 'Cluster post-configuration', 'automatic': False, 'steps': common + [
            'Capture the current values for each affected setting and identify which operations cannot be reversed.',
            'For DNS/NTP, restore only the settings changed by this request using supported target tooling; verify name resolution and time synchronisation afterwards.',
            'Treat password changes, accepted agreements, storage creation and registration separately. Do not replay an initial-configuration workflow as rollback.',
            'Verify cluster health and access after remediation and retain the observed results.']}
    if workflow in {'cvm-idrac-password-rotation', 'initial-host-cvm-password-setup'}:
        return {'category': 'Credentials and access', 'automatic': False, 'steps': common + [
            'Maintain verified break-glass access and reconcile which accounts changed before attempting recovery.',
            'Use the workflow recovery runbook and fresh approval; verify replacement logins and update dependent credential consumers.',
            'Never put old or replacement passwords in this review packet.']}
    if workflow in {'ahv-uplink-migration', 'create-virtual-switch', 'change-virtual-switch-mtu'}:
        return {'category': 'AHV networking', 'automatic': False, 'steps': common + [
            'Record per-host switch, uplink and MTU state, out-of-band access and a maintenance-window recovery owner.',
            'Use the matching network workflow runbook and an approved reverse change where supported; verify host management and VM connectivity.',
            'Do not delete a switch or move uplinks blindly after a partial failure.']}
    return {'category': f'Workflow-specific manual plan required: {workflow}', 'automatic': False, 'steps': common + [
        'No tailored rollback template is available for this workflow. Supply the exact target-specific recovery procedure, owner, prerequisites and verification criteria.',
        'Do not assume that deleting created objects, reversing YAML or rerunning the workflow is safe.']}


def review_hash(packet):
    body = {key: value for key, value in packet.items() if key != 'digest'}
    return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode()).hexdigest()


def build_review(workflow, config_file, proposed, review, collected_baseline=None):
    _text(workflow, 'Workflow', 120, required=True)
    _text(config_file, 'Configuration filename', 300)
    if not isinstance(review, dict) or set(review) - {'baselineContent', 'baselineSource', 'baselineCapturedAt', 'rollbackPlan', 'baselineId'}:
        raise ValueError('Invalid approval review fields')
    if 'baselineId' in review and (set(review) != {'baselineId', 'rollbackPlan'} or collected_baseline is None):
        raise ValueError('A server-retained baseline matching this request is required')
    baseline = _text(review.get('baselineContent', ''), 'Baseline', MAX_CONTENT)
    source = _text(review.get('baselineSource', ''), 'Baseline source', 300, required=bool(baseline))
    captured = _text(review.get('baselineCapturedAt', ''), 'Baseline capture time', 40, required=bool(baseline))
    plan = _text(review.get('rollbackPlan', ''), 'Site-specific rollback steps', 6000, required=True)
    if baseline:
        try:
            stamp = datetime.fromisoformat(captured.replace('Z', '+00:00'))
            if stamp.tzinfo is None or stamp > datetime.now(timezone.utc) + timedelta(minutes=5):
                raise ValueError()
        except ValueError:
            raise ValueError('Baseline capture time must be an ISO timestamp with timezone, not in the future') from None
    elif source or captured:
        raise ValueError('Baseline source and capture time require baseline configuration')
    after = _normalise(proposed)
    before = _normalise(baseline) if baseline else None
    diff = ''.join(difflib.unified_diff(before.splitlines(True), after.splitlines(True),
                   fromfile='before (operator-supplied)', tofile='after (proposed)', n=3)) if before is not None else None
    packet = {'version': 1, 'workflow': workflow, 'configFile': config_file,
              'proposedSha256': hashlib.sha256(proposed.encode()).hexdigest(),
              'baseline': {'status': 'operator_supplied' if baseline else 'unavailable',
                           'source': source, 'capturedAt': captured, 'content': before},
              'proposed': after, 'diff': diff,
              'comparison': 'changed' if diff else ('no_visible_difference' if baseline else 'unavailable'),
              'limitations': 'Offline comparison of normalised supplied configuration, not a live target diff or execution plan. List order is significant. Secret fields are masked, so secret-only changes may not be visible. Matching scope, targets, freshness and actual execution effects require independent review.',
              'rollback': {**rollback_guidance(workflow), 'sitePlan': plan}}
    packet['digest'] = review_hash(packet)
    if collected_baseline is not None:
        capture = collected_baseline
        packet.update(
            baseline=dict(status='server_collected', source='Verified HTTPS Prism Element readback',
                capturedAt=capture['capturedAt'], startedAt=capture['startedAt'], expiresAt=capture['expiresAt'],
                target=capture['target'], clusterUuid=capture['clusterUuid'], clusterName=capture['clusterName'],
                settings=capture['settings'], captureId=capture['id'], content=_normalise(json.dumps(capture['observed']))),
            proposed=_normalise(json.dumps(capture['proposed'])),
            limitations='Server-collected DNS, NTP and Pulse scope only, with verified HTTPS and expected cluster UUID checks. Values were read during the recorded collection window, not in an atomic transaction. This is not a full cluster configuration, deployment readiness or a guarantee of state at execution. Approval requires an unexpired capture; execution gates remain separate.')
        packet['diff'] = ''.join(difflib.unified_diff(packet['baseline']['content'].splitlines(True), packet['proposed'].splitlines(True),
            fromfile='before (PE readback)', tofile='after (proposed settings)', n=3))
        packet['comparison'] = 'changed' if packet['diff'] else 'no_visible_difference'
        packet['digest'] = review_hash(packet)
    return packet
