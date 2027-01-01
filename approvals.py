"""
ZTF-Orchestrator - Execution Approval Gates
Operators create approval requests; admins approve or reject them.
Requests auto-expire after 24 hours. State persisted in approvals.json.
"""
from __future__ import annotations

import json
import hashlib
import logging
import os
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Callable

from approval_review import build_review, review_hash
import approval_baseline

log = logging.getLogger('ztf')

APPROVAL_TTL_HOURS = 24
MAX_STORED         = 200


def _now_iso() -> str:
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def _expires_iso() -> str:
    exp = datetime.now(timezone.utc) + timedelta(hours=APPROVAL_TTL_HOURS)
    return exp.strftime('%Y-%m-%dT%H:%M:%SZ')


class ApprovalManager:
    """Thread-safe approval gate state machine."""

    def __init__(
        self,
        approvals_file: Path,
        on_webhook: Callable | None = None,
        load_callback: Callable[[], list[dict]] | None = None,
        save_callback: Callable[[list[dict]], None] | None = None,
        baseline_load_callback: Callable | None = None,
        baseline_save_callback: Callable | None = None,
    ):
        self._file       = approvals_file
        self._on_webhook = on_webhook
        self._load_cb    = load_callback
        self._save_cb    = save_callback
        self._baseline_load_cb = baseline_load_callback
        self._baseline_save_cb = baseline_save_callback
        self._lock       = threading.Lock()
        self._gates: dict[str, threading.Event] = {}   # id → Event (set when decided)

    # ── Persistence ───────────────────────────────────────────────────────────

    def _load(self) -> list[dict]:
        if self._load_cb:
            return self._load_cb()
        try:
            with open(self._file) as f:
                return json.load(f)
        except Exception:
            return []

    def _save(self, approvals: list[dict]):
        if self._save_cb:
            self._save_cb(approvals[:MAX_STORED])
            return
        self._file.write_text(
            json.dumps(approvals[:MAX_STORED], indent=2), encoding='utf-8'
        )
        try:
            os.chmod(self._file, 0o600)
        except OSError:
            pass

    # ── Public API ────────────────────────────────────────────────────────────

    def _baselines(self):
        if self._baseline_load_cb:
            return self._baseline_load_cb()
        path = self._file.with_name('approval-baselines.json')
        return json.loads(path.read_text(encoding='utf-8')) if path.exists() else []

    def store_baseline(self, record):
        with self._lock:
            records = [r for r in self._baselines()
                       if datetime.fromisoformat(r['expiresAt']) > approval_baseline.now()]
            records = [record, *records][:approval_baseline.MAX_CAPTURES]
            if self._baseline_save_cb:
                self._baseline_save_cb(records)
            else:
                path = self._file.with_name('approval-baselines.json')
                path.write_text(json.dumps(records), encoding='utf-8')
                try:
                    os.chmod(path, 0o600)
                except OSError:
                    pass

    def baseline_for_review(self, review, owner, workflow, filename, content):
        if not isinstance(review, dict) or 'baselineId' not in review:
            return None
        if set(review) != {'baselineId', 'rollbackPlan'} or not isinstance(review['baselineId'], str):
            raise ValueError('Collected evidence must use only baselineId and rollbackPlan; supplied baseline fields cannot override it')
        with self._lock:
            record = next((r for r in self._baselines() if r['id'] == review['baselineId']), None)
            return approval_baseline.validate_capture(record, owner, workflow, filename, content)

    def list_approvals(self, status: str | None = None) -> list[dict]:
        with self._lock:
            approvals = self._load()
        self._expire_old(approvals)
        if status:
            return [a for a in approvals if a['status'] == status]
        return approvals

    def get_approval(self, aid: str) -> dict | None:
        with self._lock:
            return next((a for a in self._load() if a['id'] == aid), None)

    def link_job(self, aid: str, job_id: str) -> dict | None:
        """Attach an execution job ID to an approval after submission."""
        with self._lock:
            approvals = self._load()
            approval = next((a for a in approvals if a['id'] == aid), None)
            if approval is None:
                return None
            approval['jobId'] = job_id
            approval['linkedAt'] = _now_iso()
            self._save(approvals)
            return approval

    def create_request(
        self,
        workflow: str,
        config_file: str,
        config_content: str,
        requested_by: str,
        notes: str = '',
        pipeline_id: str | None = None,
        metadata: dict | None = None,
        review: dict | None = None,
    ) -> dict:
        """Create a new pending approval request."""
        aid = str(uuid.uuid4())
        approval = {
            'id':            aid,
            'workflow':      workflow,
            'configFile':    config_file,
            'configContent': config_content,
            'requestedBy':   requested_by,
            'requestedAt':   _now_iso(),
            'expiresAt':     _expires_iso(),
            'status':        'pending',
            'decidedBy':     None,
            'decidedAt':     None,
            'notes':         notes,
            'pipelineId':    pipeline_id,
            'metadata':      metadata or {},
            'jobId':         None,
        }
        if review is not None:
            captured = self.baseline_for_review(review, requested_by, workflow, config_file, config_content)
            approval['changeReview'] = build_review(workflow, config_file, config_content, review, captured)
        event = threading.Event()
        with self._lock:
            approvals = self._load()
            approvals.insert(0, approval)
            self._save(approvals)
            self._gates[aid] = event

        # Auto-expire after TTL
        timer = threading.Timer(
            APPROVAL_TTL_HOURS * 3600,
            self._auto_expire, args=[aid]
        )
        timer.daemon = True
        timer.start()

        log.info('approval_created', extra={
            'action':      'approval_create',
            'approval_id': aid,
            'workflow':    workflow,
            'user':        requested_by,
        })

        if self._on_webhook:
            try:
                self._on_webhook(
                    f'approval-request:{workflow}', 'pending', 0,
                    requested_by, aid
                )
            except Exception:
                pass

        return approval

    def decide(
        self,
        aid: str,
        decision: str,      # 'approved' or 'rejected'
        decided_by: str,
        notes: str = '',
        review_digest: str | None = None,
        review_acknowledged: bool = False,
    ) -> dict | None:
        """Approve or reject a pending request."""
        if decision not in ('approved', 'rejected'):
            raise ValueError("decision must be 'approved' or 'rejected'")

        with self._lock:
            approvals = self._load()
            approval = next((a for a in approvals if a['id'] == aid), None)
            if approval is None:
                return None
            if approval['status'] != 'pending':
                return approval   # already decided
            packet = approval.get('changeReview')
            if decision == 'approved' and packet:
                if (review_acknowledged is not True or review_digest != packet.get('digest')
                        or review_digest != review_hash(packet)
                        or packet.get('workflow') != approval['workflow']
                        or packet.get('configFile') != approval['configFile']
                        or packet.get('proposedSha256') != hashlib.sha256(approval['configContent'].encode()).hexdigest()):
                    raise ValueError('Review the configuration comparison and rollback plan before approving this exact packet')
                if datetime.fromisoformat(approval['expiresAt'].replace('Z', '+00:00')) <= datetime.now(timezone.utc):
                    raise ValueError('Approval request has expired')
                if (packet.get('baseline', {}).get('status') == 'server_collected'
                        and datetime.fromisoformat(packet['baseline']['expiresAt']) <= approval_baseline.now()):
                    raise ValueError('Collected baseline has expired. Collect again and request a fresh approval')
                approval['reviewAcknowledgedBy'] = decided_by
                approval['reviewAcknowledgedAt'] = _now_iso()
            approval['status']    = decision
            approval['decidedBy'] = decided_by
            approval['decidedAt'] = _now_iso()
            if notes:
                approval['notes'] = notes
            self._save(approvals)
            event = self._gates.get(aid)

        if event:
            event.set()

        log.info('approval_decided', extra={
            'action':      'approval_decide',
            'approval_id': aid,
            'decision':    decision,
            'user':        decided_by,
        })

        if self._on_webhook:
            try:
                self._on_webhook(
                    f'approval-{decision}:{approval["workflow"]}',
                    decision, 0, decided_by, aid
                )
            except Exception:
                pass

        return approval

    def wait_for_decision(self, aid: str, timeout: float = APPROVAL_TTL_HOURS * 3600) -> str:
        """
        Block until the approval is decided or expires.
        Returns the final status string.
        Intended for pipeline integration - call from a worker thread, not a Flask route.
        """
        event = self._gates.get(aid)
        if event:
            event.wait(timeout=timeout)
        approval = self.get_approval(aid)
        return approval['status'] if approval else 'expired'

    def delete_approval(self, aid: str) -> bool:
        with self._lock:
            approvals = self._load()
            before = len(approvals)
            approvals = [a for a in approvals if a['id'] != aid]
            if len(approvals) == before:
                return False
            self._save(approvals)
            self._gates.pop(aid, None)
        return True

    # ── Internal ──────────────────────────────────────────────────────────────

    def _auto_expire(self, aid: str):
        with self._lock:
            approvals = self._load()
            for a in approvals:
                if a['id'] == aid and a['status'] == 'pending':
                    a['status']    = 'expired'
                    a['decidedAt'] = _now_iso()
                    break
            self._save(approvals)
            event = self._gates.pop(aid, None)
        if event:
            event.set()
        log.info('approval_expired', extra={
            'action': 'approval_expire', 'approval_id': aid
        })

    def _expire_old(self, approvals: list[dict]):
        """Expire any pending approvals past their expiry date (in-place, no save)."""
        now = datetime.now(timezone.utc)
        for a in approvals:
            if a['status'] == 'pending' and a.get('expiresAt'):
                try:
                    exp = datetime.fromisoformat(a['expiresAt'].replace('Z', '+00:00'))
                    if now > exp:
                        a['status']    = 'expired'
                        a['decidedAt'] = _now_iso()
                except Exception:
                    pass
