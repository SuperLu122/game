'use strict';
const Game=(function(){
 const G={lights:[],flies:[],S:null,def:null,info:null,bg:null,bgK:0,hover:null,armed:null,sel:null,selTile:null,paused:true,hooks:{},time:0,fx:[],rings:[],bolts:[],texts:[],proj:[],flies:[],deniedT:0};
 let S=null;
 const H=(n,d)=>G.hooks[n]&&G.hooks[n](d);
 const rank=id=>Save.rank(id);
 function mods(){
  const m={dmg:1+.04*rank('dmg'),range:1+.03*rank('range'),rate:1+.03*rank('rate'),cost:1,gold:1+.06*rank('purse'),refund:.7+.07*rank('refund'),slow:1,chain:0,radius:1,stipend:0,dawnPow:1+.25*rank('dawn'),dawnCd:70-6*rank('dawn')};
  for(const b of BOONS){const n=S.boons[b.id]||0;if(b.mod)for(let i=0;i<n;i++)b.mod(m)}
  S.mods=m;
 }
 G.start=function(mapId,moon,run,sandbox){
  const def=MAPS.find(m=>m.id===mapId);G.def=def;G.info=Art.laneInfo(def);
  G.fx=[];G.rings=[];G.bolts=[];G.texts=[];G.proj=[];G.lights=[];G.bugs=Array.from({length:26},(_,i)=>({x:Math.random()*1024,y:MAPY+Math.random()*640,ph:Math.random()*6.3,sp:.2+Math.random()*.5}));G.armed=null;G.sel=null;G.selTile=null;
  if(run&&run.mapId===mapId){
   S=G.S={mapId,moon:run.moon,wave:run.wave,hearts:run.hearts,maxHearts:run.maxHearts,gold:run.gold,t:0,towers:[],enemies:[],spawns:[],boons:run.boons||{},dawnCd:run.dawnCd||0,kills:run.kills||0,won:!!run.won,over:null,speed:Save.data.settings.speed||1,auto:Save.data.settings.auto,autoT:0,idN:0,clearBonus:0,boonPending:!!run.boonPending,shake:0,flash:0,placed:run.placed||0,upgrades:run.upgrades||0,dawnUsed:run.dawnUsed||0,placedTypes:run.placedTypes||{},seenTypes:run.seenTypes||{},bossHp:0,cleared:run.cleared||run.wave,running:false};
   mods();
   for(const t of run.towers)addTower(t.type,t.c,t.r,t.lvl,t.tgt,t.spent,true);
  }else{
   S=G.S={mapId,moon:moon||0,wave:0,hearts:20+2*rank('hearts'),maxHearts:20+2*rank('hearts'),gold:150+75*(def.lanes.length-1)+25*rank('gold')-(moon?moon*10:0),t:0,towers:[],enemies:[],spawns:[],boons:{},dawnCd:0,kills:0,won:false,over:null,speed:Save.data.settings.speed||1,auto:Save.data.settings.auto,autoT:0,idN:0,clearBonus:0,boonPending:false,shake:0,flash:0,placed:0,upgrades:0,dawnUsed:0,placedTypes:{},seenTypes:{},bossHp:0,cleared:0,running:false};
   mods();
   if(sandbox){S.sandbox=true;S.gold=99999;S.hearts=S.maxHearts=99}else Save.data.stats.runs++;
  }
  G.bg=null;G.paused=false;Snd.setMode('menu',MAPS.indexOf(def));
  G.saveRun();
 };
 G.serialize=function(){return{mapId:S.mapId,moon:S.moon,wave:S.wave,hearts:S.hearts,maxHearts:S.maxHearts,gold:Math.floor(S.gold),boons:S.boons,dawnCd:S.dawnCd,kills:S.kills,won:S.won,boonPending:S.boonPending,placed:S.placed,upgrades:S.upgrades,dawnUsed:S.dawnUsed,placedTypes:S.placedTypes,seenTypes:S.seenTypes,cleared:S.cleared,
  towers:S.towers.map(t=>({type:t.type,c:t.c,r:t.r,lvl:t.lvl,tgt:t.tgt,spent:t.spent}))}};
 G.idle=()=>S&&!S.over&&S.spawns.length===0&&S.enemies.length===0;
 G.saveRun=function(){if(!S||S.over||S.sandbox||!G.idle())return;Save.data.run=G.serialize();Save.save()};
 // ---- helpers
 const tileC=c=>MAPX+c*TILE+TILE/2,tileR=r=>MAPY+r*TILE+TILE/2;
 G.tileAt=function(x,y){const c=Math.floor((x-MAPX)/TILE),r=Math.floor((y-MAPY)/TILE);return(c>=0&&c<COLS&&r>=0&&r<ROWS)?{c,r}:null};
 G.towerAt=(c,r)=>S.towers.find(t=>t.c===c&&t.r===r);
 G.canBuild=(c,r)=>!G.info.path.has(c+','+r)&&!G.info.blocked.has(c+','+r)&&!G.towerAt(c,r);
 G.cost=type=>Math.floor(TOWERS[type].cost*S.mods.cost);
 G.upCost=t=>t.lvl>=3?0:Math.floor(TOWERS[t.type].cost*UP_COST[t.lvl]*S.mods.cost);
 G.unlocked=type=>type==='ember'||type==='frost'||!!Save.rank('t_'+type)||!!(S&&S.sandbox);
 G.stats=function(t){const B=TOWERS[t.type],L=t.lvl,m=S.mods;
  return{dmg:B.dmg*LVL_DMG[L]*m.dmg,range:(t.type==='beacon'?BEACON_RANGE[L]*m.range:B.range*LVL_RANGE[L]*m.range)*TILE,cd:B.cd*LVL_CD[L]/(m.rate*(1+(t.buff||0)))}};
 function addTower(type,c,r,lvl,tgt,spent,quiet){
  const t={type,c,r,x:tileC(c),y:tileR(r),lvl:lvl||0,cd:.3,tgt:tgt||'first',spent:spent||G.cost(type),pop:quiet?0:.35,flash:0,buff:0,shots:0};
  S.towers.push(t);return t;
 }
 G.nextPreview=function(){const w=S.wave+1,items=makeWave(w,G.def.seed),c={};for(const i of items)c[i.type]=(c[i.type]||0)+1;return{wave:w,counts:c}};
 // ---- fx
 function burst(x,y,color,n,sp,life,size,grav){
  for(let i=0;i<n&&G.fx.length<320;i++){const a=Math.random()*6.283,v=sp*(.3+Math.random()*.7);
   G.fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:life*(.6+Math.random()*.6),max:life,size:size*(.6+Math.random()*.8),color,grav:grav||0})}
 }
 function ring(x,y,r,color,life,w){G.rings.push({x,y,r:0,max:r,life,t:life,color,w:w||3});if(G.lights.length<24)G.lights.push({x,y,r:Math.min(r,420)*.85,t:life,max:life})}
 function text(x,y,str,color,size){if(G.texts.length>50)G.texts.shift();G.texts.push({x,y,str,color,size:size||13,t:.8,max:.8})}
 function shake(a){if(Save.data.settings.shake)S.shake=Math.min(14,Math.max(S.shake,a))}
 // ---- actions
 G.build=function(type,c,r){
  if(!G.canBuild(c,r))return false;
  const cost=G.cost(type);if(S.gold<cost){Snd.sfx('denied');G.deniedT=.4;H('toast','Not enough gold');return false}
  S.gold-=cost;const t=addTower(type,c,r,0,'first',cost);S.placed++;S.placedTypes[type]=1;
  burst(t.x,t.y+14,TOWERS[type].color,14,120,.5,3);ring(t.x,t.y+10,40,TOWERS[type].color,.35,3);shake(2);
  Snd.sfx('place');G.sel=t;G.selTile=null;G.saveRun();H('refresh');return true;
 };
 G.upgrade=function(t){
  if(t.lvl>=3)return;const c=G.upCost(t);if(S.gold<c){Snd.sfx('denied');H('toast','Not enough gold');return}
  S.gold-=c;t.spent+=c;t.lvl++;t.pop=.5;S.upgrades++;
  burst(t.x,t.y-10,'#ffe08a',22,170,.7,3,-40);ring(t.x,t.y,60,'#ffe08a',.45,4);shake(3);Snd.sfx('upgrade');G.saveRun();H('refresh');
 };
 G.sell=function(t){
  const v=Math.floor(t.spent*S.mods.refund);S.gold+=v;S.towers.splice(S.towers.indexOf(t),1);if(G.sel===t)G.sel=null;
  burst(t.x,t.y,'#ffd870',16,110,.5,3,80);text(t.x,t.y-20,'+'+v,'#ffd870',15);Snd.sfx('sell');G.saveRun();H('refresh');
 };
 const MODES=['first','last','strong','close'];G.modeName={first:'First',last:'Last',strong:'Strongest',close:'Closest'};
 G.cycleTarget=t=>{t.tgt=MODES[(MODES.indexOf(t.tgt)+1)%4];Snd.sfx('click');H('refresh')};
 G.startWave=function(){
  if(S.over||S.boonPending||G.paused)return false;
  if(!S.towers.length){Snd.sfx('denied');H('toast','Place a lantern first!');return false}
  G.saveRun();
  S.wave++;S.running=true;const items=makeWave(S.wave,G.def.seed);
  for(const i of items)S.spawns.push({at:S.t+i.t,type:i.type,w:S.wave,lane:0});
  S.spawns.sort((a,b)=>a.at-b.at);
  const nl=G.info.lanes.length;let k=0;for(const sp of S.spawns)sp.lane=(k++)%nl;
  S.clearBonus+=20+3*S.wave;S.autoT=0;
  Snd.sfx(S.wave%10===0?'boss':'wave');Snd.setMode('battle');
  if(S.wave%10===0)shake(8);
  H('refresh');H('wave');return true;
 };
 G.dawn=function(){
  if(S.over||S.dawnCd>0||G.paused)return false;
  S.dawnCd=S.mods.dawnCd;S.dawnUsed++;const dmg=40*hpScale(Math.max(1,S.wave))*S.mods.dawnPow;
  const cx=tileC(Math.floor(COLS/2)),cy=MAPY+TILE*ROWS/2;
  ring(cx,cy,900,'#fff2b0',.9,10);ring(cx,cy,700,'#ffd070',.7,6);S.flash=.7;shake(10);Snd.sfx('dawn');
  for(const e of S.enemies){if(e.dead)continue;e.stun=Math.max(e.stun,1.6);hit(e,dmg,{noSnd:1});burst(e.x,e.y,'#fff2b0',6,100,.5,3)}
  H('refresh');return true;
 };
 // ---- input
 G.move=function(x,y){G.hover=G.tileAt(x,y)};
 G.arm=function(type){
  if(!G.unlocked(type))return;
  if(G.selTile&&!G.armed&&G.canBuild(G.selTile.c,G.selTile.r)){G.build(type,G.selTile.c,G.selTile.r);return}
  G.armed=(G.armed===type)?null:type;G.sel=null;Snd.sfx('click');H('refresh');
 };
 G.click=function(x,y){
  if(G.paused||!S||S.over)return;
  const t=G.tileAt(x,y);if(!t){G.armed=null;G.sel=null;G.selTile=null;H('refresh');return}
  const tw=G.towerAt(t.c,t.r);
  if(tw){G.sel=tw;G.armed=null;G.selTile=null;Snd.sfx('click');ring(tw.x,tw.y,34,'#fff',.25,2);H('refresh');return}
  if(G.canBuild(t.c,t.r)){
   if(G.armed){G.build(G.armed,t.c,t.r);return}
   G.selTile=t;G.sel=null;Snd.sfx('click');ring(tileC(t.c),tileR(t.r),30,'#ffe08a',.3,2);H('refresh');return;
  }
  Snd.sfx('denied');G.deniedT=.3;G.sel=null;G.selTile=null;H('refresh');
 };
 G.cancel=function(){G.armed=null;G.sel=null;G.selTile=null;H('refresh')};
 // ---- combat
 function hit(e,dmg,o){
  if(e.dead)return;let d=dmg;if(e.armor>0&&!(o&&o.pierce))d=Math.max(d-e.armor,d*.3);
  e.hp-=d;e.flash=.1;e.lastHit=0;
  if(Save.data.settings.dmgnum&&!(o&&o.quiet)&&d>=1)text(e.x+(Math.random()*10-5),e.y-e.r-6,Math.round(d),'#fff',12);
  if(!(o&&o.noSnd))Snd.sfx('hit');
  if(e.hp<=0)kill(e);
 }
 function kill(e){
  if(e.dead)return;e.dead=true;const E=ENEMIES[e.type];
  const g=Math.max(1,Math.round(E.gold*(1+.035*e.w)*S.mods.gold));S.gold+=g;S.kills++;if(!S.sandbox)Save.data.stats.kills++;
  text(e.x,e.y-e.r-10,'+'+g,'#ffd870',14);
  burst(e.x,e.y,E.color,e.type==='titan'?50:12,e.type==='titan'?260:130,.55,3);
  G.flies.push({x:e.x,y:e.y,t:0});
  if(G.flies.length>40)G.flies.shift();
  Snd.sfx('die');Snd.sfx('coin');if(e.type==='titan'){shake(12);ring(e.x,e.y,260,E.color,.8,6);Snd.sfx('boom');S.flash=.35}
  if(e.type==='splitter'){for(let i=0;i<2;i++){const c=spawn('wisp',e.w,e.lane,e.d+(i?10:-10));c.hp=c.maxhp=e.maxhp*.3}}
 }
 function spawn(type,w,lane,d){
  const E=ENEMIES[type],m=1+.25*S.moon,e={id:++S.idN,type,lane,w,d:d||0,hp:E.hp*hpScale(w)*m,spd:E.spd*(1+.04*S.moon),armor:E.armor*(1+w*.04),r:E.r,
   slow:0,slowT:0,burn:0,burnT:0,stun:0,flash:0,lastHit:9,dead:false,x:0,y:0,hT:0,sT:0};
  e.maxhp=e.hp;const p=Art.posAt(G.info.lanes[lane],e.d);e.x=p.x;e.y=p.y;S.enemies.push(e);
  if(!S.seenTypes[type]&&ENEMY_NOTES[type]){S.seenTypes[type]=1;H('toast',ENEMY_NOTES[type])}
  return e;
 }
 function pick(t,st){
  let best=null,bv=0;const R=st.range;
  for(const e of S.enemies){if(e.dead)continue;const dx=e.x-t.x,dy=e.y-t.y,d2=dx*dx+dy*dy,rr=R+e.r;if(d2>rr*rr)continue;
   let v=t.tgt==='first'?e.d:t.tgt==='last'?-e.d:t.tgt==='strong'?e.hp:-d2;if(!best||v>bv){best=e;bv=v}}
  return best;
 }
 function nearby(x,y,r,fn){for(const e of S.enemies){if(e.dead)continue;const dx=e.x-x,dy=e.y-y;if(dx*dx+dy*dy<=r*r)fn(e)}}
 function applySlow(e,amt,t){amt=Math.min(.8,amt*S.mods.slow);if(e.type==='titan')amt*=.5;if(amt>=e.slow||e.slowT<=0){e.slow=amt}e.slowT=Math.max(e.slowT,t)}
 function fire(t,e,st){
  const B=TOWERS[t.type],top=t.y-28;t.flash=.15;t.shots++;burst(t.x,top,B.color,4,80,.22,2);
  if(B.kind==='bolt'){G.proj.push({k:'bolt',x:t.x,y:top,tg:e,tx:e.x,ty:e.y,sp:560,dmg:st.dmg,col:B.color,burn:t.lvl>=3?st.dmg*.5:0});Snd.sfx('ember')}
  else if(B.kind==='frost'){const fr=t.lvl>=3&&t.shots%4===0;G.proj.push({k:'frost',x:t.x,y:top,tg:e,tx:e.x,ty:e.y,sp:480,dmg:st.dmg,col:B.color,slow:.4+t.lvl*.06,freeze:fr});Snd.sfx('frost')}
  else if(B.kind==='beam'){
   hit(e,st.dmg,{pierce:1});let ex=e.x,ey=e.y;
   if(t.lvl>=3){const ang=Math.atan2(e.y-top,e.x-t.x),ux=Math.cos(ang),uy=Math.sin(ang);let bestE=null,bd=1e9;
    for(const o of S.enemies){if(o===e||o.dead)continue;const rx=o.x-t.x,ry=o.y-top,al=rx*ux+ry*uy,pd=Math.abs(-rx*uy+ry*ux);if(al>Math.hypot(e.x-t.x,e.y-top)&&pd<26&&al<st.range*1.3&&al<bd){bd=al;bestE=o}}
    if(bestE){hit(bestE,st.dmg*.7,{pierce:1,quiet:0});ex=bestE.x;ey=bestE.y}}
   G.bolts.push({pts:[{x:t.x,y:top},{x:ex,y:ey}],life:.2,max:.2,col:B.color,w:5,beam:1});burst(e.x,e.y,B.color,8,120,.35,3);Snd.sfx('beam');shake(1);
  }else if(B.kind==='mortar'){
   const fl=Math.hypot(e.x-t.x,e.y-t.y)/380+.25,p=Art.posAt(G.info.lanes[e.lane],e.d+e.spd*(1+.0)*TILE*(e.stun>0?0:(1-e.slow))*fl);
   G.proj.push({k:'mortar',x:t.x,y:top,sx:t.x,sy:top,tx:p.x,ty:p.y,t:0,fl,dmg:st.dmg,col:B.color,rad:(1+(t.lvl>=3?.45:0))*S.mods.radius*TILE*.95});Snd.sfx('mortar');
  }else if(B.kind==='arc'){
   const hitSet=new Set(),pts=[{x:t.x,y:top}],n=2+S.mods.chain+(t.lvl>=3?2:0)+1;let cur=e,d=st.dmg;
   for(let i=0;i<n&&cur;i++){hitSet.add(cur);hit(cur,d,{quiet:i>0,noSnd:i>0});pts.push({x:cur.x,y:cur.y});d*=.85;
    let nx=null,nd=170*170;for(const o of S.enemies){if(o.dead||hitSet.has(o))continue;const dx=o.x-cur.x,dy=o.y-cur.y,dd=dx*dx+dy*dy;if(dd<nd){nd=dd;nx=o}}cur=nx}
   const jag=[];for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];jag.push(a);for(let j=1;j<4;j++){const f=j/4;jag.push({x:lerp(a.x,b.x,f)+(Math.random()-.5)*14,y:lerp(a.y,b.y,f)+(Math.random()-.5)*14})}}jag.push(pts[pts.length-1]);
   G.bolts.push({pts:jag,life:.22,max:.22,col:'#fff7a0',w:3});Snd.sfx('spark');
  }
 }
 function projHit(p,e){
  if(p.k==='bolt'){hit(e,p.dmg);burst(p.x,p.y,p.col,5,90,.3,2.5);if(p.burn){e.burn=p.burn*S.mods.slow;e.burnT=3}}
  else if(p.k==='frost'){hit(e,p.dmg);applySlow(e,p.slow,1.8);if(p.freeze){e.stun=Math.max(e.stun,.9);Snd.sfx('freeze')}
   ring(p.x,p.y,50,p.col,.3,2);burst(p.x,p.y,p.col,8,90,.4,2.5);nearby(p.x,p.y,50,o=>{if(o!==e)applySlow(o,p.slow,1.4)})}
 }
 function update(dt){
  S.t+=dt;
  while(S.spawns.length&&S.spawns[0].at<=S.t){const s=S.spawns.shift();spawn(s.type,s.w,s.lane,0);if(s.type==='titan'){H('toast','The Gloom Titan approaches!');Snd.sfx('boss')}}
  // buffs
  const bc=S.towers.filter(t=>t.type==='beacon');
  for(const t of S.towers){t.buff=0;if(t.type==='beacon')continue;for(const b of bc){const R=G.stats(b).range;if(Math.hypot(b.x-t.x,b.y-t.y)<=R+4)t.buff=Math.max(t.buff,BEACON_RATE[b.lvl])}}
  for(const t of S.towers){
   if(t.pop>0)t.pop-=dt;if(t.flash>0)t.flash-=dt;if(t.type==='beacon')continue;
   t.cd-=dt;if(t.cd>0)continue;const st=G.stats(t),e=pick(t,st);if(e){fire(t,e,st);t.cd=st.cd}else t.cd=0;
  }
  // projectiles
  for(let i=G.proj.length-1;i>=0;i--){const p=G.proj[i];
   if(p.k==='mortar'){p.t+=dt/p.fl;if(p.t>=1){
     nearby(p.tx,p.ty,p.rad,e=>{const d=Math.hypot(e.x-p.tx,e.y-p.ty);hit(e,p.dmg*(1-.4*d/p.rad),{noSnd:1})});
     ring(p.tx,p.ty,p.rad,p.col,.4,4);burst(p.tx,p.ty,p.col,16,160,.5,3.5);burst(p.tx,p.ty,'#fff',6,90,.3,2);shake(2);Snd.sfx('boom');G.proj.splice(i,1)}
    else{p.x=lerp(p.sx,p.tx,p.t);p.y=lerp(p.sy,p.ty,p.t)-Math.sin(p.t*Math.PI)*90;if(Math.random()<.5&&G.fx.length<300)G.fx.push({x:p.x,y:p.y,vx:0,vy:0,life:.25,max:.25,size:3,color:p.col,grav:0})}
    continue}
   if(p.tg&&!p.tg.dead){p.tx=p.tg.x;p.ty=p.tg.y}
   const dx=p.tx-p.x,dy=p.ty-p.y,d=Math.hypot(dx,dy),sp=p.sp*dt;
   if(d<=sp+4){if(p.tg&&!p.tg.dead)projHit(p,p.tg);G.proj.splice(i,1);continue}
   p.x+=dx/d*sp;p.y+=dy/d*sp;
   if(G.fx.length<300)G.fx.push({x:p.x,y:p.y,vx:0,vy:0,life:.22,max:.22,size:3,color:p.col,grav:0});
  }
  // enemies
  const lanes=G.info.lanes;
  for(const e of S.enemies){
   if(e.dead)continue;
   e.lastHit+=dt;if(e.flash>0)e.flash-=dt;
   if(G.fx.length<260&&Math.random()<dt*9)G.fx.push({x:e.x+(Math.random()-.5)*6,y:e.y+4,vx:(Math.random()-.5)*12,vy:-12,life:.5,max:.5,size:2.2,color:ENEMIES[e.type].color,grav:0});
   if(e.burnT>0){e.burnT-=dt;e.hp-=e.burn*dt;if(Math.random()<dt*10&&G.fx.length<300)G.fx.push({x:e.x+(Math.random()-.5)*10,y:e.y-4,vx:0,vy:-30,life:.35,max:.35,size:2.5,color:'#ff9a2e',grav:0});if(e.hp<=0){kill(e);continue}}
   if(e.slowT>0){e.slowT-=dt;if(e.slowT<=0)e.slow=0}
   if(e.stun>0)e.stun-=dt;
   if(e.type==='ghost'&&e.lastHit>1.5&&e.hp<e.maxhp)e.hp=Math.min(e.maxhp,e.hp+e.maxhp*.06*dt);
   if(e.type==='warden'){e.hT+=dt;if(e.hT>=.6){e.hT=0;nearby(e.x,e.y,130,o=>{if(o.hp<o.maxhp){o.hp=Math.min(o.maxhp,o.hp+o.maxhp*.06);if(G.fx.length<300)G.fx.push({x:o.x,y:o.y-8,vx:0,vy:-40,life:.5,max:.5,size:3,color:'#8aff8a',grav:0})}})}}
   if(e.type==='titan'){e.sT+=dt;if(e.sT>=6){e.sT=0;for(let i=0;i<2;i++)spawn('wisp',e.w,e.lane,e.d-i*14);ring(e.x,e.y,80,'#ff3b6b',.5,4)}}
   if(e.stun<=0)e.d+=e.spd*TILE*(1-e.slow)*dt;
   const L=lanes[e.lane];
   if(e.d>=L.len){
    e.dead=true;S.hearts-=ENEMIES[e.type].leak;const c=G.def.core;
    ring(tileC(c[0]),tileR(c[1]),120,'#ff4a4a',.5,6);burst(tileC(c[0]),tileR(c[1]),'#ff6a6a',20,200,.6,3.5);shake(9);S.flash=Math.max(S.flash,.15);Snd.sfx('leak');
    if(S.hearts<=0&&!S.over){S.hearts=0;end('lost')}
    continue}
   const p=Art.posAt(L,e.d);e.x=p.x;e.y=p.y;
  }
  S.enemies=S.enemies.filter(e=>!e.dead);
  S.bossHp=0;for(const e of S.enemies)if(e.type==='titan')S.bossHp=e.hp/e.maxhp;
  if(S.dawnCd>0)S.dawnCd=Math.max(0,S.dawnCd-dt);
  if(S.sandbox){if(S.gold<50000)S.gold=99999;if(S.hearts<S.maxHearts)S.hearts=S.maxHearts}
  if(S.running&&S.spawns.length===0&&S.enemies.length===0&&!S.over)waveCleared();
  if(S.auto&&G.idle()&&S.wave>=1&&!S.boonPending&&!S.over){S.autoT+=dt;if(S.autoT>=5)G.startWave()}
 }
 function waveCleared(){
  S.running=false;S.cleared=S.wave;const b=S.clearBonus+S.mods.stipend*1;S.gold+=b;S.clearBonus=0;
  text(tileC(7),MAPY+TILE*5,'Wave cleared  +'+b,'#ffe08a',26);Snd.sfx('clear');Snd.setMode('menu');
  if(S.sandbox){S.gold=99999;return}
  if(S.wave>Save.data.stats.bestWave)Save.data.stats.bestWave=S.wave;
  const mp=Save.map(S.mapId);if(S.wave>mp.best)mp.best=S.wave;
  if(S.wave===MAX_WAVE&&!S.won){S.won=true;S.boonPending=false;G.saveRun();H('victory');return}
  if(S.wave%5===0){S.boonPending=true}
  G.saveRun();Save.save();H('wave-clear');H('refresh');
 }
 G.pickBoon=function(id){
  const b=BOONS.find(x=>x.id===id);S.boons[id]=(S.boons[id]||0)+1;if(b.now)b.now(S);S.boonPending=false;mods();Snd.sfx('boon');
  S.flash=.2;G.saveRun();H('refresh');
 };
 G.offerBoons=function(){
  const n=rank('eye')?4:3,pool=BOONS.filter(b=>(S.boons[b.id]||0)<b.max),out=[];
  while(out.length<n&&pool.length)out.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);return out;
 };
 G.reward=function(){
  const m=G.def.mult,win=S.won?30+S.moon*15:0;
  return Math.floor((S.cleared*2.5+S.kills/50)*m*(1+.5*S.moon)+win*m);
 };
 function end(kind){S.over=kind;G.paused=true;Snd.setMode('menu');Snd.sfx(kind==='won'?'win':'lose');H('over',kind)}
 G.finish=function(kind){ // award & close run
  if(!S||S.finished)return 0;if(S.sandbox){S.finished=true;S.over=S.over||kind;return 0}S.finished=true;S.over=S.over||kind;const r=G.reward();Save.data.embers+=r;
  if(S.won){Save.data.stats.wins++;const mp=Save.map(S.mapId);mp.wins++;if(S.moon>=mp.moon&&mp.moon<5)mp.moon=S.moon+1}
  Save.data.run=null;Save.save();return r;
 };

 // ---- sandbox / test tools (never touch saved progress)
 G.dev={
  gold(){S.gold=99999;H('refresh')},
  heal(){S.hearts=S.maxHearts},
  spawn(type,n){const nl=G.info.lanes.length;for(let i=0;i<(n||1);i++)spawn(type,Math.max(1,S.wave||1),i%nl,-i*30);Snd.sfx('wave')},
  killAll(){for(const e of S.enemies.slice())kill(e)},
  jump(n){S.wave=Math.max(0,n-1);S.cleared=S.wave;S.spawns.length=0;G.dev.killAll();H('refresh');cacheBust()},
  boon(){S.boonPending=true;H('wave-clear')},
  upgradeAll(){for(const t of S.towers)while(t.lvl<3){t.lvl++;t.spent+=1}H('refresh')},
  speed(n){S.speed=n}
 };
 function cacheBust(){H('wave')}
 // ---- main update/draw
 G.update=function(dt){
  if(!S)return;G.time+=dt;
  if(G.deniedT>0)G.deniedT-=dt;
  for(let i=G.fx.length-1;i>=0;i--){const p=G.fx[i];p.life-=dt;if(p.life<=0){G.fx.splice(i,1);continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=p.grav*dt;p.vx*=.97;p.vy*=p.grav?1:.97}
  for(let i=G.rings.length-1;i>=0;i--){const r=G.rings[i];r.t-=dt;if(r.t<=0)G.rings.splice(i,1)}
  for(let i=G.bolts.length-1;i>=0;i--){G.bolts[i].life-=dt;if(G.bolts[i].life<=0)G.bolts.splice(i,1)}
  for(let i=G.texts.length-1;i>=0;i--){const t=G.texts[i];t.t-=dt;t.y-=22*dt;if(t.t<=0)G.texts.splice(i,1)}
  for(let i=G.flies.length-1;i>=0;i--){G.flies[i].t+=dt;if(G.flies[i].t>.7)G.flies.splice(i,1)}
  for(let i=G.lights.length-1;i>=0;i--){G.lights[i].t-=dt;if(G.lights[i].t<=0)G.lights.splice(i,1)}
  if(S.shake>0)S.shake=Math.max(0,S.shake-dt*30);if(S.flash>0)S.flash-=dt;
  if(G.paused||S.over)return;
  const n=S.speed;for(let i=0;i<n;i++)update(dt);
 };

 function drawLight(g,k){
  const lw=Math.ceil(SW*k*.5),lh=Math.ceil(SH*k*.5);
  if(!G.lightCv||G.lightCv.width!==lw){G.lightCv=document.createElement('canvas');G.lightCv.width=lw;G.lightCv.height=lh;G.lctx=G.lightCv.getContext('2d')}
  const l=G.lctx,spr=Art.lightSprite(),th=G.def.theme;
  l.setTransform(1,0,0,1,0,0);l.globalCompositeOperation='source-over';l.globalAlpha=1;
  l.fillStyle=`hsl(${th.h} 55% 5%)`;l.fillRect(0,0,lw,lh);
  l.setTransform(lw/SW,0,0,lh/SH,0,0);l.globalCompositeOperation='destination-out';
  const P=(x,y,r,a)=>{l.globalAlpha=a;l.drawImage(spr,x-r,y-r,r*2,r*2)};
  const c=G.def.core;P(tileC(c[0]),tileR(c[1]),340,1);
  for(const t of S.towers)P(t.x,t.y-8,(t.type==='beacon'?175:140+t.lvl*18)*(1+(t.flash>0?.3:0)),.95);
  for(const L of G.info.lanes){const p=L.pts[0];P(clamp(p.x,0,SW),p.y,120,.55)}
  for(const p of G.proj)P(p.x,p.y,75,.9);
  for(const e of S.enemies)P(e.x,e.y,e.type==='titan'?130:54,.5);
  for(const f of G.lights)P(f.x,f.y,f.r,clamp(f.t/f.max,0,1)*.9);
  for(const b of G.bolts){const q=b.pts[b.pts.length-1];P(q.x,q.y,95,b.life/b.max*.9)}
  l.globalAlpha=1;g.globalAlpha=.55;g.drawImage(G.lightCv,0,0,SW,SH);g.globalAlpha=1;
 }
 function drawAtmos(g,time){
  g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.05;Art.fogDraw(g,time*9,MAPY+40,640,300,1024);g.globalAlpha=.04;Art.fogDraw(g,-time*6,MAPY+280,560,300,1024);g.restore();
  for(const f of G.bugs){const x=(f.x+Math.sin(time*f.sp+f.ph)*46+1024*2)%1024,y=MAPY+((f.y-MAPY+Math.cos(time*f.sp*.8+f.ph)*30+640*2)%640);
   Art.glow(g,'#ffe27a',x,y,9,.35+.35*Math.sin(time*2.4+f.ph))}
 }
 G.draw=function(g,k,time){
  if(!S)return;
  if(!G.bg||G.bgK!==k){G.bg=Art.renderMap(G.def,k);G.bgK=k}
  g.save();g.setTransform(k,0,0,k,0,0);
  if(S.shake>0){g.translate((Math.random()-.5)*S.shake,(Math.random()-.5)*S.shake)}
  g.drawImage(G.bg,0,0,SW,SH);
  const info=G.info,c=G.def.core;
  // portals
  for(const L of info.lanes){const p=L.pts[0];Art.drawPortal(g,clamp(p.x,22,SW),p.y,time)}
  drawLight(g,k);
  // buildable markers
  if(G.armed||G.selTile){
   const a=.25+.15*Math.sin(time*4);g.fillStyle='#ffe9a0';
   for(let r=0;r<ROWS;r++)for(let cc=0;cc<COLS;cc++)if(G.canBuild(cc,r)){g.globalAlpha=a;g.beginPath();g.arc(tileC(cc),tileR(r),4,0,6.3);g.fill()}
   g.globalAlpha=1;
  }
  if(G.hover&&!G.paused){const h=G.hover,ok=G.canBuild(h.c,h.r);g.fillStyle=G.armed?(ok?'rgba(255,230,150,.22)':'rgba(255,70,70,.22)'):'rgba(255,255,255,.07)';g.fillRect(MAPX+h.c*TILE,MAPY+h.r*TILE,TILE,TILE);
   g.strokeStyle=G.armed?(ok?'rgba(255,230,150,.8)':'rgba(255,90,90,.8)'):'rgba(255,255,255,.18)';g.lineWidth=2;g.strokeRect(MAPX+h.c*TILE+1,MAPY+h.r*TILE+1,TILE-2,TILE-2)}
  if(G.selTile){const t=G.selTile;g.strokeStyle='#ffe08a';g.lineWidth=3;g.setLineDash([8,6]);g.lineDashOffset=-time*20;g.strokeRect(MAPX+t.c*TILE+3,MAPY+t.r*TILE+3,TILE-6,TILE-6);g.setLineDash([])}
  // range
  const showR=(x,y,R,col)=>{g.fillStyle=col+'1c';g.strokeStyle=col+'aa';g.lineWidth=2;g.beginPath();g.arc(x,y,R,0,6.3);g.fill();g.stroke()};
  if(G.sel)showR(G.sel.x,G.sel.y,G.stats(G.sel).range,TOWERS[G.sel.type].color);
  if(G.armed&&G.hover){const fake={type:G.armed,lvl:0};showR(tileC(G.hover.c),tileR(G.hover.r),G.stats(fake).range,TOWERS[G.armed].color)}
  Art.drawCore(g,tileC(c[0]),tileR(c[1])-6,time,S.hearts/S.maxHearts);
  // sorted entities
  const ents=[];for(const t of S.towers)ents.push(t);for(const e of S.enemies)ents.push(e);ents.sort((a,b)=>a.y-b.y);
  for(const o of ents){
   if(o.type&&o.c!==undefined){const pop=o.pop>0?o.pop:0,sc=pop>0?1+Math.sin(pop*9)*.25*(pop/.35):1;
    if(G.sel===o){g.strokeStyle='#fff';g.globalAlpha=.7;g.lineWidth=2;g.beginPath();g.ellipse(o.x,o.y+14,32,14,0,0,6.3);g.stroke();g.globalAlpha=1}
    Art.drawTower(g,o.type,o.x,o.y,o.lvl,time,{flash:o.flash>0?o.flash/.15:0,scale:sc})}
   else{Art.drawEnemy(g,o.type,o.x,o.y,time,{id:o.id,flash:o.flash,slow:o.slow>0?1:0,stun:o.stun});
    if(o.hp<o.maxhp){const w=o.r*2+6,x=o.x-w/2,y=o.y-o.r*(o.type==='warden'?2.6:1.5)-8;g.fillStyle='rgba(0,0,0,.6)';g.fillRect(x-1,y-1,w+2,6);g.fillStyle=o.hp/o.maxhp>.4?'#7aff8a':'#ff6a5a';g.fillRect(x,y,w*Math.max(0,o.hp/o.maxhp),4)}}
  }
  // projectiles
  for(const p of G.proj){
   if(p.k==='mortar'){g.fillStyle='rgba(0,0,0,.3)';g.beginPath();g.ellipse(p.x,lerp(p.sy,p.ty,p.t),8,4,0,0,6.3);g.fill();Art.glow(g,p.col,p.x,p.y,16,.9);g.fillStyle=p.col;g.beginPath();g.arc(p.x,p.y,5,0,6.3);g.fill()}
   else{Art.glow(g,p.col,p.x,p.y,16,.9);g.fillStyle='#fff';g.beginPath();g.arc(p.x,p.y,3,0,6.3);g.fill()}
  }
  drawAtmos(g,time);
  // particles
  for(const p of G.fx){const a=p.life/p.max;g.globalAlpha=Math.min(1,a*1.5);g.fillStyle=p.color;const s=p.size*(.4+.6*a);g.fillRect(p.x-s,p.y-s,s*2,s*2)}
  g.globalAlpha=1;
  for(const r of G.rings){const f=1-r.t/r.life;g.globalAlpha=1-f;g.strokeStyle=r.color;g.lineWidth=r.w*(1-f*.5);g.beginPath();g.arc(r.x,r.y,r.max*(1-Math.pow(1-f,3)),0,6.3);g.stroke()}
  g.globalAlpha=1;
  for(const b of G.bolts){const a=b.life/b.max;g.globalAlpha=a;g.lineCap='round';g.lineJoin='round';g.strokeStyle=b.col;g.lineWidth=b.w*2.2;g.globalCompositeOperation='lighter';g.globalAlpha=a*.4;g.beginPath();b.pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.stroke();g.globalCompositeOperation='source-over';g.globalAlpha=a;g.strokeStyle='#fff';g.lineWidth=b.w*.6;g.beginPath();b.pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.stroke()}
  g.globalAlpha=1;
  // coin flies to gold HUD
  for(const f of G.flies){const t=f.t/.7,e=t*t;g.fillStyle='#ffd24a';g.globalAlpha=1-t*.4;g.beginPath();g.arc(lerp(f.x,60,e),lerp(f.y,40,e),4,0,6.3);g.fill()}
  g.globalAlpha=1;
  g.textAlign='center';g.textBaseline='middle';
  for(const t of G.texts){g.globalAlpha=clamp(t.t/t.max*2,0,1);g.font=`bold ${t.size}px system-ui,sans-serif`;g.lineWidth=3;g.strokeStyle='rgba(0,0,0,.7)';g.strokeText(t.str,t.x,t.y);g.fillStyle=t.color;g.fillText(t.str,t.x,t.y)}
  g.globalAlpha=1;
  if(S.bossHp>0){const w=420,x=(MAPX+1024)/2-w/2,y=MAPY+8;g.fillStyle='rgba(0,0,0,.6)';g.fillRect(x-3,y-3,w+6,18);g.fillStyle='#ff3b6b';g.fillRect(x,y,w*S.bossHp,12);g.fillStyle='#fff';g.font='bold 11px system-ui';g.fillText('GLOOM TITAN',x+w/2,y+6)}
  if(S.flash>0){g.fillStyle=`rgba(255,240,200,${clamp(S.flash,0,.7)*.6})`;g.fillRect(0,0,SW,SH)}
  g.restore();
 };
 return G;
})();
