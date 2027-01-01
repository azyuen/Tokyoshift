import {normaliseStage3Calibration, getStage3CalibrationEligibility, getStage3CalibrationOption} from '../data/stage3Calibration.js?v=20261026-r687';
import { cars } from '../data/cars.js?v=20261026-r687';
import { buildDynoCar } from '../data/dyno.js?v=20261011-r479';
import { getEngineTuning, ENGINE_TUNING_PARTS } from '../data/tuning.js?v=20261026-r687';
import { getDrivetrainTuning, getChassisTuning, getExhaustNosTuning,
  DRIVETRAIN_TUNING_PARTS, CHASSIS_TUNING_PARTS, EXHAUST_NOS_TUNING_PARTS } from '../data/secondaryTuning.js?v=20261026-r687';
import { getNosEquipment } from '../data/nosEquipment.js';

const defs = {...ENGINE_TUNING_PARTS,...DRIVETRAIN_TUNING_PARTS,...CHASSIS_TUNING_PARTS,...EXHAUST_NOS_TUNING_PARTS};
const layout = [
['intake',150,130,'air','Air intake','Filters and supplies air to the compressor. Better airflow improves breathing and turbo response.'],
['turbo',267,130,'air','Turbo','Compresses intake air using exhaust energy. Larger turbos request more boost; supporting hardware sets the usable limit.'],
['intercooler',90,268,'air','Intercooler','Cools compressed intake air. Better charge cooling raises the thermal boost ceiling.'],
['ecu',380,130,'aux','ECU','Controls fuel, timing and boost requests. Better calibration raises the fuel boost ceiling.'],
['nitrousShot',492,130,'aux','NOS shot','Sets the temporary horsepower increase while nitrous is active.'],
['nosKit',842,130,'aux','NOS bottle','Stores nitrous for short bursts. Bottle level sets the number of shots.'],
['headers',267,407,'ex','Headers','Collects exhaust gases from cylinders into the exhaust system. Better flow improves breathing.'],
['engine',221,268,'air','Engine','Generates power. Stronger internals raise boost tolerance, breathing and redline.'],
['clutch',356,268,'drive','Clutch','Transfers torque to the gearbox. Upgrades improve torque capacity and reduce slip.'],
['gearbox',470,268,'drive','Gearbox','Changes engine-to-wheel speed ratio. Upgrades shorten shifts and improve efficiency.'],
['differential',724,268,'drive','Differential','Distributes torque to driven wheels. Better traction improves launch consistency.'],
['exhaust',470,407,'ex','Exhaust','Routes exhaust to the rear. Better flow helps breathing and may reduce mass.'],
['muffler',842,407,'ex','Muffler','Reduces exhaust noise. Flow-oriented upgrades improve breathing and may reduce mass.'],
['weightReduction',604,130,'ch','Weight','Reduces vehicle mass so the engine has less weight to accelerate.'],
['suspension',724,130,'ch','Suspension','Controls weight transfer. Drag suspension increases grip and launch performance.'],
['tyres',724,407,'ch','Tyres','Deliver power to the road. Drag tyres improve grip and launch capability.']
];

