import { characters, getCharacterAssetUrl } from '../data/characters.js?v=20261024-r680';
import {
  createStarterCarState,
  saveProTransaction,
  normaliseStarterCarId,
} from '../state/GameState.js?v=20261011-r482';
import { playMusic } from '../audio/MusicManager.js?v=20260922-r99';

const PIXEL_FONT = '"Silkscreen", monospace';
const BODY_FONT = '"Rajdhani", monospace';

export default class RunOverScene extends Phaser.Scene {
  constructor() { super('RunOverScene'); }

  preload() {
    if (!this.textures.exists('recoveryStation')) this.load.image('recoveryStation', 'assets/CentralTokyo/tokyo_trainstation_night.webp');
    for (const id of [this.registry.get('playerCharacterId') || 'renMizuno', 'daichiSakamoto']) {
      const v = characters[id]?.visual;
      if (v && !this.textures.exists(v.spriteKey)) this.load.image(v.spriteKey, getCharacterAssetUrl(v.path));
    }
  }

  create() {
    document.body.dataset.scene = 'setup';
    this.scale.resize(1560, 840);

    // Race/cutscene teardown can leave input plugins in a disabled state. The
    // run-over screen must always be actionable because it is the only recovery
    // path after the last car is lost.
    try { this.input.enabled = true; } catch (e) {}
    try { if (this.input.keyboard) this.input.keyboard.enabled = true; } catch (e) {}
    try { this.time.paused = false; } catch (e) {}

    this.transitioning = false;
    this.runOverButtons = [];
    window.TOKYO_SHIFT_HIDE_SPLASH?.();
    playMusic('title');

    if (this.registry.get('careerRetired')) { this.showCareerStats(); return; }
    this.showStationChoice();
  }

  showStationChoice() {
    const bg = this.add.image(780,420,'recoveryStation');
    bg.setScale(Math.max(1560/bg.width,840/bg.height));
    const place = (id,x,height) => {
      const v = characters[id]?.visual;
      if (!v || !this.textures.exists(v.spriteKey)) return null;
      const actor = this.add.image(x,739,v.spriteKey).setOrigin(.5,1);
      actor.setScale(height/actor.height);
      return actor;
    };
    place(this.registry.get('playerCharacterId') || 'renMizuno',985,405);
    const daichi = place('daichiSakamoto',1265,435);
    if (daichi) daichi.setAlpha(0);
    this.stationChoiceActive = true;
    this.cameras.main.fadeIn(900,0,0,0);
    this.time.delayedCall(950,()=>{
      if (daichi) this.tweens.add({targets:daichi,alpha:1,duration:650});
      this.time.delayedCall(700,()=>{
        this.choiceObjects = [];
        const add = obj => { this.choiceObjects.push(obj); return obj; };
        add(this.add.rectangle(780,630,1440,365,0x08111c,.96).setStrokeStyle(2,0x62e8c7));
        add(this.add.text(90,470,'DAICHI SAKAMOTO',{fontFamily:PIXEL_FONT,fontSize:'16px',color:'#62e8c7'}));
        add(this.add.text(90,515,"You raced hard! Maybe too hard… what's next?",{fontFamily:BODY_FONT,fontSize:'32px',color:'#f4fbff'}));
        const cash=Math.max(0,Number(this.registry.get('cash'))||0);
        const rate=({EASY:.25,STANDARD:.5,HARD:1})[this.registry.get('playerDifficulty')]??.5;
        const choice=(y,label,fn)=>{
          const box=add(this.add.rectangle(780,y,1260,62,0x0b302f).setStrokeStyle(2,0x62e8c7).setInteractive({useHandCursor:true}));
          this.runOverButtons.push({box});
          box.on('pointerdown',()=>{if(!this.transitioning)fn();});
          add(this.add.text(780,y,label,{fontFamily:BODY_FONT,fontSize:'27px',color:'#f4fbff'}).setOrigin(.5));
        };
        choice(610,"Try and continue… let's see what happens",()=>this.restartNight());
        add(this.add.text(780,654,'Stock starter car • One-off cash penalty: ¥'+Math.floor(cash*rate).toLocaleString()+' • No debt',{fontFamily:BODY_FONT,fontSize:'20px',color:'#a9c1cf'}).setOrigin(.5));
        choice(710,"Let's end it here… and we can restart with a different life.",()=>this.retireCareer());
        add(this.add.text(780,760,'Retirement preserves your final career record.',{fontFamily:BODY_FONT,fontSize:'20px',color:'#a9c1cf'}).setOrigin(.5));
      });
    });
  }

