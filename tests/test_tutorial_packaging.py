"""Narrator-neutral authoring packages retain media and never overwrite archives."""
import hashlib
import importlib.util
import json
from pathlib import Path
import zipfile

import pytest

ROOT = Path(__file__).resolve().parents[1]


def packager(tmp_path):
    spec = importlib.util.spec_from_file_location('tutorial_packager', ROOT / 'scripts/package-stable-tutorials.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    source = tmp_path / 'source'
    source.mkdir()
    playlist = []
    for number in range(25):
        stem = f'part-{number:02}'
        playlist.append({'part': number, 'title': stem, 'file': stem + '.mp4', 'chapters': [{'title': 'Start', 'at': 0, 'time': '0:00'}]})
        for suffix in ['.mp4', '-poster.jpg', '-transcript.txt', '-chapters.txt', '.srt', '.vtt']:
            (source / (stem + suffix)).write_bytes(('fixture ' + stem + suffix).encode())
    (source / 'README.txt').write_text('English narration and captions.\n', encoding='utf-8')
    (source / 'series-manifest.json').write_text(json.dumps({'packageEdition': '2026-12-09', 'playlist': playlist}), encoding='utf-8')
    (source / 'SHA256SUMS').write_text(''.join(hashlib.sha256(p.read_bytes()).hexdigest() + '  ' + p.name + '\n' for p in sorted(source.iterdir())), encoding='ascii')
    module.SOURCE = source
    return module


def test_edition_packages_preserve_media_and_use_neutral_copy(tmp_path):
    module = packager(tmp_path)
    output = tmp_path / 'out'
    module.build(output)
    for label, count in [('User-Guide-Videos', 23), ('Complete-Tutorials', 25)]:
        archive = output / f'ZTF-Orchestrator-{label}-v1.8.5-2026-12-09.zip'
        with zipfile.ZipFile(archive) as z:
            assert 'English narration' in z.read('index.html').decode()
            assert len([name for name in z.namelist() if name.endswith('.mp4')]) == count
            for number in range(count):
                name = f'part-{number:02}.mp4'
                assert z.read(name) == (module.SOURCE / name).read_bytes()
        assert archive.with_suffix('.zip.sha256').read_text(encoding='ascii').strip() == hashlib.sha256(archive.read_bytes()).hexdigest() + '  ' + archive.name


@pytest.mark.parametrize('edition', ['../escape', '2026-12-09/elsewhere', '2026-12-09;command'])
def test_invalid_edition_is_rejected_before_output(tmp_path, edition):
    module = packager(tmp_path)
    output = tmp_path / 'out'
    with pytest.raises(ValueError):
        module.build(output, edition)
    assert not output.exists()


def test_existing_archives_are_never_overwritten(tmp_path):
    module = packager(tmp_path)
    output = tmp_path / 'out'
    output.mkdir()
    archive = output / 'ZTF-Orchestrator-Complete-Tutorials-v1.8.5-2026-12-09.zip'
    archive.write_bytes(b'retained original')
    with pytest.raises(FileExistsError):
        module.build(output)
    assert archive.read_bytes() == b'retained original'
    assert list(output.iterdir()) == [archive]


def test_public_download_links_follow_the_current_package_edition():
    manifest = json.loads((ROOT / 'docs/assets/stable-user-guide-videos/series-manifest.json').read_text(encoding='utf-8'))
    page = (ROOT / 'public/tutorials/index.html').read_text(encoding='utf-8')
    for label in ['User-Guide-Videos', 'Complete-Tutorials']:
        assert f'ZTF-Orchestrator-{label}-v1.8.5-{manifest["packageEdition"]}.zip' in page
