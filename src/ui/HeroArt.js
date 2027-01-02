// Display-only equipment. Profiles follow engine IDs across liveries and crew aliases.
const endurance={intake:'airbox',gearbox:'sequential',ecu:'raceecu',suspension:'racecoil',clutch:'clutch',turbo:'twins'};
const rally={suspension:'rallycoil',differential:'rallydiff',turbo:'rallyturbo',gearbox:'sequential',intake:'airbox'};
const works={gearbox:'worksbox',ecu:'worksecu',muffler:'exhaust',differential:'worksdiff',intake:'airbox'};
const profiles={
 rb26_mines:["MINE'S",'Response twins and VX-ROM mapping pair with a six-speed box.',{turbo:'twins',ecu:'rom',gearbox:'gear'}],
 c30a_esprit:['ESPRIT','Dry carbon and twin turbos surround a mid-mounted V6.',{turbo:'twins',weightReduction:'carbon',suspension:'coil'}],
 f20c_amuse:['AMUSE','Titanium exhaust sections carry flow from the turbo F20C.',{exhaust:'exhaustTi',muffler:'muffler',intake:'intake',turbo:'boost'}],
 '2jz_topsecret':['TOP SECRET','The high-flow single turbo feeds a long-geared 2JZ build.',{turbo:'flow',intercooler:'cooler',intake:'airbox'}],
 '13brew_amemiya':['RE AMEMIYA','Charge piping and a high-flow cooler feed the twin-rotor 13B.',{intake:'rotary',intercooler:'cooler'}],
 ej20_zerosports:['ZERO/SPORTS','Launch gearing and an AWD differential suit the flat-four.',{differential:'lsd',suspension:'rallycoil'}],
 '4g63_jun_hyper_lemon':['JUN','A 2.2-litre 4G63 drives all four wheels through five gears.',{engine:'complete',clutch:'clutch',turbo:'boost'}],
 b18c_spoon:['SPOON','A boosted B18C and close gearing drive the front wheels.',{ecu:'raceecu',suspension:'coil',differential:'lsd'}],
 '13brew_veilside':['VEILSIDE','A single turbo feeds the Fortune’s rotary intake.',{intake:'rotary',muffler:'exhaust',ecu:'raceecu'}],
 flat6_rwb:['RWB','The rear-mounted turbo flat-six puts weight over the driven axle.',{muffler:'exhaust',suspension:'racecoil',differential:'worksdiff'}],
 vr38_lb:['LBWK R35','The twin-turbo VR38 drives a rear transaxle and AWD system.',{...works,turbo:'twins'}],
 c32b_gt500:['MUGEN','The naturally aspirated V6 uses short ratios to stay high in the rev range.',{...endurance,intake:'trumpets'}],
 ej22g_collector:['22B RALLY','A 2.2-litre boxer pairs with an AWD rally differential.',rally],
 '4g63_rally_evo6':['GROUP A','A compact turbo and short final drive favour corner exits.',{...rally,clutch:'clutch'}],
 r26b_787b:['MAZDA 55','Four rotors breathe through open trumpets without a turbo.',{...endurance,intake:'trumpets'}],
 r36v_gtone:['TS020','Twin turbochargers feed the mid-mounted Toyota V8.',endurance],
 vrh35l_r390:['R390 GT1','The mid-mounted Nissan V8 delivers torque through six gears.',endurance],
 arkon_ginza_rb26_240z:['DENZAKI','The one-off RB26 swap pairs twin turbos with rear-wheel drive.',{...works,turbo:'gold',clutch:'clutch',weightReduction:'carbon'}]
};
const specialist=new Set(['rom','gear','carbon','coil','exhaustTi','muffler','intake','boost','flow','cooler','lsd','complete']);
const names={intake:'Induction',ecu:'Engine Management',turbo:'Turbo',intercooler:'Charge Cooler',
 clutch:'Competition Clutch',gearbox:'Transmission',differential:'Differential',weightReduction:'Lightweight Chassis',
 suspension:'Suspension',tyres:'Tyres',headers:'Exhaust Manifold',exhaust:'Exhaust',muffler:'Rear Silencer'};
const labels={rom:'VX-ROM ECU',gear:'Response Gearbox',twins:'Twin Turbos',gold:'Gold Twin Turbos',flow:'High-Flow Turbo',
 rotary:'Rotary Plenum',trumpets:'Intake Trumpets',exhaustTi:'Titanium Exhaust',muffler:'Titanium Muffler',
 carbon:'Dry Carbon Panels',cooler:'Thermal-Flow Cooler',lsd:'Launch LSD',sequential:'Sequential Gearbox',airbox:'Carbon Airbox'};
export function heroArt(car){
  const id=car.engine;
  const [brand,description,art]=profiles[id]||['LBWK','Full Works hardware with a sealed '+car.gearRatios.length+'-speed setup.',
    /lbwk_r3[24]_/.test(id)?{...works,turbo:'twins'}:works];
  const parts={},notes={},pipes=[];
  const details={
    engine:description,
    gearbox:car.gearRatios.length+' gears / Signature final drive '+car.finalDriveRatio.toFixed(2),
    turbo:'Signature boost ceiling '+car.maximumBoost.toFixed(2)+' bar.',
    ecu:'Signature redline '+car.engineRedlineRPM+' RPM. Adjust the torque curve in Calibration.',
    weightReduction:'Complete build mass '+car.vehicleMassKg+' kg.',
    differential:'Distributes torque to the driven wheels during launch.',
    clutch:'Transfers torque from the '+car.engineModel.split(' //')[0]+' to the gearbox.',
    intake:car.maximumBoost?'Feeds the compressor inlet.':'Feeds the engine directly without a compressor.',
    intercooler:'Cools compressed air before it reaches the engine.',
    tyres:'Transmit the launch load to the road.',
    suspension:'Controls weight transfer as the car accelerates.',
    headers:'Collect exhaust gases at the engine outlet.',
    exhaust:'Carries exhaust gases to the rear section.',
    muffler:'The final section of the '+brand+' exhaust system.'
  };
  for(const [key,label] of Object.entries({...names,engine:car.engineModel})){
    if(!car.maximumBoost && ['turbo','intercooler'].includes(key))continue;
    const file=art[key];
    const folder=specialist.has(file)?'Specialist':'Hero';
    const url=file?'assets/Tuning/'+folder+'/'+(file==='exhaustTi'?'exhaust':file)+'.webp':null;
    parts[key]={brand:file||key==="engine"?brand:"SPEC",url,name:key==='engine'?label:brand+' '+(labels[file]||label)};
    notes[key]=[details[key]];
  }
  if(id==='13brew_amemiya')pipes.push(['turbo','intercooler','charge']);
  if(id==='ej20_zerosports')pipes.push(['intake','turbo','duct']);
  return {parts,notes,pipes};
}
