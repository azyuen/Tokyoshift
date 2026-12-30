import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import TouchControls from '../src/input/TouchControls.js';
import RaceHUD from '../src/ui/RaceHUD.js';

class Rect {
  constructor(x,y,w,h){Object.assign(this,{x,y,width:w,height:h,right:x+w});}
  contains(x,y){return x>=this.x&&x<=this.right&&y>=this.y&&y<=this.y+this.height;}
}
function obj(){
  const o={visible:true,calls:[],destroy(){this.destroyed=true;},setVisible(v){this.visible=v;return this;}};
  const proxy = new Proxy(o,{get(t,k){return k in t?t[k]:(...a)=>{t.calls.push([k,...a]);if(k==='setPosition'){t.x=a[0];t.y=a[1];}return proxy;};}}); return proxy;
}
function scene(){
  const input=new EventEmitter();input.manager={pointers:[]};input.addPointer=()=>{};
  input.keyboard=new EventEmitter();input.keyboard.addKeys=()=>({});
  return {input,game:{events:new EventEmitter()},scale:{height:720}, time:{now:0},
    textures:{get:()=>({getSourceImage:()=>({height:1200})})},
    add:{graphics:obj,image:(x,y)=>Object.assign(obj(),{x,y}),text:obj,rectangle:obj}};
}
globalThis.Phaser={Geom:{Rectangle:Rect}, Math:{Clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),
  DegToRad:a=>a*Math.PI/180},Input:{Keyboard:{KeyCodes:{D:68,R:82}}}};
test('two independent touches, release outside, ignored manual shifter, no pedal meters',()=>{
  const s=scene(),c=new TouchControls(s,{kidsMode:true});
  const centre=r=>({x:r.x+r.width/2,y:r.y+r.height/2,isDown:true});
  const a=centre(c.layout.throttle),n=centre(c.layout.nos),g=centre(c.layout.shifter);
  s.input.manager.pointers.push(a,n,g);
  s.input.emit('pointerdown',a);s.input.emit('pointerdown',n);s.input.emit('pointerdown',g);
  assert.deepEqual(c.update(),{throttle:1,clutch:0,nos:true});
  assert.equal(c.consumeGearRequest(),null);
  assert.equal(c.clutchSprite.visible,false);
  assert(!c.graphics.calls.some(([k])=>k==='fillRoundedRect'));
  c.animateAutoShift();c.update();
  assert(c.shifterSprite.calls.some(([k,x,y])=>k==='setPosition'&&y===c.shifterUpY));
  a.isDown=false;s.input.emit('pointerupoutside',a);
  assert.deepEqual(c.update(),{throttle:0,clutch:0,nos:true});
  n.isDown=false;assert.equal(c.update().nos,false);
  c.hide();assert.equal(c.nosSprite.visible,false);
  c.destroy();assert.equal(s.input.listenerCount('pointerdown'),0);
});
test('manual pedal retains analog travel and clutch gauge',()=>{
  const s=scene(),c=new TouchControls(s);
  const r=c.layout.throttle,p={x:r.x+r.width/2,y:r.y+r.height/2,isDown:true};
  s.input.emit('pointerdown',p);assert.equal(c.update().throttle,0);
  p.y-=36;assert.equal(c.update().throttle,.5);
  assert(c.graphics.calls.some(([k])=>k==='fillRoundedRect'));
  c.destroy();
});
test('HUD hide includes turbo and non-turbo auxiliary graphics and labels',()=>{
  for(const hasTurbo of [true,false]){
    const h=new RaceHUD(scene(),{hasTurbo});
    h.hide();assert.equal(h.auxFace.visible,false);assert.equal(h.g.visible,false);
    for(const label of h.auxLabels)assert.equal(label.visible,false);
    h.destroy();assert(h.auxFace.destroyed);
  }
});
