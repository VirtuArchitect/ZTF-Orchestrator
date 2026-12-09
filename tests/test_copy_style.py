"""Keep authored copy free of em dashes without changing retained binary media."""
from pathlib import Path
import subprocess


ROOT = Path(__file__).resolve().parents[1]
TEXT_EXTENSIONS = {
    '.md', '.py', '.tsx', '.ts', '.js', '.mjs', '.cjs', '.json', '.html',
    '.css', '.txt', '.srt', '.vtt', '.yml', '.yaml', '.sh', '.ps1', '.toml',
    '.ini', '.cfg', '.svg', '.xml', '.conf',
}


def test_tracked_authored_text_does_not_use_em_dashes():
    paths = subprocess.check_output(
        ['git', '-c', f'safe.directory={ROOT}', 'ls-files', '-z'], cwd=ROOT, text=True,
    ).split('\0')
    offenders = []
    for relative in paths:
        path = ROOT / relative
        if not relative or relative.startswith('dist/') or not path.is_file():
            continue
        if path.suffix.lower() not in TEXT_EXTENSIONS:
            continue
        try:
            content = path.read_text(encoding='utf-8-sig')
        except UnicodeDecodeError:
            continue
        if chr(0x2014) in content:
            offenders.append(relative)
    assert not offenders, f'Em dashes in authored text: {offenders}'


def test_console_display_copy_does_not_encode_em_dashes():
    encoded = ['&' + 'mdash;', '&#' + '8212;', '&#x' + '2014;', '\\u' + '2014']
    offenders = []
    for path in (ROOT / 'src').rglob('*'):
        if path.suffix not in {'.tsx', '.ts', '.json'}:
            continue
        content = path.read_text(encoding='utf-8')
        if any(value in content for value in encoded):
            offenders.append(path.relative_to(ROOT).as_posix())
    assert not offenders, f'Encoded em dashes in console copy: {offenders}'
