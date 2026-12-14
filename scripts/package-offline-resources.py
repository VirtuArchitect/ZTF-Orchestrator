"""Build new, self-contained documentation/media editions; never replace archives."""
from pathlib import Path
import argparse
import hashlib
import html
import json
import re
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'docs/assets'
SUFFIXES = ['.mp4', '-poster.jpg', '-transcript.txt', '-chapters.txt', '.srt', '.vtt']


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def contained(root, name):
    if '..' in Path(name).parts or Path(name).is_absolute():
        raise ValueError('Unsafe source path')
    path = (root / name).resolve(strict=True)
    if not path.is_relative_to(root.resolve()):
        raise ValueError('Source escapes its root')
    return path


def verified(folder):
    sums = {}
    for line in (folder / 'SHA256SUMS').read_text(encoding='ascii').splitlines():
        sha, name = line.split('  ', 1)
        if not re.fullmatch(r'[A-Za-z0-9._-]+', name) or not re.fullmatch(r'[0-9a-f]{64}', sha) or name in sums:
            raise ValueError('Unsafe or duplicate checksum entry')
        if digest(contained(folder, name)) != sha:
            raise ValueError('Media checksum mismatch: ' + name)
        sums[name] = sha
    return sums


def caption_cues(text):
    result = []
    def seconds(value):
        if not re.fullmatch(r'(?:\d{2,}:)?\d{2}:\d{2}\.\d{3}', value):
            raise ValueError('Invalid caption timestamp')
        return sum(float(part) * 60 ** i for i, part in enumerate(reversed(value.split(':'))))
    for block in re.split(r'\n\s*\n', text.replace('\r\n', '\n')):
        lines = block.splitlines()
        for i, line in enumerate(lines):
            if '-->' not in line:
                continue
            start, end = line.split('-->', 1)
            start, end = seconds(start.strip()), seconds(end.strip().split()[0])
            if end <= start:
                raise ValueError('Invalid caption interval')
            result.append([start, end, '\n'.join(lines[i + 1:])])
            break
    if not result:
        raise ValueError('No English caption cues')
    return result


def video_inventory():
    stable = MEDIA / 'stable-user-guide-videos'
    manifest = json.loads((stable / 'series-manifest.json').read_text(encoding='utf-8'))
    folders = {stable: verified(stable)}
    entries = []
    for row in manifest['playlist']:
        entries.append(dict(row, id=f'part-{row["part"]:02}', folder=stable,
                            recordedSource=manifest['applicationSource'], burnedCaptions=True))
    for name in ['connection-profiles', 'cluster-workspace', 'fleet-handover']:
        folder = MEDIA / (name + '-video')
        folders[folder] = verified(folder)
        row = json.loads((folder / 'manifest.json').read_text(encoding='utf-8'))
        entries.append(dict(row, id=name, folder=folder, recordedSource=row.get('sourceCommit'),
                            burnedCaptions=name == 'connection-profiles'))
    for row in entries:
        if not re.fullmatch(r'[A-Za-z0-9._-]+\.mp4', row['file']):
            raise ValueError('Unsafe media filename')
        stem = Path(row['file']).stem
        for suffix in SUFFIXES:
            if stem + suffix not in folders[row['folder']]:
                raise ValueError('Missing verified media companion: ' + stem + suffix)
    return entries


def header(prefix, docs):
    links = [('Home', prefix + 'index.html'), ('Video tutorials', prefix + 'tutorials/index.html')]
    if docs:
        links.append(('Documentation', prefix + 'documentation/index.html'))
    links += [('Release references', prefix + 'releases/index.html'), ('Online project', 'https://github.com/VirtuArchitect/ZTF-Orchestrator')]
    anchors = ''.join(f'<a href="{html.escape(url)}">{label}</a>' for label, url in links)
    return f'<header class="ztf-site-header"><div class="ztf-site-header-inner"><a class="ztf-site-brand" href="{prefix}index.html"><img src="{prefix}zto-logo-mark.svg" width="34" height="34" alt="">ZTF-Orchestrator</a><nav aria-label="Offline navigation">{anchors}</nav></div></header>'


