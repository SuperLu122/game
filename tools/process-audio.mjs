#!/usr/bin/env node
// Usage: node tools/process-audio.mjs [--raw assets/raw] [--out assets/audio] [--data js/audiodata.js] [--no-credits-check]
// Raw layout:  <raw>/sfx/<name>[_N].<wav|flac|ogg|mp3>   (name must exist in tools/audio-config.json)
//              <raw>/music/<calm|battle>[N].<ext>
// Each processed file is: mono/44.1k (sfx) or stereo (music), silence-trimmed, faded, loudness-normalised, peak-limited, Ogg Vorbis.
import {execFileSync,spawnSync} from 'node:child_process';
import fs from 'node:fs';import path from 'node:path';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i>=0?process.argv[i+1]:d};
const RAW=arg('raw','assets/raw'),OUT=arg('out','assets/audio'),DATA=arg('data','js/audiodata.js'),CHECK=!process.argv.includes('--no-credits-check');
const CFG=JSON.parse(fs.readFileSync('tools/audio-config.json','utf8'));
const run=(bin,args)=>execFileSync(bin,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:1<<28});
const ff=(args)=>run('ffmpeg',['-hide_banner','-nostats','-y',...args]);
const errOut=(args)=>{const r=spawnSync('ffmpeg',['-hide_banner','-nostats',...args],{encoding:'utf8',maxBuffer:1<<28});return r.stderr||''};
const dur=f=>{const b=execFileSync('ffmpeg',['-v','error','-i',f,'-f','f32le','-ac','1','-ar','44100','-'],{maxBuffer:1<<30});return b.length/4/44100};
function rmsDb(f,extra=''){ // RMS of the non-silent audio
 const r=errOut(['-i',f,'-af','astats'+extra,'-f','null','-']);
 const m=[...r.matchAll(/Overall[\s\S]*?RMS level dB:\s*(-?[\d.]+|-inf)/g)];return m.length?parseFloat(m[m.length-1][1]):-90;
}
function lufs(f){const r=errOut(['-i',f,'-af','ebur128=peak=true','-f','null','-']);
 const m=r.match(/Integrated loudness:\s*I:\s*(-?[\d.]+) LUFS/);return m?parseFloat(m[1]):-70}
