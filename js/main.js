'use strict';
const App={mode:'title'};
(function(){
 const stage=$('#stage'),cv=$('#cv'),g=cv.getContext('2d');let fit=1,k=1;
 function resize(){
  const w=innerWidth,h=innerHeight;fit=Math.min(w/SW,h/SH);
  stage.style.transform=`translate(${(w-SW*fit)/2}px,${(h-SH*fit)/2}px) scale(${fit})`;
  const dpr=Math.min(devicePixelRatio||1,2);k=fit*dpr;if(SW*SH*k*k>3.2e6)k=Math.sqrt(3.2e6/(SW*SH));
  cv.width=Math.round(SW*k);cv.height=Math.round(SH*k);
 }
 addEventListener('resize',resize);resize();
 function pt(e){const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/r.width*SW,(e.clientY-r.top)/r.height*SH]}
 cv.addEventListener('pointermove',e=>{const p=pt(e);Game.move(p[0],p[1])});
 cv.addEventListener('pointerleave',()=>Game.hover=null);
 cv.addEventListener('pointerdown',e=>{Snd.init();if(App.mode==='game'&&!Game.paused){const p=pt(e);Game.click(p[0],p[1])}});
 document.addEventListener('pointerdown',()=>Snd.init(),{once:true});
 // auto-pause
 function autoPause(){if(App.mode==='game'&&Game.S&&!Game.S.over&&!UI.modal)UI.pause();Snd.suspend()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause();else Snd.resume()});
 addEventListener('blur',autoPause);addEventListener('focus',()=>Snd.resume());
 document.addEventListener('fullscreenchange',()=>UI.updateFS());
 addEventListener('keydown',e=>{
  if(e.repeat)return;const key=e.key;
  if(key==='f'||key==='F'){UI.fullscreen();return}
  if(App.mode!=='game'||!Game.S)return;
  if(key==='Escape'||key==='p'||key==='P'){if(UI.modal==='pause')UI.resume();else if(UI.modal==='settings'||UI.modal==='how'){Snd.sfx('back');UI.open(UI.returnTo)}else if(!UI.modal&&(Game.armed||Game.sel||Game.selTile))Game.cancel();else UI.pause();return}
  if(Game.paused)return;
  if(key===' '){e.preventDefault();Game.startWave()}
  else if(key==='q'||key==='Q'){if(Game.S.dawnCd<=0)Game.dawn()}
  else if(key>='1'&&key<='6'){const t=TOWER_ORDER[+key-1];if(Game.unlocked(t))Game.arm(t)}
  else if((key==='u'||key==='U')&&Game.sel)Game.upgrade(Game.sel);
 });
 let last=performance.now(),acc=0,time=0,frames=[],costs=[];
 function loop(now){
  requestAnimationFrame(loop);
  let dt=(now-last)/1000;last=now;if(dt>.1)dt=.1;frames.push(dt);if(frames.length>240)frames.shift();
  time+=dt;acc+=dt;
  const c0=performance.now();
  if(App.mode==='game'&&Game.S){
   Game.update(dt);
   g.setTransform(1,0,0,1,0,0);
   Game.draw(g,k,time);UI.tick();
  }else{
   g.setTransform(k,0,0,k,0,0);Art.title(g,time,SW,SH);
  }
  costs.push(performance.now()-c0);if(costs.length>240)costs.shift();
 }
 requestAnimationFrame(loop);
 window.__game={Game,UI,Save,App,frames:()=>frames.slice(),costs:()=>costs.slice()};
})();
UI.init();
