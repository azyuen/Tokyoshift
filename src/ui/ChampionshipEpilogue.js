import {getCharacterVisualAsset,getCharacterAssetUrl,characters} from '../data/characters.js?v=20261221-r816';
import {getCrewMembers} from '../data/crewSystem.js?v=20261216-r814';
import {getInGamePlayerDisplayName} from '../data/characterDisplayName.js?v=20261024-r677';
import {trophyTexture} from './TrophyArt.js?v=finale1';

function cast(s){
  const player=s.registry.get('playerCharacterId')||'renMizuno';
  const win=id=>getCharacterVisualAsset(id,'win',{proCircuit:true});
  const crew=Object.values(getCrewMembers(s.registry));
  return {player:win(player),crew:crew.map(m=>win(m.characterId)),
    names:crew.map(m=>characters[m.characterId]?.name).filter(Boolean),
    sayaka:getCharacterVisualAsset('sayakaFujieda','trackHappy'),
    aruken:getCharacterVisualAsset('arkonDen','ginzaSuit'),
    daichi:getCharacterVisualAsset('daichiSakamoto','trackHappy')};
}

export function queueEpilogue(s){
  const a=cast(s);
  const images=new Map([
    ['champPair','assets/Characters/Main/arkon_sayaka_holdinghands.png'],
    ['champBay','assets/Meet/Night/yokohama_minato_mirai_night.webp'],
    ['champZ','assets/Cars/stock/240z_stock_body.png'],
  ]);
  for(const v of [a.player,a.daichi,a.sayaka,a.aruken,...a.crew])
    if(v?.path)images.set(v.key,getCharacterAssetUrl(v.path));
  let count=0;
  for(const [key,url] of images)if(!s.textures.exists(key)){
    s.load.image(key,url);count++;
  }
  return count;
}

export function stageAside(controller,page){
  const {scene:s}=controller;
  if(Boolean(page.aside)!==Boolean(controller.quiet)){
    controller.quiet=Boolean(page.aside);
    globalThis.window?.dispatchEvent(new CustomEvent('tokyo-shift-aside',{detail:controller.quiet}));
  }
  controller.memory?.destroy();
  controller.memory=null;
  if(!page.memory||!s.textures.exists('champPair')||!s.textures.exists('champBay'))return;
  const layer=controller.memory=s.add.container(0,0).setDepth(924);
  layer.add(s.add.image(780,420,'champBay').setDisplaySize(1560,840));
  layer.add(s.add.rectangle(780,420,1560,840,0x090b24,.31));
  const pair=s.add.image(780,805,'champPair').setOrigin(.5,1);
  layer.add(pair.setScale(730/pair.height));
  controller.lastAdvanceAt=Date.now()+800;
  if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    s.tweens.add({targets:layer.setAlpha(0),alpha:1,duration:520});
}

// Retain the manga input lock and completion handler until the last card.
export function showEpilogue(controller){
  const s=controller.scene,a=cast(s);
  const name=getInGamePlayerDisplayName(s.registry).toUpperCase();
  const team=s.registry.get('proCircuit')?.playerTeamName||'GMG RACING';
  const frame=s.add.container(0,0).setDepth(980);
  controller.objects.push(frame);
  const add=node=>{frame.add(node);return node;};
  const box=(x,y,w,h,color,alpha=1)=>add(s.add.rectangle(x,y,w,h,color,alpha));
  const text=(x,y,value,size,width,color='#fff7e9',title=false)=>{
    const node=add(s.add.text(x,y,value,{fontFamily:title?'"Exo 2", sans-serif':'Rajdhani, sans-serif',
      fontStyle:title?'900 italic':'700',color,stroke:'#07101b',strokeThickness:4
    }).setFontSize(size).setOrigin(.5));
    if(node.width>width)node.setScale(width/node.width);
  };
  const photo=(key,x,y,h,w)=>{
    if(!key||!s.textures.exists(key))return;
    const sprite=add(s.add.image(x,y,key).setOrigin(.5,1));
    return sprite.setScale(Math.min(h/sprite.height,w/sprite.width));
  };
  const gold='#ffd788';
  const cup=trophyTexture(s,'tokyo');
  const cards=[
    ()=>{
      text(780,67,team.toUpperCase(),61,1350,gold,true);
      const row=[a.aruken,...a.crew].filter(Boolean);
      const gap=Math.min(200,1430/row.length);
      row.forEach((v,i)=>photo(v.key,780+(i-(row.length-1)/2)*gap,547,399,gap*1.25));
      photo(a.sayaka?.key,498,744,453,255);
      photo(a.daichi?.key,1062,744,453,255);
      photo(a.player?.key,780,748,486,285);
      photo(cup,780,750,196,196);
      text(780,121,'TOKYO CHAMPIONS   /   TEAM PHOTO',23,1300);
    },
    ()=>{
      box(780,396,602,722,0xf8ebcd);
      box(780,396,586,706,0x111e36);
      box(780,355,586,426,0x952b41);
      text(780,96,'TOKYO SHIFT',84,549,gold,true);
      text(780,166,'CHAMPIONSHIP SPECIAL    /    COLLECTOR EDITION',19,550);
      photo(a.player?.key,772,738,540,372);
      photo(cup,974,578,201,190);
      box(780,651,586,151,0x050c18,.89);
      text(780,618,name,48,552,'#ffffff',true);
      text(780,684,'TOKYO CHAMPION',54,552,gold,true);
    },
    ()=>{
      text(780,129,'TOKYO SHIFT',92,1200,gold,true);
      text(780,231,'CAREER   /   TOKYO CHAMPION',27,1300);
      text(780,305,name,62,1340,'#fff',true);
      text(780,414,'ENGINEERING    DAICHI SAKAMOTO     /     STRATEGY    SAYAKA FUJIEDA',29,1390);
      text(780,469,'GMG RACING    /    ARUKEN DENZAKI',29,1300);
      for(let i=0;i<2;i++)text(780,558+i*49,a.names.slice(i*4,i*4+4).join('    ·    ').toUpperCase(),27,1400,gold);
      text(780,699,'THANK YOU FOR RACING',39,1280,'#fff',true);
    },
    ()=>{
      text(780,143,'Every story has a beginning.',65,1340,gold,true);
      box(780,400,1560,222,0xd09262,.85);
      const car=photo('champZ',780,568,350,1130);
      if(car){
        box(780,399,1560,340,0x040918,.66);
        for(const x of [527,1152])add(s.add.circle(x,495,68,0x080e19));
      }
      text(780,639,'BEFORE GINZA',53,1100,'#fff',true);
      text(780,704,'Discover Aruken and Sayaka’s story in Story Mode.',29,1320,gold);
    },
  ];
  let index=0;
  const draw=()=>{
    frame.removeAll(true);
    const start=s.time.now;
    const hit=box(780,420,1560,840,0x050c19).setInteractive({useHandCursor:true});
    const bg=index<2?'finale_championship_hub_night':'champBay';
    if(s.textures.exists(bg))add(s.add.image(780,420,bg).setDisplaySize(1560,840).setAlpha(index===0?.75:.26));
    cards[index]();
    box(780,807,1560,66,0x050c19);
    text(780,807,['VIEW SPECIAL ISSUE','CREDITS','AFTER THE CREDITS','CONTINUE'][index]+'   ›',25,1050,gold,true);
    hit.on('pointerdown',()=>{
      if(s.time.now-start<300)return;
      if(++index<cards.length)draw();
      else {frame.removeAll(true);controller.finish('action');}
    });
  };
  draw();
}
