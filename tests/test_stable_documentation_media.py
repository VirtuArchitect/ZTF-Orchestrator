"""Current stable tutorials stay source-bound while retained editions remain immutable."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'docs/assets/stable-user-guide-videos'


def test_approved_narration_preserves_exact_wording_and_approved_voice():
    approval = json.loads((MEDIA / 'narration-approval.json').read_text(encoding='utf-8'))
    assert {row['part'] for row in approval['scripts']} == {0, 2, 6, 7, 8, 10, 11, 16, 18, 20, 23}
    for row in approval['scripts']:
        assert row['voiceId'] == '776f9d2ff401499a8f1f2bcb4ca46004'
        assert Path(row['file']).name == row['file']
        script = (MEDIA / row['file']).read_bytes()
        assert hashlib.sha256(script).hexdigest() == row['sha256']
        normalized = script.decode('utf-8').replace('\r\n', '\n').strip()
        assert hashlib.sha256(normalized.encode('utf-8')).hexdigest() == row['approvedTextSha256']


def test_stable_playlist_and_every_download_match_the_current_media():
    manifest = json.loads((MEDIA / 'series-manifest.json').read_text(encoding='utf-8'))
    assert manifest['applicationSource'] == '3f280710941a11c015dc724138caeba756259a7c'
    assert manifest['liveActionsExecuted'] is False and manifest['lightMode'] is True
    assert manifest['listeningReview'] == 'not_performed'
    page = (ROOT / 'public/tutorials/index.html').read_text(encoding='utf-8')
    core = json.loads(re.search(r'const videos=(\[.*?\]);', page)[1])
    supplements = json.loads(re.search(r'const extendedVideos=(\[.*?\]);', page)[1])
    entries = core + supplements
    assert [v['part'] for v in core] == list(range(23))
    assert [v['part'] for v in supplements] == [23, 24]
    assert entries == manifest['playlist']
    sums = {}
    for line in (MEDIA / 'SHA256SUMS').read_text(encoding='ascii').splitlines():
        digest, name = line.split('  ', 1)
        assert Path(name).name == name
        assert hashlib.sha256((MEDIA / name).read_bytes()).hexdigest() == digest, name
        sums[name] = digest
    assert set(sums) == {p.name for p in MEDIA.iterdir() if p.is_file() and p.name != 'SHA256SUMS'}
    for entry, recording in zip(entries, manifest['verification']):
        assert entry['mediaBase'] == 'stable/' and entry['file'] == recording['file']
        video = MEDIA / entry['file']
        assert sums[video.name] == recording['sha256']
        assert video.stat().st_size == recording['bytes']
        assert recording['narrationSpeed'] == 1.0
        starts = [c['at'] for c in entry['chapters']]
        assert starts == sorted(set(starts)) and starts[0] == 0
        assert starts[-1] < recording['duration']
        for suffix in ['-poster.jpg', '-transcript.txt', '-chapters.txt', '.srt', '.vtt']:
            assert video.stem + suffix in sums
        for suffix in ['.srt', '.vtt', '-chapters.txt']:
            assert '\u2014' not in (MEDIA / (video.stem + suffix)).read_text(encoding='utf-8')
    extended = supplements[0]
    assert len(extended['chapters']) == 19
    assert [c['title'][:2] for c in extended['chapters'][5:14]] == [f'{n:02}' for n in range(1, 10)]
    assert [c['title'][:2] for c in extended['chapters'][14:18]] == ['10', '10', '11', '12']
    assert 'stable-series-zip' in page and 'previous-2026-11-30.html' in page
    assert (ROOT / 'public/tutorials/previous-2026-11-30.html').is_file()


def test_stable_guide_companions_are_exact_reviewed_files():
    metadata = json.loads((ROOT / 'docs/manuals/current/stable-guide-downloads.json').read_text())
    assert metadata['version'] == '1.8.5'
    assert {Path(f['source']).suffix for f in metadata['files']} == {'.pdf', '.docx'}
    for item in metadata['files']:
        path = ROOT / item['source']
        assert path.resolve().is_relative_to((ROOT / 'docs').resolve())
        assert hashlib.sha256(path.read_bytes()).hexdigest() == item['sha256']
        assert path.stat().st_size == item['bytes']


def test_disk_expansion_preserves_the_valid_original_media():
    manifest = json.loads((MEDIA / 'series-manifest.json').read_text())
    recording = next(v for v in manifest['verification'] if v['part'] == 17)
    original = ROOT / 'docs/assets/user-guide-videos' / recording['file']
    assert recording['retainedVideo'] is True
    assert hashlib.sha256(original.read_bytes()).hexdigest() == recording['sha256']
