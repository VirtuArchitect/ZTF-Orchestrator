"""Keep the active screenshot edition aligned with its publication evidence."""
import hashlib
import json
import re
import struct
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


def test_current_console_images_match_their_provenance():
    readme = (ROOT / 'README.md').read_text(encoding='utf-8')
    match = re.search(r'docs/assets/console-captures/(\d{4}-\d{2}-\d{2})/overview.png', readme)
    assert match, 'The active overview must identify a dated screenshot edition'
    folder = ROOT / 'docs/assets/console-captures' / match[1]
    evidence = json.loads((folder / 'capture-provenance.json').read_text(encoding='utf-8'))
    assert evidence['captureDate'] == folder.name
    assert re.fullmatch(r'[0-9a-f]{40}', evidence['sourceCommit'])
    assert evidence['sourceCommit'][:7] in readme
    assert evidence['liveInfrastructureConnected'] is False
    assert evidence['imagesRetouched'] is False
    checksums = dict(line.split('  ', 1)[::-1] for line in (folder / 'SHA256SUMS').read_text().splitlines())
    records = evidence['captures']
    assert len({row['file'] for row in records}) == len(records)
    for row in records:
        data = (folder / row['file']).read_bytes()
        assert data[:8] == b'\x89PNG\r\n\x1a\n'
        assert list(struct.unpack('>II', data[16:24])) == row['pixels']
        assert hashlib.sha256(data).hexdigest() == row['sha256'] == checksums[row['file']]
        location = urlsplit(row['url'])
        assert location.scheme == 'https' and location.netloc == 'virtuarchitect.github.io'
        assert location.path.startswith('/ZTF-Orchestrator/demo/')
    workflow = (ROOT / '.github/workflows/pages-demo.yml').read_text(encoding='utf-8')
    assert f'cp docs/assets/console-captures/{folder.name}/overview.png dist-demo/demo-overview-light.png' in workflow
