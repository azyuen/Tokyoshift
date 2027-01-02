import { characters, getCharacterAssetUrl } from '../data/characters.js?v=20261024-r680';
import {
  createStarterCarState,
  saveProTransaction,
  normaliseStarterCarId,
} from '../state/GameState.js?v=20261011-r482';
import { playMusic } from '../audio/MusicManager.js?v=20260922-r99';
import { playMangaCutscene } from '../ui/MangaCutscene.js?v=20270102-r838';
import { applyStoryDialogueTypography } from '../ui/StoryDialogueTypography.js?v=20261023-r658';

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
    this.choiceObjects = [];
    this.stationActors = [];
    this.stationChoiceActive = false;
    window.TOKYO_SHIFT_HIDE_SPLASH?.();
    playMusic('title');

    if (this.registry.get('careerRetired')) { this.showCareerStats(); return; }
    this.showStationChoice();
  }

  showStationChoice() {
    const bg = this.add.image(780, 420, 'recoveryStation');
    bg.setScale(Math.max(1560 / bg.width, 840 / bg.height));
    const place = (id, x, height) => {
      const v = characters[id]?.visual;
      if (!v || !this.textures.exists(v.spriteKey)) return null;
      const actor = this.add.image(x, 739, v.spriteKey).setOrigin(.5, 1);
      // Measure opaque artwork rather than transparent canvas padding.
      let bounds = { left: 0, right: actor.width, top: 0, bottom: actor.height };
      try {
        const source = this.textures.get(v.spriteKey).getSourceImage();
        const canvas = document.createElement('canvas');
        canvas.width = source.width; canvas.height = source.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(source, 0, 0);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let left = canvas.width, right = 0, top = canvas.height, bottom = 0;
        for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
          if (pixels[(y * canvas.width + x) * 4 + 3] > 64) {
            left = Math.min(left,x); right = Math.max(right,x+1);
            top = Math.min(top,y); bottom = Math.max(bottom,y+1);
          }
        }
        if (bottom > top && right > left) bounds = {left,right,top,bottom};
      } catch (error) { /* retain full-frame geometry if pixels are unavailable */ }
      actor.setOrigin((bounds.left+bounds.right)/(2*actor.width), bounds.bottom/actor.height);
      actor.setScale(height / (bounds.bottom-bounds.top));
      const shadows = [this.add.ellipse(x,739,112,24,0x090c15,.13),
        this.add.ellipse(x,739,83,15,0x090c15,.19)];
      this.stationActors.push(...shadows, actor);
      return [ ...shadows, actor ];
    };
    place(this.registry.get('playerCharacterId') || 'renMizuno', 985, 430);
    const daichi = place('daichiSakamoto', 1265, 430);
    daichi?.forEach(obj => { obj.stationAlpha = obj.alpha; obj.setAlpha(0); });
    this.cameras.main.fadeIn(900, 0, 0, 0);
    this.time.delayedCall(950, () => {
      if (daichi) daichi.forEach(obj => this.tweens.add({ targets: obj, alpha: obj.stationAlpha, duration: 650 }));
      this.time.delayedCall(700, () => {
        this.playStationDialogue('backToZeroQuestion', [
          "You raced hard! Maybe too hard… what's next?",
        ], () => this.showChoicePopup(), 'NEXT');
      });
    });
  }

  // All three station conversations use the actual Career manga renderer.
  // Hide the small establishing-shot sprites while it draws the full-size
  // portraits, avoiding two copies of each character behind the white card.
  playStationDialogue(id, lines, onComplete, finalActionLabel = 'CONTINUE') {
    this.stationActors.forEach(actor => actor.setDepth(915));
    const finish = () => {
      this.stationActors.forEach(actor => actor.setDepth(0));
      onComplete();
    };
    const result = playMangaCutscene(this, {
      id, title: 'BACK TO ZERO', once: false,
      characters: { left: '$PLAYER', right: 'daichiSakamoto' },
      pages: lines.map(text => ({ speaker: 'right', speakerLabel: 'DAICHI', text, leftPose: 'idle', rightPose: 'idle' })),
      finalActionLabel,
    }, { externalStationActors: true, preloadPagePosesOnly: true, onComplete: finish });
    if (!result.played) finish();
  }

  clearChoicePopup() {
    this.choiceObjects.forEach(obj => obj.destroy());
    this.choiceObjects = [];
    this.runOverButtons = [];
    this.stationChoiceActive = false;
  }

  showChoicePopup(confirmRetirement = false) {
    this.clearChoicePopup();
    this.stationChoiceActive = true;
    const add = obj => { this.choiceObjects.push(obj); return obj; };
    // Match the manga template's off-white paper, heavy black outline and
    // neutral black action controls. Neither choice signals a preferred path.
    add(this.add.rectangle(780, 420, 1560, 840, 0x000000, .32)
      .setDepth(100).setInteractive());
    add(this.add.rectangle(780, 679, 1060, 220, 0xfffcf1)
      .setStrokeStyle(6, 0x111111).setDepth(101).setInteractive());
    const choice = (y, label, fn) => {
      const box = add(this.add.rectangle(780, y, 980, 68, 0x111111)
        .setDepth(102).setInteractive({ useHandCursor: true }));
      this.runOverButtons.push({ box });
      const caption = add(this.add.text(780, y, label, {
        fontFamily: BODY_FONT, fontSize: '22px', fontStyle: '700',
        color: '#ffffff', align: 'center', wordWrap: { width: 930 },
      }).setOrigin(.5).setDepth(103));
      applyStoryDialogueTypography({ dialogue: caption, emphasis: true });
      box.on('pointerover', () => box.setFillStyle(0x353535));
      box.on('pointerout', () => box.setFillStyle(0x111111));
      box.on('pointerdown', () => { if (!this.transitioning) fn(); });
    };
    if (confirmRetirement) {
      choice(636, 'Yes, end this career', () => this.retireCareer());
      choice(722, 'Go back', () => this.showChoicePopup());
    } else {
      choice(636, "Try and continue… let's see what happens", () => this.restartNight());
      choice(722, "Let's end it here… and we can restart with a different life.", () => this.showChoicePopup(true));
    }
  }

  showSaveFailure() {
    // Keep the options live so a player can retry the failed transaction.
    const message = this.add.text(780, 808, 'SAVE FAILED — FREE DEVICE STORAGE AND RETRY', {
      fontFamily: BODY_FONT, fontSize: '15px', color: '#ff8faf', backgroundColor: '#111111',
    }).setOrigin(.5).setDepth(104);
    this.choiceObjects.push(message);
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
      this.showSaveFailure();
      return;
    }
    this.registry.set('pendingPinkSlipResult', null);
    this.playStationEnding(false);
  }

  playStationEnding(retired) {
    if (!this.setTransitioning()) return;
    this.clearChoicePopup();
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
    this.playStationDialogue(retired ? 'backToZeroRetire' : 'backToZeroContinue', lines, () => {
      this.cameras.main.fadeOut(500, 0, 0, 0);
      this.time.delayedCall(550, () => {
        this.transitioning = false;
        if (retired) {
          this.children.removeAll(true);
          this.cameras.main.resetFX();
          this.showCareerStats();
        } else {
          this.reloadApp({ label: 'BACK TO ZERO', internal: true, forceGarage: true });
        }
      });
    });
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
    try {
      saveProTransaction(this.registry, { careerRetired: true, gameOver: true });
    } catch (error) {
      this.showSaveFailure();
      return;
    }
    this.playStationEnding(true);
  }
}
