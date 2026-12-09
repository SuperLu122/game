'use strict';
const Art=(function(){
 const glowCache={};
 function glowSprite(color){
  if(glowCache[color])return glowCache[color];
  const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  const gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,color);gr.addColorStop(.35,color+'66');gr.addColorStop(1,color+'00');
  g.fillStyle=gr;g.fillRect(0,0,64,64);return glowCache[color]=c;
 }
 // colors must be #rrggbb
 function glow(g,color,x,y,r,a){g.globalAlpha=a;g.globalCompositeOperation='lighter';g.drawImage(glowSprite(color),x-r,y-r,r*2,r*2);g.globalCompositeOperation='source-over';g.globalAlpha=1}
 function laneInfo(def){
  if(def._lanes)return def._lanes;
  const path=new Set(),lanes=[];
  for(const L of def.lanes){
   const pts=L.map(p=>({x:(p[0]+.5)*TILE+MAPX,y:(p[1]+.5)*TILE+MAPY}));const cum=[0];
   for(let i=1;i<pts.length;i++){cum.push(cum[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y));
    const a=L[i-1],b=L[i],dx=Math.sign(b[0]-a[0]),dy=Math.sign(b[1]-a[1]);let x=a[0],y=a[1];
    for(;;){path.add(x+','+y);if(x===b[0]&&y===b[1])break;x+=dx;y+=dy}}
   lanes.push({pts,cum,len:cum[cum.length-1]});
  }
  const rng=mulberry32(def.seed*31),blocked=new Set(),cx=def.core[0],cy=def.core[1];
  let tries=0;while(blocked.size<12&&tries++<400){const c=Math.floor(rng()*COLS),r=Math.floor(rng()*ROWS),k=c+','+r;
   if(path.has(k)||blocked.has(k)||(Math.abs(c-cx)<2&&Math.abs(r-cy)<2))continue;blocked.add(k)}
  return def._lanes={lanes,path,blocked};
 }
 function posAt(L,d){
  const p=L.pts,c=L.cum;let i=1;while(i<p.length-1&&c[i]<d)i++;
  const seg=c[i]-c[i-1]||1,t=clamp((d-c[i-1])/seg,0,1);
  return{x:lerp(p[i-1].x,p[i].x,t),y:lerp(p[i-1].y,p[i].y,t),a:Math.atan2(p[i].y-p[i-1].y,p[i].x-p[i-1].x)};
 }
 function renderMap(def,k){
  const info=laneInfo(def),th=def.theme,c=document.createElement('canvas');c.width=Math.round(SW*k);c.height=Math.round(SH*k);
  const g=c.getContext('2d');g.scale(k,k);const rng=mulberry32(def.seed);
  const bgG=g.createLinearGradient(0,0,0,SH);bgG.addColorStop(0,`hsl(${th.h} 40% 8%)`);bgG.addColorStop(1,`hsl(${th.h} 35% 5%)`);g.fillStyle=bgG;g.fillRect(0,0,SW,SH);
  for(let r=0;r<ROWS;r++)for(let cc=0;cc<COLS;cc++){
   const x=MAPX+cc*TILE,y=MAPY+r*TILE,isP=info.path.has(cc+','+r);
   if(!isP){
    g.fillStyle=`hsl(${th.h+rng()*14} 32% ${13+rng()*4}%)`;g.fillRect(x,y,TILE,TILE);
    g.fillStyle='rgba(255,255,255,.035)';g.fillRect(x,y,TILE,1);g.fillRect(x,y,1,TILE);
    g.strokeStyle=`hsl(${th.h+20} 40% ${26+rng()*8}%)`;g.lineWidth=1.5;g.lineCap='round';
    for(let i=0;i<5;i++){const tx=x+6+rng()*52,ty=y+10+rng()*48;g.beginPath();g.moveTo(tx,ty);g.lineTo(tx-2,ty-6);g.moveTo(tx,ty);g.lineTo(tx+2,ty-5);g.stroke()}
   }else{
    g.fillStyle=`hsl(${th.ph} 24% ${22+rng()*4}%)`;g.fillRect(x,y,TILE,TILE);
    g.fillStyle=`hsl(${th.ph} 22% ${30+rng()*6}%)`;for(let i=0;i<6;i++){g.beginPath();g.ellipse(x+rng()*TILE,y+rng()*TILE,2+rng()*3,1.5+rng()*2,0,0,6.3);g.fill()}
   }
  }
  // path rim shading
  for(const k2 of info.path){const [pc,pr]=k2.split(',').map(Number),x=MAPX+pc*TILE,y=MAPY+pr*TILE;
   g.fillStyle='rgba(0,0,0,.35)';
   if(!info.path.has(pc+','+(pr-1)))g.fillRect(x,y,TILE,5);if(!info.path.has(pc+','+(pr+1)))g.fillRect(x,y+TILE-5,TILE,5);
   if(!info.path.has((pc-1)+','+pr)&&pc>0)g.fillRect(x,y,5,TILE);if(!info.path.has((pc+1)+','+pr)&&pc<COLS-1)g.fillRect(x+TILE-5,y,5,TILE);}
  // decor
  let i=0;for(const b of info.blocked){const [bc,br]=b.split(',').map(Number),x=MAPX+bc*TILE+TILE/2,y=MAPY+br*TILE+TILE/2,t=(i++)%3;
   g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.ellipse(x,y+16,22,8,0,0,6.3);g.fill();
   if(t===0){g.fillStyle='#454a63';g.beginPath();g.moveTo(x-20,y+14);g.lineTo(x-12,y-12);g.lineTo(x+6,y-16);g.lineTo(x+20,y+14);g.closePath();g.fill();g.fillStyle='#5d6380';g.beginPath();g.moveTo(x-12,y-12);g.lineTo(x+6,y-16);g.lineTo(x+2,y);g.lineTo(x-10,y+4);g.fill()}
   else if(t===1){glow(g,'#7fffd4',x,y,36,.35);g.fillStyle='#5be0b4';for(const [dx,h] of [[-10,22],[0,32],[10,18]]){g.beginPath();g.moveTo(x+dx-6,y+14);g.lineTo(x+dx,y+14-h);g.lineTo(x+dx+6,y+14);g.fill()}}
   else{g.fillStyle='#e9e1d0';g.fillRect(x-4,y,8,16);g.fillStyle='#d6577a';g.beginPath();g.ellipse(x,y,20,13,0,Math.PI,0);g.fill();g.fillStyle='#fff';[[-9,-5],[4,-8],[10,-2]].forEach(p=>{g.beginPath();g.arc(x+p[0],y+p[1],2.5,0,6.3);g.fill()})}
  }
  const v=g.createRadialGradient(SW/2,SH/2,260,SW/2,SH/2,820);v.addColorStop(0,'rgba(0,0,10,0)');v.addColorStop(1,'rgba(0,0,12,.6)');g.fillStyle=v;g.fillRect(0,0,SW,SH);
  return c;
 }
 function ell(g,x,y,rx,ry){g.beginPath();g.ellipse(x,y,rx,ry,0,0,6.3)}
 function drawTower(g,type,x,y,lvl,time,o){
  o=o||{};const s=(o.scale||1)*(1+lvl*.05),flash=o.flash||0,T=TOWERS[type],col=T.color;
  g.save();g.translate(x,y);g.scale(s,s);
  g.fillStyle='rgba(0,0,0,.4)';ell(g,0,20,26,9);g.fill();
  g.fillStyle='#2c2f4d';ell(g,0,14,24,11);g.fill();g.fillStyle='#4a4f7a';ell(g,0,11,22,9);g.fill();g.fillStyle='#5f659a';ell(g,0,9,16,6);g.fill();
  const pulse=.5+.5*Math.sin(time*3+x);
  glow(g,col,0,-8,46+lvl*7+flash*30,.35+.15*pulse+flash*.4);
  g.translate(0,-2);
  if(type==='ember'){
   g.fillStyle='#2b2438';g.beginPath();g.moveTo(-13,-2);g.lineTo(-9,-26);g.lineTo(9,-26);g.lineTo(13,-2);g.closePath();g.fill();
   g.fillStyle='#ffd27a';g.beginPath();g.moveTo(-9,-4);g.lineTo(-6,-23);g.lineTo(6,-23);g.lineTo(9,-4);g.closePath();g.fill();
   const f=Math.sin(time*11+x)*2;g.fillStyle='#ff7a1f';g.beginPath();g.moveTo(-6,-4);g.quadraticCurveTo(-8+f,-14,0,-24-f);g.quadraticCurveTo(8-f,-14,6,-4);g.fill();
   g.fillStyle='#fff3b0';g.beginPath();g.ellipse(0,-10,3,6,0,0,6.3);g.fill();
   g.fillStyle='#2b2438';g.beginPath();g.moveTo(-12,-26);g.lineTo(0,-36);g.lineTo(12,-26);g.fill();g.fillRect(-2,-40,4,5);
  }else if(type==='frost'){
   g.fillStyle='#9fe8ff';g.beginPath();g.moveTo(-14,-2);g.quadraticCurveTo(-12,-26,0,-30);g.quadraticCurveTo(12,-26,14,-2);g.closePath();g.fill();
   g.fillStyle='rgba(255,255,255,.55)';g.beginPath();g.moveTo(-8,-6);g.quadraticCurveTo(-7,-22,-2,-26);g.lineTo(-2,-6);g.fill();
   g.fillStyle='#4aa6d6';g.beginPath();g.arc(0,-1+Math.sin(time*6)*1.5,3.5,0,6.3);g.fill();
   g.fillStyle='#d8f6ff';g.beginPath();g.moveTo(0,-46);g.lineTo(6,-37);g.lineTo(0,-31);g.lineTo(-6,-37);g.fill();
  }else if(type==='prism'){
   const a=time*1.2;g.strokeStyle='rgba(230,168,255,.7)';g.lineWidth=2;
   for(let i=0;i<2;i++){g.beginPath();g.ellipse(0,-20,18,5,a+i*1.57,0,6.3);g.stroke()}
   const gr=g.createLinearGradient(-10,-40,10,0);gr.addColorStop(0,'#f6dcff');gr.addColorStop(1,'#8a4fd0');g.fillStyle=gr;
   g.beginPath();g.moveTo(0,-44);g.lineTo(11,-18);g.lineTo(0,2);g.lineTo(-11,-18);g.closePath();g.fill();
   g.fillStyle='rgba(255,255,255,.5)';g.beginPath();g.moveTo(0,-44);g.lineTo(-11,-18);g.lineTo(0,-16);g.fill();
  }else if(type==='bloom'){
   g.fillStyle='#6a4630';g.beginPath();g.moveTo(-13,-14);g.lineTo(13,-14);g.lineTo(9,0);g.lineTo(-9,0);g.fill();
   g.fillStyle='#e9e1d0';g.fillRect(-4,-26,8,12);
   const b=1+.06*Math.sin(time*4+x);g.fillStyle='#58d46a';g.beginPath();g.ellipse(0,-26,20*b,13*b,0,Math.PI,0);g.fill();
   g.fillStyle='#d6ffd0';[[-9,-32],[4,-36],[10,-30]].forEach(p=>{g.beginPath();g.arc(p[0],p[1],2.6,0,6.3);g.fill()});
  }else if(type==='spark'){
   g.fillStyle='#4a4f66';g.fillRect(-12,-6,24,8);g.fillRect(-12,-34,4,30);g.fillRect(8,-34,4,30);
   g.fillStyle='#fff27a';g.beginPath();g.arc(-10,-36,3.5,0,6.3);g.arc(10,-36,3.5,0,6.3);g.fill();
   g.strokeStyle='#fffbc0';g.lineWidth=2;g.beginPath();g.moveTo(-10,-36);
   for(let i=1;i<5;i++)g.lineTo(-10+i*5,-36+Math.sin(time*40+i*3)*5);g.lineTo(10,-36);g.stroke();
   g.fillStyle='#fff9b0';g.beginPath();g.arc(0,-20+Math.sin(time*5)*2,6,0,6.3);g.fill();
  }else if(type==='beacon'){
   g.fillStyle='#6a6f9a';g.fillRect(-9,-30,18,32);g.fillStyle='#868cc0';g.fillRect(-9,-30,6,32);
   g.fillStyle='#ff7a9c';g.beginPath();g.moveTo(0,-48);g.lineTo(8,-36);g.lineTo(0,-30);g.lineTo(-8,-36);g.fill();
   g.strokeStyle=col;g.globalAlpha=1-(time*.8%1);g.lineWidth=2;g.beginPath();g.arc(0,-34,8+(time*.8%1)*26,0,6.3);g.stroke();g.globalAlpha=1;
   g.fillStyle='rgba(255,255,255,.7)';g.fillRect(-2,-22,4,10);
  }
  g.translate(0,2);
  for(let i=0;i<=lvl;i++){g.fillStyle='#ffd870';g.beginPath();g.arc((i-lvl/2)*9,26,2.6,0,6.3);g.fill()}
  g.restore();
 }
 function drawEnemy(g,type,x,y,time,o){
  const E=ENEMIES[type],r=E.r,col=E.color,bob=Math.sin(time*7+(o.id||0))*2;
  g.save();g.translate(x,y);
  if(o.alpha!=null)g.globalAlpha=o.alpha;
  g.fillStyle='rgba(0,0,0,.35)';ell(g,0,r*.8,r*.9,r*.35);g.fill();
  g.translate(0,bob-r*.2);
  glow(g,col,0,0,r*2.6,.4);
  const body=type==='ghost'?'rgba(205,232,255,.85)':type==='splitter'?'#1d3a3a':type==='warden'?'#3a2a55':type==='titan'?'#1a1030':type==='brute'?'#2f2438':type==='skitter'?'#3a1f3f':'#2b2150';
  g.fillStyle=body;g.strokeStyle=col;g.lineWidth=type==='titan'?3:2;
  if(type==='skitter'){
   g.beginPath();g.ellipse(0,0,r*1.1,r*.8,0,0,6.3);g.fill();g.stroke();
   g.lineWidth=1.5;for(let i=-1;i<=1;i+=2)for(let j=0;j<3;j++){const a=Math.sin(time*18+j)*3;g.beginPath();g.moveTo(j*5-5,5);g.lineTo(j*5-5+i*6,9+a);g.stroke()}
  }else if(type==='ghost'){
   g.beginPath();g.moveTo(-r,r);for(let i=0;i<=4;i++)g.lineTo(-r+i*r/2,r-(i%2?0:5)+Math.sin(time*6+i)*2);g.lineTo(r,-r*.3);g.arc(0,-r*.3,r,0,Math.PI,true);g.closePath();g.fill();
  }else if(type==='splitter'){
   g.beginPath();g.arc(-r*.45,0,r*.7,0,6.3);g.arc(r*.45,0,r*.7,0,6.3);g.fill();g.stroke();
  }else if(type==='warden'){
   g.beginPath();g.moveTo(-r,r);g.quadraticCurveTo(-r,-r*1.3,0,-r*1.3);g.quadraticCurveTo(r,-r*1.3,r,r);g.closePath();g.fill();g.stroke();
   glow(g,'#e8c84a',0,-r*1.6+Math.sin(time*4)*2,12,.9);g.fillStyle='#fff3b0';g.beginPath();g.arc(0,-r*1.6+Math.sin(time*4)*2,3,0,6.3);g.fill();g.fillStyle=body;
  }else{
   g.beginPath();g.arc(0,0,r,0,6.3);g.fill();g.stroke();
   if(type==='brute'||type==='titan'){g.fillStyle=col;for(const sx of[-1,1]){g.beginPath();g.moveTo(sx*r*.5,-r*.7);g.lineTo(sx*r*.9,-r*1.4);g.lineTo(sx*r*.9,-r*.5);g.fill()}}
   if(type==='titan'){g.fillStyle='#ff3b6b';for(let i=-2;i<=2;i++){g.beginPath();g.moveTo(i*8-4,-r+2);g.lineTo(i*8,-r-9-(i%2?0:5));g.lineTo(i*8+4,-r+2);g.fill()}
    glow(g,'#ff3b6b',0,2,30,.5+.3*Math.sin(time*5))}
  }
  const ey=type==='ghost'?-r*.3:-r*.1,ex=r*.38;g.fillStyle=type==='ghost'?'#2a2a5a':'#fff';
  for(const sx of[-1,1]){g.beginPath();g.ellipse(sx*ex,ey,r*.2,r*.28,0,0,6.3);g.fill()}
  g.fillStyle=type==='ghost'?'#fff':'#12081f';for(const sx of[-1,1]){g.beginPath();g.arc(sx*ex+1,ey+1,r*.09,0,6.3);g.fill()}
  if(o.flash>0){g.globalAlpha=Math.min(1,o.flash*8)*.8;g.fillStyle='#fff';g.beginPath();g.arc(0,0,r+1,0,6.3);g.fill();g.globalAlpha=1}
  if(o.slow>0){g.strokeStyle='#9fe8ff';g.lineWidth=2;g.globalAlpha=.8;g.beginPath();g.arc(0,0,r+4,0,6.3);g.stroke();g.globalAlpha=1}
  if(o.stun>0){g.fillStyle='#fff27a';for(let i=0;i<3;i++){const a=time*6+i*2.1;g.beginPath();g.arc(Math.cos(a)*r,-r-6+Math.sin(a)*3,2.5,0,6.3);g.fill()}}
  g.restore();
 }
 function drawCore(g,x,y,time,frac){
  g.save();g.translate(x,y);
  glow(g,'#ffcf6b',0,-6,150,.55+.15*Math.sin(time*3));
  g.fillStyle='rgba(0,0,0,.4)';ell(g,0,22,34,12);g.fill();
  g.fillStyle='#4a3a5a';ell(g,0,14,32,14);g.fill();g.fillStyle='#6d5a80';ell(g,0,11,28,11);g.fill();
  g.fillStyle='#2b2438';g.beginPath();g.moveTo(-18,6);g.lineTo(-13,-30);g.lineTo(13,-30);g.lineTo(18,6);g.closePath();g.fill();
  g.fillStyle='#ffe29a';g.beginPath();g.moveTo(-13,2);g.lineTo(-9,-27);g.lineTo(9,-27);g.lineTo(13,2);g.closePath();g.fill();
  const f=Math.sin(time*9)*2.5;g.fillStyle='#ff9a2e';g.beginPath();g.moveTo(-9,2);g.quadraticCurveTo(-12+f,-12,0,-30-f);g.quadraticCurveTo(12-f,-12,9,2);g.fill();
  g.fillStyle='#fff7c8';g.beginPath();g.ellipse(0,-9,4.5,10,0,0,6.3);g.fill();
  g.fillStyle='#2b2438';g.beginPath();g.moveTo(-17,-30);g.lineTo(0,-46);g.lineTo(17,-30);g.fill();
  g.restore();
 }
 function drawPortal(g,x,y,time){
  g.save();g.translate(x,y);glow(g,'#8a3bff',0,0,70,.5);
  for(let i=0;i<3;i++){g.strokeStyle=`rgba(${160+i*30},90,255,${.7-i*.18})`;g.lineWidth=3;g.beginPath();g.ellipse(0,0,18+i*7,26+i*6,time*(i%2?-1.5:1.5)+i,0,Math.PI*1.4);g.stroke()}
  g.fillStyle='#07030f';g.beginPath();g.ellipse(0,0,14,22,0,0,6.3);g.fill();g.restore();
 }
 const iconCache={};
 function icon(kind,id,size){
  const key=kind+id+size;if(iconCache[key])return iconCache[key];
  const dpr=2,c=document.createElement('canvas');c.width=c.height=size*dpr;const g=c.getContext('2d');g.scale(dpr,dpr);
  if(kind==='tower')drawTower(g,id,size/2,size*.68,0,0,{scale:size/72});else drawEnemy(g,id,size/2,size*.55,0,{id:0});
  c.style.width=c.style.height=size+'px';return iconCache[key]=c;
 }
 function title(g,time,w,h){
  const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#0b0f2e');gr.addColorStop(.6,'#23194d');gr.addColorStop(1,'#43284f');g.fillStyle=gr;g.fillRect(0,0,w,h);
  const rng=mulberry32(5);for(let i=0;i<90;i++){const sx=rng()*w,sy=rng()*h*.65,tw=.5+.5*Math.sin(time*2+i);g.fillStyle=`rgba(255,244,214,${.25+.55*tw})`;g.fillRect(sx,sy,1.6,1.6)}
  glow(g,'#ffe9b0',w*.8,h*.22,140,.5);g.fillStyle='#fff4d0';g.beginPath();g.arc(w*.8,h*.22,34,0,6.3);g.fill();g.fillStyle='#0f1030';g.beginPath();g.arc(w*.8+12,h*.22-6,30,0,6.3);g.fill();
  for(const [c,y0,a] of [['#171a42',.72,.05],['#0f1233',.8,.07],['#0a0c25',.9,.09]]){g.fillStyle=c;g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=20)g.lineTo(x,h*y0+Math.sin(x*a+y0*9)*28);g.lineTo(w,h);g.fill()}
  drawCore(g,w*.1,h*.8,time,1);drawCore(g,w*.9,h*.8,time+1,1);
  const rf=mulberry32(9);for(let i=0;i<22;i++){const fx=(rf()*w+Math.sin(time*.4+i)*30)%w,fy=h*.35+rf()*h*.55+Math.sin(time*.7+i*2)*18;glow(g,'#ffe27a',fx,fy,10,.5+.4*Math.sin(time*3+i))}
 }
 return{glow,laneInfo,posAt,renderMap,drawTower,drawEnemy,drawCore,drawPortal,icon,title,glowSprite};
})();
