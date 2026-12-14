"""Offline editions are additive, verified and usable without network loaders."""
import hashlib
import importlib.util
import json
from pathlib import Path
import zipfile
import shutil
import subprocess

import pytest

ROOT = Path(__file__).resolve().parents[1]


def test_offline_caption_state_under_repeated_selection():
    node = shutil.which('node')
    if node is None:
        pytest.skip('Node is required for the browser-state regression check')
    subprocess.run([node, '--test', 'tests/offline-player.test.mjs'], cwd=ROOT, check=True,
                   capture_output=True, text=True, timeout=30)


def module():
    spec = importlib.util.spec_from_file_location('offline_resources', ROOT / 'scripts/package-offline-resources.py')
    result = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(result)
    return result


def test_caption_timing_and_multiline_text_survive_offline_conversion():
    value = module().caption_cues('WEBVTT\n\n1\n00:00:01.250 --> 00:00:03.500\nFirst line\nSecond line\n')
    assert value == [[1.25, 3.5, 'First line\nSecond line']]
    with pytest.raises(ValueError):
        module().caption_cues('WEBVTT\n\n00:00:04.000 --> 00:00:03.000\nInvalid\n')


def test_media_checksums_and_path_containment_fail_closed(tmp_path):
    m = module()
    (tmp_path / 'SHA256SUMS').write_text('0' * 64 + '  missing.mp4\n')
    with pytest.raises(FileNotFoundError):
        m.verified(tmp_path)
    (tmp_path / 'missing.mp4').write_bytes(b'changed')
    with pytest.raises(ValueError, match='checksum mismatch'):
        m.verified(tmp_path)
    with pytest.raises(ValueError, match='Unsafe'):
        m.contained(tmp_path, '../elsewhere')


def test_new_editions_hash_every_payload_and_never_overwrite(tmp_path, monkeypatch):
    m = module()
    media = tmp_path / 'media'; media.mkdir()
    for suffix in m.SUFFIXES:
        (media / ('fixture' + suffix)).write_bytes(b'original media')
    (media / 'fixture.vtt').write_text('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nEnglish captions\n')
    entry = dict(id='part-00', part=0, title='Fixture', file='fixture.mp4', folder=media,
                 chapters=[dict(title='Start', at=0)], recordedSource='a' * 40, burnedCaptions=True)
    monkeypatch.setattr(m, 'video_inventory', lambda: [entry])
    library = tmp_path / 'library'; library.mkdir()
    (library / 'library.json').write_text(json.dumps({'documents': []}))
    output = tmp_path / 'edition'
    m.build(output, library, 'core')
    archive = next(output.glob('*.zip'))
    original = archive.read_bytes()
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        assert z.read('tutorials/media/fixture.mp4') == b'original media'
        sums = z.read('SHA256SUMS').decode().splitlines()
        assert {line.split('  ', 1)[1] for line in sums} == set(z.namelist()) - {'SHA256SUMS'}
        for line in sums:
            sha, path = line.split('  ', 1)
            assert hashlib.sha256(z.read(path)).hexdigest() == sha
        assert b'English captions' in z.read('tutorials/playlist-data.js')
        assert b'VTTCue' in z.read('tutorials/player.js')
        assert b'fetch(' not in z.read('tutorials/player.js')
        assert 'releases/resources.css' in z.namelist()
    with pytest.raises(FileExistsError):
        m.build(output, library, 'core')
    assert archive.read_bytes() == original


def test_current_edition_is_additive_and_complete():
    config = json.loads((ROOT / 'public/tutorials/offline-packages.json').read_text())
    assert config['edition'] == '2026-12-14'
    assert len({p['filename'] for p in config['packages']}) == 6
    assert all(config['edition'] in p['filename'] for p in config['packages'])
    assert next(p for p in config['packages'] if p['id'] == 'documentation-media')['guides'] == 'all'
    page = (ROOT / 'public/tutorials/index.html').read_text(encoding='utf-8')
    assert all(p['filename'] in page and p['filename'] + '.sha256' in page for p in config['packages'])
    assert 'Previous offline package editions' in page
    assert 'ZTF-Orchestrator-Complete-Tutorials-v1.8.5-2026-12-09.zip' in page