  setTransitioning(label = '') {
    if (this.transitioning) return false;
    this.transitioning = true;

    this.runOverButtons.forEach(({ box }) => {
      try { box?.disableInteractive?.(); } catch (e) {}
    });

    if (label) window.TOKYO_SHIFT_SHOW_SPLASH?.(label);
    return true;
  }

  reloadApp({ label = 'LOADING', internal = false, forceGarage = false } = {}) {
    if (!this.setTransitioning(label)) return;

    try {
      if (internal) {
        sessionStorage.setItem('tokyoShiftInternalReload', '1');
        sessionStorage.setItem('tokyoShiftBootMessage', label);
      } else {
        sessionStorage.removeItem('tokyoShiftInternalReload');
        sessionStorage.removeItem('tokyoShiftBootMessage');
      }

      if (forceGarage) sessionStorage.setItem('tokyoShiftForceGarage', '1');
      else sessionStorage.removeItem('tokyoShiftForceGarage');
    } catch (e) {}

    window.setTimeout(() => window.location.reload(), 60);
  }

  restartNight() {
    if (this.transitioning || this.registry.get('careerRetired') || !this.registry.get('gameOver')) return;
    const id = normaliseStarterCarId(this.registry.get('starterCarId'));
    const cash = Math.max(0, Number(this.registry.get('cash')) || 0);
    const rate = ({ EASY: 0.25, STANDARD: 0.5, HARD: 1 })[this.registry.get('playerDifficulty')] ?? 0.5;
    try {
      saveProTransaction(this.registry, {
        cash: cash - Math.floor(cash * rate),
        ownedCarIds: [id],
        carStates: { [id]: createStarterCarState(id) },
        carGarageLocations: { [id]: this.registry.get('workshopLocationId') || 'shinonomeWorkshop' },
        selectedCarId: id, preferredCarId: id,
        gameOver: false, meetStranded: false,
      });
    } catch (error) {
      this.add.text(780, 760, 'SAVE FAILED — FREE DEVICE STORAGE AND RETRY', {
        fontFamily: BODY_FONT, fontSize: '15px', color: '#ff8faf',
      }).setOrigin(0.5);
      return;
    }
    this.registry.set('pendingPinkSlipResult', null);
    this.playStationEnding(false);
  }

  playStationEnding(retired) {
    if (!this.setTransitioning()) return;
    if (this.stationChoiceActive) {
      this.choiceObjects?.forEach(obj=>obj.destroy());
      this.stationChoiceActive=false;
    } else {
    this.children.removeAll(true);
    const bg = this.add.image(780, 420, 'recoveryStation');
    bg.setScale(Math.max(1560 / bg.width, 840 / bg.height));
    const place = (id, x, height) => {
      const v = characters[id]?.visual;
      if (!v || !this.textures.exists(v.spriteKey)) return null;
      const actor = this.add.image(x, 739, v.spriteKey).setOrigin(0.5, 1);
      actor.setScale(height / actor.height);
      return actor;
    };
    place(this.registry.get('playerCharacterId') || 'renMizuno', 985, 405);
    const daichi = place('daichiSakamoto', 1265, 435);
    if (daichi) { daichi.setAlpha(0); this.tweens.add({targets: daichi, alpha: 1, duration: 850}); }
    }
    this.add.rectangle(780, 690, 1440, 250, 0x08111c, .94).setStrokeStyle(2, 0x62e8c7);
    this.add.text(90, 580, 'DAICHI SAKAMOTO', {fontFamily: PIXEL_FONT, fontSize:'16px', color:'#62e8c7'});
    const lines = retired ? [
      "Well... I guess all good things come to an end.",
      "We had some pretty good times, didn't we?",
      "Let me know if you're ever ready to race again.",
      "I think we make a great team."
    ] : [
      "Hey! Guess what?",
      "Someone decided to give you back your old car. It's completely stock, but hey... it's a start!",
      "Guess we can keep on racing!",
      "Come on. We've still got unfinished business."
    ];
    const dialogue = this.add.text(90, 625, lines[0], {fontFamily: BODY_FONT, fontSize:'30px', color:'#f4fbff', wordWrap:{width:1300}});
    let index = 0, done = false;
    const finish = () => {
      if (done) return;
      done = true;
      this.cameras.main.fadeOut(500,0,0,0);
      this.time.delayedCall(550, () => {
        this.transitioning = false;
        if (retired) { this.children.removeAll(true); this.cameras.main.resetFX(); this.showCareerStats(); }
        else this.reloadApp({label:'BACK TO ZERO',internal:true,forceGarage:true});
      });
    };
    const button = (x,label,fn) => {
      this.add.rectangle(x, 775, 200, 54, 0x0b302f).setStrokeStyle(2,0x62e8c7).setInteractive({useHandCursor:true}).on('pointerdown',fn);
      this.add.text(x,775,label,{fontFamily:PIXEL_FONT,fontSize:'12px',color:'#f4fbff'}).setOrigin(.5);
    };
    button(1400,'NEXT >',()=>{if (!done && ++index < lines.length) dialogue.setText(lines[index]); else finish();});
    button(160,'SKIP',finish);
    this.cameras.main.resetFX();
  }

