// Original vector masters, rasterised once per game. The same engraved cups
// appear at full size on the strip and in miniature in the Office.
const designs = {
  shutoSpeed: {
    enamel:'#ca253d', inscription:'SHUTO SPEED',
    bowl:'M68 92 H332 L291 179 Q270 228 200 271 Q130 228 109 179 Z',
    handles:'M102 110 L23 53 L57 145 L143 204',
  },
  tokyoTechnical: {
    enamel:'#147eaf', inscription:'TOKYO TECHNICAL', silver:true,
    bowl:'M101 48 H299 L278 193 L200 275 L122 193 Z',
    handles:'M116 81 H55 L73 181 L158 229',
  },
  triDrive: {
    enamel:'#048879', inscription:'TRI-DRIVE',
    bowl:'M85 50 L146 101 L200 24 L254 101 L315 50 L281 203 L200 275 L119 203 Z',
    handles:'M115 130 L44 79 L79 192 L157 226',
  },
  teamGrandPrix: {
    enamel:'#294f99', inscription:'TEAM GRAND PRIX', silver:true,
    bowl:'M57 97 H343 Q332 241 200 264 Q68 241 57 97',
    handles:'M82 115 C-10 53 8 204 145 208',
  },
  tokyoMasters: {
    enamel:'#843667', inscription:'TOKYO MASTERS',
    bowl:'M104 40 H296 C244 137 358 214 200 275 C42 214 156 137 104 40',
    handles:'M130 95 Q-8 5 61 150 Q93 205 141 211',
  },
  tokyo: {
    enamel:'#c91e38', inscription:'TOKYO CHAMPION',
    bowl:'M70 58 H330 C312 154 322 219 200 274 C78 219 88 154 70 58',
    handles:'M99 88 C-17 -15 0 155 92 181 Q119 187 141 198',
  },
};
const gold=['#743508','#ffcf55','#fffbd4','#ef9d21','#8e4109','#ffe493','#fff9be','#984000'];
const silver=['#37435d','#dbe8ff','#ffffff','#99afca','#46556c','#d7e3ff','#ffffff','#46526b'];

export function trophyTexture(scene,id,silhouette=false) {
  const key='award-'+id+(silhouette?'-locked':'');
  if(scene.textures.exists(key))return key;
  const {enamel,inscription,bowl,handles,silver:chrome}=designs[id];
  const texture=scene.textures.createCanvas(key,600,660);
  const c=texture.getContext();
  c.scale(1.5,1.5);
  c.lineJoin='round';
  const metal=(left,right,colors=gold)=>{
    const g=c.createLinearGradient(left,0,right,0);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  };
  const draw=(path,fill,stroke='#371e16',width=3)=>{
    const p=new Path2D(path);
    if(fill){c.fillStyle=fill;c.fill(p);}
    c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p);
  };
  const brass=metal(141,259),body=metal(70,330,chrome?silver:gold);
  // Fluted stem and polished stepped lacquer foot.
  draw('M173 248 H227 Q213 311 255 331 H145 Q187 311 173 248',brass);
  draw('M165 278 H235 V295 H165 Z',brass);
  draw('M138 325 H262 L277 345 H123 Z',metal(123,277));
  draw('M105 344 H295 L310 412 H90 Z',metal(90,310,['#080d19','#41506a','#111827','#080c16','#354053']));
  draw('M89 408 H311 V424 H89 Z',metal(89,311));
  draw('M109 359 H291 V394 H109 Z',metal(109,291));
  c.fillStyle='#27170a';c.font='900 16px sans-serif';c.textAlign='center';
  c.fillText(inscription,200,382,162);
  for(const side of [1,-1]){
    c.save();
    if(side<0){c.translate(400,0);c.scale(-1,1);}
    if(id==='tokyo'){
      draw('M43 72 Q29 141 53 221 L26 203 L11 228 Q3 128 43 72',
        metal(9,53,['#740f2e','#ff5463','#b21839']),'#64132d');
      draw('M48 78 Q29 123 73 204 L54 199 L52 220 Q9 149 48 78',
        metal(27,73,silver),'#505463');
    }
    draw(handles,null,'#5d2c0e',22);
    draw(handles,null,metal(20,145),16);
    draw(handles,null,'#ffefa4',3);
    c.restore();
  }
  draw(bowl,body);
  c.save();
  c.clip(new Path2D(bowl));
  draw('M40 63 Q209 153 362 58 L362 85 Q200 179 40 91Z','#fffbd9aa','#fff7d9',2);
  draw('M50 174 Q200 245 350 174 V210 Q200 300 50 210Z','#4d1c044f','#ffedab',3);
  c.restore();
  if(id!=='triDrive'){
    const [,x,y,right]=bowl.match(/^M(\d+) (\d+) H(\d+)/);
    draw('M'+(x-5)+' '+y+' H'+(+right+5)+' v16 H'+(x-5)+' Z',metal(+x,+right));
  }
  // Enamel sun and chevrons framed in a pair of gold laurels.
  for(const side of [1,-1]){
    c.save();c.translate(200,164);c.scale(side,1);
    for(let i=0;i<7;i++){
      c.rotate(.23);
      draw('M58 0 Q80 -4 75 -21 Q59 -16 58 0', '#ffe392','#865017',1.5);
    }
    c.restore();
  }
  draw('M145 164 a55 55 0 1 0 110 0 a55 55 0 1 0 -110 0',brass);
  draw('M155 164 a45 45 0 1 0 90 0 a45 45 0 1 0 -90 0',enamel);
  draw(id==='tokyo'?'M200 125 L210 151 H238 L216 169 L224 195 L200 179 L176 195 L184 169 L162 151 H190 Z':
    'M172 168 L200 136 L228 168 H212 L200 155 L188 168 Z M172 190 L200 160 L228 190 H211 L200 179 L189 190 Z',
    '#fff4bf','#803511',1.5);
  // Phaser's setTintFill is WebGL-only. Preserve the alpha mask on Canvas too.
  if(silhouette){
    c.globalCompositeOperation='source-in';
    c.fillStyle='#273950';
    c.fillRect(0,0,400,440);
  }
  texture.refresh();
  return key;
}
