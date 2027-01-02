import {getInstalledSpecialistTuning, getTunerOption} from '../data/tunerShops.js';

// These are display descriptors only. Order gives the advanced turbo precedence.
export function specialistArt(base,state,levels,boosted) {
  const parts={}, notes={}, pipes=[];
  const result={parts,notes,pipes};
  if(base.collector || base.tuningLocked || state.collector || state.immutable || state.tuningLocked)
    return result;
  const installed=new Set(getInstalledSpecialistTuning(state));
  function active(id){
    const option=getTunerOption(id);
    if(!installed.has(id)||!option)return false;
    return Object.entries(option.requirements).every(([group,needs])=>
      group==='specialist'?needs.every(active):Object.entries(needs).every(([key,min])=>
        levels[key]>=min && (boosted || !['turbo','intercooler'].includes(key))));
  }
  function part(key,file,name,brand){
    parts[key]={url:'assets/Tuning/Specialist/'+file+'.webp',name,brand};
  }
  function note(key,name){(notes[key] ||= []).push(name)}
  if(active('espritDryCarbon'))part('weightReduction','carbon','ESPRIT Dry Carbon Package','ESPRIT');
  if(active('espritAeroBalance'))part('suspension','coil','ESPRIT Aero-Spec Suspension','ESPRIT');
  if(active('amuseTitaniumFlow')){
    part('exhaust','exhaust','Amuse Titanium Exhaust','AMUSE');
    part('muffler','muffler','Amuse Titanium Muffler','AMUSE');
  }
  if(active('amuseHighRpmBreathing')){
    part('intake','intake','Amuse High-RPM Intake','AMUSE');
    note('ecu','Amuse High-RPM');
  }
  if(active('topSecretBoostControl')){
    part('turbo','boost','Top Secret Boost-Control Turbo','TOP SECRET');
    note('ecu','Top Secret Boost Control');
  }
  if(active('topSecretChargeFlow')){
    part('turbo','flow','Top Secret High-Flow Turbo','TOP SECRET');
    note('intercooler','Top Secret Charge Flow');
  }
  if(active('minesVxRom'))part('ecu','rom',"Mine's VX-ROM ECU","MINE'S");
  if(active('minesResponsePackage')){
    part('gearbox','gear',"Mine's Response Transmission","MINE'S");
    note('intake',"Mine's Response");
  }
  if(active('reAmemiyaCoolingFlow'))part('intercooler','cooler','RE Amemiya Thermal-Flow Intercooler','RE AMEMIYA');
  if(active('reAmemiyaTurboResponse')){
    pipes.push(['turbo','intercooler','charge']);
    note('turbo','RE Amemiya Boost Response Piping');
    note('ecu','RE Amemiya Response');
  }
  if(active('zeroSportsAwdLaunch')){
    part('differential','lsd','ZERO/SPORTS Launch-Spec LSD','ZERO/SPORTS');
    note('tyres','ZERO/SPORTS Traction & Launch');
  }
  if(active('zeroSportsBoxerResponse')){
    pipes.push(['intake','turbo','duct']);
    note('intake','ZERO/SPORTS Power Delivery Duct');
    note('ecu','ZERO/SPORTS Power Delivery');
  }
  const rotary=/^(12a|13b|r26b)/i.test(base.engine);
  if(active('junBottomEndBlueprint'))part('engine','block',rotary?'JUN Blueprinted Rotor Assembly':'JUN Blueprinted Long Block','JUN');
  if(active('junHeadCamPackage')){
    if(parts.engine)note('engine',parts.engine.name);
    part('engine','head',rotary?'JUN Rotary Porting':'JUN Head & Cam Package','JUN');
  }
  if(active('junCompleteEngineSetup'))part('engine','complete',rotary?'JUN Complete Rotary':'JUN Complete Engine','JUN');
  for(const [id,key] of [['espritTotalSetup','suspension'],['amuseCompleteFlowSetup','exhaust'],
      ['topSecretVmaxSetup','turbo'],['minesCompleteResponse','gearbox'],
      ['reAmemiyaCircuitRotary','intercooler'],['zeroSportsCompleteSetup','differential']])
    if(active(id))note(key,getTunerOption(id).name);
  return result;
}

export function pipeLayers(layout,pipes){
  const points=Object.fromEntries(layout.map(([k,x,y])=>[k,[x,y]]));
  return pipes.map(([from,to,file])=>{
    const [x,y]=points[from], [u,v]=points[to];
    const width=Math.hypot(u-x,v-y)-64;
    const angle=Math.atan2(v-y,u-x)*180/Math.PI;
    const url='assets/Tuning/Specialist/'+file+'.webp';
    return `<image pointer-events="none" transform="translate(${(x+u)/2} ${(y+v)/2}) rotate(${angle})" x="${-width/2}" y="-11" width="${width}" height="22" preserveAspectRatio="none" href="${url}" xlink:href="${url}"/>`;
  }).join('');
}
