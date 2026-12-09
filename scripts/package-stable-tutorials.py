"""Build downloadable static-site tutorial ZIPs from checksum-verified local media."""
from pathlib import Path
import argparse,hashlib,json,re,shutil,zipfile,html

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'docs/assets/stable-user-guide-videos'

def build(output, edition=None):
    manifest=json.loads((SOURCE/'series-manifest.json').read_text(encoding='utf-8'))
    edition=edition or manifest.get('packageEdition','2026-12-08')
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}(?:-[a-z0-9-]+)?',edition):raise ValueError('Unsafe package edition')
    if output.resolve()==SOURCE.resolve():raise ValueError('Use a separate package output directory')
    for label in ('User-Guide-Videos','Complete-Tutorials'):
        name=f'ZTF-Orchestrator-{label}-v1.8.5-{edition}.zip'
        if (output/name).exists() or (output/(name+'.sha256')).exists():raise FileExistsError('Refusing to overwrite an existing package')
    output.mkdir(parents=True,exist_ok=True)
    sums={}
    for line in (SOURCE/'SHA256SUMS').read_text(encoding='ascii').splitlines():
        digest,name=line.split('  ',1)
        if Path(name).name!=name or not re.fullmatch(r'[0-9a-f]{64}',digest):raise ValueError('Unsafe checksum entry')
        data=(SOURCE/name).read_bytes()
        if hashlib.sha256(data).hexdigest()!=digest:raise ValueError('Media checksum mismatch: '+name)
        sums[name]=digest
        if SOURCE.resolve()!=output.resolve():shutil.copy2(SOURCE/name,output/name)
    shutil.copy2(SOURCE/'SHA256SUMS',output/'SHA256SUMS')
    manifest=json.loads((SOURCE/'series-manifest.json').read_text(encoding='utf-8'))
    for limit,label in [(23,'User-Guide-Videos'),(25,'Complete-Tutorials')]:
        entries=manifest['playlist'][:limit]
        files={'series-manifest.json','README.txt'}
        for item in entries:
            stem=Path(item['file']).stem
            files.update(stem+s for s in ['.mp4','-poster.jpg','-transcript.txt','-chapters.txt','.srt','.vtt'])
        player='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ZTF-Orchestrator stable tutorials</title><style>body{font:18px system-ui;background:#f3f7fb;color:#10243b;max-width:1200px;margin:auto;padding:20px}video{width:100%}button,a{margin:8px;padding:8px}#chapters{display:flex;flex-wrap:wrap}</style><h1>ZTF-Orchestrator v1.8.5 tutorials</h1><p>English narration, light mode, English captions. Simulated data, no live actions. Site acceptance exceptions remain documented. Part 17 retains its original valid terminal procedure.</p><select id="parts"></select><h2 id="title"></h2><video id="player" controls preload="metadata"></video><div id="links"></div><div id="chapters"></div><script>const items=ITEMS;const select=document.getElementById('parts'),player=document.getElementById('player');items.forEach((v,i)=>{const o=new Option('Part '+v.part+': '+v.title,i);select.add(o)});function show(){const v=items[select.value||0],stem=v.file.replace(/\\.mp4$/,'');document.getElementById('title').textContent=v.title;player.poster=stem+'-poster.jpg';player.src=v.file;player.replaceChildren();const track=document.createElement('track');track.kind='captions';track.label='English';track.srclang='en';track.src=stem+'.vtt';player.append(track);document.getElementById('links').replaceChildren();[['Transcript','-transcript.txt'],['SRT','.srt'],['VTT','.vtt'],['Chapters','-chapters.txt']].forEach(([name,suffix])=>{const a=document.createElement('a');a.textContent=name;a.href=stem+suffix;document.getElementById('links').append(a)});document.getElementById('chapters').replaceChildren();v.chapters.forEach(c=>{const b=document.createElement('button');b.textContent=c.time+' '+c.title;b.onclick=()=>{player.currentTime=c.at;player.play()};document.getElementById('chapters').append(b)})}select.onchange=show;show();</script></html>'''.replace('ITEMS',json.dumps(entries,separators=(',',':')))
        name=f'ZTF-Orchestrator-{label}-v1.8.5-{edition}.zip';target=output/name
        with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=5) as archive:
            archive.writestr('index.html',player)
            archive.writestr('SHA256SUMS',''.join(sums[f]+'  '+f+'\n' for f in sorted(files)))
            for f in sorted(files):archive.write(SOURCE/f,f)
        with zipfile.ZipFile(target) as archive:
            assert archive.testzip() is None
            for f in files:assert hashlib.sha256(archive.read(f)).hexdigest()==sums[f]
        (output/(name+'.sha256')).write_text(hashlib.sha256(target.read_bytes()).hexdigest()+'  '+name+'\n',encoding='ascii')
        print(name,target.stat().st_size)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('output',type=Path);parser.add_argument('--edition');args=parser.parse_args();build(args.output,args.edition)
