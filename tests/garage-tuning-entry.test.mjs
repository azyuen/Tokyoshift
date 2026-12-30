import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cars } from '../src/data/cars.js';
import { engines } from '../src/data/engines.js';
import * as engine from '../src/data/tuning.js';
import * as secondary from '../src/data/secondaryTuning.js';
import { getPowerTorqueDisplay } from '../src/data/carRatings.js';
import { canInstallTuningLevel, getTuningRequirementLabel, applyWorkshopServiceCost } from '../src/data/workshopProgression.js';
import { getNosEquipment } from '../src/data/nosEquipment.js';

const source = readFileSync(new URL('../src/scenes/GarageScene.js', import.meta.url), 'utf8');
const method = name => {
  const start = source.indexOf('  ' + name + '(');
  assert.ok(start >= 0, name);
  const end = source.indexOf('\n  }', start) + 4;
  return source.slice(start, end);
};
const helper = source.match(/function disableGarageInput\(object\) \{[\s\S]*?\n\}/)?.[0] || '';
const bindings = {cars, engines, ...engine, ...secondary, getPowerTorqueDisplay, getNosEquipment,
  Phaser:{Math:{Clamp:(n,min,max)=>Math.min(max,Math.max(min,n))}}, PIXEL_FONT:'pixel', BODY_FONT:'body',
  saveSessionState:registry=>registry.saved++, isArkonStoryWorkshop:()=>false};
const Scene = new Function(...Object.keys(bindings), helper + '\nreturn class {\n' + [
  'refreshEngineMode', 'getPendingEngineCost', 'refreshChassisMode', 'getPendingChassisCost',
  'refreshSecondaryTuningMode', 'getPendingSecondaryCost', 'recoverTuningTransition',
  'runTuningTransition', 'openEnginePartSelector', 'closeEnginePartSelector', 'resolveEnginePartSpriteKey',
  'openChassisPartSelector', 'closeChassisPartSelector', 'openSecondaryPartSelector', 'closeSecondaryPartSelector',
  'applyPendingEngineUpgrades',
].map(method).join('\n') + '\n}')(...Object.values(bindings));

