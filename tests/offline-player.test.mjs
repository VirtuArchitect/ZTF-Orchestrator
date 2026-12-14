import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

test('switching a disabled caption track replaces its cues without duplication', () => {
  const track = { mode: 'disabled', stored: [], get cues() { return this.mode === 'disabled' ? null : this.stored; },
    addCue(cue) { this.stored.push(cue); }, removeCue(cue) { this.stored.splice(this.stored.indexOf(cue), 1); } };
  const element = () => ({ children: [], dataset: {}, listeners: {}, append(child) { this.children.push(child); },
    replaceChildren() { this.children = []; }, setAttribute() {}, addEventListener(name, callback) { this.listeners[name] = callback; } });
  const nodes = Object.fromEntries(['player','parts','title','caption-note','downloads','chapters'].map(id => [id, element()]));
  Object.assign(nodes.player, { pause() {}, addTextTrack() { return track; }, textTracks: [track] });
  const item = { id: 'example', title: 'Example', file: 'media/example.mp4', poster: 'media/example.jpg',
    cues: [[0, 2, 'English captions']], chapters: [], downloads: {}, burnedCaptions: true };
  const context = { OFFLINE_VIDEOS: [item], document: { getElementById: id => nodes[id], createElement: element },
    location: { href: 'file:///offline/tutorials/index.html', search: '' }, history: { replaceState() {} },
    matchMedia: () => ({ matches: false }), URL, URLSearchParams, VTTCue: class { constructor(...values) { this.values = values; } } };
  vm.runInNewContext(readFileSync(new URL('../scripts/templates/offline-player.js', import.meta.url), 'utf8'), context);
  assert.equal(track.stored.length, 1);
  for (let i = 0; i < 5; i++) nodes.parts.children[0].listeners.click();
  assert.equal(track.stored.length, 1);
  assert.equal(track.mode, 'disabled');
});
