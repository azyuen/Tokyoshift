import { getActiveMagazineIssue } from '../data/carMagazine.js?v=20261011-r479';
import { getTunerTeamChallengeState } from '../data/tunerChallenges.js?v=20261011-r479';
import { getCrewBattleProgress } from '../data/crewSystem.js?v=20261011-r479';
import { showMagazinePanel } from './CarHistoryPanel.js?v=20261012-r489';
import { trophyTexture } from './TrophyArt.js?v=finale1';
import { getOfficeTrophyRecord } from '../data/officeTrophies.js?v=20261029-career1';

import { showCarHistoryLedger } from './CarHistoryLedger.js?v=20261006-r388';
import { showStoryArchivePanel } from './StoryArchivePanel.js?v=20261029-r719';
import { showArkonStoryArchivePanel } from './ArkonStoryArchivePanel.js?v=20261023-r663';

const PIXEL_FONT = '"Silkscreen", monospace';
const BODY_FONT = '"Rajdhani", monospace';

const OFFICE_BACKGROUNDS = Object.freeze({
  shinonomeWorkshop: 'officeWorkshopBg',
  shinonomeCanalYard: 'officeCanalYardBg',
  shinonomeWarehouseStrip: 'officeWarehouseBg',
});

const REGIONS = Object.freeze([
  { id: 'ODAIBA', key: 'officeFlagOdaiba' },
  { id: 'SHINAGAWA', key: 'officeFlagShinagawa' },
  { id: 'TATSUMI', key: 'officeFlagTatsumi' },
  { id: 'SHIBUYA', key: 'officeFlagShibuya' },
  { id: 'YOKOHAMA', key: 'officeFlagYokohama' },
  { id: 'DAIKOKU', key: 'officeFlagDaikoku' },
  { id: 'SHINJUKU', key: 'officeFlagShinjuku' },
]);

const BADGE_PLACEMENT = Object.freeze({
  crown: { key: 'officeBadgeCrown', y: 380 / 576 },
  star: { key: 'officeBadgeStar', y: 441 / 576 },
  crew: { key: 'officeBadgeCrew', y: 502 / 576 },
});

function destroyObjects(objects = []) {
  objects.forEach(obj => {
    try { obj?.destroy?.(); } catch (e) {}
  });
}

function workshopLabel(id) {
  if (id === 'shinonomeCanalYard') return 'CANAL YARD';
  if (id === 'shinonomeWarehouseStrip') return 'WAREHOUSE HQ';
  return 'HOME WORKSHOP';
}

function officeFrame(scene, key) {
  const source = scene.textures.get(key)?.getSourceImage?.();
  if (!source?.width || !source?.height) {
    return { x: 0, y: 0, w: 1560, h: 840 };
  }

  const scale = Math.min(1560 / source.width, 840 / source.height);
  const w = source.width * scale;
  const h = source.height * scale;
  return {
    x: (1560 - w) / 2,
    y: (840 - h) / 2,
    w,
    h,
  };
}

function point(frame, nx, ny) {
  return {
    x: frame.x + frame.w * nx,
    y: frame.y + frame.h * ny,
  };
}

function addHotspot(scene, add, frame, config) {
  const p = point(frame, config.x, config.y);
  const width = frame.w * config.w, height = frame.h * config.h;
  // Keep the full touch target without drawing neon outlines over the artwork.
  const box = add(scene.add.rectangle(p.x, p.y, width, height, 0x000000, 0)
    .setDepth(config.depth || 205)
    .setInteractive({ useHandCursor: true }));
  box.on('pointerdown', config.onActivate);
  if(config.label){
    const labelP = {
      x: config.labelX == null ? p.x : point(frame, config.labelX, 0).x,
      y: config.labelY == null ? p.y + height / 2 - 15 : point(frame, 0, config.labelY).y,
    };
    const label = add(scene.add.text(labelP.x, labelP.y, config.label, {
      fontFamily: PIXEL_FONT, fontSize: '7px',
      color: '#f2faff', backgroundColor: '#071c2bdc',
      padding: {x: 8, y: 5},
    }).setOrigin(0.5).setDepth((config.depth || 205) + 1)
      .setInteractive({ useHandCursor: true }));
    label.on('pointerdown', config.onActivate);
  }
  return box;
}

