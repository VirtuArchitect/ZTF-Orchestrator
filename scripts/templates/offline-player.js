/* Local scripts and cue data work directly from an extracted file URL. */
const items = OFFLINE_VIDEOS;
const player = document.getElementById('player');
const parts = document.getElementById('parts');
const activeTrack = player.addTextTrack('captions', 'English', 'en');
function show(item, requestedTime = 0) {
  player.pause();
  if (activeTrack) {
    activeTrack.mode = 'disabled';
    while (activeTrack.cues?.length) activeTrack.removeCue(activeTrack.cues[0]);
  }
  document.getElementById('title').textContent = item.title;
  player.poster = item.poster;
  player.src = item.file;
  for (const [start, end, text] of item.cues) activeTrack.addCue(new VTTCue(start, end, text));
  activeTrack.mode = item.burnedCaptions ? 'disabled' : 'showing';
  document.getElementById('caption-note').textContent = item.burnedCaptions
    ? 'English captions are visible in the video. An optional English caption track and SRT/VTT downloads are also included.'
    : 'English captions are enabled. SRT/VTT files are included for other players.';
  const links = document.getElementById('downloads');
  links.replaceChildren();
  for (const [label, href] of Object.entries(item.downloads)) {
    const link = document.createElement('a'); link.textContent = label; link.href = href; links.append(link);
  }
  const chapters = document.getElementById('chapters'); chapters.replaceChildren();
  for (const chapter of item.chapters) {
    const button = document.createElement('button'); button.type = 'button';
    button.textContent = chapter.time + ' ' + chapter.title;
    button.addEventListener('click', () => {
      player.currentTime = chapter.at;
      const url = new URL(location.href); url.searchParams.set('video', item.id); url.searchParams.set('t', chapter.at);
      history.replaceState(null, '', url); player.play().catch(() => {});
    });
    chapters.append(button);
  }
  for (const button of parts.children) button.setAttribute('aria-current', String(button.dataset.video === item.id));
  player.onloadedmetadata = () => {
    for (const track of player.textTracks) if (track !== activeTrack) track.mode = 'disabled';
    if (Number.isFinite(requestedTime) && requestedTime > 0) player.currentTime = Math.min(requestedTime, player.duration);
  };
}
for (const item of items) {
  const button = document.createElement('button'); button.type = 'button'; button.dataset.video = item.id; button.textContent = item.title;
  button.addEventListener('click', () => {
    const url = new URL(location.href); url.searchParams.set('video', item.id); url.searchParams.delete('t'); history.replaceState(null, '', url);
    show(item); if (matchMedia('(max-width:850px)').matches) player.scrollIntoView({ block: 'start' });
  });
  parts.append(button);
}
const params = new URLSearchParams(location.search);
show(items.find(item => item.id === params.get('video')) || items[0], Number(params.get('t')));