def page(title, body, prefix='', docs=False):
    return f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{html.escape(title)}</title><link rel="stylesheet" href="{prefix}navigation.css"><link rel="stylesheet" href="{prefix}releases/resources.css"></head><body class="resource-page">{header(prefix,docs)}{body}</body></html>'


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding='utf-8', newline='\n')


def package_tree(stage, definition, catalogue, library, inventory, source, edition):
    selection = definition['videos']
    videos = [row for row in inventory if selection == 'all' or
              (selection == 'core' and row.get('part', 99) < 23) or row['id'] == selection]
    if not videos:
        raise ValueError('Empty video selection')
    ids = {row['id'] for row in videos}
    guide_ids = definition['guides']
    docs = [dict(row) for row in catalogue['documents'] if guide_ids == 'all' or row['id'] in guide_ids]
    if guide_ids != 'all' and len(docs) != len(guide_ids):
        raise ValueError('Unknown guide selection')
    for name, origin in [('navigation.css', ROOT / 'src/public-site-navigation.css'),
                         ('LICENSE', ROOT / 'LICENSE'),
                         ('releases/resources.css', ROOT / 'public/releases/resources.css'),
                         ('favicon.png', ROOT / 'public/favicon.png'),
                         ('favicon.svg', ROOT / 'public/favicon.svg'),
                         ('zto-logo-mark.svg', ROOT / 'public/zto-logo-mark.svg')]:
        target = stage / name; target.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(origin, target)
    player_items = []
    for row in videos:
        stem = Path(row['file']).stem
        for suffix in SUFFIXES:
            target = stage / 'tutorials/media' / (stem + suffix)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(contained(row['folder'], stem + suffix), target)
        chapters = []
        for chapter in row['chapters']:
            at = chapter.get('at', chapter.get('start'))
            chapters.append(dict(title=chapter['title'], at=at, time=f'{int(at)//60}:{int(at)%60:02}'))
        player_items.append(dict(id=row['id'], title=row['title'], file='media/' + row['file'],
                                 poster='media/' + stem + '-poster.jpg', chapters=chapters,
                                 cues=caption_cues((row['folder'] / (stem + '.vtt')).read_text(encoding='utf-8-sig')),
                                 burnedCaptions=row['burnedCaptions'],
                                 downloads={label: 'media/' + stem + suffix for label, suffix in
                                            [('MP4', '.mp4'), ('Transcript', '-transcript.txt'), ('English SRT', '.srt'), ('English VTT', '.vtt'), ('Chapter list', '-chapters.txt')]}))
    write(stage / 'tutorials/playlist-data.js', 'const OFFLINE_VIDEOS = ' + json.dumps(player_items, ensure_ascii=True) + ';\n')
    shutil.copyfile(ROOT / 'scripts/templates/offline-player.js', stage / 'tutorials/player.js')
    body = '<section class="resource-hero"><p class="eyebrow">Offline learning collection</p><h1>Video tutorials</h1><p>English narration, light-mode console footage and English captions. Simulated records; no live infrastructure actions.</p></section><main class="video-workspace"><aside class="video-catalogue"><h2>Video library</h2><nav id="parts" aria-label="Video parts"></nav></aside><section class="video-lesson"><h2 id="title"></h2><video id="player" controls playsinline preload="metadata"></video><p class="note" id="caption-note"></p><p id="downloads"></p><h3>Chapters</h3><div id="chapters"></div></section></main><script src="playlist-data.js"></script><script src="player.js"></script>'
    write(stage / 'tutorials/index.html', page('Offline video tutorials', body, '../', bool(docs)))
    if docs:
        for row in docs:
            origin = contained(library, row['pdf'])
            if digest(origin) != row['sha256']:
                raise ValueError('PDF checksum mismatch')
            target = stage / 'documentation' / row['pdf']; target.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(origin, target)
            cover = row.get('coverFile', row['id'] + '.jpg')
            target = stage / 'documentation/covers' / cover; target.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(contained(library / 'covers', cover), target)
            if row.get('sourceDocument', '').endswith('.docx') and not row.get('word'):
                word = contained(ROOT, row['sourceDocument'])
                row['word'] = 'files/' + word.name
                shutil.copyfile(word, stage / 'documentation' / row['word'])
            elif row.get('word'):
                shutil.copyfile(contained(library, row['word']), stage / 'documentation' / row['word'])
            if row.get('walkthrough') not in ids: row.pop('walkthrough', None)
            if f'part-{row.get("tutorial", -1):02}' not in ids: row.pop('tutorial', None)
        local_catalogue = dict(catalogue, documents=docs)
        write(stage / 'documentation/library.json', json.dumps(local_catalogue, indent=2) + '\n')
        write(stage / 'documentation/library-data.js', 'const OFFLINE_LIBRARY = ' + json.dumps(local_catalogue, ensure_ascii=True) + ';\n')
        js = (ROOT / 'public/documentation/library.js').read_text(encoding='utf-8')
        needle = "const response = await fetch('library.json');\n    if (!response.ok) throw new Error('Catalogue unavailable');\n    const catalogue = await response.json();"
        if needle not in js: raise ValueError('Review the online library loader before packaging')
        js = js.replace(needle, 'const catalogue = OFFLINE_LIBRARY;')
        js = js.replace('`../tutorials/${item.walkthrough}/`', '`../tutorials/index.html?video=${item.walkthrough}`')
        js = js.replace('`../tutorials/?part=${item.tutorial}`', '`../tutorials/index.html?video=part-${String(item.tutorial).padStart(2, "0")}`')
        write(stage / 'documentation/library.js', js)
        shutil.copyfile(ROOT / 'public/documentation/library.css', stage / 'documentation/library.css')
        shutil.copyfile(library / 'collection-register.json', stage / 'documentation/collection-register.json')
        write(stage / 'documentation/SHA256SUMS.txt', ''.join(digest(p) + '  files/' + p.name + '\n' for p in sorted((stage / 'documentation/files').iterdir())))
        text = (ROOT / 'public/documentation/index.html').read_text(encoding='utf-8')
        text = re.sub(r'<header\b[\s\S]*?</header>', header('../', True), text, count=1)
        text = text.replace('<script src="library.js" defer>', '<script src="library-data.js" defer></script><script src="library.js" defer>')
        text = text.replace('href="../tutorials/"', 'href="../tutorials/index.html"')
        text = text.replace('</h1>', '</h1><p class="boundary">Included PDFs and Word files work offline. Repository references require a network connection.</p>', 1)
        write(stage / 'documentation/index.html', text)
    release = (ROOT / 'public/releases/index.html').read_text(encoding='utf-8')
    # File origins differ between browsers; retain the release page's inline-style policy.
    release = release.replace('<link rel="stylesheet" href="resources.css">', '<style>' + (ROOT / 'public/releases/resources.css').read_text(encoding='utf-8') + '</style>')
    release = re.sub(r'<header\b[\s\S]*?</header>', header('../', bool(docs)), release, count=1)
    release = release.replace('../documentation/?doc=stable-appliance', '../documentation/index.html?doc=stable-appliance' if any(r['id']=='stable-appliance' for r in docs) else 'https://virtuarchitect.github.io/ZTF-Orchestrator/documentation/?doc=stable-appliance')
    release = release.replace('</h1>', '</h1><p class="boundary">GitHub downloads and release references require a network connection. Included guides and videos are available offline.</p>', 1)
    write(stage / 'releases/index.html', release)
    cards = '<article class="resource-card"><h2>Video tutorials</h2><p>' + str(len(videos)) + ' included videos, English captions and chapter controls.</p><a href="tutorials/index.html">Open the video library</a></article>'
    if docs:
        cards += f'<article class="resource-card"><h2>Documentation</h2><p>{len(docs)} included PDF guides and references, with available Word companions.</p><a href="documentation/index.html">Open the documentation library</a></article>'
    cards += '<article class="resource-card"><h2>Package verification</h2><p>Use SHA256SUMS to verify every included file.</p><a href="package-manifest.json">Package manifest</a></article>'
    title = html.escape(definition['title'])
    write(stage / 'index.html', page(title, f'<section class="resource-hero"><p class="eyebrow">ZTF-Orchestrator · Stable v1.8.5</p><h1>{title}</h1><p>Offline package edition {edition}. Extract the entire ZIP, then use these local libraries. Recordings, narration, captions and original guide formatting are retained.</p></section><main class="resource-shell resource-cards">{cards}</main>', docs=bool(docs)))
    write(stage / 'README.txt', f'ZTF-Orchestrator offline resources, stable v1.8.5, package edition {edition}.\nExtract the complete ZIP before opening index.html. No web server is required. English narration, light mode and English captions are retained.\nUse the native video controls to enable optional captions on videos with burned-in text. PDF preview depends on browser PDF support; Open PDF and original files remain available. Links labelled Online and GitHub release references require networking.\nNo live infrastructure actions are included. Tutorial examples do not establish site acceptance; existing release exceptions remain documented. No new listening review was performed.\nVerify each file against SHA256SUMS. Original document and recording editions remain distinct from this package edition.\n')
    files = [dict(path=p.relative_to(stage).as_posix(), bytes=p.stat().st_size, sha256=digest(p)) for p in sorted(stage.rglob('*')) if p.is_file()]
    write(stage / 'package-manifest.json', json.dumps(dict(version='1.8.5', packageEdition=edition, packageId=definition['id'], sourceRevision=source, videos=len(videos), documents=len(docs), recordedSources={row['id']: row['recordedSource'] for row in videos}, files=files), indent=2) + '\n')
    write(stage / 'SHA256SUMS', ''.join(digest(p) + '  ' + p.relative_to(stage).as_posix() + '\n' for p in sorted(stage.rglob('*')) if p.is_file()))


