import {signature, currentTune, bounded, channels} from '../data/signatureCalibration.js';
import {heroArt} from './HeroArt.js';
import {specialistArt,pipeLayers} from './SpecialistArt.js?v=20270102-r841';
import {engineCanvas,engineSpriteURL} from './EngineArt.js?v=20270102-r835';
import {powertrain} from './PowertrainLayout.js?v=20270102-r834';
import { cars } from '../data/cars.js?v=20261026-r687';
import { buildDynoCar, getDynoPoint } from '../data/dyno.js?v=20270102-r841';
import { getEngineTuning, ENGINE_TUNING_PARTS } from '../data/tuning.js?v=20261026-r687';
import { getDrivetrainTuning, getChassisTuning, getExhaustNosTuning,
  DRIVETRAIN_TUNING_PARTS, CHASSIS_TUNING_PARTS, EXHAUST_NOS_TUNING_PARTS } from '../data/secondaryTuning.js?v=20261026-r687';
import { getNosEquipment } from '../data/nosEquipment.js';

const partDefs = {...ENGINE_TUNING_PARTS,...DRIVETRAIN_TUNING_PARTS,...CHASSIS_TUNING_PARTS,...EXHAUST_NOS_TUNING_PARTS};
export const components = [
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

const files = {weightReduction:'weight_reduction',nosKit:'nos_kit',nitrousShot:'nitrous_shot',exhaust:'engine_exhaust'};
const body="<g fill=\"#0a121b\" stroke=\"#668298\" stroke-width=\"2\">\n<rect x=\"145\" y=\"42\" width=\"106\" height=\"64\" rx=\"14\"/><rect x=\"145\" y=\"417\" width=\"106\" height=\"64\" rx=\"14\"/><rect x=\"671\" y=\"42\" width=\"106\" height=\"64\" rx=\"14\"/><rect x=\"671\" y=\"417\" width=\"106\" height=\"64\" rx=\"14\"/>\n</g><g fill=\"url(#tread)\" opacity=\".7\"><rect x=\"151\" y=\"48\" width=\"94\" height=\"51\" rx=\"10\"/><rect x=\"151\" y=\"424\" width=\"94\" height=\"51\" rx=\"10\"/><rect x=\"677\" y=\"48\" width=\"94\" height=\"51\" rx=\"10\"/><rect x=\"677\" y=\"424\" width=\"94\" height=\"51\" rx=\"10\"/></g>\n<path d=\"M73 112 Q45 137 44 199 L44 321 Q45 388 73 410 L135 431 145 401 251 401 264 441 660 441 672 401 777 401 788 431 847 417 Q887 399 891 354 L891 166 Q887 121 847 103 L788 90 777 122 672 122 660 82 264 82 251 122 145 122 135 90Z\" fill=\"url(#bodyGlow)\" stroke=\"#6d8da4\" stroke-width=\"2\"/>\n<path d=\"M63 169L99 137H126M63 352L99 385H126M797 135H850L873 168M797 389H850L873 352\" fill=\"none\" stroke=\"#6f8ea3\" stroke-width=\"2\" opacity=\".7\"/>\n<g stroke=\"#4b697e\" fill=\"none\" stroke-width=\"7\" opacity=\".55\"><path d=\"M266 116H655M266 407H655M98 154H151M98 369H151M780 155H847M780 367H847\"/><path d=\"M197 96V425M724 96V425\"/></g>\n<g fill=\"#152532\" stroke=\"#456175\" stroke-width=\"1.5\" opacity=\".8\"><path d=\"M313 203L327 183H547L570 224V296L547 336H327L313 317Z\"/><path d=\"M583 223H680V297H583Z\"/><path d=\"M79 210L102 187H165V335H102L79 315Z\"/><path d=\"M780 207H856V315H780Z\"/></g>\n";
const defs="<defs><linearGradient id=\"bodyGlow\" x1=\"0\" x2=\"0\" y1=\"0\" y2=\"1\"><stop stop-color=\"#263d4f\" stop-opacity=\".78\"/><stop offset=\".5\" stop-color=\"#112635\" stop-opacity=\".5\"/><stop offset=\"1\" stop-color=\"#263d4f\" stop-opacity=\".78\"/></linearGradient><pattern id=\"tread\" width=\"8\" height=\"15\" patternUnits=\"userSpaceOnUse\"><path d=\"M0 0 L8 7M0 8L8 15\" stroke=\"#52677b\" stroke-width=\"1\" opacity=\".6\"/></pattern><pattern id=\"grid\" width=\"27\" height=\"27\" patternUnits=\"userSpaceOnUse\"><path d=\"M27 0H0V27\" stroke=\"#243747\" stroke-width=\"1\" fill=\"none\"/></pattern></defs>";
export function openDiagnostics(scene,id,saved,restore,calibrate=false,paddock=null) {
  calibrate = Boolean(calibrate && (paddock ? typeof paddock.apply === 'function' : scene.facilityTier >= 3 && !scene.isRentalSession && scene.dynoUiMode === 'stage3Tuning'));
  const dynoActions=calibrate&&!paddock;
  let saveError='';
  const state = JSON.parse(JSON.stringify(saved));
  const base = cars[id];
  const original = buildDynoCar(id,state);
  const levels = {...getEngineTuning(state), ...getDrivetrainTuning(state), ...getChassisTuning(state), ...getExhaustNosTuning(state)};
  const nos = getNosEquipment(base,state);
  if (nos.factory || nos.legacy) {
    levels.nosKit = nos.equippedShots;
    levels.nitrousShot = nos.equippedPowerHp >= 75 ? 3 : nos.equippedPowerHp >= 50 ? 2 : 1;
  }
  const keys=['ecuBias','boostBias','gearBias'], parts=['ecu','turbo','gearbox'];
  const hero=signature(base), eligibility=channels(base,state);
  const applied=currentTune(base,state);
  const unlocked=keys.map(key=>calibrate && eligibility[key]);
  let sel=paddock?0:Math.max(0,parts.indexOf(scene.stage3Part));
  const tune=keys.map((key,i)=>unlocked[i]?bounded(base,paddock?applied:scene.stage3PendingTune||applied)[key]:applied[key]);
  const dirty=()=>keys.some((key,i)=>unlocked[i]&&applied[key]!==tune[i]);
  const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
  const escapeText=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const pixel=(x,y,t,n,c='#eefaff')=>`<text x="${x}" y="${y}" font-family="Silkscreen, monospace" font-size="${n}" fill="${c}">${t}</text>`;
  const car={...powertrain(base,components),title:base.shortName||base.name,id,na:!original.car.maximumBoost};
  if(hero)for(const [key] of components)if(!['nosKit','nitrousShot'].includes(key))levels[key]=3;
  const art={[id]:engineSpriteURL(base.engine,levels.engine)};
  for(const [k] of components)if(k!=='engine')art[k]='assets/Tuning/Parts/'+(files[k]||k)+'_l'+levels[k]+(k==='turbo'&&!levels[k]?'_stock':'')+'.png';
  const {parts:custom,notes,pipes}=hero?heroArt(base):specialistArt(base,state,levels,!car.na);
  const piping=pipeLayers(car.layout,pipes);
  const fallback=new Map();
  for(const [key,item] of Object.entries(custom)){
    if(key==='engine'||!item.url)continue;
    fallback.set(item.url,{key,url:art[key]});
    art[key]=item.url;
  }
  const levelName=k=>['nosKit','nitrousShot'].includes(k)&&!nos.usable?'NONE':levels[k]?'LV '+levels[k]:'STOCK';
  function metrics(build){
    const {car:c,engine:e}=build;
    return {...build,p:c.powerKW,q:c.torqueNm,m:c.maximumBoost||0,o:c.boostOnsetRPM||1800,r:c.boostRampRPM||4300,rat:c.gearRatios,lo:e.idleRPM,hi:e.redlineRPM,lim:c.engineering?.limitingHardware};
  }
  const a=metrics(original);
  let b=a, rpm=Math.round((a.lo+a.hi)/2),phase=0,play=false,detail='',graph=false;
  const host=document.createElement('div');
  host.style.cssText='position:absolute;inset:0;z-index:11000;background:#09121d;touch-action:none;user-select:none;-webkit-user-select:none';
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML='<style>:host{-webkit-text-size-adjust:100%;text-size-adjust:100%}svg{width:100%;height:100%;display:block;font-family:Rajdhani,monospace}g[data-act]{cursor:pointer}text{pointer-events:none}</style><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1400 800">'+defs+'<g id="view"></g></svg>';
  const svg=shadow.querySelector('svg'),root=shadow.querySelector('#view');
  // Older WebKit builds may fail to decode an engine WebP inside SVG.
  root.addEventListener('error', event => {
    const image = event.target;
    const originalPart=fallback.get(image.getAttribute('href'));
    if(originalPart){
      art[originalPart.key]=originalPart.url;
      image.setAttribute('href',originalPart.url);
      image.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',originalPart.url);
      return;
    }
    if (image.getAttribute('href') !== art[id] || !art[id].includes('.webp')) return;
    art[id] = engineCanvas(base.engine,levels.engine).toDataURL();
    image.setAttribute('href', art[id]);
    image.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',art[id]);
  }, true);
const white='#f1f6fa',muted='#a3b4c6',gold='#ffc057',cyan='#55e2ff',blue='#419cff',red='#ff806d',violet='#c096ff',mint='#46ebbf',gray='#233344'
const rec=(x,y,w,h,c,r=6,s='none')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${s}"/>`
const txt=(x,y,t,n=17,c=white,align='start',bold=600)=>`<text x="${x}" y="${y}" font-size="${n+1}" font-weight="${bold}" fill="${c}" text-anchor="${align}">${escapeText(t)}</text>`
const path=(d,c,w=2,extra='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" ${extra}/>`
const btn=(id,x,y,w,h,t,fill=gray,c=white,n=17)=>{
  const nav=['graph','saved','back','reset','apply','test'].includes(id) && t!=='×';
  const size=nav?Math.min(14,Math.floor((w-12)/t.length)):n;
  const label=nav
    ? `<text x="${x+w/2}" y="${y+h/2+size*.35}" font-family="Silkscreen, monospace" font-size="${size}" text-anchor="middle" fill="${c}">${escapeText(t)}</text>`
    : txt(x+w/2,y+h/2+n*.35,t,n,c,'middle',700);
  return `<g data-act="${id}">${rec(x,y,w,h,fill)}${label}</g>`;
}
const pic=(key,x,y,w,h)=>`<image x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" href="${art[key]}" xlink:href="${art[key]}"/>`
function point(v,r){return getDynoPoint(v,r,v.m*Math.pow(clamp((r-v.o)/Math.max(1200,v.r),0,1),1.18))}
function flow(){
let p=point(b,rpm),f=rpm/b.hi,boost=p.boostBar/2.5,pow=p.powerKW/b.p,at=Object.fromEntries(car.layout.map(([k,x,y])=>[k,[x,y]])),[ex,ey]=at.engine,[gx,gy]=at.gearbox,[dx,dy]=at.differential,lines=''
function route(points,c,v,space=37){let d='M'+points.map(k=>(at[k]||k).join(' ')).join('L'),weight=1.5+5*Math.min(1,v);lines+=path(d,'#09131f',weight+4)+path(d,c,weight,'opacity=".56"')+path(d,c,weight,'stroke-dasharray="9 '+space+'" stroke-dashoffset="'+(-phase*(v+.3)% (space+9))+'"')}
if(car.na)route(['intake','engine'],cyan,f)
else{route(['intake','turbo'],cyan,f);route(['turbo','intercooler','engine'],blue,boost)}
route(['ecu','engine'],violet,.22+f*.45,23)
if(nos.active)route(['nosKit','nitrousShot','engine'],mint,.08,56)
route(['engine','clutch'], '#ff982e',pow)
route(['clutch','gearbox',[gx,dy],'differential'],gold,pow,34-tune[2]*6)
for(let x of car.label.includes('AWD')?[197,724]:[car.label.includes('FWD')?197:724]){
if(dx!==x)route(['gearbox',[gx,344],[x,344],[x,268]],gold,pow*.7)
for(let y of [78,447])route([[x,dx===x?dy:268],[x,y]],gold,pow*.7,32-tune[2]*6)}
route(['engine','headers','exhaust',[car.layout.find(r=>r[0]==='exhaust')[1]+60,352],[796,352],'muffler'],red,.12+pow*.88)
return lines}
function meter(){
let p=point(b,rpm),k=(rpm-b.lo)/(b.hi-b.lo),x=193+k*692,s=btn('play',42,682,57,64,play?'Ⅱ':'▶',cyan,'#071820',24)+txt(118,666,'RPM SWEEP',16,cyan)+txt(906,667,Math.round(rpm).toLocaleString('en-US')+' RPM',24,white,'end')
s+=rec(193,709,692,8,'#354455',4)+rec(193,709,692*k,8,cyan,4)+rec(820,709,65,8,red,4)+rec(x-8,696,16,34,white,5)+txt(118,719,'RPM',18)+txt(192,753,b.lo,15,muted)+txt(885,753,b.hi,15,red,'end')+txt(540,758,Math.round(p.powerKW)+' kW     /     '+Math.round(p.torqueNm)+' Nm     /     '+p.boostBar.toFixed(2)+' bar',21,cyan,'middle')
return s+'<rect data-act="slide" x="170" y="677" width="740" height="69" fill="transparent"/>'}
function curves(){
let s=rec(46,150,863,448,'#0c1927',10,'#435165')+txt(74,191,'POWER DELIVERY    /    kW',22)+txt(570,191,'Applied',17,muted)+txt(681,191,'Preview',17,cyan)+btn('graph',830,162,58,45,'×')
if(sel===2){s=s.replace('POWER DELIVERY    /    kW','GEAR RATIOS');for(let i=0;i<b.rat.length;i++){let x=115+i*760/b.rat.length;for(let [v,c,off] of [[a,muted,0],[b,cyan,39]]){let h=v.rat[i]*65;s+=rec(x+off,514-h,34,h,c,3)+txt(x+off+17,503-h,v.rat[i].toFixed(2),14,c,'middle')}s+=txt(x+36,544,'G'+(i+1),18,white,'middle')}return s+txt(480,575,'Higher ratio = shorter gear',17,muted,'middle')}let top=Math.ceil(Math.max(a.p,b.p)/100)*100
for(let i=0;i<=4;i++)s+=path('M135 '+(510-i*67)+'H865',gray,1)+txt(118,515-i*67,top*i/4,15,muted,'end')
for(let [v,c] of [[a,muted],[b,cyan]]){let d='';for(let i=0;i<=100;i++)d+=(i?'L':'M')+(135+i*7.3)+' '+(510-point(v,v.lo+(v.hi-v.lo)*i/100).powerKW/top*268);s+=path(d,c,4)}
return s+path('M'+(135+730*(rpm-b.lo)/(b.hi-b.lo))+' 230V510',gold,2)+txt(135,544,b.lo+' rpm',17,muted)+txt(864,544,b.hi+' rpm',17,muted,'end')+txt(500,575,'Estimated full-load curve  /  '+Math.round(point(b,rpm).powerKW)+' kW at '+Math.round(rpm)+' rpm',18,cyan,'middle')}
function enginePlate(x,y){
  if(!custom.engine?.url)return '';
  const url=custom.engine.url;
  return `<image x="${x+12}" y="${y-9}" width="44" height="26" pointer-events="none" href="${url}" xlink:href="${url}"/>`;
}
function render(){
rpm=clamp(rpm,b.lo,b.hi)
let s=rec(0,0,1400,800,'#09121d',0)+rec(0,0,1400,86,'#111f30',0)+pixel(28,52,'TOKYO SHIFT',24,gold)+path('M250 20V66','#405265')+pixel(272,40,'DIAGNOSTICS',20)+txt(272,65,hero?'SIGNATURE / SEALED':car.label.toUpperCase(),16,muted)+txt(735,51,car.title,Math.min(21,Math.floor(620/car.title.length)),white,'middle')+btn('graph',934,17,132,52,graph?'SCHEMATIC':'GRAPH')+(dynoActions?btn('saved',1078,17,141,52,'SAVED RUNS'):'')+btn('back',1231,17,145,52,paddock?'BACK TO PADDOCK':'BACK TO DYNO',gray,white,16)
s+=rec(20,104,921,678,'#101f2e',10,'#2b4055')+rec(21,105,919,520,'url(#grid)')+txt(41,140,'FRONT',15,muted)+txt(916,140,'REAR',15,muted,'end')
s+='<g transform="translate(20 104)">'+body+piping+'<g id="flow">'+flow()+'</g>'
let order=['ecu','turbo','gearbox']
for(let [k,x,y,group,label] of car.layout){
if(car.na&&['turbo','intercooler'].includes(k))continue
let eng=k==='engine',active=order[sel]===k,limit=({'charge cooling':'intercooler','engine internals':'engine','fuel / ECU':'ecu'})[b.lim]===k,col=limit?red:active?cyan:white
s+='<g data-act="part-'+k+'">'+rec(x-(eng?64:54),y-58,eng?128:108,113,active?'#12374c':limit?'#351f2b':'transparent',10,limit||active?col:'none')+pic(eng?car.id:k,x,eng?y-22:y-12,eng?160:108,eng?128:90)+(eng?enginePlate(x,y):"")+rec(x-52,y+31,104,23,'#0b1723',4)+txt(x,y+48,label.toUpperCase(),15,col,'middle',700)+txt(x,y+68,custom[k]?.brand||levelName(k),14,custom[k]?gold:active?cyan:muted,'middle')+'</g>'
}
s+='</g>'
;['Air','Boost','Power','Drive','Exhaust','ECU','NOS'].forEach((n,i)=>{s+=rec(48+i*125,605,18,5,[cyan,blue,'#ff982e',gold,red,violet,mint][i])+txt(75+i*125,613,n,16,muted)})
s+=path('M40 632H920',gray)+'<g id="meter">'+meter()+'</g>'
s+=rec(959,104,420,678,'#132232',10,'#2b4055')+pixel(982,142,'CALIBRATION',19)+txt(1354,141,!calibrate?'READ ONLY':dirty()?'PENDING':'APPLIED',15,gold,'end')
let names=['ECU','Turbo','Gearbox'],ends=[['Midrange','Top end'],['Early','Late'],['Close','Wide']]
for(let i=0;i<3;i++){
let y=158+i*98,locked=!unlocked[i]
s+=txt(983,y+22,names[i],19,sel===i?cyan:white)+txt(1354,y+22,locked?(!calibrate?(paddock?.lockReason||'Stage III facility required'):car.na&&i===1?'No turbo installed':'Level 3 required'):tune[i]===0?(hero?'Signature':'Balanced'):ends[i][+(tune[i]>0)]+' +'+Math.abs(tune[i]),17,locked?muted:cyan,'end')
if(locked)s+=txt(983,y+58,'LOCKED',16,muted);else for(let j=hero?-1:-2;j<=(hero?1:2);j++){let on=tune[i]===j;s+=btn('set'+i+(j+2),hero?982+126*(j+1):982+76*(j+2),y+32,hero?120:70,49,hero?(j?ends[i][+(j>0)]:'Signature'):Math.abs(j)===2?ends[i][+(j>0)]:['−1','0','+1'][j+1],on?cyan:'#26394d',on?'#091621':white,14)}
}
s+=txt(983,476,'PEAK ESTIMATES',15,muted)+txt(1220,476,'Applied',15,muted,'end')+txt(1352,476,'Preview',15,cyan,'end')
;[['Power · kW',v=>v.p],['Torque · Nm',v=>v.q],['Boost · bar',v=>v.m.toFixed(2)],['Onset · rpm',v=>v.m?v.o:'—'],['1st / top',v=>v.rat[0].toFixed(2)+' / '+v.rat[v.rat.length-1].toFixed(2)]].forEach(([n,get],i)=>{let y=507+31*i;s+=txt(983,y,n,17)+txt(1220,y,get(a),17,muted,'end')+txt(1352,y,get(b),17,get(b)!=get(a)?cyan:white,'end')})
s+=txt(983,670,b.lim&&b.lim!=='none'?'Base boost limited by '+b.lim:'No base boost restriction flagged',16,b.lim&&b.lim!=='none'?red:mint)
if(calibrate){
s+=txt(983,695,saveError|| (dirty()?'Applying clears the official dyno rating.':!paddock&&scene.stage3StatusMessage?.startsWith('APPLIED')?'Tune applied. Official rating cleared.':'Tap a part or select a calibration setting.'),16,saveError?red:dirty()?gold:muted)
s+=btn('reset',982,713,90,51,hero?'RESTORE':'RESET')+btn('apply',1080,713,paddock?277:89,51,paddock?'APPLY & RETURN':'APPLY',gray,dirty()?white:muted)+(dynoActions?btn('test',1177,713,180,51,(dirty()?'APPLY + ':'')+(sel===2?'DRIVE TEST':'POWER TEST'),gold,'#181611',16):'')
}else s+=txt(983,728,'Tap a component to inspect it.',19,cyan)
if(detail && (custom[detail]||notes[detail])){
  const label=car.layout.find(r=>r[0]===detail)[4];
  const model=hero?null:detail==='engine'?base.engineModel:partDefs[detail]?.levels[levels[detail]]?.name;
  const title=custom[detail]?.name||model||label;
  const lines=[label.toUpperCase()+' / '+(hero?'SEALED':levelName(detail))+(custom[detail]&&model?' / '+model:''),...(notes[detail]||[])];
  const y=580-60-lines.length*24;
  s+=rec(46,y,860,590-y,'#071725',9,'#53718a')+txt(70,y+32,title,21,gold)+btn('close',832,y+10,55,43,'×');
  lines.forEach((line,i)=>{s+=txt(70,y+60+i*24,line,17,i?white:cyan)});
}else if(detail){let row=car.layout.find(r=>r[0]===detail);s+=rec(46,451,860,138,'#071725',9,'#53718a')+txt(70,490,row[4].toUpperCase()+'  /  '+levelName(detail)+'  /  '+(partDefs[detail]?.levels[levels[detail]]?.name||base.engineModel||base.engine),20,cyan)+btn('close',832,463,55,43,'×');let words=row[5].split(' '),line='',y=529;for(let w of words){if(line.length+w.length>68){s+=txt(70,y,line,17);line='';y+=25}line+=w+' '}s+=txt(70,y,line,17)}
return s+'<g id="curves">'+(graph?curves():'')+'</g>'}

  function paint(){
    if(calibrate){
      const pending=Object.fromEntries(keys.map((key,i)=>[key,tune[i]]));
      if(!paddock){
        scene.stage3Part=parts[sel];
        scene.stage3PendingTune=pending;
      }
      b=dirty()?metrics(buildDynoCar(id,{...state,[hero?'signatureCalibration':'stage3Calibration']:pending})):a;
    }
    root.innerHTML=render();
  }
  function update(){
    shadow.querySelector('#flow').innerHTML=flow();
    shadow.querySelector('#meter').innerHTML=meter();
    if(graph)shadow.querySelector('#curves').innerHTML=curves();
  }
  let timer,closed=false;
  function close(){
    if(closed)return;
    closed=true;
    clearInterval(timer);
    scene.events.off('shutdown',close);
    host.remove();
    restore();
  }
  function action(k){
    detail='';
    if(k==='back'){
      if(dirty()&&!window.confirm('Discard pending calibration changes?'))return;
      close();
      if(dynoActions)scene.exitCalibration();
      return;
    }
    if(k==='saved'&&dynoActions){close();scene.showCalibrationReference();return}
    if(k.startsWith('part-')){
      const key=k.slice(5),i=parts.indexOf(key);
      if(i>=0)sel=i;
      if(i<0||!unlocked[i]||custom[key]||notes[key])detail=key;
      graph=false;
    }
    if(k.startsWith('set')&&unlocked[+k[3]]){
      sel=+k[3]; tune[sel]=+k[4]-2;graph=false;
      saveError='';
      if(!paddock)scene.stage3StatusMessage='';
    }
    if(k==='reset'){saveError='';unlocked.forEach((ok,i)=>{if(ok)tune[i]=0});}
    if(calibrate&&paddock&&k==='apply'){
      if(!dirty())return;
      try{
        paddock.apply(Object.fromEntries(keys.map((key,i)=>[key,tune[i]])));
      }catch(error){
        saveError='SAVE FAILED // RETRY';
        paint();
        return;
      }
      close();
      return;
    }
    if(dynoActions&&(k==='apply'||k==='test')){
      if(!dirty()&&k==='apply')return;
      const mode=k==='test'?(sel===2?'drivetrain':'power'):null;
      close();
      if(dirty())scene.saveStage3Tuning(mode);
      else scene.exitCalibration(mode);
      return;
    }
    if(k==='graph')graph=!graph;
    if(k==='play'){play=!play;if(rpm>=b.hi)rpm=b.lo}
    paint();
  }
  let dragging=null;
  function slide(e){
    const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;
    const x=pt.matrixTransform(svg.getScreenCTM().inverse()).x;
    rpm=b.lo+(b.hi-b.lo)*clamp((x-193)/692,0,1);
    update();
  }
  svg.onpointerdown=e=>{
    const key=e.target.closest('[data-act]')?.dataset.act;
    if(key!=='slide'||dragging!==null)return;
    svg.setPointerCapture(e.pointerId);dragging=e.pointerId;play=false;slide(e);
  };
  svg.onpointermove=e=>{if(e.pointerId===dragging)slide(e)};
  svg.onlostpointercapture=svg.onpointerup=svg.onpointercancel=e=>{if(e.pointerId===dragging)dragging=null};
  svg.onclick=e=>{
    const k=e.target.closest('[data-act]')?.dataset.act;
    if(k&&k!=='slide')action(k);
  };
  paint();
  scene.events.once('shutdown',close);
  document.getElementById('game-shell').appendChild(host);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  timer=setInterval(()=>{
    if(document.hidden||dragging!==null)return;
    phase+=5;
    if(play){
      rpm+=(b.hi-b.lo)/96;
      if(rpm>=b.hi){rpm=b.hi;play=false}
      update();
    }else if(!graph&&!reduced.matches){
      shadow.querySelectorAll('#flow [stroke-dasharray]').forEach(el=>{
        el.setAttribute('stroke-dashoffset',Number(el.getAttribute('stroke-dashoffset'))-Number(el.getAttribute('stroke-width')));
      });
    }
  },1000/12);
}
