import assert from 'node:assert/strict';
import {cars} from '../src/data/cars.js';
import {engines} from '../src/data/engines.js';
import {components} from '../src/ui/Diagnostics.js';
import {engineIds,engineCanvas} from '../src/ui/EngineArt.js';
import {powertrain} from '../src/ui/PowertrainLayout.js';
const ids=new Set([...Object.keys(engines),...Object.values(cars).map(c=>c.engine)]);
assert.deepEqual(new Set(engineIds),ids);
const variants=new Set();
for(const id of ids)for(let level=0;level<=3;level++){
  const ops=[];
  const ctx=new Proxy({},{
    get:(_,k)=>(...args)=>ops.push([k,...args]),
    set:(_,k,v)=>{ops.push([k,v]);return true}
  });
  engineCanvas(id,level,()=>({getContext:()=>ctx}));
  const signature=JSON.stringify(ops);
  assert(!variants.has(signature),id+' duplicate '+level);
  variants.add(signature);
}
for(const car of Object.values(cars)){
  const {layout,lines}=powertrain(car,components);
  assert.equal(new Set(layout.map(r=>r[0])).size,16);
  assert(!JSON.stringify(lines).match(/undefined|NaN/));
  const boxes=[];
  for(const [key,x,y] of layout){
    const w=key==='engine'?69:54,h=key==='engine'?70:54;
    assert(x>=w&&x+w<=922&&y>=h&&y+h<=520);
    for(const box of boxes)assert(Math.abs(box.x-x)>=w+box.w||Math.abs(box.y-y)>=h+box.h,car.id+' '+key+' overlaps '+box.key);
    boxes.push({x,y,w,h,key});
  }
}
for(const [id,mount] of Object.entries({nsx:'Mid',sw20:'Mid',rwbStellaPorsche:'Rear',r32:'Front',ek9:'Front',cleanMazda787B:'Mid',cleanR390:'Mid',cleanToyotaGtOne:'Mid'})){
  assert(powertrain(cars[id],components).label.startsWith(mount));
}
console.log(variants.size,'unique engine drawings,',Object.keys(cars).length,'layouts checked');
