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

 // ---------- soft light sprite (used to punch holes in the night overlay) + fog
 let lightSpr=null,fogCv=null;
 function lightSprite(){
  if(lightSpr)return lightSpr;const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  const gr=g.createRadialGradient(64,64,0,64,64,64);[[0,1],[.2,.85],[.4,.5],[.62,.2],[.82,.05],[1,0]].forEach(([o,a])=>gr.addColorStop(o,`rgba(255,255,255,${a})`));
  g.fillStyle=gr;g.fillRect(0,0,128,128);return lightSpr=c;
 }
 function fogDraw(g,off,y,tw,th,W){const f=fog();let x=((off%tw)+tw)%tw-tw;for(;x<W;x+=tw)g.drawImage(f,x,y,tw,th)}
 function fog(){
  if(fogCv)return fogCv;const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d'),r=mulberry32(77);
  for(let i=0;i<26;i++){const x=r()*512,y=r()*256,rad=50+r()*80,gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,'rgba(255,255,255,.5)');gr.addColorStop(1,'rgba(255,255,255,0)');
   g.fillStyle=gr;for(const ox of[-512,0,512])for(const oy of[-256,0,256]){g.save();g.translate(ox,oy);g.fillRect(x-rad,y-rad,rad*2,rad*2);g.restore()}}
  return fogCv=c;
 }
 function hsl(h,s,l,a){return a==null?`hsl(${h} ${s}% ${l}%)`:`hsla(${h},${s}%,${l}%,${a})`}
 function tuft(g,x,y,rng,col,n,h){g.strokeStyle=col;g.lineWidth=1.6;g.lineCap='round';for(let i=0;i<n;i++){const a=-1.57+(rng()-.5)*1.4,l=h*(.6+rng()*.6);g.beginPath();g.moveTo(x+(i-n/2)*1.6,y);g.quadraticCurveTo(x+Math.cos(a)*l*.5,y+Math.sin(a)*l*.6,x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}}
 function tree(g,x,y,type,th,rng){
  g.fillStyle='rgba(0,0,0,.38)';g.beginPath();g.ellipse(x+4,y+20,26,9,0,0,6.3);g.fill();
  const fh=th.h+(rng()*16-8);
  if(type===0){ // round broadleaf
   g.fillStyle='#3d2b2a';g.fillRect(x-4,y,8,22);
   const blobs=[[0,-18,23],[-15,-6,17],[15,-7,17],[0,-4,19]];
   for(const [dx,dy,r] of blobs){const gr=g.createRadialGradient(x+dx-r*.3,y+dy-r*.4,r*.1,x+dx,y+dy,r);gr.addColorStop(0,hsl(fh,48,38));gr.addColorStop(1,hsl(fh,52,17));g.fillStyle=gr;g.beginPath();g.arc(x+dx,y+dy,r,0,6.3);g.fill()}
   g.fillStyle=hsl(fh,55,46,.55);for(let i=0;i<7;i++){g.beginPath();g.arc(x-12+rng()*24,y-26+rng()*20,2+rng()*2.5,0,6.3);g.fill()}
  }else if(type===1){ // pine
   g.fillStyle='#3a2a28';g.fillRect(x-3,y+8,6,14);
   for(let i=0;i<3;i++){const w=24-i*5,yy=y+6-i*15,gr=g.createLinearGradient(x-w,yy,x+w,yy);gr.addColorStop(0,hsl(fh,45,16));gr.addColorStop(.5,hsl(fh,50,30));gr.addColorStop(1,hsl(fh,45,14));g.fillStyle=gr;g.beginPath();g.moveTo(x,yy-22);g.lineTo(x+w,yy+4);g.lineTo(x-w,yy+4);g.closePath();g.fill()}
  }else{ // glowing crystal cluster
   glow(g,'#7fffd4',x,y,46,.45);for(const [dx,h,w] of[[-11,24,7],[0,36,9],[11,20,6]]){const gr=g.createLinearGradient(x+dx,y+14-h,x+dx,y+14);gr.addColorStop(0,'#c9fff0');gr.addColorStop(1,'#2fae88');g.fillStyle=gr;g.beginPath();g.moveTo(x+dx-w,y+14);g.lineTo(x+dx-w*.3,y+14-h);g.lineTo(x+dx+w*.4,y+14-h+3);g.lineTo(x+dx+w,y+14);g.closePath();g.fill()}
  }
 }
 function renderMap(def,k){
  const info=laneInfo(def),th=def.theme,c=document.createElement('canvas');c.width=Math.round(SW*k);c.height=Math.round(SH*k);
  const g=c.getContext('2d');g.scale(k,k);const rng=mulberry32(def.seed);
  const bgG=g.createLinearGradient(0,0,0,SH);bgG.addColorStop(0,hsl(th.h,40,8));bgG.addColorStop(1,hsl(th.h,35,5));g.fillStyle=bgG;g.fillRect(0,0,SW,SH);
  const petals=['#ffd1e8','#fff3b0','#bfe3ff','#ffb199'];
  // --- ground: soft mottled grass, blades, flowers, pebbles
  for(let r=0;r<ROWS;r++)for(let cc=0;cc<COLS;cc++){
   const x=MAPX+cc*TILE,y=MAPY+r*TILE;
   g.fillStyle=hsl(th.h+rng()*12,32,14+((cc+r)%2)*1.2+rng()*3);g.fillRect(x,y,TILE,TILE);
   for(let i=0;i<3;i++){const gx=x+rng()*TILE,gy=y+rng()*TILE,rad=14+rng()*16,gr=g.createRadialGradient(gx,gy,0,gx,gy,rad);gr.addColorStop(0,hsl(th.h+10,38,24,.35));gr.addColorStop(1,hsl(th.h+10,38,24,0));g.fillStyle=gr;g.fillRect(gx-rad,gy-rad,rad*2,rad*2)}
   const blades=hsl(th.h+14,46,30+rng()*10);
   for(let i=0;i<4;i++)tuft(g,x+6+rng()*52,y+14+rng()*46,rng,blades,3,7+rng()*5);
   if(rng()<.14){const fx=x+10+rng()*44,fy=y+12+rng()*40,pc=petals[Math.floor(rng()*4)];g.fillStyle=pc;for(let i=0;i<5;i++){g.beginPath();g.arc(fx+Math.cos(i*1.257)*2.6,fy+Math.sin(i*1.257)*2.6,1.7,0,6.3);g.fill()}g.fillStyle='#fff7c2';g.beginPath();g.arc(fx,fy,1.4,0,6.3);g.fill()}
   if(rng()<.07){g.fillStyle=hsl(th.h,12,32,.8);g.beginPath();g.ellipse(x+8+rng()*48,y+10+rng()*44,3+rng()*3,2+rng()*2,0,0,6.3);g.fill()}
   g.fillStyle='rgba(255,255,255,.022)';g.fillRect(x,y,TILE,1);g.fillRect(x,y,1,TILE);
  }
  // --- road: one continuous winding trail (shadow, rim, body, worn centre) + cobbles + grass overhang
  const roadPath=L=>{g.beginPath();L.pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x-40*(i===0&&p.x<0?1:0),p.y))};
  g.lineJoin='round';g.lineCap='round';
  for(const [w,col,oy] of [[64,'rgba(0,0,0,.4)',3],[60,hsl(th.ph,24,11),0],[54,hsl(th.ph,26,22),0],[40,hsl(th.ph,28,27),0],[22,hsl(th.ph,26,30,.55),0]]){
   g.strokeStyle=col;g.lineWidth=w;g.save();g.translate(0,oy);for(const L of info.lanes){roadPath(L);g.stroke()}g.restore()}
  for(const L of info.lanes){
   for(let d=0;d<L.len;d+=9){const q=posAt(L,d),nx=-Math.sin(q.a),ny=Math.cos(q.a),off=(rng()-.5)*40;
    const cx=q.x+nx*off,cy=q.y+ny*off;g.fillStyle=hsl(th.ph,rng()<.5?18:24,rng()*10+(rng()<.5?18:34),.9);g.beginPath();g.ellipse(cx,cy,3+rng()*3.5,2.2+rng()*2.4,rng()*3,0,6.3);g.fill();
    if(rng()<.35){g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(cx+1,cy+1.5,2.5,1.4,0,0,6.3);g.fill()}}
   for(let d=0;d<L.len;d+=15){const q=posAt(L,d),nx=-Math.sin(q.a),ny=Math.cos(q.a);for(const sd of[-1,1]){if(rng()<.55){const ex=q.x+nx*sd*(31+rng()*3),ey=q.y+ny*sd*(31+rng()*3);tuft(g,ex,ey+4,rng,hsl(th.h+14,48,32+rng()*10),4,8+rng()*5)}}}
  }
  // core plaza + spawn scar
  const cx=(def.core[0]+.5)*TILE+MAPX,cy=(def.core[1]+.5)*TILE+MAPY;
  for(const [rad,col] of [[50,hsl(th.ph,20,12)],[46,hsl(th.ph,16,26)],[36,hsl(th.ph,14,20)],[26,hsl(th.ph,16,30)]]){g.fillStyle=col;g.beginPath();g.arc(cx,cy,rad,0,6.3);g.fill()}
  g.strokeStyle='rgba(255,220,150,.35)';g.lineWidth=2;g.beginPath();g.arc(cx,cy,40,0,6.3);g.stroke();
  // --- trees / crystals on blocked tiles (drawn top to bottom so they overlap naturally)
  const bl=[...info.blocked].map(b=>b.split(',').map(Number)).sort((a,b)=>a[1]-b[1]);let i=0;
  for(const [bc,br] of bl){tree(g,MAPX+bc*TILE+TILE/2,MAPY+br*TILE+TILE/2-2,(i++)%3,th,rng)}
  // --- grade: warm centre / cool edges + vignette
  const v=g.createRadialGradient(SW/2,SH/2+20,240,SW/2,SH/2,860);v.addColorStop(0,'rgba(0,0,10,0)');v.addColorStop(1,'rgba(0,0,14,.62)');g.fillStyle=v;g.fillRect(0,0,SW,SH);
  return c;
 }
 function ell(g,x,y,rx,ry){g.beginPath();g.ellipse(x,y,rx,ry,0,0,6.3)}
 function drawTower(g,type,x,y,lvl,time,o){
  o=o||{};const s=(o.scale||1)*(1+lvl*.05),flash=o.flash||0,T=TOWERS[type],col=T.color;
  g.save();g.translate(x,y);g.scale(s,s);
  const pulse=.5+.5*Math.sin(time*3+x);
  g.fillStyle='rgba(0,0,0,.45)';ell(g,2,21,28,10);g.fill();
  let pg=g.createLinearGradient(0,3,0,23);pg.addColorStop(0,'#5d6399');pg.addColorStop(1,'#1c1f3d');g.fillStyle=pg;ell(g,0,14,25,11);g.fill();
  g.strokeStyle='rgba(8,6,24,.7)';g.lineWidth=1.5;ell(g,0,14,25,11);g.stroke();
  g.strokeStyle=col;g.globalAlpha=.5+.3*pulse;g.lineWidth=1.6;ell(g,0,14,19,7.5);g.stroke();g.globalAlpha=1;
  pg=g.createLinearGradient(0,4,0,16);pg.addColorStop(0,'#868dcf');pg.addColorStop(1,'#4a4f7a');g.fillStyle=pg;ell(g,0,10,17,6.5);g.fill();
  glow(g,col,0,-8,46+lvl*7+flash*30,.35+.15*pulse+flash*.4);
  if(lvl>=3){for(let i=0;i<4;i++){const a=time*1.6+i*1.57;g.fillStyle=col;g.globalAlpha=.85;g.beginPath();g.arc(Math.cos(a)*27,-8+Math.sin(a)*9,2.3,0,6.3);g.fill()}g.globalAlpha=1}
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
  const SH={wisp:['#6a52d0','#1c1440'],brute:['#7a5266','#231a2c'],titan:['#5a3084','#100820']};
  if(SH[type]){const q=SH[type],gr=g.createRadialGradient(-r*.35,-r*.45,r*.1,0,0,r*1.2);gr.addColorStop(0,q[0]);gr.addColorStop(1,q[1]);g.fillStyle=gr}else g.fillStyle=body;
  g.strokeStyle=col;g.lineWidth=type==='titan'?3:2;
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
  g.fillStyle='rgba(255,255,255,.95)';for(const sx of[-1,1]){g.beginPath();g.arc(sx*ex-r*.02,ey-r*.06,r*.045,0,6.3);g.fill()}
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
  const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#060922');gr.addColorStop(.45,'#1b1450');gr.addColorStop(.78,'#47285c');gr.addColorStop(1,'#6e3c5c');g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.globalCompositeOperation='lighter';g.lineCap='round';
  for(let i=0;i<3;i++){g.strokeStyle=['rgba(70,255,190,.05)','rgba(120,140,255,.05)','rgba(255,120,220,.04)'][i];g.lineWidth=70+i*20;g.beginPath();for(let x=-20;x<=w+20;x+=40){const y=h*.26+i*46+Math.sin(x*.004+time*.25+i*1.7)*42+Math.sin(x*.011+time*.4)*14;x<0?g.moveTo(x,y):g.lineTo(x,y)}g.stroke()}
  g.globalCompositeOperation='source-over';
  const rng=mulberry32(5);for(let i=0;i<110;i++){const sx=rng()*w,sy=rng()*h*.62,tw=.5+.5*Math.sin(time*(1.2+rng()*2)+i);g.fillStyle=`rgba(255,244,214,${.2+.6*tw})`;const z=rng()<.1?2.2:1.4;g.fillRect(sx,sy,z,z)}
  glow(g,'#ffe9b0',w*.8,h*.2,190,.55);const mg=g.createRadialGradient(w*.8-10,h*.2-10,4,w*.8,h*.2,38);mg.addColorStop(0,'#fffbe8');mg.addColorStop(1,'#f0dca0');g.fillStyle=mg;g.beginPath();g.arc(w*.8,h*.2,36,0,6.3);g.fill();
  g.fillStyle='rgba(150,130,90,.35)';for(const [dx,dy,r] of[[-10,-6,7],[9,6,9],[-4,14,5],[12,-12,4]]){g.beginPath();g.arc(w*.8+dx,h*.2+dy,r,0,6.3);g.fill()}
  for(let i=0;i<5;i++){const cx=((time*(6+i*2)+i*330)%(w+400))-200,cy=h*(.16+i*.07);g.fillStyle=`rgba(190,170,255,${.05+i*.008})`;for(let j=0;j<4;j++){g.beginPath();g.ellipse(cx+j*46,cy+Math.sin(j+i)*7,70-j*8,16,0,0,6.3);g.fill()}}
  const ridge=(col,base,amp,fr,ph,sway)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,h);for(let x=0;x<=w+20;x+=16)g.lineTo(x,h*base+Math.sin(x*fr+ph)*amp+Math.sin(x*fr*2.3+ph*2)*amp*.4+Math.sin(time*.3)*sway);g.lineTo(w,h);g.fill()};
  ridge('#2b2062',.66,40,.006,1,2);ridge('#1e1850',.74,34,.008,3,3);ridge('#141040',.82,28,.01,5,4);
  const pine=(x,y,sc,col)=>{g.fillStyle=col;for(let i=0;i<4;i++){const ww=(26-i*5)*sc,yy=y-i*20*sc;g.beginPath();g.moveTo(x,yy-30*sc);g.lineTo(x+ww,yy);g.lineTo(x-ww,yy);g.fill()}g.fillRect(x-3*sc,y,6*sc,16*sc)};
  const rp=mulberry32(21);for(let x=-10;x<w+30;x+=34+rp()*26){const sc=.8+rp()*.9;pine(x+Math.sin(time*.7+x)*1.2,h*.93+rp()*20,sc,'#080a1f')}
  drawCore(g,w*.1,h*.8,time,1);drawCore(g,w*.9,h*.8,time+1,1);
  const rf=mulberry32(9);for(let i=0;i<30;i++){const fx=(rf()*w+Math.sin(time*.4+i)*34+w)%w,fy=h*.3+rf()*h*.6+Math.sin(time*.7+i*2)*20;glow(g,'#ffe27a',fx,fy,11,.45+.4*Math.sin(time*3+i))}
  g.globalCompositeOperation='lighter';g.globalAlpha=.1;fogDraw(g,time*14,h*.62,w*.8,h*.4,w);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  const v=g.createRadialGradient(w/2,h/2,h*.35,w/2,h/2,h*.95);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,12,.55)');g.fillStyle=v;g.fillRect(0,0,w,h);
 }
 return{glow,hsl,lightSprite,fog,fogDraw,laneInfo,posAt,renderMap,drawTower,drawEnemy,drawCore,drawPortal,icon,title,glowSprite};
})();
