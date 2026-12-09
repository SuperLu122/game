'use strict';
const Save={
 key:'glimmerwatch.v1',data:null,
 defaults(){return{settings:{master:.7,music:.5,sfx:.8,ui:1,shake:true,dmgnum:true,auto:false,speed:1},
  embers:0,hearth:{},maps:{},tutorial:0,stats:{kills:0,runs:0,wins:0,bestWave:0},run:null}},
 load(){let d=null;try{d=JSON.parse(localStorage.getItem(this.key))}catch(e){}
  const df=this.defaults();if(!d||typeof d!=='object')d=df;
  d.settings=Object.assign(df.settings,d.settings||{});
  for(const k of['hearth','maps','stats'])d[k]=Object.assign(df[k],d[k]||{});
  if(typeof d.embers!=='number')d.embers=0;if(typeof d.tutorial!=='number')d.tutorial=0;
  this.data=d;return d},
 save(){try{localStorage.setItem(this.key,JSON.stringify(this.data))}catch(e){}},
 reset(){try{localStorage.removeItem(this.key)}catch(e){}this.data=this.defaults()},
 rank(id){return this.data.hearth[id]||0},
 map(id){return this.data.maps[id]||(this.data.maps[id]={best:0,wins:0,moon:0})}
};
Save.load();
