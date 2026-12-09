// Browser test of js/audio.js. Usage: node tools/test-audio-engine.js [path/to/audiodata.js]  (default: js/audiodata.js)
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
(async()=>{
 const dataFile=path.resolve(process.argv[2]||'js/audiodata.js'),data=fs.readFileSync(dataFile,'utf8');
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage();
 const errs=[];p.on('console',m=>{if(['error','warning'].includes(m.type()))errs.push(m.text())});p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/js/audiodata.js',r=>r.fulfill({contentType:'application/javascript',body:data}));
 await p.goto('file://'+path.resolve('index.html'));await p.waitForTimeout(300);
 await p.mouse.click(640,400);
 await p.waitForFunction(()=>Snd.ready(),null,{timeout:20000});
 const res=await p.evaluate(async()=>{
  const names=Object.keys(AUDIO_DATA.sfx),cap=Snd._cfg().voiceCap,out={names,cap};
  // 1) spam 600 calls over ~3 s, sampling concurrent voices
  let max=0;const t0=performance.now();
  await new Promise(res=>{const iv=setInterval(()=>{for(let i=0;i<20;i++)Snd.sfx(names[Math.floor(Math.random()*names.length)]);max=Math.max(max,Snd.voices());if(performance.now()-t0>3000){clearInterval(iv);res()}},10)});
  out.maxVoices=max;
  // 2) throttling: 50 instant calls of a gap-limited sound -> at most 1 plays
  await new Promise(r=>setTimeout(r,1500));const n0=Snd.voices();for(let i=0;i<50;i++)Snd.sfx(names[0]);out.afterBurst=Snd.voices()-n0;
  // 3) variation: playbackRate/gain differ between plays (inspect via monkeypatching createBufferSource)
  const rates=new Set();const orig=AudioContext.prototype.createBufferSource;AudioContext.prototype.createBufferSource=function(){const s=orig.call(this);rates.add(s);return s};
  await new Promise(r=>setTimeout(r,1500));const nm=names.find(n=>(Snd._cfg().sfx[n]||{}).pitch>0)||names[0];const seen=[];
  for(let i=0;i<8;i++){Snd.sfx(nm);await new Promise(r=>setTimeout(r,((Snd._cfg().sfx[nm]||{}).gap||0)+30))}
  for(const s of rates)seen.push(+s.playbackRate.value.toFixed(3));out.rates=[...new Set(seen)];
  AudioContext.prototype.createBufferSource=orig;
  // 4) music
  Snd.setMode('battle',0);await new Promise(r=>setTimeout(r,500));Snd.setMode('menu',0);await new Promise(r=>setTimeout(r,500));
  return out;
 });
 console.log(JSON.stringify(res,null,1));
 const fails=[];if(res.maxVoices>res.cap)fails.push(`voices ${res.maxVoices} exceeded cap ${res.cap}`);
 if(res.afterBurst>1)fails.push(`throttle failed: ${res.afterBurst} instances from burst`);
 if(res.rates.length<3)fails.push('no pitch variation observed');
 if(errs.length)fails.push('console: '+errs.join(' | '));
 console.log(fails.length?'FAIL\n - '+fails.join('\n - '):'ENGINE CHECKS PASSED');await b.close();process.exit(fails.length?1:0);
})();
