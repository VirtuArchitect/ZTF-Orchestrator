"""Verify the Connection Profiles guide and independent tutorial deliverables."""
import hashlib
import json
from pathlib import Path
import re


ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'docs/assets/connection-profiles-video'


def test_connection_profile_guide_has_reviewed_downloads_and_walkthrough():
    catalogue = json.loads((ROOT / 'public/documentation/library.json').read_text())
    guide = next(row for row in catalogue['documents']
                 if row['id'] == 'connection-profiles-operational-guide')
    assert guide['pages'] == 20 and guide['archived'] is False
    assert guide['walkthrough'] == 'connection-profiles'
    assert Path(guide['word']).name == Path(guide['sourceDocument']).name
    companions = json.loads((ROOT / 'docs/manuals/current/stable-guide-downloads.json').read_text())
    companion = next(row for row in companions['files'] if row['source'] == guide['sourceDocument'])
    assert hashlib.sha256((ROOT / companion['source']).read_bytes()).hexdigest() == companion['sha256']
    assert 'Download Word' in (ROOT / 'public/documentation/index.html').read_text()


def test_tutorial_is_complete_and_preserves_its_approved_narration():
    manifest = json.loads((MEDIA / 'manifest.json').read_text())
    assert manifest['voiceId'] == '776f9d2ff401499a8f1f2bcb4ca46004'
    assert manifest['narrationSpeed'] == 1.0 and manifest['lightMode'] is True
    assert manifest['pictureMotion'] == 'fixed-console'
    assert manifest['stabilityVerification']['audioStreamUnchanged'] is True
    assert manifest['simulated'] is True and manifest['liveActionsExecuted'] is False
    assert manifest['endpointTestsRun'] is False
    assert manifest['settingsSaved'] == 'in-memory demo session only'
    assert manifest['listeningReview'] == 'not_performed'
    stem = Path(manifest['file']).stem
    transcript = (MEDIA / (stem + '-transcript.txt')).read_text(encoding='utf-8').strip()
    assert hashlib.sha256(transcript.encode()).hexdigest() == manifest['approval']['textSha256']
    checksums = {}
    for line in (MEDIA / 'SHA256SUMS').read_text().splitlines():
        digest, name = line.split('  ', 1)
        assert Path(name).name == name
        assert hashlib.sha256((MEDIA / name).read_bytes()).hexdigest() == digest
        checksums[name] = digest
    for suffix in ['.mp4', '-poster.jpg', '-transcript.txt', '-chapters.txt', '.srt', '.vtt']:
        assert stem + suffix in checksums
    starts = [row['at'] for row in manifest['chapters']]
    assert len(starts) == 9 and starts == sorted(set(starts)) and starts[0] == 0
    assert starts[-1] < manifest['duration']
    assert chr(0x2014) not in transcript
    assert (MEDIA / (stem + '.vtt')).read_text().startswith('WEBVTT')


def test_tutorial_is_packaged_and_findable_without_changing_the_existing_playlist():
    workflow = (ROOT / '.github/workflows/pages-demo.yml').read_text()
    assert 'source=docs/assets/connection-profiles-video' in workflow
    assert 'output=dist-demo/tutorials/connection-profiles/media' in workflow
    page = (ROOT / 'public/tutorials/connection-profiles/index.html').read_text(encoding='utf-8')
    assert len(re.findall(r'data-time="', page)) == 9
    assert 'srclang="en"' in page and 'Download Word' in page
    assert 'connection-profiles/' in (ROOT / 'public/tutorials/index.html').read_text()
