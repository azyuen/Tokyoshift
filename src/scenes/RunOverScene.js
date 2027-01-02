import { cars } from '../data/cars.js?v=20261026-r687';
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

    const firstName = String(this.registry.get('firstName') || '').trim();
    const lastName = String(this.registry.get('lastName') || '').trim();
    const driverName = [firstName, lastName].filter(Boolean).join(' ') || 'DRIVER';
    const starterCarId = normaliseStarterCarId(this.registry.get('starterCarId'));
    const starter = cars[starterCarId] || cars.ae86;
    const cash = Math.max(0, Number(this.registry.get('cash')) || 0);
    const rate = ({ EASY: 0.25, STANDARD: 0.5, HARD: 1 })[this.registry.get('playerDifficulty')] ?? 0.5;
    const penalty = Math.floor(cash * rate);
    const retired = Boolean(this.registry.get('careerRetired'));
    const wins = Number(this.registry.get('wins') || 0);
    const losses = Number(this.registry.get('losses') || 0);

    this.add.rectangle(780, 420, 1560, 840, 0x03060c);
    this.add.rectangle(780, 420, 1080, 620, 0x08111c, 0.99)
      .setStrokeStyle(3, 0xff5f93, 0.92);

    this.add.text(780, 170, retired ? 'CAREER RETIRED' : 'BACK TO ZERO', {
      fontFamily: PIXEL_FONT,
      fontSize: '28px',
      color: '#ff8faf',
    }).setOrigin(0.5);

    this.add.text(780, 238, 'YOUR LAST CAR IS GONE', {
      fontFamily: PIXEL_FONT,
      fontSize: '12px',
      color: '#f4fbff',
    }).setOrigin(0.5);

    this.add.text(780, 294, driverName.toUpperCase() + '  //  ' + wins + ' W  ' + losses + ' L', {
      fontFamily: BODY_FONT,
      fontSize: '13px',
      color: '#a9c1cf',
      fontStyle: '600',
    }).setOrigin(0.5);

    this.add.text(
      780,
      360,
      retired ? 'Your career has ended. Your driver and career record are preserved.' : 'An anonymous friend offers you a second chance: a stock ' + starter.shortName + '.\n' +
        'One-off cash penalty: ¥' + penalty.toLocaleString() + ' (' + Math.round(rate * 100) + '%). No debt. Your career progress stays intact.',
      {
        fontFamily: BODY_FONT,
        fontSize: '13px',
        color: '#c8d8e1',
        align: 'center',
        wordWrap: { width: 820 },
        lineSpacing: 6,
      }
    ).setOrigin(0.5);

    const addButton = (y, label, stroke, onPress, enabled = true) => {
      const box = this.add.rectangle(780, y, 520, 54, enabled ? 0x0c1825 : 0x12161c, 1)
        .setStrokeStyle(2, enabled ? stroke : 0x46515b, enabled ? 0.95 : 0.65);
      const text = this.add.text(780, y, label, {
        fontFamily: PIXEL_FONT,
        fontSize: '9px',
        color: enabled ? '#f2fbff' : '#697984',
      }).setOrigin(0.5);

      if (enabled) {
        box.setInteractive({ useHandCursor: true });
        box.on('pointerdown', () => {
          if (this.transitioning) return;
          onPress();
        });
      }
      const button = { box, text };
      this.runOverButtons.push(button);
      return button;
    };

    addButton(
      500,
      'ACCEPT ANGEL OFFER // ' + starter.shortName,
      0x62e8c7,
      () => this.restartNight(), !retired
    );

    addButton(
      574,
      retired ? 'DRIVER PROFILES' : 'RETIRE // END CAREER',
      0x45d7ff,
      () => retired ? this.openDriverProfiles() : this.retireCareer()
    );

    addButton(
      648,
      'RETURN TO DRIVER PROFILES',
      0x45d7ff,
      () => this.openDriverProfiles()
    );

    this.add.text(780, 718, 'No future winnings deductions. Your existing career is preserved.', {
      fontFamily: BODY_FONT,
      fontSize: '11px',
      color: '#7f98a7',
      align: 'center',
    }).setOrigin(0.5);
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
    this.reloadApp({ label: 'BACK TO ZERO', internal: true, forceGarage: true });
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
    this.openDriverProfiles();
  }
}
