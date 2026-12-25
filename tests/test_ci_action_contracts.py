"""Publishing contracts retained across GitHub Actions runtime upgrades."""

from pathlib import Path

import pytest
import yaml


ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("filename", ["ci.yml", "pages-demo.yml"])
def test_frontend_jobs_select_supported_node_runtime(filename):
    workflow = yaml.safe_load((ROOT / ".github/workflows" / filename).read_text())
    setup_steps = [
        step
        for job in workflow["jobs"].values()
        for step in job.get("steps", [])
        if step.get("uses", "").startswith("actions/setup-node@")
    ]
    assert setup_steps
    assert all(str(step["with"]["node-version"]) == "24" for step in setup_steps)


@pytest.mark.parametrize("filename", ["appliance-artifacts.yml", "ahv-appliance-image.yml"])
def test_appliance_uploads_keep_named_zip_archives(filename):
    workflow = yaml.safe_load((ROOT / ".github/workflows" / filename).read_text())
    uploads = [
        step["with"]
        for job in workflow["jobs"].values()
        for step in job.get("steps", [])
        if step.get("uses", "").startswith("actions/upload-artifact@")
    ]
    assert uploads
    for upload in uploads:
        # Raw-file mode discards the configured artifact name. QCOW2 download
        # links and the metadata collector depend on the named ZIP contract.
        assert upload["archive"] is True
        assert upload["name"].startswith("ztf-orchestrator-")
        assert upload["path"]
        assert upload["if-no-files-found"] in {"error", "warn"}


def test_appliance_release_metadata_still_merges_only_checksum_artifacts():
    workflow = yaml.safe_load(
        (ROOT / ".github/workflows/ahv-appliance-image.yml").read_text()
    )
    publish = workflow["jobs"]["publish-release"]
    assert publish["if"] == "startsWith(github.ref, 'refs/tags/')"
    download = next(
        step["with"]
        for step in publish["steps"]
        if step.get("uses", "").startswith("actions/download-artifact@")
    )
    assert download == {
        "pattern": "ztf-orchestrator-ahv-qcow2-metadata-*",
        "path": "release-assets",
        "merge-multiple": True,
    }