class Control {
  active = true;
  input = null;
  handlers = {};
  setInteractive() { this.input = {enabled:true}; return this; }
  disableInteractive() { assert.ok(this.input, 'Cannot disable uninitialised Phaser input'); this.input.enabled=false; return this; }
  setFillStyle() { return this; }
  setStrokeStyle() { return this; }
  setColor() { return this; }
  setOrigin() { return this; }
  setDepth() { return this; }
  setAlpha(alpha) { this.alpha=alpha; return this; }
  setText(text) { this.text=text; return this; }
  removeAllListeners(event) { delete this.handlers[event]; return this; }
  on(event, handler) { this.handlers[event]=handler; return this; }
  destroy() { this.active=false; }
}
const row = () => ({box:new Control(),label:new Control(),level:new Control(),detail:new Control()});
function fixture() {
  const scene = new Scene();
  const state = {stock:true,tuneLevel:0,nosInstalled:false,acquiredVia:'pinkSlipRecovery',
    tuning:engine.getEngineTuning(),drivetrainTuning:secondary.getDrivetrainTuning(),
    chassisTuning:secondary.getChassisTuning(),exhaustNosTuning:secondary.getExhaustNosTuning()};
  Object.assign(scene,{
    selectedCarId:'galant', registry:{get:key=>({carStates:{galant:state},cash:100000})[key]},
    getWorkshopAdjustedCost:cost=>cost,isSelectedCarTuningLocked:()=>false,
    engineMode:true,currentEngineTuning:engine.getEngineTuning(state),pendingEngineTuning:engine.getEngineTuning(state),
    enginePartRows:{engine:row()},enginePreviewText:new Control(),engineApplyButton:new Control(),engineApplyText:new Control(),
    chassisMode:true,currentChassisTuning:secondary.getChassisTuning(state),pendingChassisTuning:secondary.getChassisTuning(state),
    chassisPartRows:{tyres:row()},chassisPartsApplyButton:new Control(),chassisPartsApplyText:new Control(),
    secondaryMode:'drivetrain',currentSecondaryTuning:secondary.getDrivetrainTuning(state),pendingSecondaryTuning:secondary.getDrivetrainTuning(state),
    secondaryPartRows:{clutch:row()},secondaryPreviewText:new Control(),secondaryApplyButton:new Control(),secondaryApplyText:new Control(),
  });
  return scene;
}
test('recovered VR-4 engine cart opens empty, selects a level, and disables again',()=>{
  const scene=fixture();
  scene.refreshEngineMode();
  assert.equal(scene.engineApplyText.text,'NO PARTS SELECTED');
  assert.equal(scene.engineApplyButton.input,null);
  assert.match(scene.enginePreviewText.text,/POWER.*\nTORQUE/);
  scene.pendingEngineTuning.engine=1;
  scene.refreshEngineMode();
  assert.match(scene.engineApplyText.text,/30,000/);
  assert.ok(scene.engineApplyButton.input.enabled);
  assert.equal(typeof scene.engineApplyButton.handlers.pointerdown,'function');
  scene.currentEngineTuning.engine=1;
  scene.refreshEngineMode();
  assert.equal(scene.engineApplyButton.input.enabled,false);
});
test('chassis, drivetrain and exhaust carts tolerate never-interactive buttons',()=>{
  const scene=fixture();
  scene.refreshChassisMode();
  assert.match(scene.chassisPartsApplyText.text,/NO CHASSIS/);
  scene.pendingChassisTuning.tyres=1;
  scene.refreshChassisMode();
  assert.ok(scene.chassisPartsApplyButton.input.enabled);
  scene.refreshSecondaryTuningMode();
  assert.equal(scene.secondaryApplyText.text,'NO PARTS SELECTED');
  scene.pendingSecondaryTuning.clutch=1;
  scene.refreshSecondaryTuningMode();
  assert.ok(scene.secondaryApplyButton.input.enabled);
  scene.secondaryMode='exhaustNos';
  scene.secondaryPartRows={headers:row()};
  scene.currentSecondaryTuning=secondary.getExhaustNosTuning();
  scene.pendingSecondaryTuning=secondary.getExhaustNosTuning();
  scene.secondaryApplyButton=new Control();
  scene.refreshSecondaryTuningMode();
  assert.equal(scene.secondaryApplyText.text,'NO PARTS SELECTED');
});
test('transition timeout destroys veil even when fade-out completion is interrupted',()=>{
  const scene=fixture(), veil=new Control(), tweens=[];
  let timeout, activated=0;
  scene.add={rectangle:()=>veil};
  scene.tweens={add:spec=>tweens.push(spec)};
  scene.time={delayedCall:(_,callback)=>{timeout=callback;}};
  scene.runTuningTransition(()=>activated++);
  tweens[0].onComplete();
  assert.equal(activated,1);
  assert.equal(tweens.length,2);
  timeout();
  assert.equal(veil.active,false);
  assert.equal(scene.engineTransitioning,false);
  tweens[1].onComplete();
});
test('recovery restores workshop hotspots, thumbnail visibility and eligibility',()=>{
  const scene=fixture();
  scene.chassisMode=false;
  const display=new Control(), overlay=new Control();
  scene.engineModeObjects=[overlay];
  scene.thumbButtons=[{id:'galant',box:new Control(),label:new Control(),display:[display]}];
  scene.setArkonWorkingAtCar=()=>{};
  let visible=false, categories=0;
  scene.setWorkshopHomeHotspotsVisible=v=>{visible=v;};
  scene.updateGarageNavState=()=>{};
  scene.refreshTuningCategoryAvailability=()=>{categories++;};
  scene.recoverTuningTransition();
  assert.equal(overlay.active,false);
  assert.equal(scene.engineMode,false);
  assert.equal(visible,true);
  assert.equal(display.alpha,1);
  assert.equal(categories,1);
});

