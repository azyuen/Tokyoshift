// The game's crew and demo variants share the corresponding motor IDs.
// Keep exceptions explicit so a turbo conversion never moves the motor.
const mid = new Set(['3sgte_sw20','c30a','c30a_esprit','c32b_gt500','r26b_787b','vrh35l_r390','r36v_gtone']);
const frontDrive = new Set(['b16b','b16a','b16a_ef8','b18c','b18c_spoon','6a12_mivec','klze','h22a_types','6g72_magna','d16z6']);
const cross = new Set(['4g63t_galant_vr4','4g63t_evo5','4g63t_evo6','4g63t_gsx','4g63_jun_hyper_lemon','4g63_rally_evo6','3sgte','bpt','6g72tt']);
export function powertrain(car,rows){
  const id=car.engine;
  const rear=id==='flat6_rwb', middle=mid.has(id), ff=frontDrive.has(id);
  const awd=car.drivenAxleWeightFraction===1;
  const transverse=ff||cross.has(id)||['3sgte_sw20','c30a','c30a_esprit'].includes(id);
  const mount=rear?'Rear':middle?'Mid':'Front';
  const drive=ff?'FWD':awd?'AWD':'RWD';
  const label=mount+' · '+(transverse?'transverse':'longitudinal')+' · '+drive;
  // Keep the front of the car at left. Space crowded transaxle components
  // around the shaft with short leaders so each remains separately tappable.
  const points=middle||rear ? {
    intake:[600,130],turbo:[716,130],intercooler:[832,130],ecu:[486,130],
    nosKit:[85,130],nitrousShot:[372,130],weightReduction:[258,130],
    suspension:[197,268],tyres:[197,407],
    engine:[rear?825:552,268],clutch:[688,268],gearbox:[rear?565:806,268],
    differential:[724,407],headers:[463,407],exhaust:[585,407],muffler:[843,407]
  } : ff || (transverse&&awd) ? {
    differential:[197,407],headers:[321,407],exhaust:[487,407],engine:[222,268],
    clutch:[355,268],gearbox:[468,268]
  } : id==='vr38_lb'?{gearbox:[604,268]}:{};
  const layout=rows.map(([key,x,y,...rest])=>[key,...(points[key]||[x,y]),...rest]);
  const at=Object.fromEntries(layout.map(([key,x,y])=>[key,[x,y]]));
  const path=(...names)=>'M'+names.map(k=>at[k].join(' ')).join('L');
  const axle=x=>'M'+x+' 103V419';
  const shafts=middle||rear ? path('engine','clutch','gearbox')+'M'+at.gearbox[0]+' 268V343H724V407':
    path('engine','clutch','gearbox')+(ff||transverse?'M468 268V341H197V407':'L724 268')+
    (awd?(transverse?'M468 268H724':'M470 268V345H197V268'):'');
  const air=path('intake','turbo','intercooler','engine');
  const exhaust=middle||rear?'M'+at.engine[0]+' 268V349H463V407H585V358H843V407':
    path('engine','headers','exhaust')+'L560 407L600 354H795L843 407';
  const wire=path('ecu','engine')+path('nosKit','nitrousShot','engine');
  const lines=[[axle(197)+axle(724),'#91a9b8',4],[shafts+(ff||awd?axle(197):'')+(!ff?axle(724):''),'#ffc17b',3],
    [air,'#72d7f1',2],[exhaust,'#f18f80',2],[wire,'#bc9aff',1.6]];
  return {layout,label,lines};
}
