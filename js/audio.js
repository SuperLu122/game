'use strict';
const Snd=(function(){
 let ctx=null,master,musicG,sfxG,noiseBuf,mode='menu',timer=null,nextT=0,step=0,prog=0,lastT={};
 const vol={master:.7,music:.5,sfx:.8};
 const PROGS=[[[57,60,64],[53,57,60],[48,52,55],[55,59,62]],[[50,53,57],[46,50,53],[53,57,60],[48,52,55]],[[52,55,59],[48,52,55],[45,48,52],[47,51,54]],[[57,60,64],[55,59,62],[53,57,60],[52,56,59]]];
 const mf=n=>440*Math.pow(2,(n-69)/12);
 function init(){
  if(ctx){if(ctx.state==='suspended')ctx.resume();return}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  ctx=new AC();master=ctx.createGain();musicG=ctx.createGain();sfxG=ctx.createGain();
  const comp=ctx.createDynamicsCompressor();musicG.connect(master);sfxG.connect(master);master.connect(comp);comp.connect(ctx.destination);
  noiseBuf=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  apply();nextT=ctx.currentTime+.1;timer=setInterval(sched,60);
 }
 function apply(){if(!ctx)return;const t=ctx.currentTime;master.gain.setTargetAtTime(vol.master,t,.05);musicG.gain.setTargetAtTime(vol.music*.55,t,.05);sfxG.gain.setTargetAtTime(vol.sfx*.8,t,.05)}
 function setVol(v){Object.assign(vol,v);apply()}
 function suspend(){if(ctx&&ctx.state==='running')ctx.suspend()}
 function resume(){if(ctx&&ctx.state==='suspended')ctx.resume()}
 function tone(f,dur,type,v,slide,when,dest){
  if(!ctx)return;const t=ctx.currentTime+(when||0),o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type||'sine';o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,slide),t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(dest||sfxG);o.start(t);o.stop(t+dur+.02);
 }
 function noise(dur,v,freq,q,when,type,dest){
  if(!ctx)return;const t=ctx.currentTime+(when||0),s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
  s.buffer=noiseBuf;f.type=type||'bandpass';f.frequency.value=freq;f.Q.value=q||1;
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f);f.connect(g);g.connect(dest||sfxG);s.start(t,Math.random()*.5);s.stop(t+dur+.02);
 }
 function bell(f,t,v,dur){
  const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o2.type='sine';o.frequency.value=f;o2.frequency.value=f*2.76;
  const g2=ctx.createGain();g2.gain.value=.25;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);o2.connect(g2);g2.connect(g);g.connect(musicG);o.start(t);o2.start(t);o.stop(t+dur+.05);o2.stop(t+dur+.05);
 }
 function pad(notes,t,dur){
  const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=700;f.connect(musicG);
  for(const n of notes){for(const dt of[-4,4]){const o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.value=mf(n+12);o.detune.value=dt;
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+dur*.35);g.gain.linearRampToValueAtTime(0,t+dur+.6);o.connect(g);g.connect(f);o.start(t);o.stop(t+dur+.7)}}
  const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=mf(notes[0]-12);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.3);g.gain.linearRampToValueAtTime(0,t+dur);o.connect(g);g.connect(musicG);o.start(t);o.stop(t+dur+.1);
 }
 function sched(){
  if(!ctx||ctx.state!=='running')return;
  const bpm=mode==='battle'?88:68,sd=60/bpm/2;
  while(nextT<ctx.currentTime+.3){
   const P=PROGS[prog%PROGS.length],ch=P[Math.floor(step/8)%4],s=step%8;
   if(s===0)pad(ch,nextT,sd*8);
   if(Math.random()<(mode==='battle'?.7:.4)){const sc=[0,3,5,7,10,12,15,17];const n=ch[0]+12+sc[Math.floor(Math.random()*sc.length)];bell(mf(n+12),nextT,.09,1.6)}
   if(mode==='battle'){
    if(s%4===0){tone(90,.25,'sine',.35,38,nextT-ctx.currentTime,musicG)}
    if(s%2===1)noise(.04,.05,7000,1,nextT-ctx.currentTime,'highpass',musicG);
    if(s%2===0)tone(mf(ch[0]-12),sd*1.6,'triangle',.1,0,nextT-ctx.currentTime,musicG);
   }
   step++;nextT+=sd;
  }
 }
 function setMode(m,p){mode=m;if(p!=null)prog=p}
 function ok(n,gap){const now=performance.now();if(lastT[n]&&now-lastT[n]<gap)return false;lastT[n]=now;return true}
 const S={
  click(){tone(660,.09,'triangle',.25,880)},
  hover(){if(ok('hover',60))tone(1200,.03,'sine',.05)},
  back(){tone(520,.09,'triangle',.22,380)},
  denied(){tone(150,.18,'square',.15,100)},
  place(){tone(180,.18,'triangle',.4,70);noise(.12,.35,1400,1);tone(520,.2,'sine',.15,780,.05)},
  upgrade(){[523,659,784,1047].forEach((f,i)=>tone(f,.25,'triangle',.2,0,i*.06))},
  sell(){tone(900,.1,'sine',.2,500);tone(700,.12,'sine',.2,400,.06)},
  coin(){if(ok('coin',50)){tone(1568,.08,'square',.05);tone(2093,.12,'square',.05,0,.05)}},
  ember(){if(ok('s1',40)){tone(520,.12,'sawtooth',.06,180);noise(.08,.07,2500,1)}},
  frost(){if(ok('s2',50)){tone(1400,.18,'sine',.1,900);tone(2100,.2,'sine',.05,1500,.02)}},
  beam(){if(ok('s3',60)){tone(300,.35,'sawtooth',.1,1600);tone(900,.3,'sine',.12,300)}},
  mortar(){if(ok('s4',60)){tone(140,.25,'sine',.3,60);noise(.1,.15,500,1)}},
  boom(){if(ok('boom',50)){noise(.3,.3,300,.8,0,'lowpass');tone(120,.3,'sine',.3,40)}},
  spark(){if(ok('s5',50)){noise(.12,.14,4000,2,0,'highpass');tone(1800,.1,'sawtooth',.05,400)}},
  hit(){if(ok('hit',35))tone(260+Math.random()*80,.05,'square',.04,120)},
  die(){if(ok('die',30)){tone(400+Math.random()*200,.14,'triangle',.12,100);noise(.1,.1,1800,1)}},
  leak(){tone(110,.4,'sawtooth',.3,50);noise(.3,.2,200,1,0,'lowpass')},
  wave(){tone(196,.6,'sawtooth',.14,0);tone(294,.6,'sawtooth',.1,0,.02);tone(392,.8,'triangle',.14,0,.25)},
  clear(){[392,494,587,784].forEach((f,i)=>tone(f,.4,'triangle',.16,0,i*.08))},
  boss(){tone(65,1.4,'sawtooth',.3,40);tone(98,1.4,'square',.12,55);noise(1,.2,150,1,0,'lowpass')},
  dawn(){tone(220,1.2,'sawtooth',.2,1760);tone(440,1.2,'sine',.2,2200);noise(.9,.3,2000,.6,0,'highpass')},
  boon(){[659,880,1175,1568].forEach((f,i)=>tone(f,.5,'sine',.18,0,i*.07))},
  win(){[523,659,784,1047,1319,1568].forEach((f,i)=>tone(f,.8,'triangle',.18,0,i*.12))},
  lose(){[392,349,294,196].forEach((f,i)=>tone(f,.9,'sawtooth',.14,f*.9,i*.22))},
  freeze(){tone(2400,.25,'sine',.1,1200)}
 };
 return{init,setVol,suspend,resume,setMode,sfx(n){if(ctx&&S[n])try{S[n]()}catch(e){}},ready:()=>!!ctx};
})();