export function showTrophyCase(scene) {
  if(scene._officeRecordOverlay?.length)return;
  const record=getOfficeTrophyRecord(scene.registry.get('proCircuit'));
  const objects=[];
  scene._officeRecordOverlay=objects;
  const close=()=>{destroyObjects(objects);scene._officeRecordOverlay=[];};
  const add=(node,depth)=>{objects.push(node);return node.setDepth(depth);};
  const label=(x,y,text,size,color,width,heading=false)=>{
    const node=add(scene.add.text(x,y,text,{
      fontFamily:heading?'"Exo 2", sans-serif':BODY_FONT,
      fontStyle:heading?'900 italic':'700',color,
    }).setFontSize(size).setOrigin(.5),284);
    if(node.width>width)node.setScale(width/node.width);
  };
  const gold='#ffda89',white='#edf4ff',grey='#a5b7cb';
  add(scene.add.rectangle(780,420,1560,840,0x02050b,.83),280)
    .setInteractive().on('pointerdown',close);
  add(scene.add.rectangle(780,420,1430,742,0x08131f,.99)
    .setStrokeStyle(2,0xad8956),281).setInteractive();
  label(780,106,'TROPHY CASE',48,gold,700,true);
  label(780,163,'TOKYO APPEARANCES   '+record.appearances+
    '      /      PRESTIGE TROPHIES   '+record.trophyWins+' OF '+record.trophyTotal,24,white,1300);
  const cups=[{id:'tokyo',label:'TOKYO CHAMPION',wins:record.titles},...record.trophies];
  cups.forEach(({id,label:title,wins},i)=>{
    const x=210+i*228,earned=wins>0;
    add(scene.add.rectangle(x,398,215,370,earned?0x19283b:0x0c1a2c),282);
    add(scene.add.image(x,456,trophyTexture(scene,id,!earned)).setOrigin(.5,1)
      .setScale(i===0?.355:.313),283);
    add(scene.add.rectangle(x,461,215,4,earned?0xdab35e:0x40516b),283);
    label(x,500,title.replace(' TROPHY',''),22,earned?white:grey,201,true);
    label(x,548,earned?wins+(i?' WIN':' TITLE')+(wins===1?'':'S'):'NOT YET',24,earned?gold:grey,200);
  });
  const last=record.latest;
  if(last)label(780,641,'SEASON '+last.season+'   /   TOKYO CHAMPION     '+
    (last.championId==='player:driver'?'YOU':last.championName||last.championId),25,gold,1300,true);
  else label(780,641,'Finish the Pro Season with 60 driver points and 40 crew points to qualify for Tokyo.',23,grey,1300);
  add(scene.add.rectangle(780,723,310,58,0x792537).setStrokeStyle(2,0xe67480),283)
    .setInteractive({useHandCursor:true}).on('pointerdown',close);
  label(780,723,'CLOSE',23,white,270,true);
}

function showOfficePopup(scene, title, lines = []) {
  if (scene._officeRecordOverlay?.length) return;

  const objects = [];
  const add = obj => {
    objects.push(obj);
    return obj;
  };
  scene._officeRecordOverlay = objects;
  const close = () => {
    destroyObjects(objects);
    scene._officeRecordOverlay = [];
  };

  const depth = 280;
  const blocker = add(scene.add.rectangle(780, 420, 1560, 840, 0x02050b, 0.76)
    .setDepth(depth)
    .setInteractive());

  add(scene.add.rectangle(780, 420, 720, 430, 0x08131f, 0.995)
    .setStrokeStyle(3, 0x43dfff, 0.96)
    .setDepth(depth + 1));

  add(scene.add.text(780, 275, title, {
    fontFamily: PIXEL_FONT,
    fontSize: '16px',
    color: '#eefaff',
    align: 'center',
  }).setOrigin(0.5).setDepth(depth + 2));

  add(scene.add.text(780, 420, lines.join('\n'), {
    fontFamily: BODY_FONT,
    fontSize: '13px',
    color: '#b9d3df',
    fontStyle: '700',
    align: 'center',
    lineSpacing: 12,
    wordWrap: { width: 570 },
  }).setOrigin(0.5).setDepth(depth + 2));

  const button = add(scene.add.rectangle(780, 565, 180, 44, 0x142330, 1)
    .setStrokeStyle(1, 0x7298ac, 1)
    .setInteractive({ useHandCursor: true })
    .setDepth(depth + 2));

  add(scene.add.text(780, 565, 'CLOSE', {
    fontFamily: PIXEL_FONT,
    fontSize: '8px',
    color: '#d5e9f2',
  }).setOrigin(0.5).setDepth(depth + 3));

  button.on('pointerdown', close);
  blocker.on('pointerdown', close);
}

