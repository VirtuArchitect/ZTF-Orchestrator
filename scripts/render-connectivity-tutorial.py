"""Assemble the approved Connectivity walkthrough from isolated UI captures.

Media authoring only: Pillow and FFmpeg with libass, not runtime dependencies.
The speech stays at 1.0x; every caption and visual anchor uses returned timing.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
from PIL import Image, ImageDraw, ImageFont

STEM = 'ZTF-Orchestrator-User-Guide-Part-24-Connectivity-Calculator-2026-11-30'


def clock(t, separator='.'):
    ms = round(t * 1000)
    return f'{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}{separator}{ms % 1000:03}'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('capture', type=Path)
    parser.add_argument('audio', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--ffmpeg', required=True)
    parser.add_argument('--font', type=Path, required=True)
    args = parser.parse_args()
    folder = args.output
    timing = json.loads((folder / 'narration-timing.json').read_text())
    words = timing['words']
    text = ' '.join(w['text'] for w in words)
    duration = timing['duration']
    def anchor(phrase):
        for i in range(len(words)):
            if ' '.join(w['text'] for w in words[i:i + len(phrase.split())]).startswith(phrase):
                return words[i]['start']
        raise ValueError(f'Missing spoken anchor: {phrase}')
    project = folder / 'project'
    project.mkdir(exist_ok=False)
    font = ImageFont.truetype(str(args.font), 28)
    title_font = ImageFont.truetype(str(args.font), 46)
    frames = json.loads((args.capture / 'frames.json').read_text())
    timeline = []
    for frame in frames:
        if not re.fullmatch(r'[A-Za-z0-9_-]+\.png', frame['file']):
            raise ValueError('Capture frames must use plain PNG filenames')
        img = Image.open(args.capture / frame['file']).convert('RGB')
        draw = ImageDraw.Draw(img)
        draw.rectangle((0, 0, 1920, 44), fill='#e2f4ef')
        draw.text((32, 7), 'SIMULATED EXAMPLE  |  Reserved addresses  |  No live infrastructure calls', fill='#075e53', font=font)
        img.save(project / frame['file'])
        timeline.append(dict(file=frame['file'], start=anchor(frame['anchor']), anchor=frame['anchor']))
    timeline[0]['start'] = 0
    # Reveal an exchange as the narration asks about TCP and ICMP tracking.
    for index, (phrase, mode) in enumerate([
        ('Does it allow matching', 'tcp-open'),
        ('back to the original client', 'tcp-reply'),
        ('Does it track matching', 'ping'),
    ]):
        img = Image.new('RGB', (1920, 1080), '#f3f7fb')
        draw = ImageDraw.Draw(img)
        draw.text((100, 100), 'Confirm matching replies on every enforcement point', fill='#10243b', font=title_font)
        draw.text((100, 170), 'Illustrative exchange - this does not confirm the example network', fill='#536878', font=font)
        for x, title, address in [(100, 'Windows jump server', '192.0.2.70'), (1230, 'Cluster CVM', '198.51.100.11')]:
            draw.rounded_rectangle((x, 330, x + 590, 650), radius=18, fill='white', outline='#c1d1df', width=3)
            draw.text((x + 35, 380), title, font=title_font, fill='#10243b')
            draw.text((x + 35, 460), address, font=title_font, fill='#075e53')
        def arrow(y, backwards, label):
            x1, x2 = (1200, 720) if backwards else (720, 1200)
            draw.line((x1, y, x2, y), fill='#007f75', width=8)
            side = 1 if backwards else -1
            draw.polygon([(x2, y), (x2 + side * 24, y - 15), (x2 + side * 24, y + 15)], fill='#007f75')
            draw.text((730, y - 65), label, font=font, fill='#10243b')
        if mode.startswith('tcp'):
            arrow(420, False, 'TCP 51024 → 22')
            draw.text((100, 730), 'Client port 51024 is illustrative. The server listens on TCP 22.', fill='#10243b', font=title_font)
            if mode == 'tcp-reply':
                arrow(580, True, 'TCP 22 → 51024')
                draw.text((100, 810), 'Matching established reply; no new TCP 22 listener on the client.', fill='#075e53', font=font)
        else:
            arrow(420, False, 'Echo Request 8/0')
            arrow(580, True, 'Echo Reply 0/0')
            draw.text((100, 730), 'Match addresses, ICMP identifier and sequence; include any NAT.', fill='#10243b', font=title_font)
            draw.text((100, 810), 'TCP tracking alone does not prove matching ping replies are allowed.', fill='#075e53', font=font)
        file = f'reply-exchange-{index}.png'
        img.save(project / file)
        timeline.append(dict(file=file, start=anchor(phrase), anchor=phrase))
    timeline.sort(key=lambda f: f['start'])
    # Return from the ping exchange to the actual checklist on its routing cue.
    timeline.append(dict(file='12-reply.png', start=anchor('Have routing, network'), anchor='Have routing, network'))
    timeline.sort(key=lambda f: f['start'])
    for name in ['simulated-configuration.json', 'simulated-matrix.csv', 'simulated-source-coverage.csv', 'simulated-missing-details.csv']:
        shutil.copyfile(args.capture / name, project / name)
    shutil.copyfile(folder / 'narration-timing.json', project / 'narration-timing.json')
    (project / 'timeline.json').write_text(json.dumps(timeline, indent=2) + '\n')
    # Phrase cues preserve every approved word and its measured onset/offset.
    cues, group = [], []
    for index, word in enumerate(words):
        group.append(word)
        phrase = ' '.join(w['text'] for w in group)
        end_sentence = bool(re.search(r'[.!?;:]$', word['text']))
        if end_sentence or len(phrase) >= 72 or index == len(words) - 1:
            end = min(duration, word['end'] + 0.08, words[index + 1]['start'] if index + 1 < len(words) else duration)
            cues.append(dict(start=group[0]['start'], end=end, text=phrase))
            group = []
    merged = []
    for cue in cues:
        if merged and len(cue['text']) < 16 and len(merged[-1]['text']) + len(cue['text']) < 112:
            merged[-1]['text'] += ' ' + cue['text']
            merged[-1]['end'] = cue['end']
        else:
            merged.append(cue)
    cues = merged
    srt, vtt = [], ['WEBVTT\n']
    ass = ['[Script Info]', 'ScriptType: v4.00+', 'PlayResX: 1920', 'PlayResY: 1080', '[V4+ Styles]',
           'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
           'Style: Default,Arial,40,&H00FFFFFF,&H00FFFFFF,&H003B2410,&H003B2410,0,0,0,0,100,100,0,0,3,2,0,2,120,120,34,1',
           '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text']
    for i, cue in enumerate(cues, 1):
        srt.append(f"{i}\n{clock(cue['start'], ',')} --> {clock(cue['end'], ',')}\n{cue['text']}\n")
        vtt.append(f"{clock(cue['start'])} --> {clock(cue['end'])}\n{cue['text']}\n")
        # ASS requires one hours digit and two fractional digits.
        def ac(t):
            return f"{int(t)//3600}:{int(t)//60%60:02}:{t%60:05.2f}"
        ass.append(f"Dialogue: 0,{ac(cue['start'])},{ac(cue['end'])},Default,,0,0,0,,{cue['text']}")
    (folder / (STEM + '.srt')).write_text('\n'.join(srt), encoding='utf-8', newline='\n')
    (folder / (STEM + '.vtt')).write_text('\n'.join(vtt), encoding='utf-8', newline='\n')
    (folder / (STEM + '-transcript.txt')).write_text('Part 24: Connectivity Calculator\nEnglish Joanna narration. Simulated example; no live infrastructure calls.\n\n' + text + '\n', encoding='utf-8', newline='\n')
    (project / 'captions.ass').write_text('\n'.join(ass) + '\n', encoding='utf-8')
    (project / 'cues.json').write_text(json.dumps(cues, indent=2) + '\n')
    for i, cue in enumerate(timeline):
        cue['duration'] = (timeline[i + 1]['start'] if i + 1 < len(timeline) else math.ceil(duration * 24) / 24) - cue['start']
    concat = []
    for cue in timeline:
        concat.extend([f"file '{cue['file']}'", f"duration {cue['duration']:.6f}"])
    concat.append(f"file '{timeline[-1]['file']}'")
    (project / 'timeline.ffconcat').write_text('\n'.join(concat) + '\n')
    chapter_titles = [('Calculate connectivity', 'You are deploying'), ('Choose services and versions', 'Start in Deployment'), ('Load a scoped site profile', 'Load your company'), ('Enter separate interfaces', 'In Addresses'), ('Darksite and ZTF questions', 'Configuration questions explain'), ('Confirm TCP and ICMP replies', 'Now consider replies'), ('Review rules and gaps', 'Open Rules and gaps'), ('Export the connectivity evidence', 'Export the matrix CSV')]
    chapters = [dict(title=title, start=0 if i == 0 else anchor(phrase)) for i, (title, phrase) in enumerate(chapter_titles)]
    (folder / (STEM + '-chapters.txt')).write_text('\n'.join(clock(c['start'])[:-4] + ' ' + c['title'] for c in chapters) + '\n', encoding='utf-8', newline='\n')
    audio = folder / 'narration.m4a'
    subprocess.run([args.ffmpeg, '-nostdin', '-v', 'error', '-n', '-i', str(args.audio.resolve()), '-af', 'volume=-2dB', '-c:a', 'aac', '-b:a', '160k', str(audio.resolve())], check=True)
    output = folder / (STEM + '.mp4')
    subprocess.run([args.ffmpeg, '-nostdin', '-v', 'error', '-n', '-f', 'concat', '-safe', '0', '-i', 'timeline.ffconcat', '-i', str(audio.resolve()), '-vf', "fps=24,ass=filename='captions.ass'", '-frames:v', str(math.ceil(duration * 24)), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-threads', '2', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', str(output.resolve())], cwd=project, check=True)
    Image.open(project / '01-overview.png').convert('RGB').save(folder / (STEM + '-poster.jpg'), quality=90)
    (folder / 'render-record.json').write_text(json.dumps(dict(duration=duration, captionCues=len(cues), chapters=chapters, dimensions=[1920, 1080], fps=24, speed=1, voiceId=timing['voiceId'], sha256=hashlib.sha256(output.read_bytes()).hexdigest(), bytes=output.stat().st_size, simulated=True, liveActionsExecuted=False, fullHumanListeningReview='not_performed', applicationSource='1c64fdd6608ec886a6990e1c1373b5b9a67bdc4f'), indent=2) + '\n')


if __name__ == '__main__':
    main()
