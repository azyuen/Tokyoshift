import { PRO_CIRCUIT_TROPHIES } from '../data/proCircuit.js?v=20261030-r741';
import { getInGamePlayerDisplayName } from '../data/characterDisplayName.js?v=20261024-r677';
import { trophyTexture } from './TrophyArt.js?v=finale1';

export function prestigeAward(circuit,eventId) {
  if(!eventId)return null;
  const result=circuit?.trophyHistory?.find(r=>r.id===eventId);
  if(result?.placing!==1)return null;
  return PRO_CIRCUIT_TROPHIES.find(t=>t.id===result.trophyId)||null;
}

export function tokyoAward(circuit) {
  const state=circuit.activeChampionship;
  if(!state?.completed||state.devBypass||state.championId!=='player:driver'||
    !circuit.championshipSettledIds.includes(state.id))return null;
  const result=circuit.championshipHistory.find(r=>r.id===state.id);
  if(!result?.playerChampion||result.championId!==state.championId)return null;
  return {id:'tokyo',label:'TOKYO CHAMPION'};
}

// One clock choreographs a close-up, a pull-back to the winners and the
// falling paper. A tap or Enter cuts straight to the underlying saved results.
export function playAwardCeremony(s,{award,cast,background,onContinue}) {
  const c=s.registry.get('proCircuit');
  const tokyo=award.id==='tokyo';
  const motion=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const stage=s.add.container(0,0).setDepth(320);
  const add=node=>{stage.add(node);return node;};
  const rect=(x,y,w,h,color,alpha=1)=>add(s.add.rectangle(x,y,w,h,color,alpha));
  const words=(x,y,text,size,color,width,headline=false)=>{
    const node=add(s.add.text(x,y,text,{
      fontFamily:headline?'"Exo 2",sans-serif':'"Rajdhani",sans-serif',
      fontStyle:headline?'900 italic':'700',color,stroke:'#070c17',strokeThickness:4,
    }).setFontSize(size).setOrigin(.5));
    if(node.width>width)node.setScale(width/node.width);
    return node;
  };
  const hit=rect(780,420,1560,840,0x081322).setInteractive({useHandCursor:true});
  if(s.textures.exists(background))add(s.add.image(780,420,background).setDisplaySize(1560,840));
  rect(780,420,1560,840,0x051126,.55);
  const rays=add(s.add.graphics());
  const portraits=[];
  const loaded=cast.filter(key=>key&&s.textures.exists(key));
  // Captain first in cast, painted last in the foreground.
  const positions=loaded.length===4?[407,104,737,580]:
    loaded.length===3?[411,161,664]:loaded.length===2?[500,255]:[410];
  for(let i=loaded.length-1;i>=0;i--){
    const actor=add(s.add.image(positions[i],866,loaded[i]).setOrigin(.5,1));
    actor.setScale(Math.min((i?707:835)/actor.height,(i?342:445)/actor.width));
    portraits.push(actor);
  }
  const focus=loaded.length?1170:780;
  const shade=rect(780,420,1560,840,0x050914);
  const trophy=add(s.add.image(780,420,trophyTexture(s,award.id)));
  const paper=add(s.add.graphics());
  const wording=[
    words(focus,556,award.label,65,'#ffe3a3',730,true),
    words(focus,638,String(getInGamePlayerDisplayName(s.registry)||'YOU').toUpperCase(),43,'#ffffff',680,true),
    words(focus,700,(c.playerTeamName||'GMG RACING').toUpperCase()+'   /   '+
      (tokyo?'TITLE NO. '+c.tokyoChampionWins:'WIN NO. '+c.trophyWins[award.id]),25,'#ffe3a3',680),
  ];
  rect(780,30,1560,60,0x060d1b);
  rect(780,60,1560,2,0xffd37d);
  words(780,31,'SEASON '+c.season+'     /     '+(tokyo?'TOKYO CHAMPIONSHIP':'PRESTIGE TROPHY')+'     /     AWARD CEREMONY',22,'#ffdf9b',1390);
  rect(780,808,1560,64,0x060d1b);
  words(780,808,'TAP TO CONTINUE   ›',23,'#ffffff',620,true);

  const clamp=x=>Math.min(1,Math.max(0,x));
  const render=ms=>{
    const t=clamp((ms-1050)/850),pull=t*t*(3-2*t);
    shade.setAlpha(.76*(1-pull));
    const x=780+(focus-780)*pull,y=421-126*pull+120*(1-clamp(ms/550))**3;
    trophy.setPosition(x,y).setScale(.96-.31*pull);
    rays.clear().fillStyle(0xffdf8d,.15);
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16+ms*.00008;
      rays.fillTriangle(x,y,x+1800*Math.cos(a),y+1800*Math.sin(a),
        x+1800*Math.cos(a+.048),y+1800*Math.sin(a+.048));
    }
    portraits.forEach((p,i)=>{
      const reveal=clamp((ms-1100-i*95)/500);
      p.setAlpha(reveal).setY(866+70*(1-reveal));
    });
    wording.forEach((p,i)=>p.setAlpha(clamp((ms-1700-i*150)/400)));
    paper.clear();
    const colors=[0xffd15c,0xfff6cf,0xe83b55,0x80ddff];
    for(let i=0;i<104;i++){
      const age=(ms-1600-i*21)/1000;
      if(age<0)continue;
      const px=i*617%1560+50*Math.sin(age*3+i),py=age*(195+i%8*28)-10;
      if(py>850)continue;
      paper.fillStyle(colors[i%4],.92).fillRect(px,py,5+4*Math.cos(age*8+i),13);
    }
    const sparkle=clamp(1-Math.abs(ms-730)/470);
    paper.fillStyle(0xffffff,.96);
    if(!sparkle)return;
    const sx=x+180*trophy.scaleX,sy=y-154*trophy.scaleY;
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,dx=Math.cos(a)*sparkle,dy=Math.sin(a)*sparkle;
      paper.fillTriangle(sx-9*dy,sy+9*dx,sx+9*dy,sy-9*dx,sx+dx*90,sy+dy*90);
    }
  };
  let closed=false;
  const start=s.time.now;
  const update=()=>{
    const elapsed=s.time.now-start;
    render(elapsed);
    if(elapsed>8500)s.events.off('update',update);
  };
  const close=()=>{
    if(closed)return;
    closed=true;
    s.events.off('update',update);
    s.events.off('shutdown',close);
    s.input.keyboard?.off('keydown-ENTER',advance);
    if(s._proOverlayClose===close)s._proOverlayClose=null;
    stage.destroy();
  };
  const advance=()=>{
    if(closed||s.time.now-start<320)return;
    close();
    onContinue();
  };
  hit.on('pointerdown',advance);
  s.input.keyboard?.on('keydown-ENTER',advance);
  s.events.once('shutdown',close);
  render(motion?0:3400);
  if(motion)s.events.on('update',update);
  return close;
}