def build(output, library, only=None):
    config = json.loads((ROOT / 'public/tutorials/offline-packages.json').read_text(encoding='utf-8'))
    output = output.resolve()
    if output.exists() or output == ROOT or ROOT.is_relative_to(output) or output.is_relative_to(ROOT / 'docs') or output.is_relative_to(ROOT / 'public'):
        raise FileExistsError('Use a new output directory; existing packages are never overwritten')
    selected = [row for row in config['packages'] if not only or row['id'] == only]
    if not selected or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', config['edition']): raise ValueError('Invalid package selection or edition')
    for row in selected:
        if not re.fullmatch(r'[A-Za-z0-9._-]+\.zip', row['filename']) or not re.fullmatch(r'[a-z0-9-]+', row['id']): raise ValueError('Unsafe package name')
    inventory = video_inventory()
    catalogue = json.loads((library / 'library.json').read_text(encoding='utf-8'))
    source = subprocess.check_output(['git', '-c', f'safe.directory={ROOT}', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    output.mkdir(parents=True)
    for definition in selected:
        target = output / definition['filename']
        with tempfile.TemporaryDirectory(prefix='offline-resources-') as temporary:
            stage = Path(temporary)
            package_tree(stage, definition, catalogue, library, inventory, source, config['edition'])
            with zipfile.ZipFile(target, 'x', compression=zipfile.ZIP_DEFLATED, compresslevel=5) as archive:
                for path in sorted(stage.rglob('*')):
                    if path.is_file(): archive.write(path, path.relative_to(stage).as_posix())
            with zipfile.ZipFile(target) as archive:
                if archive.testzip() is not None: raise ValueError('ZIP integrity failure')
                for line in archive.read('SHA256SUMS').decode('utf-8').splitlines():
                    sha, name = line.split('  ', 1)
                    if hashlib.sha256(archive.read(name)).hexdigest() != sha: raise ValueError('Packaged file mismatch')
        write(target.with_suffix('.zip.sha256'), digest(target) + '  ' + target.name + '\n')
        print(target.name, target.stat().st_size, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    parser.add_argument('--library', required=True, type=Path, help='Checksum-verified assembled documentation library')
    parser.add_argument('--only', help='Build one package ID')
    args = parser.parse_args()
    build(args.output, args.library, args.only)
