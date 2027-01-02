// Procedural fallback while the selected engine core loads or when offline.
const profiles = {};
function series(type, entries) {
  for(const item of entries.split(/\s+/).filter(Boolean)){
    const [id,paint,turbo='0',badge]=item.split(':');
    profiles[id]={type,paint:'#'+paint,turbo:Number(turbo),badge:badge||id.split('_')[0].toUpperCase()};
  }
}
series('I4',`
4age:b2bec6 d16z6:454852 b16b:d73934 b16a:3b434f b16a_ef8:6f7986 b18c:ba232d b18c_spoon:f7cd2f
f20c:e34b39 f20c_amuse:4894cf:1 h22a_types:ba3038 4g63t:777f87:1 4g63t_late:a92d38:1
4g63t_galant_vr4:626770:1 4g63t_evo5:cd3640:1 4g63t_evo6:af2437:1 4g63t_gsx:8b3841:1
4g63_jun_hyper_lemon:e8c42e:1 4g63_rally_evo6:e74632:1 bpt:8795a2:1 bp_nb:9eacb7
sr20det:c43630:1 sr20det_s15:353d4b:1 3sgte:959da8:1 3sgte_sw20:5d6774:1
g54b_starion:963536:1:G54B lbwk_180sx_fullworks:804abc:1:SR20 lbwk_s15_fullworks:239d90:1:SR20 lbwk_mx5_fullworks:ea8744:0:BP
`);
series('I6',`
rb26dett:525869:2 rb26dett_r34:c82639:2 rb26_mines:acb4bc:2:RB26 arkon_ginza_rb26_240z:377b9d:2:RB26
2jz_topsecret:e3a534:1:2JZ 2jzgte:343944:2 1jzgte:657783:1 1jzgte_soarer:b2b6bc:2
5mge:8090a0 l24:afb4b7 lbwk_240z_fullworks:cc5b24:0:L24 lbwk_a60_fullworks:6e539c:0:5MGE
lbwk_r34_fullworks:3180c1:2:RB26 lbwk_r32_fullworks:973645:2:RB26
`);
series('V6',`
c30a:454e57 c30a_esprit:cb4532:2 c32b_gt500:d63c31 vg30dett:747e92:2 vq35de:959da6
vr38_lb:d45736:2:VR38 6g72tt:ae2925:2 6g72_magna:65727a 6a12_mivec:9e3030 klze:879194 lbwk_z33_fullworks:f29934:0:VQ35
`);
series('V8','r36v_gtone:db3531:2 vrh35l_r390:245bac:2');
series('F4',`
ej207_gc8:bb3930:1 ej207_gf8:9e2b3a:1 ej207_gdb:da4746:1 ej208:707b80:2
ej20_forester:4f6374:1 ej20_zerosports:2e77b1:1 ej22g_collector:2857bd:1 ea82t:a0aaba:1 fa24:393f49
`);
series('F6','flat6_rwb:a04976:0:3.6 eg33:7d8796');
series('R2','12a:aeaaa2 12at:a58964:1 13bt:9a4b44:1 13brew:848f9b:2 13brew_veilside:ee722c:1 13brew_amemiya:318cd2:1 13b_msp:555a6a');
series('R4','r26b_787b:e27231:0:R26B');
export const engineIds=Object.keys(profiles);
export function configuration(id){
  const {type}=profiles[id];
  return ({I:'Inline ',F:'Flat ',V:'V',R:''})[type[0]]+type[1]+(type[0]==='R'?' rotors':'');
}