// Exercise the actual popup builders and their registered pointer handlers, not
// just the cart refresh. At Canal Yard the final engine level is unavailable.
function popupFixture(workshop='shinonomeCanalYard', wins=206) {
  const scene=fixture();
  const values={cash:241175,carStates:scene.registry.get('carStates'),wins};
  scene.registry={get:k=>values[k],set:(k,v)=>{values[k]=v;},saved:0};
  scene.getWorkshopAdjustedCost=cost=>applyWorkshopServiceCost(cost,workshop);
  scene.canInstallCurrentUpgrade=(category,part,level)=>canInstallTuningLevel(category,part,level,workshop,wins);
  scene.getCurrentUpgradeRequirement=(category,part,level)=>getTuningRequirementLabel(category,part,level,workshop,wins);
  scene.engineModalObjects=[]; scene.chassisModalObjects=[]; scene.secondaryModalObjects=[];
  const make=(x,y,text)=>Object.assign(new Control(),{x,y,text});
  scene.add={rectangle:(x,y)=>make(x,y),text:(x,y,text)=>make(x,y,text)};
  scene.addModificationModalVisual=()=>{};
  scene.addUpgradeRowSprite=()=>{};
  scene.addPartUninstallButton=()=>{};
  scene.showWorkshopToast=text=>{scene.toast=text;};
  scene.canSelectedCollectorInstallNos=()=>false;
  scene.canSelectedCollectorAccessNos=()=>false;
  scene.getSelectedNosEquipment=()=>({factory:false});
  return scene;
}
const textAt=(objects,value)=>objects.find(o=>o.text===value);
const tapAt=(objects,x,y)=>{
  const control=objects.find(o=>o.x===x&&o.y===y&&o.handlers.pointerdown);
  assert.ok(control,'missing active control at '+x+','+y);
  control.handlers.pointerdown();
};
test('Canal Yard VR-4 selector renders locked LV3 and both buttons, then installs LV1',()=>{
  const scene=popupFixture();
  scene.openEnginePartSelector('engine');
  const objects=scene.engineModalObjects;
  assert.ok(textAt(objects,'LV.3  STROKER / BIG-BORE'));
  assert.ok(textAt(objects,'NEEDS WAREHOUSE HQ'));
  assert.ok(textAt(objects,'CANCEL'));
  assert.ok(textAt(objects,'KEEP CURRENT'));
  assert.ok(!objects.some(o=>o.x===1040&&o.y===590&&o.handlers.pointerdown));
  tapAt(objects,1040,350);
  assert.ok(textAt(scene.engineModalObjects,'ADD TO LIST'));
  tapAt(scene.engineModalObjects,1320,124);
  assert.equal(scene.engineModalObjects.length,0);
  assert.equal(scene.pendingEngineTuning.engine,1);
  assert.equal(scene.engineApplyText.text,'INSTALL // ¥ 34,500');
  scene.engineApplyButton.handlers.pointerdown();
  assert.equal(scene.registry.get('cash'),206675);
  assert.equal(scene.registry.get('carStates').galant.tuning.engine,1);
  assert.equal(scene.registry.get('carStates').galant.acquiredVia,'pinkSlipRecovery');
  assert.equal(scene.registry.saved,1);
  assert.equal(scene.engineApplyText.text,'NO PARTS SELECTED');
  scene.openEnginePartSelector('engine');
  tapAt(scene.engineModalObjects,1160,124);
  assert.equal(scene.engineModalObjects.length,0);
});
test('all normal engine, chassis, drivetrain and exhaust selectors complete at each workshop tier',()=>{
  for (const workshop of ['shinonomeWorkshop','shinonomeCanalYard','shinonomeWarehouseStrip']) {
    const scene=popupFixture(workshop,0);
    for (const [parts,open,objects] of [
      [engine.ENGINE_TUNING_PARTS,'openEnginePartSelector','engineModalObjects'],
      [secondary.CHASSIS_TUNING_PARTS,'openChassisPartSelector','chassisModalObjects'],
      [secondary.DRIVETRAIN_TUNING_PARTS,'openSecondaryPartSelector','secondaryModalObjects'],
      [secondary.EXHAUST_NOS_TUNING_PARTS,'openSecondaryPartSelector','secondaryModalObjects'],
    ]) {
      if(parts===secondary.EXHAUST_NOS_TUNING_PARTS){
        scene.secondaryMode='exhaustNos';
        scene.currentSecondaryTuning=secondary.getExhaustNosTuning();
        scene.pendingSecondaryTuning=secondary.getExhaustNosTuning();
      }
      for(const part of Object.values(parts)){
        scene[open](part.id);
        const group=scene[objects];
        assert.ok(textAt(group,'CANCEL'),workshop+' '+part.id);
        assert.ok(textAt(group,'KEEP CURRENT'),workshop+' '+part.id);
        for(const level of part.levels) assert.ok(textAt(group,'LV.'+level.level+'  '+level.name.toUpperCase()));
        tapAt(group,1160,124);
        assert.equal(scene[objects].length,0);
      }
    }
  }
});
test('collector NOS exception applies only to NOS rows, not regular engine upgrades',()=>{
  const scene=popupFixture('shinonomeWorkshop',0);
  scene.secondaryMode='exhaustNos';
  scene.currentSecondaryTuning=secondary.getExhaustNosTuning();
  scene.pendingSecondaryTuning=secondary.getExhaustNosTuning();
  scene.isSelectedCarTuningLocked=()=>true;
  scene.canSelectedCollectorInstallNos=()=>true;
  scene.canSelectedCollectorAccessNos=()=>true;
  scene.openSecondaryPartSelector('nosKit');
  assert.ok(scene.secondaryModalObjects.some(o=>o.x===1040&&o.y===350&&o.handlers.pointerdown));
});