function getRegionAchievement(scene, regionId) {
  const dev = Boolean(scene.registry.get('devMode'));
  const regionWins = scene.registry.get('regionWins') || {};
  const challenge = getTunerTeamChallengeState(scene.registry, regionId);
  const crew = getCrewBattleProgress(scene.registry)?.[regionId] || {};

  const hasProgress = dev ||
    challenge.championEarned ||
    challenge.perfectEarned ||
    Boolean(crew.completed);

  return {
    visible: hasProgress,
    wins: Math.max(0, Number(regionWins[regionId] || 0)),
    crown: dev || challenge.championEarned,
    star: dev || challenge.perfectEarned,
    crew: dev || Boolean(crew.completed),
  };
}

function showRegionRecord(scene, regionId, achievement) {
  showOfficePopup(scene, regionId + ' // RECORD', [
    'REGIONAL WINS  //  ' + achievement.wins,
    'REGIONAL CHAMPION  //  ' + (achievement.crown ? 'EARNED' : 'PENDING'),
    'PERFECT CLEAR  //  ' + (achievement.star ? 'EARNED' : 'PENDING'),
    'CREW BATTLE  //  ' + (achievement.crew ? 'CLEARED' : 'PENDING'),
  ]);
}

export function showOfficePanel(scene) {
  if (scene._officeOverlay?.length) return;

  const workshopId =
    scene.registry.get('workshopLocationId') ||
    scene.activeWorkshopId ||
    'shinonomeWorkshop';
  const backgroundKey =
    OFFICE_BACKGROUNDS[workshopId] ||
    OFFICE_BACKGROUNDS.shinonomeWorkshop;

  if (!scene.textures.exists(backgroundKey)) {
    scene.showWorkshopToast?.('OFFICE ASSET NOT LOADED');
    return;
  }

  const objects = [];
  const add = obj => {
    objects.push(obj);
    return obj;
  };
  scene._officeOverlay = objects;

  const closeOffice = () => {
    destroyObjects(scene._officeRecordOverlay || []);
    scene._officeRecordOverlay = [];
    destroyObjects(objects);
    scene._officeOverlay = [];
    if (scene.closeOpeningOffice === closeOffice) scene.closeOpeningOffice = null;
  };
  // The Sayaka call is received while the office is open. Only NEXT dismisses
  // the office to reveal the real garage before the car enters.
  scene.closeOpeningOffice = closeOffice;

  // Prevent workshop controls beneath the room from receiving input.
  add(scene.add.rectangle(780, 420, 1560, 840, 0x010308, 1)
    .setDepth(190)
    .setInteractive());

  const frame = officeFrame(scene, backgroundKey);
  add(scene.add.image(
    frame.x + frame.w / 2,
    frame.y + frame.h / 2,
    backgroundKey
  ).setDisplaySize(frame.w, frame.h)
    .setDepth(191));
  add(scene.add.rectangle(frame.x + frame.w / 2, frame.y + frame.h / 2,
    frame.w - 4, frame.h - 4, 0x000000, 0)
    .setStrokeStyle(3, 0x43dfff, 0.96).setDepth(216));

  const titleP = point(frame, 0.50, 0.055);
  add(scene.add.rectangle(titleP.x, titleP.y, 390, 42, 0x06111b, 0.82)
    .setStrokeStyle(1, 0x3d6f87, 0.70)
    .setDepth(212));
  add(scene.add.text(
    titleP.x,
    titleP.y,
    'OFFICE // ' + workshopLabel(workshopId),
    {
      fontFamily: PIXEL_FONT,
      fontSize: '8px',
      color: '#dff5ff',
    }
  ).setOrigin(0.5).setDepth(213));

  const backP = point(frame, 0.08, 0.055);
  const back = add(scene.add.rectangle(backP.x, backP.y, 160, 44, 0x0b1724, 0.94)
    .setStrokeStyle(2, 0x43dfff, 0.88)
    .setInteractive({ useHandCursor: true })
    .setDepth(214));
  add(scene.add.text(backP.x, backP.y, '<  WORKSHOP', {
    fontFamily: PIXEL_FONT,
    fontSize: '8px',
    color: '#eefaff',
  }).setOrigin(0.5).setDepth(215));
  back.on('pointerdown', closeOffice);


  const openingMagazine = scene.registry.get('openingChapter') === 'magazine';
  // One canonical Issue 01 viewer for the first read and every later visit.
  // The magazine itself enforces the temporary page cap during onboarding.
  const openMagazine = () => showMagazinePanel(scene, openingMagazine ? {
    onChoose: carId => {
      // Keep the office artwork behind the incoming-call overlay.
      scene.completeOpeningMagazineChoice?.(carId);
    },
  } : {});

  if (openingMagazine) {
    const instruction = add(scene.add.text(
      frame.x + frame.w * 0.36, frame.y + frame.h * 0.715,
      'READ THE TOKYO SHIFT MAGAZINE', {
        fontFamily: PIXEL_FONT, fontSize: '8px', color: '#ffffff',
        backgroundColor: '#06303b', padding: { x: 14, y: 11 },
        align: 'center',
      }
    ).setOrigin(0.5).setDepth(218));
    scene.tweens.add({ targets: instruction, alpha: 0.65, duration: 550, yoyo: true, repeat: -1 });
  }

  // Seven regional pennants. The badge positions follow the authored
  // 160x576 flag asset coordinates in garage_assets.json.
  // Keep the achievement wall compact and biased left so the right-hand
  // display remains clear for a future large event trophy.
  const flagTop = frame.y + frame.h * 0.255;
  const flagHeight = frame.h * 0.355;
  const flagWidth = flagHeight * (160 / 576);
  const flagStartX = 0.255;
  const flagGap = 0.0600;
  const badgeSize = flagHeight * (56 / 576);

  REGIONS.forEach((region, index) => {
    const achievement = getRegionAchievement(scene, region.id);
    if (!achievement.visible || !scene.textures.exists(region.key)) return;

    const x = frame.x + frame.w * (flagStartX + flagGap * index);
    const flag = add(scene.add.image(x, flagTop, region.key)
      .setOrigin(0.5, 0)
      .setDisplaySize(flagWidth, flagHeight)
      .setInteractive({ useHandCursor: true })
      .setDepth(198));

    flag.on('pointerover', () => flag.setAlpha(0.84));
    flag.on('pointerout', () => flag.setAlpha(1));
    flag.on('pointerdown', () => showRegionRecord(scene, region.id, achievement));

    const badges = [
      ['crown', achievement.crown],
      ['star', achievement.star],
      ['crew', achievement.crew],
    ];

    badges.forEach(([badgeId, earned]) => {
      const cfg = BADGE_PLACEMENT[badgeId];
      if (!earned || !scene.textures.exists(cfg.key)) return;
      const badge = add(scene.add.image(
        x,
        flagTop + flagHeight * cfg.y,
        cfg.key
      ).setDisplaySize(badgeSize, badgeSize)
        .setInteractive({ useHandCursor: true })
        .setDepth(201));
      badge.on('pointerdown', () => showRegionRecord(scene, region.id, achievement));
    });
  });

  // First magazine on the rack: use the live issue cover already loaded by
  // GarageScene, so future issues can continue to use the same rack entry.
  const issue = getActiveMagazineIssue(scene.registry);
  if (issue?.coverKey && scene.textures.exists(issue.coverKey)) {
    const source = scene.textures.get(issue.coverKey).getSourceImage();
    const coverP = point(frame, 0.290, 0.832);
    const coverH = frame.h * 0.122;
    const coverW = coverH * (source.width / Math.max(1, source.height));

    add(scene.add.rectangle(
      coverP.x + 5,
      coverP.y + 6,
      coverW + 8,
      coverH + 8,
      0x000000,
      0.36
    ).setAngle(0).setDepth(199));

    const cover = add(scene.add.image(coverP.x, coverP.y, issue.coverKey)
      .setDisplaySize(coverW, coverH)
      .setAngle(0)
      .setInteractive({ useHandCursor: true })
      .setDepth(202));
    const sx = cover.scaleX;
    const sy = cover.scaleY;
    cover.on('pointerover', () => cover.setScale(sx * 1.04, sy * 1.04));
    cover.on('pointerout', () => cover.setScale(sx, sy));
    if (openingMagazine) {
      const outline = add(scene.add.rectangle(
        coverP.x, coverP.y, coverW + 20, coverH + 20, 0x000000, 0
      ).setStrokeStyle(4, 0x62e8c7, 1).setDepth(201));
      scene.tweens.add({ targets: outline, alpha: 0.5, duration: 500, yoyo: true, repeat: -1 });
    }
    cover.on('pointerdown', openMagazine);
  }

  // Labels sit on the authored shelves; invisible touch zones remain generous.
  addHotspot(scene, add, frame, {
    x: 0.115, y: 0.285, w: 0.17, h: 0.24,
    label: 'CAR HISTORY', labelX: 0.145, labelY: 0.336,
    onActivate: () => showCarHistoryLedger(scene),
  });
  const trophyRecord=getOfficeTrophyRecord(scene.registry.get('proCircuit'));
  if(trophyRecord.titles){
    const shelf=point(frame,0.84,0.655);
    add(scene.add.image(shelf.x,shelf.y-25,trophyTexture(scene,'tokyo'))
      .setOrigin(.5,1).setScale(frame.h*.19/660).setDepth(204));
    const title=add(scene.add.text(shelf.x,shelf.y,
      'TOKYO CHAMPION\n'+trophyRecord.titles+' TITLE'+(trophyRecord.titles>1?'S':''),
      {fontFamily:PIXEL_FONT,fontSize:'9px',color:'#f8dda2',align:'center',
        backgroundColor:'#211a13dd',padding:{x:10,y:7}})
      .setOrigin(.5).setDepth(207).setInteractive({useHandCursor:true}));
    title.on('pointerdown',()=>showTrophyCase(scene));
  }
  addHotspot(scene, add, frame, {
    x: 0.84, y: 0.52, w: 0.25, h: 0.37,
    label: 'TROPHY CASE', labelX: 0.865, labelY: 0.717,
    onActivate: () => showTrophyCase(scene),
  });
  addHotspot(scene, add, frame, {
    // Exact bottom-right CAR COUPONS register: sign + coupon cards.
    // Keep this above the broad trophy area so taps always resolve here.
    x: 0.756, y: 0.815, w: 0.145, h: 0.18,
    depth: 220,
    onActivate: () => {
      if (typeof scene.showCouponsPopup === 'function') {
        scene.showCouponsPopup();
      }
    },
  });
  // Book-filled lower-right drawer, beside the coupon register (not at the
  // top of the scene). Both Career and Aruken Story have a recount here.
  if (scene.registry.get('openingChapter') !== 'magazine') {
    addHotspot(scene, add, frame, {
      x: 0.908, y: 0.815, w: 0.15, h: 0.18,
      depth: 221,
      label: scene.registry.get('gameMode') === 'arkonStory'
        ? 'RECOUNT STORY' : 'STORY ARCHIVE',
      onActivate: () => scene.registry.get('gameMode') === 'arkonStory'
        ? showArkonStoryArchivePanel(scene)
        : showStoryArchivePanel(scene),
    });
  }
}
