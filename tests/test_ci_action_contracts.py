"""Publishing contracts retained across GitHub Actions runtime upgrades."""

from pathlib import Path
import os
import shutil
import subprocess
import tarfile

import pytest
import yaml


ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize(
    ("ref_name", "suffix"),
    [
        ("fix/appliance-kit-branch-filenames", "fix-appliance-kit-branch-filenames"),
        ("feature/fleet/reporting", "feature-fleet-reporting"),
        ("main", "main"),
        ("v1.8.5", "v1.8.5"),
        ("v1.8.5-rc1", "v1.8.5-rc1"),
        (None, "dev"),
        ("", "dev"),
        ("fix/$(touch${IFS}marker)", "fix-$(touch${IFS}marker)"),
        ("fix/operator's-note;literal", "fix-operator's-note;literal"),
    ],
)
def test_appliance_kit_packaging_uses_flat_literal_filenames(tmp_path, ref_name, suffix):
    if os.name == "nt":
        bash = Path(os.environ.get("ProgramFiles", "")) / "Git/bin/bash.exe"
        if not bash.is_file():
            pytest.skip("Git Bash is required to exercise the packaging shell step")
        bash = str(bash)
    else:
        bash = shutil.which("bash")
        if not bash:
            pytest.skip("Bash is required to exercise the packaging shell step")

    workflow = yaml.safe_load(
        (ROOT / ".github/workflows/appliance-artifacts.yml").read_text(encoding="utf-8")
    )
    step = next(
        step for step in workflow["jobs"]["package"]["steps"]
        if step.get("name") == "Package appliance directory"
    )
    assert step["shell"] == "bash"
    payloads = {
        "appliance/docker-compose.appliance.yml": "services: {}\n",
        "README.md": "Fixture appliance kit\n",
        ".env.example": "EXAMPLE=true\n",
    }
    for name, content in payloads.items():
        path = tmp_path / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content.encode("utf-8"))

    env = {**os.environ, "BASH_ENV": "", "ENV": ""}
    if ref_name is None:
        env.pop("GITHUB_REF_NAME", None)
    else:
        env["GITHUB_REF_NAME"] = ref_name
    result = subprocess.run(
        [bash, "--noprofile", "--norc", "-e", "-o", "pipefail", "-c", step["run"]],
        cwd=tmp_path, env=env, capture_output=True, text=True, timeout=30,
    )
    assert result.returncode == 0, result.stderr
    output = tmp_path / "artifacts"
    filename = f"ztf-orchestrator-appliance-kit-{suffix}.tar.gz"
    assert [path.name for path in output.iterdir()] == [filename]
    assert not (tmp_path / "marker").exists()
    with tarfile.open(output / filename) as archive:
        assert set(archive.getnames()) == {"appliance", *payloads}
        for name, content in payloads.items():
            assert archive.extractfile(name).read().decode("utf-8") == content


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