  showCareerStats() {
    this.transitioning = false;
    this.runOverButtons = [];
    this.add.rectangle(780,420,1560,840,0x080f19);
    const title = (y,t,size,color='#f4fbff') => this.add.text(780,y,t,{fontFamily:PIXEL_FONT,fontSize:size,color}).setOrigin(.5);
    title(90,'END OF THE ROAD','30px','#62e8c7');
    title(150,[this.registry.get('firstName'),this.registry.get('lastName')].filter(Boolean).join(' ').toUpperCase(),'18px');
    const wins = Number(this.registry.get('wins')) || 0, losses = Number(this.registry.get('losses')) || 0;
    const rows = [['Difficulty',this.registry.get('playerDifficulty') || 'STANDARD'],['Total races',wins+losses],['Victories',wins],['Defeats',losses],['Win rate',wins+losses ? Math.round(100*wins/(wins+losses))+'%' : '—'],['Crew members',Object.keys(this.registry.get('crewMembers') || {}).length],['Final bank balance','¥'+(Number(this.registry.get('cash'))||0).toLocaleString()]];
    rows.forEach(([k,v],i)=>{
      const y=230+i*55;
      this.add.text(390,y,k,{fontFamily:BODY_FONT,fontSize:'26px',color:'#a9c1cf'});
      this.add.text(1170,y,String(v),{fontFamily:BODY_FONT,fontSize:'26px',color:'#f4fbff'}).setOrigin(1,0);
    });
    title(655,'EVERY LEGEND HAS A STORY','12px','#a9c1cf');
    this.add.rectangle(780,740,520,60,0x0b302f).setStrokeStyle(2,0x62e8c7).setInteractive({useHandCursor:true}).on('pointerdown',()=>this.openDriverProfiles());
    title(740,'RETURN TO DRIVER PROFILES','13px');
  }

  openDriverProfiles() {
    // A normal reload intentionally lands on ProfileSelectScene when any
    // occupied profile exists, including this completed run.
    this.reloadApp({
      label: 'DRIVER PROFILES',
      internal: false,
      forceGarage: false,
    });
  }

  retireCareer() {
    if (this.transitioning || this.registry.get('careerRetired')) return;
    if (!window.confirm('Retire this career permanently? Your driver and statistics will be preserved.')) return;
    try {
      saveProTransaction(this.registry, { careerRetired: true, gameOver: true });
    } catch (error) {
      this.add.text(780, 760, 'SAVE FAILED — FREE DEVICE STORAGE AND RETRY', {
        fontFamily: BODY_FONT, fontSize: '15px', color: '#ff8faf',
      }).setOrigin(0.5);
      return;
    }
    this.playStationEnding(true);
  }
}