const tones = {air:'#72d7f1',drive:'#ffc17b',ex:'#f18f80',aux:'#bc9aff',ch:'#8cd7ad'};
const files = {weightReduction:'weight_reduction',nosKit:'nos_kit',nitrousShot:'nitrous_shot',exhaust:'engine_exhaust'};
const template = `<style>
*{box-sizing:border-box}:host{margin:0;width:100%;height:100%;overflow:hidden;background:#05080c;color:#e7edf5;font-family:Arial,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%}button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}button:focus-visible{outline:3px solid #f4f6fa;outline-offset:2px}.stage{width:1280px;height:720px;position:absolute;left:50%;top:50%;transform-origin:center;background:linear-gradient(120deg,#172433,#0a121d 65%);overflow:hidden;border:1px solid #304456}
.topbar{position:absolute;left:22px;right:22px;top:16px;height:62px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #35485c;padding-bottom:11px}.logo{font-size:29px;font-weight:900;letter-spacing:-1.8px;font-style:italic}.logo b{color:#ff6954}.heading{margin-left:20px;flex:1;border-left:1px solid #3a4e61;padding-left:20px}.heading h1{margin:0;font-size:26px;font-weight:900;font-style:italic;letter-spacing:-.7px}.heading p{margin:4px 0 0;color:#a6b7c9;font-size:13px}.boost{font:700 20px monospace;margin-right:20px;color:#85d9ee}.boost small{font:11px monospace;color:#aab9ca;display:block;text-align:right}.reset{border:1px solid #485c72;background:#162534;border-radius:5px;padding:12px 15px;font-size:14px;font-weight:700}
.diagram{position:absolute;left:22px;top:90px;width:922px;height:580px;border:1px solid #3a5064;background:#0c1925;overflow:hidden;border-radius:4px}.grid{position:absolute;inset:0;background-image:linear-gradient(#45687d1f 1px,transparent 1px),linear-gradient(90deg,#45687d1f 1px,transparent 1px);background-size:20px 20px}.map{position:absolute;top:24px;left:0;width:922px;height:520px}.map svg{position:absolute;width:100%;height:100%;inset:0}.mapTop{position:absolute;left:15px;right:15px;top:12px;display:flex;align-items:center;justify-content:space-between;z-index:2;pointer-events:none;font:700 12px monospace;letter-spacing:1px;color:#9cafc1}.mapTop b{color:#dae7f2;font-weight:700}.controls{position:absolute;right:15px;bottom:12px;display:flex;gap:10px;color:#8498ad;font-size:11px;pointer-events:none}.legend{position:absolute;left:16px;bottom:12px;display:flex;gap:13px;align-items:center;color:#c5d2de;font-size:12px}.legend span:before{display:inline-block;content:'';width:10px;height:3px;margin-right:5px;vertical-align:middle;background:var(--c)}
.part{position:absolute;width:108px;height:108px;display:flex;align-items:center;justify-content:center;flex-direction:column;border:1px solid transparent;background:transparent;transform:translate(-50%,-50%);border-radius:6px;padding:0 1px 3px;z-index:3;--tone:#72d7f1;transition:border-color .12s,background .12s}.part:hover,.part.active{border-color:var(--tone);background:radial-gradient(ellipse,#263c4bde,#0d1b29ee);box-shadow:0 0 15px #76cfe723}.part img{width:96px;height:73px;object-fit:contain;filter:drop-shadow(0 4px 3px #000b);pointer-events:none}.part strong{font-size:13px;font-weight:800;line-height:1.05;text-transform:uppercase;white-space:nowrap;text-shadow:0 2px 3px #000}.part .lvl{font:700 12px monospace;color:var(--tone);margin-top:4px;text-shadow:0 2px 3px #000}.part.engine{width:138px;height:140px}.part.engine img{width:133px;height:109px}.part.engine strong{font-size:15px}.part.engine .lvl{font-size:13px}
.inspector{position:absolute;top:90px;left:956px;width:302px;height:580px;border:1px solid #42586a;border-radius:4px;background:linear-gradient(155deg,#203343,#101a27 60%);padding:14px 15px;overflow:hidden;--selected:#72d7f1}.inspector .eyebrow{font:700 11px monospace;letter-spacing:.7px;display:flex;justify-content:space-between;color:#b6c6d5;border-bottom:1px solid #3c5061;padding-bottom:10px}.inspector .eyebrow span{color:var(--selected)}.big{height:132px;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse,#2d4654 0%,transparent 75%)}.big img{width:100%;height:128px;object-fit:contain;filter:drop-shadow(0 6px 5px #000b)}#slot{font:700 12px monospace;color:var(--selected);letter-spacing:.6px;margin:0 0 4px}#name{font-size:23px;font-style:italic;line-height:1.02;text-transform:uppercase;margin:0 0 7px;font-weight:900;letter-spacing:-.6px}#desc{font-size:15px;color:#b9c8d7;line-height:1.3;margin:0;height:61px;overflow:hidden}.table{height:89px;margin-top:4px}.stat{height:29px;display:flex;align-items:center;justify-content:space-between;gap:5px;border-bottom:1px solid #304354;font-size:13px;color:#b3c2d2}.stat b{font:700 13px monospace;color:#f4f9fe;text-align:right}.previewLabel{font:11px monospace;letter-spacing:1px;color:#93a9bc;margin:3px 0 7px}.levels{display:flex;gap:5px}.levels button{font:700 13px monospace;flex:1;height:46px;border:1px solid #41596e;border-radius:4px;background:#111f2c}.levels button.on{background:var(--selected);border-color:var(--selected);color:#07131c}.support{position:absolute;bottom:0;left:0;right:0;padding:10px 15px 11px;border-top:1px solid #354b5e;background:#111f2c;height:102px}.support h3{font:700 11px monospace;letter-spacing:.6px;color:#a6bbcf;margin:0 0 6px}.support p{font-size:12px;line-height:1.28;color:#c4d0dc;margin:0}.support p b{color:#ffbe81}.status{display:flex;align-items:center;gap:9px;font:11px monospace;color:#a9bccd;margin-top:8px}.bar{flex:1;height:4px;background:#2c4050}.bar i{height:100%;display:block;background:#72d7f1}.footer{position:absolute;left:24px;right:24px;bottom:16px;display:flex;justify-content:space-between;font:11px monospace;color:#89a0b3}.portraitNote{display:none}

:host{position:absolute;inset:0;z-index:9999;display:block;touch-action:none;background:#05080c}
.stage{height:690px}.reset{min-width:110px;height:52px;font-size:19px;margin-left:10px;text-transform:uppercase}
#dyno{background:#82dff2;color:#091824}.heading p{font-size:16px}.part strong{font-size:15px}.part .lvl{font-size:14px}
.map svg{opacity:.75}.map svg g[stroke-width="2"]{opacity:.55}
.part strong,.part .lvl{background:#0b1723d9;padding:2px 4px;border-radius:3px}
#desc{height:auto;font-size:17px}.table{margin-top:12px}.stat,.stat b{font-size:15px}.stat{height:33px}
.support p{font-size:15px}.support{height:111px}.support h3,.eyebrow,#slot{font-size:14px}
.big{height:146px}.big img{height:140px}.legend{font-size:14px}.controls{font-size:13px}

.cal .logo,.cal .legend,.cal .controls,.cal .boost{display:none}
.cal .heading{margin:0;padding:0;border:0}.cal .heading h1{font-size:22px}
.cal .heading p{max-width:380px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cal .reset{min-width:0;font:700 17px Arial;text-transform:none;padding:0 16px;margin-left:7px}
.cal button:disabled{opacity:.48;cursor:default}
.cal .primary{background:#80e9d1;color:#092332}
.cal .part[data-tune]{border:2px solid #61dcbb;background:#102a30}
.cal .part[data-tune="locked"]{border:1px dashed #91a2b0;background:#11202e}
.cal .part[data-tune="pending"]{border-color:#60b8ff;background:#142f50}
.cal .part[data-tune] .lvl{font-size:12px;white-space:nowrap;padding:2px 0}.cal .part[data-alert]{box-shadow:inset 0 0 0 3px var(--alert)}
.cal .part.active{outline:3px solid white;outline-offset:1px}
.cal .map{top:5px}.cal .mapTop{display:none}
#notice{position:absolute;bottom:0;left:0;right:0;height:60px;background:#142536;padding:10px 16px;font:600 17px/20px Arial;color:#d5edff}
.cal .editable .big,.cal .editable #desc,.cal .editable .table{display:none}
.cal .editable #slot{margin-top:18px}.cal .editable #name{font-size:22px;height:48px}
#adjust{font-size:17px;color:#bfd4e4}
#adjust .step{display:flex;align-items:center;justify-content:space-between;margin:12px 0;color:white}
#adjust button{width:64px;height:62px;background:#213f53;border:1px solid #76d5f0;border-radius:6px;font-size:31px}
#adjust p{margin:8px 0;height:48px}
#adjust .stat{height:38px}
.cal .support{height:107px}.cal #boostText{font-size:15px}
</style><main class="stage" id="stage">
<header class="topbar"><div class="logo">TOKYO <b>SHIFT</b></div><div class="heading"><h1>DIAGNOSTICS</h1><p></p></div><div class="boost"><small>AVAILABLE BOOST</small><span id="boostHead">1.38 bar</span></div><button class="reset" id="reset">Back to Dyno</button></header>
<section class="diagram" aria-label="Vehicle underside schematic"><div class="grid"></div><div class="mapTop"><b>UNDERSIDE SCHEMATIC</b><span>FRONT &nbsp; → &nbsp; REAR</span></div>
<div class="map" id="canvas">
<svg viewBox="0 0 922 520" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="bodyGlow" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#263d4f" stop-opacity=".78"/><stop offset=".5" stop-color="#112635" stop-opacity=".5"/><stop offset="1" stop-color="#263d4f" stop-opacity=".78"/></linearGradient><pattern id="tread" width="8" height="15" patternUnits="userSpaceOnUse"><path d="M0 0 L8 7M0 8L8 15" stroke="#52677b" stroke-width="1" opacity=".6"/></pattern></defs>
<!-- Vehicle silhouette and four road contact patches -->
<g fill="#0a121b" stroke="#668298" stroke-width="2">
<rect x="145" y="42" width="106" height="64" rx="14"/><rect x="145" y="417" width="106" height="64" rx="14"/><rect x="671" y="42" width="106" height="64" rx="14"/><rect x="671" y="417" width="106" height="64" rx="14"/>
</g><g fill="url(#tread)" opacity=".7"><rect x="151" y="48" width="94" height="51" rx="10"/><rect x="151" y="424" width="94" height="51" rx="10"/><rect x="677" y="48" width="94" height="51" rx="10"/><rect x="677" y="424" width="94" height="51" rx="10"/></g>
<path d="M73 112 Q45 137 44 199 L44 321 Q45 388 73 410 L135 431 145 401 251 401 264 441 660 441 672 401 777 401 788 431 847 417 Q887 399 891 354 L891 166 Q887 121 847 103 L788 90 777 122 672 122 660 82 264 82 251 122 145 122 135 90Z" fill="url(#bodyGlow)" stroke="#6d8da4" stroke-width="2"/>
<path d="M63 169L99 137H126M63 352L99 385H126M797 135H850L873 168M797 389H850L873 352" fill="none" stroke="#6f8ea3" stroke-width="2" opacity=".7"/>
<g stroke="#4b697e" fill="none" stroke-width="7" opacity=".55"><path d="M266 116H655M266 407H655M98 154H151M98 369H151M780 155H847M780 367H847"/><path d="M197 96V425M724 96V425"/></g>
<g fill="#152532" stroke="#456175" stroke-width="1.5" opacity=".8"><path d="M313 203L327 183H547L570 224V296L547 336H327L313 317Z"/><path d="M583 223H680V297H583Z"/><path d="M79 210L102 187H165V335H102L79 315Z"/><path d="M780 207H856V315H780Z"/></g>
<!-- Axles, driveshaft tunnel, and AWD front transfer path -->
<g fill="none" stroke-linecap="round"><path d="M197 105V417M724 105V417" stroke="#91a9b8" stroke-width="5" opacity=".55"/><path d="M485 260H724" stroke="#d5ae76" stroke-width="5" opacity=".7"/><path d="M724 277V333" stroke="#ffc17b" stroke-width="2" stroke-dasharray="5 6" opacity=".65"/><path d="M735 260H817" stroke="#7b91a5" stroke-width="2" stroke-dasharray="6 6" opacity=".5"/></g>
<!-- Colour-coded functional paths: offset around the chassis for legibility -->
<g fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
<path d="M150 170L150 186H267V171M267 171V191H90V213M90 320V345H220V324" stroke="#72d7f1" opacity=".85"/>
<path d="M221 319L267 336V367M267 367H327L343 386H416M518 407H565L597 358H785L833 394" stroke="#f18f80" opacity=".9"/>
<path d="M280 268H302M410 268H418M522 268H670" stroke="#ffc17b" stroke-width="3"/>
<path d="M380 165V192H250V211M842 165V185H492V165M492 165V194H268V209" stroke="#bc9aff" stroke-dasharray="5 5" opacity=".75"/>
<path d="M604 165V192H665V202M724 185V355" stroke="#8cd7ad" stroke-dasharray="5 6" opacity=".45"/>
</g>
</svg>
</div><div class="legend"><span style="--c:#72d7f1">Induction</span><span style="--c:#f18f80">Exhaust</span><span style="--c:#ffc17b">Drivetrain</span><span style="--c:#bc9aff">Control / NOS</span><span style="--c:#8cd7ad">Chassis</span></div><div class="controls">TAP PART TO INSPECT</div></section>
<aside class="inspector" id="inspector"><div class="eyebrow">PART INSPECTOR <span id="insType">INDUCTION</span></div><div class="big"><img id="large" alt=""></div><div id="slot"></div><h2 id="name"></h2><p id="desc"></p><div class="table" id="stats"></div><div class="support"><h3>ENGINEERING CHECK</h3><p id="supportText"></p><div class="status"><span id="boostText"></span><div class="bar"><i id="bar"></i></div></div></div></aside>

</main>`;

