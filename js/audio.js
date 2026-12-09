'use strict';
/* Sample-based audio. No synthesis: every sound is a recorded file listed in CREDITS.md,
   processed by tools/process-audio.mjs and embedded in js/audiodata.js (so it works from file://). */
const Snd=(function(){
 let D={sfx:{},music:{},config:null},CFG={sfx:{},music:{},voiceCap:12};
 let ctx=null,master,musicG,sfxG,comp,loaded=false,wantMode='menu',wantIdx=0,cur=null;
 const bufs={},mbufs={},voices=[],lastPick={},lastT={},vol={master:.7,music:.5,sfx:.8};
 const b64=s=>{const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer};
 const decode=buf=>new Promise((res,rej)=>{try{const p=ctx.decodeAudioData(buf,res,rej);if(p&&p.then)p.then(res,rej)}catch(e){rej(e)}});
 function init(){
  if(ctx){if(ctx.state==='suspended')ctx.resume();return}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  ctx=new AC();master=ctx.createGain();musicG=ctx.createGain();sfxG=ctx.createGain();comp=ctx.createDynamicsCompressor();
  comp.threshold.value=-10;comp.knee.value=8;comp.ratio.value=6;comp.attack.value=.004;comp.release.value=.18; // safety net only
  musicG.connect(master);sfxG.connect(master);master.connect(comp);comp.connect(ctx.destination);apply();load();
 }
 async function load(){
  // audiodata.js is loaded async (2.7 MB): wait for it so it never delays first paint
  for(let i=0;i<200&&!window.AUDIO_DATA;i++)await new Promise(r=>setTimeout(r,100));
  D=window.AUDIO_DATA||D;CFG=D.config||CFG;
  for(const n in D.sfx){bufs[n]=[];for(const s of D.sfx[n]){try{bufs[n].push(await decode(b64(s)))}catch(e){console.warn('sfx decode failed',n)}}}
  for(const n in D.music){try{mbufs[n]=await decode(b64(D.music[n]))}catch(e){console.warn('music decode failed',n)}}
  loaded=true;startMusic();
 }
 function apply(){if(!ctx)return;const t=ctx.currentTime;master.gain.setTargetAtTime(vol.master,t,.05);musicG.gain.setTargetAtTime(vol.music,t,.05);sfxG.gain.setTargetAtTime(vol.sfx,t,.05)}
 function setVol(v){Object.assign(vol,v);apply()}
 function suspend(){if(ctx&&ctx.state==='running')ctx.suspend()}
 function resume(){if(ctx&&ctx.state==='suspended')ctx.resume()}
 // ---- music: looped, crossfaded between calm/battle
 function pickTrack(){
  const keys=Object.keys(mbufs),base=wantMode==='battle'?'battle':'calm';let c=keys.filter(k=>k.indexOf(base)===0);
  if(!c.length)c=keys; // no dedicated calm loop: keep the one track playing (ducked in calm modes)
  return c.length?c[wantIdx%c.length]:null;
 }
 function musicGain(key){const g=(CFG.music[key]||CFG.music[key.replace(/\d+$/,'')]||{gain:.6}).gain;return(wantMode!=='battle'&&key.indexOf('battle')===0)?g*.45:g}
 function startMusic(){
  if(!ctx||!loaded)return;const key=pickTrack();if(!key)return;
  const t=ctx.currentTime,fade=1.6,target=musicGain(key);
  if(cur&&cur.key===key){cur.g.gain.cancelScheduledValues(t);cur.g.gain.setValueAtTime(cur.g.gain.value,t);cur.g.gain.linearRampToValueAtTime(target,t+1.2);return}
  const g=ctx.createGain(),src=ctx.createBufferSource();
  src.buffer=mbufs[key];src.loop=true;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(target,t+fade);
  src.connect(g);g.connect(musicG);src.start(t);
  if(cur){const o=cur;o.g.gain.cancelScheduledValues(t);o.g.gain.setValueAtTime(o.g.gain.value,t);o.g.gain.linearRampToValueAtTime(0,t+fade);try{o.src.stop(t+fade+.05)}catch(e){}}
  cur={key,src,g};
 }
 function setMode(m,idx){wantMode=m;if(idx!=null)wantIdx=idx;startMusic()}
 // ---- sfx with voice limiting, throttling, pitch/volume variation
 function play(name){
  if(!ctx||!loaded||ctx.state!=='running')return;
  const arr=bufs[name];if(!arr||!arr.length)return;const c=CFG.sfx[name]||{},now=performance.now();
  if(c.gap&&lastT[name]&&now-lastT[name]<c.gap)return;
  let same=0,oldest=null;for(const v of voices){if(v.name===name){same++;if(!oldest||v.t<oldest.t)oldest=v}}
  if(same>=(c.max||2)){if(!c.prio)return;kill(oldest)}
  if(voices.length>=(CFG.voiceCap||12)){if(!c.prio)return;let vic=null;for(const v of voices)if(!v.prio&&(!vic||v.t<vic.t))vic=v;kill(vic||voices[0])}
  lastT[name]=now;
  let i=0;if(arr.length>1){do i=Math.floor(Math.random()*arr.length);while(i===lastPick[name])}lastPick[name]=i;
  const src=ctx.createBufferSource(),g=ctx.createGain(),t=ctx.currentTime,r=()=>Math.random()*2-1;
  src.buffer=arr[i];src.playbackRate.value=1+r()*(c.pitch||0);
  const gain=(c.gain==null?.7:c.gain)*Math.pow(10,r()*(c.vol||0)/20);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.002);
  src.connect(g);g.connect(sfxG);src.start(t);
  const v={name,t:now,src,g,prio:!!c.prio};voices.push(v);
  src.onended=()=>{const k=voices.indexOf(v);if(k>=0)voices.splice(k,1);try{g.disconnect()}catch(e){}};
 }
 function kill(v){if(!v)return;const k=voices.indexOf(v);if(k>=0)voices.splice(k,1);const t=ctx.currentTime;try{v.g.gain.cancelScheduledValues(t);v.g.gain.setValueAtTime(v.g.gain.value,t);v.g.gain.linearRampToValueAtTime(0,t+.02);v.src.stop(t+.03)}catch(e){}}
 return{init,setVol,suspend,resume,setMode,sfx:play,ready:()=>!!ctx&&loaded,voices:()=>voices.length,_cfg:()=>CFG};
})();
