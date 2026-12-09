"""Keep the Connectivity supplement, real exports and published player aligned."""
import csv
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'docs/assets/connectivity-video'


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def test_historical_connectivity_player_preserves_verified_supplement_and_chapters():
    publication = load(MEDIA / 'publication.json')
    verification = load(MEDIA / 'verification.json')
    page = (ROOT / 'public/tutorials/previous-2026-11-30.html').read_text(encoding='utf-8')
    entries, _ = json.JSONDecoder().raw_decode(page.split('const extendedVideos=', 1)[1])
    entry = next(e for e in entries if e['part'] == 24)
    assert entry['file'] == publication['file']
    assert entry['mediaBase'] == 'connectivity/'
    assert entry['duration'] == '3:51'
    assert len(entry['chapters']) == len(publication['chapters']) == 8
    assert [c['at'] for c in entry['chapters']] == [c['start'] for c in verification['chapters']]
    assert entry['downloadUrl'] == publication['assets']['video']['url']
    assert entry['companionUrl'] == publication['assets']['companions']['url']
    assert entry['checksumUrl'] == publication['checksums']['url']
    assert publication['coreArchiveUnchanged'] and publication['retainedParts'] == list(range(24))
    video = MEDIA / entry['file']
    assert video.stat().st_size == publication['assets']['video']['bytes'] == verification['bytes']
    assert hashlib.sha256(video.read_bytes()).hexdigest() == publication['assets']['video']['sha256'] == verification['sha256']
    assert verification['fullDecode'] == 'passed'
    assert verification['captionSamplesChecked'] == verification['captionCues'] == 61
    assert verification['failedCaptionSamples'] == 0
    assert verification['speed'] == 1
    assert verification['fullHumanListeningReview'] == 'not_performed'


def test_current_connectivity_player_uses_the_stable_visual_refresh():
    page = (ROOT / 'public/tutorials/index.html').read_text(encoding='utf-8')
    entries, _ = json.JSONDecoder().raw_decode(page.split('const extendedVideos=', 1)[1])
    entry = next(e for e in entries if e['part'] == 24)
    stable = ROOT / 'docs/assets/stable-user-guide-videos'
    manifest = load(stable / 'series-manifest.json')
    recording = next(v for v in manifest['verification'] if v['part'] == 24)
    assert entry == next(v for v in manifest['playlist'] if v['part'] == 24)
    assert entry['mediaBase'] == 'stable/' and entry['duration'] == '3:51'
    assert len(entry['chapters']) == 8
    original = load(MEDIA / 'publication.json')
    assert [c['at'] for c in entry['chapters']] == [c['start'] for c in original['chapters']]
    assert hashlib.sha256((stable / entry['file']).read_bytes()).hexdigest() == recording['sha256']


def test_captions_and_timing_preserve_every_approved_word():
    script = (ROOT / 'docs/connectivity-tutorial-script.md').read_text(encoding='utf-8')
    spoken = script.split('## Exact spoken script\n\n')[1].split('\n## Visual plan')[0]
    timing = load(MEDIA / 'narration-timing.json')
    assert spoken.split() == [w['text'] for w in timing['words']]
    cues = load(MEDIA / 'project/cues.json')
    assert ' '.join(c['text'] for c in cues).split() == spoken.split()
    assert all(0 <= c['start'] < c['end'] <= timing['duration'] for c in cues)
    assert all(a['end'] <= b['start'] for a, b in zip(cues, cues[1:]))
    for extension in ['srt', 'vtt']:
        text = next(MEDIA.glob('*.' + extension)).read_text(encoding='utf-8')
        lines = [s for s in text.splitlines() if s and not s.isdigit() and '-->' not in s and s != 'WEBVTT']
        assert ' '.join(lines).split() == spoken.split()
    for line in (MEDIA / 'SHA256SUMS').read_text().splitlines():
        digest, name = line.split('  ', 1)
        assert re.fullmatch(r'[a-zA-Z0-9._-]+', name)
        assert hashlib.sha256((MEDIA / name).read_bytes()).hexdigest() == digest


def test_recorded_exports_account_for_catalogue_and_keep_unknown_reply_handling():
    project = load(MEDIA / 'project/simulated-configuration.json')
    assert project['catalogueEntriesEvaluated'] == 1484
    assert project['input']['details']['firewallReturnMode'] == 'review'
    assert project['input']['details']['firewallReturnEvidence'] == ''
    with (MEDIA / 'project/simulated-source-coverage.csv').open(encoding='utf-8-sig', newline='') as file:
        sources = list(csv.DictReader(file))
    originals = [s for s in sources if re.fullmatch(r'csv-\d{4}', s['Source ID'])]
    assert len(originals) == len({s['Source ID'] for s in originals}) == 1484
    with (MEDIA / 'project/simulated-matrix.csv').open(encoding='utf-8-sig', newline='') as file:
        rules = list(csv.DictReader(file))
    assert len(rules) == 107
    assert all(r['Calculation status'] == 'Incomplete - see gaps and source coverage' for r in rules)
    assert all('not supplied / not confirmed' in r['Reply handling basis'] for r in rules)
    missing = (MEDIA / 'project/simulated-missing-details.csv').read_text()
    assert '13 catalogue/profile entries remain unresolved' in missing
    assert 'Confirm stateful TCP' in missing


def test_guides_and_pages_expose_connectivity_without_request_stages():
    library = load(ROOT / 'public/documentation/library.json')
    guide = next(d for d in library['documents'] if d['id'] == 'connectivity-calculator')
    assert guide['sourceDocument'] == 'docs/firewall-planner.md'
    assert guide['reviewed'] == '2026-11-30' and not guide['archived']
    for name in ['user-guide.md', 'admin-guide.md', 'start-here.md', 'current-status.md']:
        assert 'Operations → Connectivity' in (ROOT / 'docs' / name).read_text(encoding='utf-8')
    for name in ['README.md', 'docs/user-guide-videos.md', 'docs/pages/project/index.html']:
        assert 'part=24' in (ROOT / name).read_text(encoding='utf-8')
    workflow = (ROOT / '.github/workflows/pages-demo.yml').read_text()
    assert 'source=docs/assets/connectivity-video' in workflow
    assert 'output=dist-demo/tutorials/connectivity' in workflow
    assert 'sha256sum -c SHA256SUMS' in workflow
