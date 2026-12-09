import { chromium, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
const base=new URL(process.argv[2]||'http://127.0.0.1:18794/');
const published=base.href==='https://virtuarchitect.github.io/ZTF-Orchestrator/';
if(!['localhost','127.0.0.1'].includes(base.hostname)&&!published)throw Error('Use an isolated local preview or the exact public GitHub Pages site');
const output=path.resolve(process.argv[3]||'output/stable-doc-smoke');await fs.mkdir(output,{recursive:true});
const manifest=JSON.parse(await fs.readFile('docs/assets/stable-user-guide-videos/series-manifest.json','utf8'));
const browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:1600,height:1050},colorScheme:'light'});
await context.route('**/*',route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort());
const page=await context.newPage();const errors=[];const playback=[];page.on('pageerror',e=>errors.push(e.message));
for(const video of manifest.playlist){
 await page.goto(new URL('tutorials/?part='+video.part,base).href);
 const player=page.locator('video');await player.evaluate(el=>{el.muted=true;return el.play()});
 await expect.poll(()=>player.evaluate(el=>el.currentTime)).toBeGreaterThan(.3);
 const state=await player.evaluate(el=>({width:el.videoWidth,height:el.videoHeight,duration:el.duration,error:el.error?.message}));
 if(state.error||state.width!==1920||state.height!==1080)throw Error('Playback geometry/decoder failure '+video.part);
 const expected=manifest.verification.find(item=>item.part===video.part);
 if(Math.abs(state.duration-expected.duration)>.15)throw Error('The selected part did not load '+video.part);
 await player.evaluate(el=>{el.textTracks[0].mode='hidden'});
 await expect.poll(()=>player.evaluate(el=>el.textTracks[0]?.cues?.length||0)).toBeGreaterThan(0);
 const chapter=video.chapters.at(-1);await page.locator('#chapters button').last().click();
 console.log('Checking playback and chapter',video.part,state.duration,chapter.at);
 await expect.poll(async()=>Math.abs(await player.evaluate(el=>el.currentTime)-chapter.at),{timeout:15000}).toBeLessThan(2);
 await player.evaluate(el=>el.pause());
 for(const suffix of ['.srt','.vtt','-transcript.txt','-chapters.txt']){
  const response=await page.request.get(new URL('tutorials/stable/'+video.file.replace(/\.mp4$/,suffix),base).href);
  if(response.status()!==200||(await response.body()).length<30)throw Error('Missing companion '+video.part+suffix);
 }
 for(const [index,c] of video.chapters.entries()){
  await page.locator('#chapters button').nth(index).click();
  await expect.poll(async()=>Math.abs(await player.evaluate(el=>el.currentTime)-c.at),{timeout:15000}).toBeLessThan(2);
  await player.evaluate(el=>el.pause());
 }
 playback.push({part:video.part,...state,chapterJump:chapter.at,chaptersChecked:video.chapters.length,captions:'loaded browser cues',companions:'passed'});
 if([0,2,6,7,11,16,18,23,24].includes(video.part))await page.screenshot({path:path.join(output,'part-'+String(video.part).padStart(2,'0')+'.png')});
}
await page.goto(new URL('documentation/?doc=administrator-user-guide-stable',base).href);
await expect(page.locator('body')).toContainText('Administrator and User Guide');
for(const extension of ['pdf','docx']){
 const response=await page.request.get(new URL('documentation/files/ZTF-Orchestrator-Administrator-and-User-Guide-v1.8.5-2026-12-08.'+extension,base).href);
 if(response.status()!==200)throw Error('Guide download missing '+extension);
}
await page.goto(base.href);await expect(page.locator('#stable-documentation')).toContainText('Current guides');
await page.screenshot({path:path.join(output,'landing.png')});
if(errors.length)throw Error(errors.join('\n'));
await fs.writeFile(path.join(output,'verification.json'),JSON.stringify({base:base.href,publiclyPublished:published,liveClusterChanges:false,playback,pageErrors:errors},null,2)+'\n');
console.log('Verified '+playback.length+' videos, companion downloads, chapter jumps, guide downloads and landing page.');
await browser.close();
