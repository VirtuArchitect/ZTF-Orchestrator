"""Verify the standalone operational tutorial and its Pages publication contract."""
from pathlib import Path
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'docs/assets/fleet-handover-video'


def test_fleet_handover_media_preserves_the_approved_script_and_timing():
    manifest = json.loads((MEDIA / 'manifest.json').read_text())
    stem = Path(manifest['file']).stem
    transcript = (MEDIA / (stem + '-transcript.txt')).read_text().strip()
    assert hashlib.sha256(transcript.encode()).hexdigest() == manifest['approval']['textSha256']
    assert manifest['approval']['status'] == 'approved as written'
    assert manifest['actualConsole'] and manifest['simulated'] and manifest['lightMode']
    assert manifest['websiteNavigation'] is False
    assert manifest['liveInfrastructureContacted'] is False
    for line in (MEDIA / 'SHA256SUMS').read_text().splitlines():
        digest, name = line.split('  ', 1)
        assert Path(name).name == name
        assert hashlib.sha256((MEDIA / name).read_bytes()).hexdigest() == digest
    starts = [chapter['start'] for chapter in manifest['chapters']]
    assert len(starts) == 8 and starts == sorted(set(starts))
    assert starts[0] == 0 and starts[-1] < manifest['duration']
    captions = (MEDIA / (stem + '.vtt')).read_text()
    assert captions.startswith('WEBVTT') and captions.count(' --> ') == 64
    spoken = ' '.join(line for line in captions.splitlines()
                      if line and line != 'WEBVTT' and ' --> ' not in line)
    assert spoken.split() == transcript.split()
    assert not re.search(r'\u2014', transcript + captions)
    assert not re.search('jo' + 'ann[ae]', transcript + captions, re.I)


def test_fleet_handover_pages_copies_verified_media_and_exposes_chapters():
    workflow = (ROOT / '.github/workflows/pages-demo.yml').read_text()
    assert 'source=docs/assets/fleet-handover-video' in workflow
    assert 'output=dist-demo/tutorials/fleet-handover/media' in workflow
    page = (ROOT / 'public/tutorials/fleet-handover/index.html').read_text()
    assert len(re.findall(r'data-at="', page)) == 8
    assert 'srclang="en"' in page and 'label="English" default' in page
    packages = json.loads((ROOT / 'public/tutorials/offline-packages.json').read_text())
    bundle = next(item['filename'] for item in packages['packages'] if item['id'] == 'fleet-handover')
    assert bundle in page
    assert bundle + '.sha256' in page
    assert 'fleet-handover/' in (ROOT / 'public/tutorials/index.html').read_text()


def test_fleet_handover_guide_has_verified_word_and_pdf_companions():
    library = json.loads((ROOT / 'public/documentation/library.json').read_text())
    guide = next(item for item in library['documents'] if item['id'] == 'fleet-operations-handover-guide')
    assert guide['walkthrough'] == 'fleet-handover'
    assert guide['archived'] is False and guide['pages'] == 10
    assert Path(guide['word']).name == Path(guide['sourceDocument']).name
    assert hashlib.sha256((ROOT / guide['source']).read_bytes()).hexdigest() == guide['sha256']
    companions = json.loads((ROOT / 'docs/manuals/current/stable-guide-downloads.json').read_text())
    word = next(item for item in companions['files'] if item['source'] == guide['sourceDocument'])
    assert hashlib.sha256((ROOT / word['source']).read_bytes()).hexdigest() == word['sha256']


def test_fleet_screenshot_provenance_matches_every_published_image():
    folder = ROOT / 'docs/assets/fleet-handover'
    manifest = json.loads((folder / 'capture-manifest.json').read_text())
    assert manifest['actualConsole'] and manifest['simulated'] and manifest['lightMode']
    assert manifest['websiteNavigation'] is False
    assert manifest['infrastructureContacted'] is False
    assert {row['file'] for row in manifest['screens']} == {p.name for p in folder.glob('*.png')}
    for row in manifest['screens']:
        assert hashlib.sha256((folder / row['file']).read_bytes()).hexdigest() == row['sha256']
    for line in (folder / 'SHA256SUMS').read_text().splitlines():
        digest, name = line.split('  ', 1)
        assert Path(name).name == name
        assert hashlib.sha256((folder / name).read_bytes()).hexdigest() == digest
