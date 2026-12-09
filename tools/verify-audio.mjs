#!/usr/bin/env node
// Usage: node tools/verify-audio.mjs [--dir assets/audio] [--report tools/report]
// Exit code 1 if any check FAILS. Writes spectrograms + waveform PNGs to the report dir.
import {execFileSync,spawnSync} from 'node:child_process';
import fs from 'node:fs';import path from 'node:path';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>=0?process.argv[i+1]:d};
const DIR=arg('dir','assets/audio'),REP=arg('report','tools/report');
const CFG=JSON.parse(fs.readFileSync('tools/audio-config.json','utf8'));
fs.mkdirSync(REP,{recursive:true});
const files=fs.existsSync(DIR)?fs.readdirSync(DIR).filter(f=>f.endsWith('.ogg')).sort():[];
if(!files.length){console.log('No processed audio in',DIR,'- nothing to verify. Add files to assets/raw/ and run tools/process-audio.mjs.');process.exit(2)}
const SR=44100,db=x=>20*Math.log10(Math.max(x,1e-9));
function ffStderr(args){return spawnSync('ffmpeg',['-hide_banner','-nostats',...args],{encoding:'utf8',maxBuffer:1<<28}).stderr||''}
function pcm(f,ch){const b=execFileSync('ffmpeg',['-v','error','-i',f,'-f','f32le','-ac',String(ch),'-ar',String(SR),'-'],{maxBuffer:1<<30});return new Float32Array(b.buffer,b.byteOffset,b.length/4)}
const rms=a=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*a[i];return Math.sqrt(s/Math.max(1,a.length))};
function bandRatio(f,hp,lp){ // fraction of power between hp..lp Hz
 const total=ffStderr(['-i',f,'-af','astats','-f','null','-']),band=ffStderr(['-i',f,'-af',`highpass=f=${hp},lowpass=f=${lp},astats`,'-f','null','-']);
 const g=s=>{const m=[...s.matchAll(/Overall[\s\S]*?RMS level dB:\s*(-?[\d.]+|-inf)/g)];return m.length?parseFloat(m[m.length-1][1]):-90};
 return Math.pow(10,(g(band)-g(total))/10);
}
const rows=[],fails=[],warns=[];const F=(n,m)=>fails.push(`${n}: ${m}`),W=(n,m)=>warns.push(`${n}: ${m}`);
const sfxPcm={};
for(const f of files){
 const full=path.join(DIR,f),name=f.replace(/\.ogg$/,''),isMusic=/^(calm|battle)\d*$/.test(name),ch=isMusic?2:1;
 const x=pcm(full,ch),n=x.length/ch,mono=ch===1?x:Float32Array.from({length:n},(_,i)=>(x[i*2]+x[i*2+1])/2);
 let peak=0,clip=0,run=0,dc=0;for(let i=0;i<x.length;i++){const a=Math.abs(x[i]);if(a>peak)peak=a;if(a>=.999){run++;if(run===3)clip++}else run=0}
 for(let i=0;i<mono.length;i++)dc+=mono[i];dc/=mono.length;
 const e=ffStderr([...(isMusic?[]:['-stream_loop','9']),'-i',full,'-af','ebur128=peak=true','-f','null','-']); // short sfx measured on a tiled copy (gating needs >=400 ms)
 const I=parseFloat((e.match(/Integrated loudness:\s*I:\s*(-?[\d.]+)/)||[])[1]),tp=parseFloat((e.match(/True peak:\s*Peak:\s*(-?[\d.]+)/)||[])[1]);
 const lead=(()=>{let i=0;while(i<n&&Math.abs(mono[i])<.003)i++;return i/SR*1000})(),trail=(()=>{let i=n-1;while(i>0&&Math.abs(mono[i])<.003)i--;return (n-1-i)/SR*1000})();
 const hi=bandRatio(full,4000,12000),hiss=bandRatio(full,12000,20000);
 const r={file:f,dur:+(n/SR).toFixed(2),rmsDb:+db(rms(mono)).toFixed(1),lufs:I,truePeakDb:tp,peakDb:+db(peak).toFixed(1),clipRuns:clip,dc:+dc.toFixed(4),leadMs:+lead.toFixed(1),trailMs:+trail.toFixed(1),band4_12k:+hi.toFixed(2),hiss12k:+hiss.toFixed(3)};
 rows.push(r);
 if(clip)F(f,`${clip} clipped runs`);
 if(tp>CFG.peakCeilingDb+.6)F(f,`true peak ${tp} dBTP above ceiling ${CFG.peakCeilingDb}`);
 if(Math.abs(dc)>.01)F(f,`DC offset ${dc.toFixed(3)}`);
 if(hiss>.12)W(f,`${(hiss*100).toFixed(0)}% of energy above 12 kHz (hissy?)`);
 if(hi>.6)W(f,`${(hi*100).toFixed(0)}% of energy at 4-12 kHz (harsh/bright?)`);
 if(!isMusic){
  if(Math.abs(mono[0])>.02||Math.abs(mono[n-1])>.02)F(f,`edge not at zero (click risk): first ${mono[0].toFixed(3)} last ${mono[n-1].toFixed(3)}`);
  if(lead>25)W(f,`leading silence ${lead.toFixed(0)} ms (adds latency)`);
  if(n/SR>4)W(f,`sfx is ${(n/SR).toFixed(1)} s long`);
  sfxPcm[name.replace(/_\d+$/,'')]=(sfxPcm[name.replace(/_\d+$/,'')]||[]).concat([mono]);
 }else{
  // loop seam: sample jump across the wrap vs typical sample-to-sample change, plus level match across the seam
  const jump=[];for(let c=0;c<2;c++)jump.push(Math.abs(x[c]-x[(n-1)*2+c]));
  let d=0,k=0;for(let i=n-2001;i<n-1;i++){d+=Math.abs(x[i*2]-x[(i+1)*2]);k++}d/=k;
  const ratio=Math.max(...jump)/Math.max(d,1e-5),w=Math.floor(SR*.1),a=rms(mono.subarray(n-w)),b=rms(mono.subarray(0,w));
  r.loopJumpRatio=+ratio.toFixed(2);r.loopLevelDiffDb=+Math.abs(db(a)-db(b)).toFixed(1);
  if(ratio>8)F(f,`loop seam discontinuity (jump ${ratio.toFixed(1)}x normal sample delta)`);
  if(Math.abs(db(a)-db(b))>3)F(f,`loop seam level mismatch ${Math.abs(db(a)-db(b)).toFixed(1)} dB`);
  if(Math.abs(I-CFG.musicTargetLufs)>1.5)F(f,`music loudness ${I} LUFS, target ${CFG.musicTargetLufs}`);
  if(n/SR<20)W(f,`loop only ${(n/SR).toFixed(0)} s: will repeat quickly`);
 }
 // visuals
 try{ffStderr(['-y','-i',full,'-lavfi','showspectrumpic=s=640x256:legend=0:scale=log','-frames:v','1',path.join(REP,name+'.spec.png')]);
  ffStderr(['-y','-i',full,'-lavfi','showwavespic=s=640x160:colors=#ffcf6b','-frames:v','1',path.join(REP,name+'.wave.png')])}catch(e){}
}
// consistency: all SFX within +-3 dB RMS of the group median (loudness-matched), music within +-1.5 LU
const sf=rows.filter(r=>!/^(calm|battle)\d*$/.test(r.file.replace('.ogg',''))).map(r=>r.rmsDb).sort((a,b)=>a-b),med=sf[Math.floor(sf.length/2)];
for(const r of rows)if(!/^(calm|battle)\d*$/.test(r.file.replace('.ogg',''))&&Math.abs(r.rmsDb-med)>3)F(r.file,`RMS ${r.rmsDb} dB is ${(r.rmsDb-med).toFixed(1)} dB from group median ${med} (inconsistent loudness)`);
// ---- polyphony stress: Poisson event streams through the same limiting rules as js/audio.js
function simulate(label,rates,secs,seed){
 let s=seed;const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
 const out=new Float32Array(SR*(secs+3)),ev=[];
 for(const [nm,rate] of Object.entries(rates)){if(!sfxPcm[nm])continue;let t=0;while(t<secs){t+=-Math.log(1-rnd())/rate;ev.push({t,nm})}}
 ev.sort((a,b)=>a.t-b.t);const voices=[],last={};let played=0,dropped=0,maxV=0;
 for(const e of ev){
  const c=CFG.sfx[e.nm],buf=sfxPcm[e.nm][Math.floor(rnd()*sfxPcm[e.nm].length)],tms=e.t*1000;
  for(let i=voices.length-1;i>=0;i--)if(voices[i].end<=e.t)voices.splice(i,1);
  if(c.gap&&last[e.nm]!=null&&tms-last[e.nm]<c.gap){dropped++;continue}
  const same=voices.filter(v=>v.nm===e.nm);if(same.length>=c.max&&!c.prio){dropped++;continue}
  if(voices.length>=CFG.voiceCap&&!c.prio){dropped++;continue}
  last[e.nm]=tms;const len=buf.length/SR;voices.push({nm:e.nm,end:e.t+len});maxV=Math.max(maxV,voices.length);played++;
  const g=c.gain*Math.pow(10,(c.vol||0)/20),o=Math.floor(e.t*SR);for(let i=0;i<buf.length;i++)out[o+i]+=buf[i]*g;
 }
 let pk=0;for(const v of out)pk=Math.max(pk,Math.abs(v));
 const win=SR*2;let worst=-99;for(let i=0;i+win<out.length;i+=SR){worst=Math.max(worst,db(rms(out.subarray(i,i+win))))}
 return{label,played,dropped,maxVoices:maxV,peak:+pk.toFixed(2),worstRms2sDb:+worst.toFixed(1)};
}
const busy={hit:14,die:5,ember:6,frost:2,spark:2,beam:.6,mortar:1,boom:2,coin:4,place:.2,upgrade:.05};
const chaos={hit:40,die:20,ember:20,frost:12,spark:12,beam:4,mortar:6,boom:10,coin:15,click:5,place:1,leak:1,dawn:.3,boss:.2,wave:.2};
const sims=[simulate('busy battle (3x speed-ish)',busy,30,7),simulate('chaos worst case',chaos,30,11)];
if(sims[0].peak>1.0)F('polyphony',`busy battle sums to peak ${sims[0].peak} (>1.0): lower gains / max voices`);
if(sims[1].peak>2.0)F('polyphony',`chaos case sums to peak ${sims[1].peak} (>2.0): the safety compressor would pump`);
// ---- report
console.log('\nFILE'.padEnd(22),'dur  RMS   LUFS   TP    peak clip  lead trail  4-12k hiss');
for(const r of rows)console.log(r.file.padEnd(21),String(r.dur).padStart(5),String(r.rmsDb).padStart(6),String(r.lufs).padStart(6),String(r.truePeakDb).padStart(6),String(r.peakDb).padStart(6),String(r.clipRuns).padStart(3),String(r.leadMs).padStart(6),String(r.trailMs).padStart(5),String(r.band4_12k).padStart(6),String(r.hiss12k).padStart(5),r.loopJumpRatio!=null?`  loop x${r.loopJumpRatio} Δ${r.loopLevelDiffDb}dB`:'');
console.log('\nSFX RMS group median:',med,'dB  (all within +-3 dB required)');
console.log('\nPolyphony stress (mix of limited voices, before master/compressor):');for(const s of sims)console.log(' ',JSON.stringify(s));
fs.writeFileSync(path.join(REP,'report.json'),JSON.stringify({rows,sims,fails,warns},null,1));
console.log('\nSpectrograms/waveforms:',REP);
if(warns.length)console.log('\nWARNINGS\n - '+warns.join('\n - '));
if(fails.length){console.log('\nFAILURES\n - '+fails.join('\n - '));process.exit(1)}
console.log('\nALL AUDIO CHECKS PASSED');