export function engineCanvas(id,level=0,make=()=>document.createElement('canvas')){
  const {type,paint,turbo,badge}=profiles[id];
  const flat=type[0]==='F', rotary=type[0]==='R', twin=flat||type[0]==='V';
  const n=Number(type[1])/(twin?2:1), L=rotary?54+n*13:65+11*n, W=flat?126:twin?96:68;
  const canvas=make();canvas.width=320;canvas.height=256;
  const c=canvas.getContext('2d');
  c.translate(157,155);c.scale(1.28,1.28);
  const dark='#0c121c',steel='#83919e',bright='#dce6eb',iron='#3e4a59';
  const accent=[steel,'#478cc9','#efad48','#e4503b'][level];
  const P=(x,y,z)=>[x*.84-y*.7,x*.39+y*.47-z];
  const shade=(col,k)=>'#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(col.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('');
  function line(points,color,w=1,fill){
    c.beginPath();points.forEach((p,i)=>c[i?'lineTo':'moveTo'](...p));
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    c.lineWidth=w;c.strokeStyle=color;c.lineJoin='round';c.stroke();
  }
  function box(x,y,z,l,w,h,col){
    const corners=t=>[[x,y],[x+l,y],[x+l,y+w],[x,y+w]].map(([a,b])=>P(a,b,t));
    const [a,b,d,e]=corners(z+h),[,f,g,j]=corners(z);
    line([b,d,g,f],dark,1.4,shade(col,.48));
    line([e,d,g,j],dark,1.4,shade(col,.68));
    line([a,b,d,e],dark,1.4,col);line([e,d,b],shade(col,1.36),.8);
  }
  function pipe(points,w,col=steel){
    const path=points.map(p=>P(...p));
    line(path,dark,w+2);line(path,shade(col,.57),w);
    line(path.map(([x,y])=>[x,y-w*.16]),col,w*.63);
    line(path.map(([x,y])=>[x,y-w*.3]),shade(col,1.6),w*.17);
  }
  function disk(x,y,z,r,color,top=false){
    const [u,v]=P(x,y,z);c.save();c.translate(u,v);
    if(top)c.scale(1,.52);else{c.transform(.73,-.39,0,1,0,0)}
    for(const [size,col] of [[1,dark],[.87,color],[.68,iron],[.52,dark],[.26,bright],[.13,steel]]){
      c.beginPath();c.arc(0,0,r*size,0,Math.PI*2);c.fillStyle=col;c.fill()
    }
    c.restore();
  }
  const X=-L/2,Y=-W/2,H=flat?24:rotary?32:50;
  box(X+7,-21,-26,L-12,42,17,iron);
  box(X,-26,-10,L,52,H+5,steel);
  for(let i=0;i<5;i++)box(X+2,-27,-8+i*6,L-4,54,2,iron);
  if(rotary){
    for(let i=0;i<n;i++){
      const x=X+i*L/n;
      box(x,-32,-13,L/n-2,64,49,steel);
      for(let k=0;k<3;k++)box(x+3+k*4,-33,-10,2,66,48,iron);
      disk(x+L/n*.7,33,11,4,bright,true);
    }
  }
  function bank(y,w,z){
    box(X-1,y,z-12,L+2,w,14,iron);
    box(X,y,z,L,w,9,paint);
    for(const a of [3,w-8])box(X+2,y+a,z+9,L-4,5,3,level>=2?accent:shade(paint,1.15));
    box(X+4,y+w*.5-4,z+9,L-8,8,2,dark);
    for(let i=0;i<n;i++){
      const x=X+(i+.5)*L/n;
      disk(x,y+w/2,z+12,4,level?accent:steel,true);
      for(const v of [1,w-1])disk(x,y+v,z+10,1.8,bright,true);
    }
    const [u,v]=P(X+7,y+w*.5-5,z+13);c.save();c.translate(u,v);c.transform(.84,.39,-.45,.64,0,0);
    c.fillStyle=bright;c.font='bold 8px monospace';c.fillText(badge,0,0,L-15);c.restore();
  }
  // Intake runners behind the head, with machined collars.
  for(let i=0;i<n;i++){
    const x=X+(i+.5)*L/n;
    pipe([[x,Y+8,H-8],[x,Y-6,H-9],[x,Y-12,H+2]],8,steel);
    disk(x,Y-12,H+2,level===3?7:5,level===3?bright:steel,true);
  }
  if(level<3)box(X+2,Y-17,H-4,L-4,12,9,level?accent:iron);
  if(!rotary)bank(Y,twin?28:W,H);
  if(twin||rotary){
    for(let i=0;i<n;i++){
      const x=X+(i+.5)*L/n;
      pipe([[x,Y+20,H],[x,-8,H+13],[x,9,H+13],[x,-Y-17,H]],8,level>=2?bright:steel);
    }
    box(X+6,-11,H+9,L-10,22,10,rotary?paint:iron);
    for(let i=0;i<3;i++)box(X+10,-8+i*6,H+19,L-18,2,1,level?accent:bright);
    if(rotary){
      for(let i=0;i<n;i++){
        const x=X+(i+.5)*L/n;
        pipe([[x,-4,H+13],[x,-14,H+24],[x,-24,H+25]],8,bright);
        disk(x,-24,H+25,7,accent,true);
      }
    }
    if(twin)bank(-Y-28,28,H);
  }
  const side=-Y+2;
  for(let i=0;i<n;i++){
    const x=X+(i+.5)*L/n;
    pipe([[x,side-9,H-9],[x,side+6,H-10],[x,side+11,5],[x*.6,side+11,-6]],7,level===3?'#d4a76d':steel);
  }
  pipe([[X+4,side+11,-6],[L*.37,side+11,-6]],9);
  for(const [y,z,r] of [[0,0,19],[-20,H*.65,12],[19,H*.6,11]])disk(L/2+3,y,z,r,level>=2?accent:steel);
  pipe([[L/2+6,-20,H*.65],[L/2+6,0,-12],[L/2+6,19,H*.6]],3,iron);
  for(let i=0;i<turbo;i++){
    const x=turbo===2?X+19+i*(L-38):L*.15;
    pipe([[x-14,side+9,-5],[x-15,side+12,20],[x,side+12,24]],11);
    disk(x+7,side+13,15,17,bright);
  }
  if(id==='flat6_rwb')disk(0,0,H+24,23,bright,true);
  if(level){
    pipe([[X,side,4],[X-6,side,8],[X-6,side,H+2],[X+4,side-6,H+2]],5,accent);
    box(X+6,Y+3,H+12,10,7,3,accent);
  }
  if(level>=2)pipe([[X,side,H-7],[X,side+5,H+4],[L/2-7,side+5,H+4]],4,accent);
  if(level===3){
    for(let i=0;i<n;i++)disk(X+(i+.5)*L/n,side+5,H+5,3,bright,true);
  }
  return canvas;
}

export function engineSpriteURL(id,level=0){
  return 'assets/EngineCores/'+id+'_l'+level+'.webp';
}

// Keep the synchronous texture key used by both garage previews.
// The existing drawing remains available while loading or if WebP fails.
export function garageEngineKey(scene,car,level=0){
  const textures=scene.textures, id=car?.engine;
  if(!profiles[id] || !textures?.addCanvas)return car?.visual?.engineKey;
  const key='engineArt-'+id+'-'+level;
  if(!textures.exists(key)){
    const canvas=engineCanvas(id,level);
    const texture=textures.addCanvas(key,canvas);
    if(texture && typeof Image!=='undefined'){
      const img=new Image();
      img.onload=()=>{
        if(!textures.exists(key)||textures.get(key)!==texture)return;
        const ctx=canvas.getContext('2d');
        ctx.setTransform(1,0,0,1,0,0);
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(img,0,0);
        texture.refresh();
      };
      img.src=engineSpriteURL(id,level);
    }
  }
  return key;
}