export function openDiagnostics(scene,id,saved,restore,calibrate=false) {
  calibrate = calibrate && scene.facilityTier >= 3 && !scene.isRentalSession && scene.dynoUiMode === 'stage3Tuning';
  const state = JSON.parse(JSON.stringify(saved));
  const base = cars[id];
  const {car,engine} = buildDynoCar(id,state);
  const levels = {...getEngineTuning(state), ...getDrivetrainTuning(state), ...getChassisTuning(state), ...getExhaustNosTuning(state)};
  const nos = getNosEquipment(base,state);
  if (nos.factory || nos.legacy) {
    levels.nosKit = nos.equippedShots;
    levels.nitrousShot = nos.equippedPowerHp >= 75 ? 3 : nos.equippedPowerHp >= 50 ? 2 : 1;
  }
  const host = document.createElement('div');
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = template;
  const find = selector => root.querySelector(selector);
  const buttons = new Map();
  const boost = Number(car.maximumBoost || 0);
  const limiter = car.engineering?.limitingHardware;
  find('.heading p').textContent = base.name + ' · ' + (base.engineModel || engine.name);
  find('#boostHead').textContent = boost ? boost.toFixed(2)+' bar' : 'N/A';
  find('#supportText').textContent = limiter && limiter !== 'none' ? 'Boost limited by '+limiter+'.' :
    car.engineering && boost ? 'Boost request supported.' : 'Current vehicle configuration';
  find('#boostText').textContent = car.powerKW+' kW  /  '+car.torqueNm+' Nm  /  '+Math.round(car.vehicleMassKg)+' kg';
  find('.bar').remove();
  function inspect(key) {
    const [, , ,group,label,desc] = layout.find(row => row[0]===key);
    const spec = defs[key].levels[levels[key]];
    const isNos = key==='nosKit' || key==='nitrousShot';
    const button = buttons.get(key);
    if (calibrate) scene.stage3Part = key;
    for(const b of buttons.values()) {
      b.classList.toggle('active',b===button);
      b.setAttribute('aria-pressed',String(b===button));
    }
    find('#inspector').style.setProperty('--selected',tones[group]);
    find('#large').src = button.querySelector('img').src;
    find('#slot').textContent = label.toUpperCase()+' / '+button.querySelector('.lvl').textContent;
    find('#insType').textContent = '';
    find('#name').textContent = isNos && (nos.factory || nos.legacy) ? nos.type+' NOS' :
      key==='turbo' && !boost ? 'Naturally aspirated' : spec.name;
    find('#desc').textContent = desc;
    const stats = isNos ? [['Capacity',nos.equippedShots+' shots'],['Shot power',nos.equippedPowerHp+' hp'],['Status',nos.active?'Enabled':nos.usable?'Disabled':'Unavailable']] :
      key==='engine' ? [['Redline',engine.redlineRPM+' rpm'],['Output',car.powerKW+' kW']] :
      group==='air'||key==='ecu' ? [['Max boost',boost.toFixed(2)+' bar'],['Redline',engine.redlineRPM+' rpm']] :
      group==='ex' ? [['Part mass',spec.massDelta+' kg'],['Torque',car.torqueNm+' Nm']] : [['Effect',spec.benefit]];
    const table = find('#stats');
    table.textContent='';
    for(const [name,value] of stats) {
      const row = document.createElement('div');
      row.className='stat';
      row.textContent=name;
      const strong=document.createElement('b');
      strong.textContent=value;
      row.appendChild(strong);
      table.appendChild(row);
    }

    if (calibrate) refreshCalibration();
  }

  const keys = {ecu:'ecuBias',turbo:'boostBias',gearbox:'gearBias'};
  const eligible = getStage3CalibrationEligibility(state);
  const applied = normaliseStage3Calibration(state);
  let notice, adjust, apply, test, pending;
  function setupCalibration(){
    find('#stage').classList.add('cal');
    find('.heading h1').textContent='STAGE III  /  DIAGNOSTICS';
    notice=document.createElement('div');
    notice.id='notice';
    find('.diagram').appendChild(notice);
    adjust=document.createElement('div');
    adjust.id='adjust';
    find('#inspector').appendChild(adjust);
    const action=(label,handler)=>{
      const b=document.createElement('button');
      b.className='reset';
      b.textContent=label;
      b.onclick=handler;
      find('.topbar').insertBefore(b,find('#reset'));
      return b;
    };
    action('Graphs',()=>{close();scene.showCalibrationReference()});
    action('Presets',()=>{close();scene.openStage3PresetManager()});
    action('Reset tune',()=>{
      scene.stage3PendingTune=normaliseStage3Calibration({});
      scene.stage3StatusMessage='';
      refreshCalibration();
    });
    apply=action('Apply',()=>{close();scene.saveStage3Tuning()});
    test=action('Apply & Test',()=>{
      const mode=scene.stage3Part==='gearbox'?'drivetrain':'power';
      close();
      if(pending) scene.saveStage3Tuning(mode);
      else scene.exitCalibration(mode);
    });
    test.classList.add('primary');
    inspect(scene.stage3Part || 'ecu');
  }

  function refreshCalibration(){
    const part=scene.stage3Part;
    const key=keys[part];
    const tune=scene.stage3PendingTune;
    const changes=[];
    for(const [id,k] of Object.entries(keys)){
      const dirty=eligible[k] && tune[k]!==applied[k];
      const b=buttons.get(id);
      b.setAttribute('data-tune',!eligible[k]?'locked':dirty?'pending':'ready');
      b.querySelector('.lvl').textContent=!eligible[k]?'LV 3 REQUIRED':(dirty?'* ':'')+getStage3CalibrationOption(k,tune[k]).label;
      if(dirty)changes.push(id.toUpperCase());
    }
    pending=changes.length>0;
    apply.disabled=!pending;
    const run=part==='gearbox'?'Drivetrain':'Power';
    test.textContent=(pending?'Apply & Test':'Test')+' · '+run;
    notice.textContent=pending?'Pending changes · '+changes.join(' / ')+'     —     Applying clears the official rating. Back discards edits.':
      scene.stage3StatusMessage || 'Select ECU, Turbo or Gearbox to calibrate. Each requires its Level 3 upgrade.';
    const preview=buildDynoCar(id,{...state,stage3Calibration:{...tune}}).car;
    const eng=preview.engineering;
    const limitKey={'engine internals':'engine','fuel / ECU':'ecu','charge cooling':'intercooler'}[eng?.limitingHardware];
    const near=eng?.requestedBoost>0 && eng.supportedBoost>0 && eng.requestedBoost>=0.95*eng.supportedBoost;
    const alert=limitKey || (near?'turbo':null);
    if(alert){
      const target=buttons.get(alert);
      target.setAttribute('data-alert','true');
      target.style.setProperty('--alert',limitKey?'#ff776b':'#f6bb62');
      find('#supportText').textContent=limitKey?'Base boost limited by '+eng.limitingHardware+'.':'Base boost within 5% of hardware limit.';
    }
    find('#boostText').textContent=preview.powerKW+' kW  ·  '+preview.torqueNm+' Nm  ·  '+Number(preview.maximumBoost||0).toFixed(2)+' bar';
    find('.support h3').textContent=pending?'ESTIMATED OUTPUT':'CURRENT OUTPUT';
    find('#inspector').classList.toggle('editable',!!key);
    adjust.replaceChildren();
    if(!key)return;
    find('#slot').textContent=part.toUpperCase()+'  /  LV '+levels[part];
    if(!eligible[key]){
      adjust.textContent='Install the Level 3 '+part+' upgrade in the garage to unlock this calibration.';
      return;
    }
    const option=getStage3CalibrationOption(key,tune[key]);
    adjust.innerHTML='<div id="current"></div><div class="step"><button aria-label="Previous setting">−</button><b></b><button aria-label="Next setting">+</button></div><p></p>';
    adjust.querySelector('#current').textContent='Applied · '+getStage3CalibrationOption(key,applied[key]).label;
    adjust.querySelector('b').textContent=option.label;
    adjust.querySelector('p').textContent=option.detail;
    adjust.querySelectorAll('button').forEach((b,i)=>{
      const value=tune[key]+(i?1:-1);
      b.disabled=Math.abs(value)>2;
      b.onclick=()=>{
        tune[key]=value;
        scene.stage3StatusMessage='';
        refreshCalibration();
      };
    });
    const metrics=part==='gearbox'?
      [['First gear',c=>c.gearRatios[0].toFixed(2)],['Top gear',c=>c.gearRatios[c.gearRatios.length-1].toFixed(2)]]:
      part==='turbo'?[['Boost (bar)',c=>Number(c.maximumBoost||0).toFixed(2)],['Onset (rpm)',c=>c.boostOnsetRPM]]:
      [['Power (kW)',c=>c.powerKW],['Torque (Nm)',c=>c.torqueNm]];
    for(const [label,get] of metrics){
      const row=document.createElement('div');
      row.className='stat';
      row.textContent=label;
      const value=document.createElement('b');
      value.textContent=get(car)+' → '+get(preview);
      row.appendChild(value);
      adjust.appendChild(row);
    }
  }
  for(const [key,x,y,group,label] of layout) {
    const level=levels[key];
    const b=document.createElement('button');
    b.className='part'+(key==='engine'?' engine':'');
    b.style.left=x+'px';
    b.style.top=y+'px';
    b.style.setProperty('--tone',tones[group]);
    const img=document.createElement('img');
    img.alt='';
    const motor=({stockEngineEJ207:'ej207_gc8',stockEngine13BT:'13bt',stockEngine4AGE:'4age',stockEngine4G63T:'4g63t',stockEngineB16B:'b16b',stockEngineRB26DETT:'rb26dett'})[base.visual?.engineKey];
    img.src=key==='engine' ? (motor?'assets/Engines/'+motor+'.png':'assets/Tuning/Categories/tuning_engine.png') :
      'assets/Tuning/Parts/'+(files[key]||key)+'_l'+level+(key==='turbo'&&!level?(base.maximumBoost?'_stock':'_na'):'')+'.png';
    const title=document.createElement('strong');
    title.textContent=label;
    const tag=document.createElement('span');
    tag.className='lvl';
    tag.textContent=(key==='nosKit'||key==='nitrousShot') && (nos.factory||nos.legacy) ? nos.type :
      level?'LV '+level:(key==='nosKit'||key==='nitrousShot'?'NONE':'STOCK');
    b.append(img,title,tag);
    b.onclick=()=>inspect(key);
    buttons.set(key,b);
    find('#canvas').appendChild(b);
  }
  if (calibrate) setupCalibration();
  else inspect('engine');
  const shell=document.getElementById('game-shell');
  function fit(){
    const scale=Math.min(shell.clientWidth/1280,shell.clientHeight/690);
    find('#stage').style.transform='translate(-50%,-50%) scale('+scale+')';
  }
  function close(){
    window.removeEventListener('resize',fit);
    observer?.disconnect();
    scene.events.off('shutdown',close);
    host.remove();
    restore();
  }
  const observer=window.ResizeObserver ? new ResizeObserver(fit) : null;
  find('#reset').onclick=()=>{
    if(calibrate && pending && !window.confirm('Discard pending calibration changes?')) return;
    close();
    if(calibrate) scene.exitCalibration();
  };

  scene.events.once('shutdown',close);
  shell.appendChild(host);
  fit();
  observer?.observe(shell);
  window.addEventListener('resize',fit);
}
