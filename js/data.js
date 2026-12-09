'use strict';
const SW=1280,SH=720,TILE=64,COLS=16,ROWS=10,MAPX=0,MAPY=80;
const LVL_DMG=[1,1.8,3.2,5.6],LVL_RANGE=[1,1.07,1.14,1.22],LVL_CD=[1,.93,.86,.75],UP_COST=[.8,1.5,2.6];
const BEACON_RATE=[.2,.3,.42,.6],BEACON_RANGE=[2.3,2.5,2.7,3.0];
const MAX_WAVE=30;
const TOWER_ORDER=['ember','frost','prism','bloom','spark','beacon'];
const TOWERS={
 ember:{name:'Ember Lantern',cost:50,color:'#ffb347',dmg:9,cd:.5,range:2.9,kind:'bolt',desc:'Quick, steady bolts of flame. Cheap and reliable.',mastery:'Mastery: sets foes ablaze.'},
 frost:{name:'Frost Chime',cost:70,color:'#7fdcff',dmg:4,cd:.9,range:2.6,kind:'frost',desc:'Chilling bursts slow every shadow they touch.',mastery:'Mastery: every 4th shot freezes.'},
 prism:{name:'Prism Spire',cost:140,color:'#e6a8ff',dmg:55,cd:2,range:4.6,kind:'beam',desc:'Long-range beam that punches through armor.',mastery:'Mastery: beam pierces a second foe.'},
 bloom:{name:'Bloom Mortar',cost:120,color:'#9bff8a',dmg:24,cd:1.5,range:3.6,kind:'mortar',desc:'Lobs spore bombs that burst on crowds.',mastery:'Mastery: much wider bursts.'},
 spark:{name:'Spark Coil',cost:110,color:'#fff27a',dmg:14,cd:.85,range:2.6,kind:'arc',desc:'Lightning leaps between nearby foes.',mastery:'Mastery: two extra jumps.'},
 beacon:{name:'Beacon Stone',cost:130,color:'#ff7a9c',dmg:0,cd:1,range:2.3,kind:'buff',desc:'Fires nothing, but quickens nearby lanterns.',mastery:'Mastery: strongest aura.'}
};
const ENEMIES={
 wisp:{name:'Wisp',hp:22,spd:1.05,gold:3,armor:0,leak:1,r:11,pts:1,gap:.7,unlock:1,color:'#8a6bff'},
 skitter:{name:'Skitter',hp:13,spd:2.0,gold:2,armor:0,leak:1,r:9,pts:.7,gap:.38,unlock:3,color:'#ff6b9a'},
 brute:{name:'Brute',hp:105,spd:.72,gold:8,armor:2,leak:2,r:15,pts:4,gap:1.6,unlock:5,color:'#ff7a4a'},
 splitter:{name:'Splitter',hp:70,spd:.9,gold:6,armor:0,leak:1,r:14,pts:3.5,gap:1.3,unlock:7,color:'#4affc9'},
 ghost:{name:'Ghost',hp:48,spd:1.2,gold:5,armor:0,leak:1,r:12,pts:2,gap:.9,unlock:8,color:'#bfe6ff'},
 warden:{name:'Warden',hp:85,spd:.85,gold:9,armor:0,leak:2,r:13,pts:4,gap:1.8,unlock:13,color:'#e8c84a'},
 titan:{name:'Gloom Titan',hp:1700,spd:.5,gold:120,armor:3,leak:10,r:25,pts:0,gap:1,unlock:999,color:'#ff3b6b'}
};
const ENEMY_NOTES={skitter:'Skitters are fast!',brute:'Brutes are armored. Weak hits barely scratch them.',splitter:'Splitters burst into Wisps when destroyed.',ghost:'Ghosts slowly regenerate.',warden:'Wardens heal nearby shadows. Prioritize them!',titan:'The Gloom Titan approaches!'};
const MAPS=[
 {id:'mossy',name:'Mossy Lane',blurb:'A winding woodland trail. Gentle and good for learning.',seed:11,theme:{h:165,ph:35},core:[14,7],
  lanes:[[[-1,2],[3,2],[3,7],[7,7],[7,3],[11,3],[11,7],[14,7]]],mult:1},
 {id:'fords',name:'Twin Fords',blurb:'Two streams of shadows merge before the lantern.',seed:23,theme:{h:215,ph:30},core:[14,5],
  lanes:[[[-1,1],[7,1],[7,3],[12,3],[12,5],[14,5]],[[-1,8],[5,8],[5,6],[12,6],[12,5],[14,5]]],mult:1.3},
 {id:'spiral',name:'Spiral Stair',blurb:'One very long road coiling toward the heart.',seed:37,theme:{h:275,ph:300},core:[5,5],
  lanes:[[[-1,1],[14,1],[14,8],[1,8],[1,3],[12,3],[12,6],[5,6],[5,5]]],mult:1.6},
 {id:'cross',name:'Gloam Crossing',blurb:'Three roads, one lantern. Hold the line.',seed:53,theme:{h:10,ph:25},core:[14,5],
  lanes:[[[-1,2],[4,2],[4,7],[9,7],[9,5],[14,5]],[[12,-1],[12,5],[14,5]],[[-1,9],[11,9],[11,5],[14,5]]],mult:2}
];
const BOONS=[
 {id:'dmg',name:'Warm Embers',desc:'+15% tower damage.',max:6,mod:m=>{m.dmg+=.15}},
 {id:'gold',name:'Hoard',desc:'Gain 120 gold now.',max:99,now:S=>{S.gold+=120}},
 {id:'hp',name:'Hearthstone',desc:'+4 hearts, healed now.',max:99,now:S=>{S.maxHearts+=4;S.hearts+=4}},
 {id:'cost',name:'Haggler',desc:'Lanterns cost 8% less.',max:4,mod:m=>{m.cost*=.92}},
 {id:'range',name:'Far-sight',desc:'+10% tower range.',max:4,mod:m=>{m.range+=.1}},
 {id:'rate',name:'Swift Hands',desc:'+12% fire rate.',max:5,mod:m=>{m.rate+=.12}},
 {id:'dawn',name:'Dawn Rising',desc:'Dawnburst recharges 30% faster, ready now.',max:3,mod:m=>{m.dawnCd*=.7},now:S=>{S.dawnCd=0}},
 {id:'tithe',name:'Tithe',desc:'+12% gold from kills.',max:5,mod:m=>{m.gold+=.12}},
 {id:'chill',name:'Chill Wind',desc:'Slows and burns are 25% stronger.',max:3,mod:m=>{m.slow+=.25}},
 {id:'wide',name:'Spark Heir',desc:'Chains +1 jump, bursts +15% wider.',max:3,mod:m=>{m.chain+=1;m.radius+=.15}},
 {id:'stipend',name:'Stipend',desc:'+20 gold after every wave.',max:5,mod:m=>{m.stipend+=20}},
 {id:'refund',name:'Recycler',desc:'Selling refunds 15% more.',max:2,mod:m=>{m.refund+=.15}}
];
const HEARTH=[
 {id:'t_prism',tower:'prism',name:'Prism Spire',cost:80},
 {id:'t_bloom',tower:'bloom',name:'Bloom Mortar',cost:100},
 {id:'t_spark',tower:'spark',name:'Spark Coil',cost:140},
 {id:'t_beacon',tower:'beacon',name:'Beacon Stone',cost:180},
 {id:'gold',name:'Kindling',max:5,costs:[25,45,70,100,140],desc:'+25 starting gold per rank.'},
 {id:'hearts',name:'Stout Hearth',max:5,costs:[30,50,80,120,170],desc:'+2 hearts per rank.'},
 {id:'dmg',name:'Sharpened Flame',max:8,costs:[35,55,80,110,150,200,260,330],desc:'+4% tower damage per rank.'},
 {id:'purse',name:'Silver Moths',max:5,costs:[30,50,75,105,140],desc:'+6% gold from kills per rank.'},
 {id:'refund',name:'Careful Hands',max:3,costs:[40,80,140],desc:'+7% sell refund per rank.'},
 {id:'dawn',name:'Dawn Fire',max:4,costs:[60,100,160,240],desc:'Dawnburst +25% power, 6s faster.'},
 {id:'rate',name:'Quick Wicks',max:5,costs:[45,70,100,140,190],desc:'+3% fire rate per rank.'},
 {id:'range',name:'Long Wicks',max:4,costs:[40,70,110,160],desc:'+3% range per rank.'},
 {id:'eye',name:"Fortune's Eye",max:1,costs:[250],desc:'Blessings offer 4 choices.'}
];
function hpScale(w){return Math.pow(1.095,w-1)}
function makeWave(w,seed){
 const rng=mulberry32(w*1013+seed*7+3),items=[];
 const pool=Object.keys(ENEMIES).filter(k=>k!=='titan'&&ENEMIES[k].unlock<=w);
 const newest=pool.filter(k=>ENEMIES[k].unlock===w);
 const sh=pool.slice().sort(()=>rng()-.5);
 const nT=w<4?1:w<9?2:3,types=[];
 for(const k of newest.concat(sh))if(!types.includes(k)&&types.length<nT)types.push(k);
 const boss=w%10===0;
 const P=7+w*3.2;
 let t=.6;
 if(boss)items.push({t:1,type:'titan'});
 types.forEach(ty=>{const E=ENEMIES[ty];let n=Math.max(2,Math.round(P/types.length/E.pts));if(boss)n=Math.max(2,Math.round(n*.6));
  const gap=E.gap/(1+w*.012);for(let k=0;k<n;k++)items.push({t:t+k*gap,type:ty});t+=n*gap*.55+1});
 items.sort((a,b)=>a.t-b.t);return items;
}
