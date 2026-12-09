'use strict';
const UI=(function(){
 const U={hoverCard:null,modal:null,returnTo:null,lastTut:0};
 const ICON={
  heart:'<svg viewBox="0 0 24 24"><path d="M12 21C5 15 2 11.5 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 3.500-3 7-10 13z" fill="#ff5a78" stroke="#ffd0d8" stroke-width="1.5"/></svg>',
  coin:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffc94a" stroke="#fff0b0" stroke-width="1.5"/><circle cx="12" cy="12" r="6" fill="none" stroke="#b9791a" stroke-width="2"/></svg>',
  pause:'<svg viewBox="0 0 24 24" width="26" height="26"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#fff"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#fff"/></svg>',
  bolt:'<svg viewBox="0 0 24 24" width="24" height="24"><path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="#fff4b0" stroke="#b9791a" stroke-width="1"/></svg>',
  play:'<svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 3l15 9-15 9z" fill="currentColor"/></svg>'
 };
 const imgCache={};
 function iconURL(kind,id,size){const k=kind+id+size;return imgCache[k]||(imgCache[k]=Art.icon(kind,id,size).toDataURL())}
 const screens={};
 let hudRefs={},cache={};
 function S(){return Game.S}
 const sfxHover=e=>{if(e.target.closest('.btn,.card,.mapc,.boon,.pip'))Snd.sfx('hover')};
 function btn(label,cls,fn,id){const b=el('button','btn '+(cls||''),label);if(id)b.id=id;b.onclick=e=>{Snd.init();fn(e)};return b}
 U.toast=function(msg){const t=el('div','toast',msg);$('#toasts').appendChild(t);setTimeout(()=>t.remove(),2900)};
 function screen(id,dim){const d=el('div','screen'+(dim?' dim':''));d.id=id;$('#screens').appendChild(d);screens[id]=d;return d}
 U.open=function(id){for(const k in screens)screens[k].classList.remove('open');if(id){screens[id].classList.add('open')}U.modal=id};
 U.close=()=>U.open(null);
 U.applySettings=function(){
  const s=Save.data.settings;Snd.setVol(s);const st=$('#stage');st.style.setProperty('--ui',s.ui);st.style.setProperty('--uiH',clamp(s.ui,.85,1.12));
 };
 // ---------- HUD & side
 function buildHUD(){
  $('#hud').innerHTML=`<div class="pill" id="hHearts">${ICON.heart}<b>20</b></div><div class="pill" id="hGold">${ICON.coin}<b>0</b></div>
  <div id="hWave"><div class="wl">WAVE <b id="wN">1</b> / ${MAX_WAVE}</div><div id="hPrev"></div></div>`;
  const hud=$('#hud');
  const sp=btn('1x','sm sq',()=>{const s=S();s.speed=s.speed%3+1;Save.data.settings.speed=s.speed;Save.save();Snd.sfx('click');cache.sp=0},'bSpeed');
  const au=btn('Auto','sm sq',()=>{const s=S();s.auto=!s.auto;Save.data.settings.auto=s.auto;Save.save();Snd.sfx('click')},'bAuto');
  au.title='Automatically start the next wave';
  const pa=btn(ICON.pause,'sm sq',()=>U.pause(),'bPause');pa.title='Pause (Esc)';
  hud.append(sp,au,pa);
  const side=$('#side');side.innerHTML=`<div class="sh">Lanterns</div><div id="shop"></div><div id="info"></div>`;
  const shop=$('#shop');
  TOWER_ORDER.forEach((t,i)=>{
   const c=el('button','card');c.dataset.t=t;
   c.innerHTML=`<span class="key">${i+1}</span><img class="ic" src="${iconURL('tower',t,52)}"><span class="nm">${TOWERS[t].name.split(' ')[0]}</span><span class="co"></span><span class="lk"></span>`;
   c.onclick=()=>{Snd.init();if(!Game.unlocked(t)){Snd.sfx('denied');U.toast('Unlock this in the Hearth');return}Game.arm(t)};
   c.onmouseenter=()=>{U.hoverCard=t;U.info()};c.onmouseleave=()=>{U.hoverCard=null;U.info()};
   shop.appendChild(c);
  });
  const dawn=btn('<div class="fill"></div><span>'+ICON.bolt+' Dawnburst</span>','big',()=>{if(S().dawnCd>0){Snd.sfx('denied');return}Game.dawn()},'bDawn');
  const wave=btn('<span></span>','gold big',()=>{Game.startWave()},'bWave');
  side.append(dawn,wave);
  hudRefs={hearts:$('#hHearts'),gold:$('#hGold'),wN:$('#wN'),prev:$('#hPrev')};
 }
 U.info=function(){
  const s=S(),box=$('#info');if(!s)return;let h='';
  const t=Game.sel,ty=Game.armed||U.hoverCard;
  if(t){
   const B=TOWERS[t.type],st=Game.stats(t),maxed=t.lvl>=3;
   h=`<div class="tn">${B.name}</div><div class="tl">Level ${t.lvl+1} / 4 ${maxed?'· MASTERED':''}</div>`;
   if(B.kind==='buff')h+=`<div class="row">Haste aura<b>+${Math.round(BEACON_RATE[t.lvl]*100)}%</b></div><div class="row">Range<b>${(st.range/TILE).toFixed(1)}</b></div>`;
   else h+=`<div class="row">Damage<b>${Math.round(st.dmg)}</b></div><div class="row">Range<b>${(st.range/TILE).toFixed(1)}</b></div><div class="row">Shots/sec<b>${(1/st.cd).toFixed(1)}</b></div>`+(t.buff?`<div class="row">Beacon haste<b>+${Math.round(t.buff*100)}%</b></div>`:'');
   h+=`<div class="tl">${B.mastery}</div><div class="sp"></div>`;
   h+=maxed?`<div class="tl" style="text-align:center">Fully upgraded</div>`:`<div id="upW"></div>`;
   h+=`<div class="btns" id="actW"></div>`;
   box.innerHTML=h;
   if(!maxed){const b=btn(`Upgrade <span style="color:#ffd870">${Game.upCost(t)}</span>`,'gold',()=>Game.upgrade(t),'bUp');$('#upW').appendChild(b)}
   const a=$('#actW');
   if(B.kind!=='buff')a.appendChild(btn('Aim: '+Game.modeName[t.tgt],'sm',()=>Game.cycleTarget(t)));
   const sell=btn('Sell '+Math.floor(t.spent*s.mods.refund),'sm danger',()=>{
    if(sell.dataset.c){Game.sell(t)}else{sell.dataset.c=1;sell.textContent='Confirm?';Snd.sfx('click');setTimeout(()=>{if(sell.isConnected){delete sell.dataset.c;sell.textContent='Sell '+Math.floor(t.spent*s.mods.refund)}},2200)}});
   a.appendChild(sell);
  }else if(ty){
   const B=TOWERS[ty];h=`<div class="tn">${B.name}</div><div class="tl">${B.desc}</div>`;
   if(B.kind!=='buff')h+=`<div class="row">Damage<b>${B.dmg}</b></div><div class="row">Range<b>${B.range}</b></div><div class="row">Shots/sec<b>${(1/B.cd).toFixed(1)}</b></div>`;
   h+=`<div class="tl">${B.mastery}</div><div class="sp"></div><div class="tl" style="color:#ffe08a">${Game.armed?'Click a glowing tile to build. Click again to cancel.':'Click to select, then pick a tile.'}</div>`;
   box.innerHTML=h;
  }else if(Game.selTile){
   box.innerHTML=`<div class="tn">Build here</div><div class="tl">Pick a lantern above to place it on the highlighted tile.</div>`;
  }else{
   box.innerHTML=`<div class="tn">The Lantern</div><div class="tl">Shadows crawl toward your lantern. Choose a lantern type above, then click a glowing tile beside the road.<br><br>Click a built lantern to upgrade it.<br><br>Keys: 1-6 pick, Space start wave, Esc pause.</div>`;
  }
 };
 U.refresh=function(){U.info();cache={}};
 U.tick=function(){
  const s=S();if(!s)return;const R=hudRefs;
  const g=Math.floor(s.gold);
  if(cache.g!==g){if(cache.g!=null&&g>cache.g){R.gold.classList.remove('bump');void R.gold.offsetWidth;R.gold.classList.add('bump')}cache.g=g;R.gold.lastChild.textContent=fmt(g);
   document.querySelectorAll('.card').forEach(c=>{const t=c.dataset.t;c.classList.toggle('poor',Game.unlocked(t)&&g<Game.cost(t))});
   const u=$('#bUp');if(u){const t=Game.sel;u.classList.toggle('off',!t||g<Game.upCost(t))}}
  if(cache.h!==s.hearts){if(cache.h!=null&&s.hearts<cache.h){R.hearts.classList.remove('hurt');void R.hearts.offsetWidth;R.hearts.classList.add('hurt')}cache.h=s.hearts;R.hearts.lastChild.textContent=s.hearts}
  const w=Math.min(MAX_WAVE,Math.max(1,s.wave+(s.running?0:1)));
  if(s.won&&s.wave>=MAX_WAVE){/* endless */}
  const wl=s.wave+(s.running?0:1);if(cache.w!==wl){cache.w=wl;R.wN.textContent=wl;const nx=Game.nextPreview();
   R.prev.innerHTML='<span class="nx">NEXT</span>'+Object.entries(nx.counts).map(([k,n])=>`<span class="pv"><img src="${iconURL('enemy',k,30)}">×${n}</span>`).join('')}
  const sp=s.speed+'x';if(cache.sp!==sp){cache.sp=sp;$('#bSpeed').textContent=sp}
  $('#bAuto').classList.toggle('gold',!!s.auto);
  const bw=$('#bWave span'),lab=s.boonPending?'Choose a blessing':s.auto&&Game.idle()&&s.wave>=1?'Next wave in '+Math.max(0,Math.ceil(5-s.autoT)):(s.wave===0?'Start Wave 1':(s.running?'Call Wave '+(s.wave+1):'Start Wave '+(s.wave+1)));
  if(cache.lab!==lab){cache.lab=lab;bw.innerHTML=ICON.play+' '+lab}
  const dc=s.dawnCd,dl=dc>0?Math.ceil(dc)+'s':'READY';if(cache.dl!==dl){cache.dl=dl;const b=$('#bDawn');b.classList.toggle('off',dc>0&&false);b.querySelector('span').innerHTML=ICON.bolt+' Dawnburst · '+dl}
  $('#bDawn .fill').style.width=(dc>0?dc/s.mods.dawnCd*100:0)+'%';
  const bu=$('#bUp');if(bu&&Game.sel&&cache.upc!==Game.upCost(Game.sel)){cache.upc=Game.upCost(Game.sel)}
  U.tutorial(s);
 };
 // ---------- tutorial
 const TUT=[
  s=>s.placed>0,
  s=>s.wave>=1,
  s=>s.cleared>=1,
  s=>s.upgrades>0||s.cleared>=3,
  s=>s.placedTypes.frost||s.cleared>=5,
  s=>s.dawnUsed>0||s.wave>=7
 ];
 const TUT_TXT=[
  'Click the <b>Ember Lantern</b>, then click a glowing tile beside the road to build it.',
  'Lanterns fire on their own. Press <b>Start Wave</b> when you are ready!',
  'Fallen shadows drop gold. Spend it: click a tile, then choose another lantern.',
  'Click a lantern to select it, then press <b>Upgrade</b> to make it stronger.',
  '<b>Frost Chimes</b> slow shadows so every lantern gets more shots. Try one!',
  '<b>Dawnburst</b> stuns and hurts every shadow. Save it for emergencies!'
 ];
 U.tutorial=function(s){
  const h=$('#hint'),d=Save.data;
  const active=d.tutorial<TUT.length&&s.mapId==='mossy'&&!U.modal&&!s.over;
  if(!active){h.classList.add('hidden');$('#bWave').classList.remove('pulse');return}
  let st=d.tutorial;
  if(TUT[st](s)){d.tutorial=++st;Save.save();Snd.sfx('boon')}
  if(st>=TUT.length){h.classList.add('hidden');return}
  if(st===5&&(s.wave<3||s.dawnCd>0)){h.classList.add('hidden');return}
  if(st===3&&Game.sel){/*keep*/}
  if(U.lastTut!==st){U.lastTut=st;h.innerHTML=TUT_TXT[st]+'<a>Skip tips</a>';h.querySelector('a').onclick=()=>{d.tutorial=99;Save.save();h.classList.add('hidden')};if(st===0&&!Game.armed&&!s.placed)Game.arm('ember')}
  h.classList.remove('hidden');$('#bWave').classList.toggle('pulse',st===1);
 };
 // ---------- screens
 function settingRow(label,key){
  const row=el('div','setrow'),lb=el('div','lb',label),pips=el('div','pips');
  const set=v=>{Save.data.settings[key]=clamp(Math.round(v*10)/10,0,1);Save.save();U.applySettings();draw();Snd.sfx('click')};
  const mi=btn('−','sm sq',()=>set(Save.data.settings[key]-.1)),pl=btn('+','sm sq',()=>set(Save.data.settings[key]+.1));
  const ps=[];for(let i=1;i<=10;i++){const p=el('button','pip');p.onclick=()=>{Snd.init();set(i/10)};pips.appendChild(p);ps.push(p)}
  function draw(){const v=Save.data.settings[key];ps.forEach((p,i)=>p.classList.toggle('on',i<Math.round(v*10)))}
  draw();row.append(lb,mi,pips,pl);return row;
 }
 function toggleRow(label,key,after){
  const row=el('div','setrow'),lb=el('div','lb',label),b=btn('','sm tog',()=>{Save.data.settings[key]=!Save.data.settings[key];Save.save();draw();Snd.sfx('click');after&&after()});
  function draw(){b.textContent=Save.data.settings[key]?'On':'Off';b.classList.toggle('on',!!Save.data.settings[key])}draw();row.append(lb,b);return row;
 }
 function buildSettings(){
  const sc=screen('settings',true),p=el('div','panel col');p.appendChild(el('h2','','Settings'));
  p.append(settingRow('Master','master'),settingRow('Music','music'),settingRow('Effects','sfx'));
  const ui=el('div','setrow');ui.appendChild(el('div','lb','UI size'));const lab=el('div','',Math.round(Save.data.settings.ui*100)+'%');lab.style.cssText='width:80px;text-align:center;font-weight:900;font-size:20px';
  const ch=d=>{Save.data.settings.ui=clamp(Math.round((Save.data.settings.ui+d)*100)/100,.8,1.5);lab.textContent=Math.round(Save.data.settings.ui*100)+'%';Save.save();U.applySettings();Snd.sfx('click')};
  ui.append(btn('−','sm sq',()=>ch(-.1)),lab,btn('+','sm sq',()=>ch(.1)));p.appendChild(ui);
  const fs=el('div','setrow');fs.appendChild(el('div','lb','Fullscreen'));const fb=btn('','sm tog',()=>U.fullscreen());fb.id='fsBtn';fs.appendChild(fb);p.appendChild(fs);
  p.append(toggleRow('Screen shake','shake'),toggleRow('Damage numbers','dmgnum'));
  const rs=btn('Erase all progress','sm danger',()=>{if(rs.dataset.c){Save.reset();location.reload()}else{rs.dataset.c=1;rs.textContent='Click again to erase everything';setTimeout(()=>{rs.textContent='Erase all progress';delete rs.dataset.c},3000)}});
  p.append(rs,btn('Back','gold',()=>{Snd.sfx('back');U.open(U.returnTo)}));sc.appendChild(p);
  U.updateFS();
 }
 U.fullscreen=function(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen().catch(()=>{})};
 U.updateFS=function(){const b=$('#fsBtn');if(b){b.textContent=document.fullscreenElement?'On':'Off';b.classList.toggle('on',!!document.fullscreenElement)}};
 function buildTitle(){
  const sc=screen('title');sc.appendChild(el('div','logo','GLIMMERWATCH'));sc.appendChild(el('div','tag','HOLD THE LIGHT · OUTLAST THE NIGHT'));
  const chip=el('div','chip','');chip.id='tEmb';sc.appendChild(chip);
  const col=el('div','col');col.id='tBtns';sc.appendChild(col);
 }
 U.title=function(){
  Game.paused=true;Game.S&&(Game.S.over=Game.S.over);App.mode='title';$('#hud').classList.add('hidden');$('#side').classList.add('hidden');$('#hint').classList.add('hidden');
  const col=$('#tBtns');col.innerHTML='';const d=Save.data;$('#tEmb').textContent='Embers: '+fmt(d.embers);
  if(d.run)col.appendChild(btn('Continue','gold',()=>{Snd.sfx('click');U.startGame(d.run.mapId,d.run.moon,d.run)}));
  col.appendChild(btn(d.run?'New Run':'Play',d.run?'':'gold',()=>{Snd.sfx('click');if(!d.tutorial&&!d.run&&!Save.map('mossy').best)U.startGame('mossy',0);else U.maps()}));
  col.appendChild(btn('Hearth','',()=>{Snd.sfx('click');U.hearth()}));
  col.appendChild(btn('Sandbox','',()=>{Snd.sfx('click');U.sandbox()}));
  col.appendChild(btn('Settings','',()=>{Snd.sfx('click');U.returnTo='title';U.open('settings')}));
  col.appendChild(btn('How to Play','',()=>{Snd.sfx('click');U.open('how')}));
  Snd.setMode('menu',0);U.open('title');
 };
 U.startGame=function(mapId,moon,run,sbx){
  U.close();App.mode='game';Game.start(mapId,moon,run,sbx);U.testPanel(!!sbx);U.lastTut=-1;cache={};
  $('#hud').classList.remove('hidden');$('#side').classList.remove('hidden');U.refresh();
  const s=S();document.querySelectorAll('.card').forEach(c=>{const t=c.dataset.t,ok=Game.unlocked(t);c.classList.toggle('locked',!ok);c.querySelector('.lk').textContent='';c.querySelector('.co').textContent=ok?Game.cost(t):'🔒'});
  if(s.boonPending)setTimeout(U.boons,400);
  if(!sbx&&(Save.data.run===null||!run))Game.saveRun();
 };

 U.sandbox=function(){
  const sc=screens.sandbox||screen('sandbox',true);sc.innerHTML='';const p=el('div','panel');
  p.appendChild(el('h2','','Sandbox'));p.appendChild(el('div','sub','Test everything: all lanterns unlocked, unlimited gold, jump to any wave, spawn any shadow. Nothing here touches your saved progress.'));
  const grid=el('div','maps');
  for(const m of MAPS){const c=el('button','mapc'),cv=document.createElement('canvas');cv.width=352;cv.height=220;mini(cv,m);c.appendChild(cv);
   c.appendChild(el('div','',`<div class="mn">${m.name}</div><div class="mb">${m.blurb}</div>`));c.onclick=()=>{Snd.sfx('click');U.startGame(m.id,0,null,true)};grid.appendChild(c)}
  p.appendChild(grid);const f=el('div','row2');f.style.marginTop='16px';f.appendChild(btn('Back','',()=>{Snd.sfx('back');U.title()}));p.appendChild(f);sc.appendChild(p);U.open('sandbox');
 };
 U.testPanel=function(on){
  let d=$('#tools');if(d)d.remove();if(!on)return;
  d=el('div','tools');d.id='tools';const body=el('div','tbody');let open=true;
  const head=btn('TEST TOOLS ▾','sm',()=>{open=!open;body.style.display=open?'flex':'none';head.textContent='TEST TOOLS '+(open?'▾':'▴')});
  const row=(l,fn)=>body.appendChild(btn(l,'sm',()=>{Snd.sfx('click');fn()}));
  row('+ Gold',()=>Game.dev.gold());row('Heal core',()=>Game.dev.heal());row('Upgrade all',()=>Game.dev.upgradeAll());
  row('Next wave',()=>Game.dev.jump((Game.S.wave||0)+1));row('Wave +5',()=>Game.dev.jump((Game.S.wave||0)+5));row('Wave 10 (boss)',()=>Game.dev.jump(10));row('Wave 29',()=>Game.dev.jump(29));
  row('Kill all',()=>Game.dev.killAll());row('Blessing',()=>Game.dev.boon());
  for(const t of ['wisp','brute','titan'])if(ENEMIES[t])row('Spawn '+t,()=>Game.dev.spawn(t,t==='titan'?1:5));
  for(const t of Object.keys(ENEMIES))if(!['wisp','brute','titan'].includes(t))row('Spawn '+t,()=>Game.dev.spawn(t,5));
  const sp=btn('Speed ×1','sm',()=>{const c=[1,2,3,5];const n=c[(c.indexOf(Game.S.speed||1)+1)%4];Game.dev.speed(n);sp.textContent='Speed ×'+n});body.appendChild(sp);
  row('Exit sandbox',()=>{Game.paused=true;U.title()});
  d.append(head,body);$('#stage').appendChild(d);
 };
 function buildHow(){
  const sc=screen('how',true),p=el('div','panel');p.innerHTML=`<h2>How to Play</h2><ol class="how">
  <li>Shadows march along the road toward your <b>Lantern</b>. Don't let them reach it.</li>
  <li><b>Pick a lantern</b> on the right, then <b>click a glowing tile</b> beside the road to build.</li>
  <li><b>Click a lantern</b> to upgrade, change its aim, or sell it.</li>
  <li>Press <b>Start Wave</b>. Kills earn gold. Every 5 waves you choose a <b>Blessing</b>.</li>
  <li><b>Dawnburst</b> stuns and damages every shadow. Save it for trouble.</li>
  <li>Spend <b>Embers</b> earned each run in the <b>Hearth</b> for permanent upgrades and new lanterns.</li></ol>
  <p style="text-align:center;opacity:.7">Everything works with one finger and click. Optional keys: 1-6, Space, Q, Esc.</p>`;
  p.appendChild(btn('Got it','gold',()=>{Snd.sfx('back');U.open(U.returnTo||'title')}));p.lastChild.style.cssText='display:flex;margin:10px auto 0;width:200px';sc.appendChild(p);
 }
 U.maps=function(){
  const sc=screens.maps||screen('maps',true);sc.innerHTML='';const p=el('div','panel');p.appendChild(el('h2','','Choose a Road'));
  const grid=el('div','maps');let selId=null,moon=0;
  const sel=MAPS.map((m,i)=>({m,i,open:i===0||Save.map(MAPS[i-1].id).best>=15}));
  const first=sel.filter(x=>x.open).pop();selId=first.m.id;
  const foot=el('div','row2');foot.style.marginTop='16px';
  const info=el('div','sub','');
  function draw(){
   grid.innerHTML='';
   for(const x of sel){const m=x.m,mp=Save.map(m.id),c=el('button','mapc'+(selId===m.id?' sel':'')+(x.open?'':' lock'));
    const cv=document.createElement('canvas');cv.width=352;cv.height=220;mini(cv,m);c.appendChild(cv);
    const t=el('div','',`<div class="mn">${m.name}</div><div class="mb">${m.blurb}</div><div class="ms">${x.open?`Best wave ${mp.best} · Victories ${mp.wins}`:'Reach wave 15 on '+MAPS[x.i-1].name}</div>`);c.appendChild(t);
    c.onclick=()=>{Snd.init();if(!x.open){Snd.sfx('denied');return}Snd.sfx('click');selId=m.id;moon=Math.min(moon,Save.map(m.id).moon);draw()};grid.appendChild(c)}
   const mp=Save.map(selId),maxM=Math.min(5,mp.moon);moon=Math.min(moon,maxM);
   foot.innerHTML='';
   const lab=el('div','',`<b style="font-size:20px">Moon ${moon}</b>`);lab.style.cssText='min-width:120px;text-align:center';
   foot.append(btn('Back','',()=>{Snd.sfx('back');U.title()}),btn('−','sm sq',()=>{moon=Math.max(0,moon-1);Snd.sfx('click');draw()}),lab,btn('+','sm sq',()=>{moon=Math.min(maxM,moon+1);Snd.sfx('click');draw()}),
    btn(Save.data.run?'Begin (replaces saved run)':'Begin','gold',()=>{Save.data.run=null;U.startGame(selId,moon)}));
   info.textContent=moon===0?'Moon 0: the standard night. Win a map to unlock higher moons.':`Moon ${moon}: shadows have +${moon*25}% health, +${moon*4}% speed, you start with ${moon*10} less gold. Embers ×${1+moon*.5}.`;
  }
  draw();p.append(grid,info,foot);sc.appendChild(p);U.returnTo='maps';U.open('maps');
 };
 function mini(cv,m){
  const g=cv.getContext('2d'),info=Art.laneInfo(m),k=22;g.fillStyle=`hsl(${m.theme.h} 35% 14%)`;g.fillRect(0,0,352,220);
  g.fillStyle=`hsl(${m.theme.ph} 28% 38%)`;for(const key of info.path){const [c,r]=key.split(',').map(Number);g.fillRect(c*k,r*k,k,k)}
  g.fillStyle='#ffcf6b';g.beginPath();g.arc((m.core[0]+.5)*k,(m.core[1]+.5)*k,9,0,6.3);g.fill();
  g.fillStyle='rgba(0,0,0,.35)';for(const key of info.blocked){const [c,r]=key.split(',').map(Number);g.beginPath();g.arc((c+.5)*k,(r+.5)*k,7,0,6.3);g.fill()}
 }
 U.hearth=function(){
  const sc=screens.hearth||screen('hearth',true);sc.innerHTML='';const p=el('div','panel');
  p.appendChild(el('h2','','The Hearth'));p.firstChild.style.margin='0';p.appendChild(el('div','big-n','🔥 '+fmt(Save.data.embers)+' Embers'));p.lastChild.style.fontSize='30px';
  p.appendChild(el('div','sub','Embers are earned every run, win or lose. Spend them on permanent upgrades.'));
  const grid=el('div','hgrid');
  for(const h of HEARTH){
   const c=el('div','hc');
   if(h.tower){
    const own=!!Save.rank(h.id),T=TOWERS[h.tower];c.innerHTML=`<div class="hn"><img src="${iconURL('tower',h.tower,34)}"> ${T.name}</div><div class="hd">${T.desc}</div>`;
    c.appendChild(own?el('div','hn','Unlocked ✓'):btn('Unlock · '+h.cost,'sm gold'+(Save.data.embers<h.cost?' off':''),()=>{if(Save.data.embers>=h.cost){Save.data.embers-=h.cost;Save.data.hearth[h.id]=1;Save.save();Snd.sfx('upgrade');U.hearth()}}));
   }else{
    const r=Save.rank(h.id),max=r>=h.max,cost=h.costs[r];
    c.innerHTML=`<div class="hn">${h.name}</div><div class="hd">${h.desc}</div><div class="hp">${Array.from({length:h.max},(_,i)=>`<i class="${i<r?'on':''}"></i>`).join('')}</div>`;
    c.appendChild(max?el('div','hn','Maxed ✓'):btn('Buy · '+cost,'sm gold'+(Save.data.embers<cost?' off':''),()=>{if(Save.data.embers>=cost){Save.data.embers-=cost;Save.data.hearth[h.id]=r+1;Save.save();Snd.sfx('upgrade');U.hearth()}}));
   }
   grid.appendChild(c);
  }
  p.appendChild(grid);const st=Save.data.stats;p.appendChild(el('div','sub',`Runs ${st.runs} · Victories ${st.wins} · Shadows banished ${fmt(st.kills)} · Best wave ${st.bestWave}`));p.lastChild.style.marginTop='14px';
  const bk=btn('Back','gold',()=>{Snd.sfx('back');if(App.mode==='game'&&U.returnTo==='results')U.open('results');else U.title()});bk.style.cssText='display:flex;margin:0 auto;width:200px';p.appendChild(bk);
  sc.appendChild(p);U.open('hearth');
 };
 U.pause=function(){
  if(App.mode!=='game'||!S()||S().over||U.modal==='boon'||U.modal==='victory')return;
  Game.paused=true;Snd.sfx('click');U.open('pause');
 };
 U.resume=function(){if(U.modal==='pause'){U.close();Game.paused=false;Snd.sfx('click')}};
 function buildPause(){
  const sc=screen('pause',true),p=el('div','panel col');p.appendChild(el('h2','','Paused'));
  p.append(btn('Resume','gold',()=>U.resume()),btn('Settings','',()=>{U.returnTo='pause';Snd.sfx('click');U.open('settings')}),btn('How to Play','',()=>{U.returnTo='pause';Snd.sfx('click');U.open('how')}),
   btn('Save & Quit to Title','',()=>{Game.saveRun();Save.save();Snd.sfx('click');U.title()}));
  const ab=btn('Abandon Run','danger',()=>{if(ab.dataset.c){const r=Game.finish('abandon');U.results(r)}else{ab.dataset.c=1;ab.textContent='Click again to abandon';setTimeout(()=>{ab.textContent='Abandon Run';delete ab.dataset.c},3000)}});
  p.appendChild(ab);p.appendChild(el('p','sub','Quitting mid-wave rewinds to the start of that wave.'));sc.appendChild(p);
 }
 U.results=function(embers){
  const s=S(),sc=screens.results||screen('results',true);sc.innerHTML='';const p=el('div','panel col');
  const won=s.won;p.appendChild(el('h2','',won?'Dawn Breaks!':'The Lantern Falls'));
  p.appendChild(el('div','stat',`<span>Waves cleared</span><b>${s.cleared}</b>`));p.appendChild(el('div','stat',`<span>Shadows banished</span><b>${fmt(s.kills)}</b>`));
  p.appendChild(el('div','sub','Embers earned'));p.appendChild(el('div','big-n','+'+embers));
  p.append(btn('Spend at the Hearth','gold',()=>{U.returnTo='results';Snd.sfx('click');U.hearth()}),btn('Choose a Road','',()=>{Snd.sfx('click');U.maps()}),btn('Title','',()=>{Snd.sfx('click');U.title()}));
  sc.appendChild(p);U.open('results');
 };
 U.boons=function(){
  const s=S();if(!s||!s.boonPending)return;Game.paused=true;const sc=screens.boon||screen('boon',true);sc.innerHTML='';
  const p=el('div','panel');p.appendChild(el('h2','','Choose a Blessing'));p.appendChild(el('div','sub','Wave '+s.wave+' cleared. Pick one boon for this run.'));
  const row=el('div','boons'),icons={dmg:'🔥',gold:'💰',hp:'💖',cost:'🏷️',range:'🔭',rate:'⚡',dawn:'🌅',tithe:'🪙',chill:'❄️',wide:'🌿',stipend:'📜',refund:'♻️'};
  for(const b of Game.offerBoons()){const c=el('button','boon',`<div class="bi">${icons[b.id]||'✨'}</div><div class="bn">${b.name}</div><div class="bd">${b.desc}</div><div class="bd" style="opacity:.6">${s.boons[b.id]?'Owned ×'+s.boons[b.id]:''}</div>`);
   c.onclick=()=>{Game.pickBoon(b.id);U.close();Game.paused=false};row.appendChild(c)}
  p.appendChild(row);sc.appendChild(p);U.open('boon');
 };
 U.victory=function(){
  Game.paused=true;const sc=screens.victory||screen('victory',true);sc.innerHTML='';const p=el('div','panel col');
  p.appendChild(el('h2','','Dawn Breaks!'));p.appendChild(el('p','','You held the light through all '+MAX_WAVE+' nights. The shadows retreat.'));
  p.append(btn('Claim Victory','gold',()=>{const r=Game.finish('won');U.results(r)}),btn('Keep Going (endless)','',()=>{Snd.sfx('click');U.close();Game.paused=false;S().boonPending=true;setTimeout(U.boons,200)}));
  sc.appendChild(p);U.open('victory');
 };
 U.init=function(){
  buildHUD();buildTitle();buildSettings();buildHow();buildPause();
  document.addEventListener('mouseover',sfxHover);
  Game.hooks={toast:U.toast,refresh:U.refresh,over:k=>{const r=Game.finish(k);setTimeout(()=>U.results(r),900)},victory:()=>setTimeout(U.victory,900),
   'wave-clear':()=>{if(S().boonPending)setTimeout(U.boons,900)},wave:()=>{cache.w=0}};
  U.applySettings();U.title();
 };
 return U;
})();