const listFiles=d=>fs.existsSync(d)?fs.readdirSync(d).filter(f=>/\.(wav|flac|ogg|mp3|aif|aiff)$/i.test(f)).sort():[];
const credits=fs.existsSync('CREDITS.md')?fs.readFileSync('CREDITS.md','utf8'):'';
const tmp=fs.mkdtempSync('/tmp/gw-audio-');fs.mkdirSync(OUT,{recursive:true});
const data={sfx:{},music:{},config:CFG};let errors=0;
const SIL=Math.pow(10,-55/20);
// sample-accurate silence trim: first/last 0.5 ms window whose RMS exceeds -55 dBFS (keeps 1 ms pre-roll, 5 ms tail)
function trimRange(f){
 const b=execFileSync('ffmpeg',['-v','error','-i',f,'-f','f32le','-ac','1','-ar','44100','-'],{maxBuffer:1<<30}),x=new Float32Array(b.buffer,b.byteOffset,b.length/4),w=22;
 const win=i=>{let a=0;for(let k=0;k<w&&i+k<x.length;k++)a+=x[i+k]*x[i+k];return Math.sqrt(a/w)};
 let s=0;while(s<x.length&&win(s)<SIL)s+=8;let e=x.length-w;while(e>s&&win(e)<SIL)e-=8;
 return [Math.max(0,s-44),Math.min(x.length,e+w+220),x.length];
}
// ---------------- SFX
for(const f of listFiles(path.join(RAW,'sfx'))){
 const base=f.replace(/\.[^.]+$/,''),name=base.replace(/_\d+$/,'');
 if(!CFG.sfx[name]){console.error('SKIP (unknown sound name in config):',f);errors++;continue}
 if(CHECK&&!credits.includes(f)){console.error('REFUSED (no entry in CREDITS.md - license/source unknown):',f);errors++;continue}
 const src=path.join(RAW,'sfx',f),t1=path.join(tmp,base+'.1.wav'),t2=path.join(tmp,base+'.2.wav'),outF=path.join(OUT,base+'.ogg');
 // 1) mono, 44.1k, remove DC/rumble, trim leading+trailing silence
 ff(['-i',src,'-ac','1','-ar','44100','-af','highpass=f=35',t1+'.pre.wav']);
 const [ts,te]=trimRange(t1+'.pre.wav');ff(['-i',t1+'.pre.wav','-af',`atrim=start_sample=${ts}:end_sample=${te},asetpts=PTS-STARTPTS`,t1]);
 const d=dur(t1);if(d<0.008){console.error('SKIP (almost silent):',f);errors++;continue}
 // 2) loudness: gain towards target RMS, peak-limited; fades so there are never clicks
 const gain=CFG.sfxTargetRmsDb-rmsDb(t1),fo=Math.min(.04,d*.2),fi=Math.min(.004,d*.1);
 const ceil=Math.pow(10,CFG.peakCeilingDb/20).toFixed(4);
 ff(['-i',t1,'-af',`volume=${gain.toFixed(2)}dB,alimiter=limit=${ceil}:attack=1:release=30:level=disabled,afade=t=in:d=${fi},afade=t=out:st=${(d-fo).toFixed(4)}:d=${fo.toFixed(4)}`,t2]);
 ff(['-i',t2,'-c:a','libvorbis','-q:a','4',outF]);
 (data.sfx[name]=data.sfx[name]||[]).push(fs.readFileSync(outF).toString('base64'));
 console.log(`sfx   ${f.padEnd(28)} ${d.toFixed(2)}s gain ${gain.toFixed(1)}dB -> ${outF}`);
}
// ---------------- MUSIC (seamless loop by tail->head crossfade)
for(const f of listFiles(path.join(RAW,'music'))){
 const base=f.replace(/\.[^.]+$/,'');
 if(!/^(calm|battle)\d*$/.test(base)){console.error('SKIP (music must be named calm*/battle*):',f);errors++;continue}
 if(CHECK&&!credits.includes(f)){console.error('REFUSED (no entry in CREDITS.md):',f);errors++;continue}
 const src=path.join(RAW,'music',f),t0=path.join(tmp,base+'.0.wav'),t1=path.join(tmp,base+'.1.wav'),outF=path.join(OUT,base+'.ogg');
 ff(['-i',src,'-ac','2','-ar','44100','-af','highpass=f=30',t0]);
 const L=dur(t0),X=Math.min(2.5,L*.08);if(L<12){console.error('SKIP (music too short for a loop):',f);errors++;continue}
 // out = crossfade(tail, head) + body ; wrapping end->start is then sample-continuous
 ff(['-i',t0,'-i',t0,'-i',t0,'-filter_complex',
  `[0]atrim=${(L-X).toFixed(4)}:${L.toFixed(4)},asetpts=PTS-STARTPTS[tail];[1]atrim=0:${X.toFixed(4)},asetpts=PTS-STARTPTS[head];[tail][head]acrossfade=d=${X.toFixed(4)}:c1=qsin:c2=qsin[xf];`+
  `[2]atrim=${X.toFixed(4)}:${(L-X).toFixed(4)},asetpts=PTS-STARTPTS[body];[xf][body]concat=n=2:v=0:a=1[o]`,'-map','[o]',t1]);
 const I=lufs(t1),gain=CFG.musicTargetLufs-I,ceil=Math.pow(10,CFG.peakCeilingDb/20).toFixed(4);
 const t2=path.join(tmp,base+'.2.wav'),LL=dur(t1);
 // limit a 3x tiled copy and keep the MIDDLE copy: limiter state is identical at both loop edges (no seam)
 ff(['-i',t1,'-i',t1,'-i',t1,'-filter_complex',`[0][1][2]concat=n=3:v=0:a=1,volume=${gain.toFixed(2)}dB,alimiter=limit=${ceil}:attack=5:release=60:level=disabled,atrim=start=${LL.toFixed(5)}:end=${(2*LL).toFixed(5)},asetpts=PTS-STARTPTS`,t2]);
 ff(['-i',t2,'-c:a','libvorbis','-q:a','5',outF]);
 data.music[base]=fs.readFileSync(outF).toString('base64');
 console.log(`music ${f.padEnd(28)} ${(L-X).toFixed(1)}s loop, gain ${gain.toFixed(1)}dB -> ${outF}`);
}
fs.writeFileSync(DATA,'window.AUDIO_DATA='+JSON.stringify(data)+';\n');
const kb=(fs.statSync(DATA).size/1024).toFixed(0);
const missing=Object.keys(CFG.sfx).filter(n=>!data.sfx[n]);
console.log(`\nWrote ${DATA} (${kb} KB). Sounds present: ${Object.keys(data.sfx).length}/${Object.keys(CFG.sfx).length}; music tracks: ${Object.keys(data.music).join(', ')||'none'}`);
if(missing.length)console.log('Missing sounds (will be silent):',missing.join(', '));
fs.rmSync(tmp,{recursive:true,force:true});
process.exit(errors?1:0);
