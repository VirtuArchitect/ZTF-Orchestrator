"""Current workspace guidance and captioned media stay verifiable."""
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'docs/assets/cluster-workspace-video'


def test_workspace_media_integrity_and_exact_caption_content():
    manifest = json.loads((MEDIA / 'manifest.json').read_text(encoding='utf-8'))
    assert manifest['simulated'] and manifest['actualConsole'] and manifest['lightMode']
    assert manifest['liveActionsExecuted'] is False
    assert manifest['review']['fullDecode'] == 'passed'
    stem = Path(manifest['file']).stem
    transcript = (MEDIA / (stem + '-transcript.txt')).read_text(encoding='utf-8').strip()
    assert hashlib.sha256(transcript.encode()).hexdigest() == manifest['approval']['textSha256']
    captions = (MEDIA / (stem + '.vtt')).read_text(encoding='utf-8')
    spoken = ' '.join(line for line in captions.splitlines() if line and line != 'WEBVTT' and '-->' not in line)
    assert spoken == re.sub(r'\s+', ' ', transcript)
    assert chr(8212) not in captions + transcript
    for line in (MEDIA / 'SHA256SUMS').read_text().splitlines():
        digest, name = line.split('  ', 1)
        assert Path(name).name == name
        assert hashlib.sha256((MEDIA / name).read_bytes()).hexdigest() == digest


def test_workspace_chapters_and_public_player_are_aligned():
    manifest = json.loads((MEDIA / 'manifest.json').read_text(encoding='utf-8'))
    page = (ROOT / 'public/tutorials/cluster-workspace/index.html').read_text(encoding='utf-8')
    chapters = manifest['chapters']
    assert [s['at'] for s in chapters] == sorted(set(s['at'] for s in chapters))
    assert chapters[0]['at'] == 0 and chapters[-1]['at'] < manifest['duration']
    for chapter in chapters:
        assert f'data-at="{chapter["at"]}"' in page
    assert 'kind="captions"' in page and 'srclang="en"' in page
    assert manifest['file'] in page and '?doc=cluster-workspace' in page
    assert 'docs/assets/cluster-workspace-video' in (ROOT / '.github/workflows/pages-demo.yml').read_text()


def test_current_guidance_explains_workspace_preservation_and_entry():
    for name in ['admin-guide.md', 'user-guide.md', 'cluster-operations.md', 'disaster-recovery.md']:
        text = (ROOT / 'docs' / name).read_text(encoding='utf-8')
        assert 'Clusters > Open workspace' in text
        assert 'Adding a record does not deploy' in text
        assert 'Operator and Viewer permissions remain unchanged' in text
