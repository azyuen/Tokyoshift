// Arcade races reuse the real race scene and assets, but NEVER the career registry.
import RaceScene from './RaceScene.js?v=nos-shot-styles-1';
import { carOrder } from '../data/cars.js?v=20261026-r687';
import { REGION_CHAMPIONSHIP_ORDER } from '../data/tunerChallenges.js?v=20261231-r828';

export default class KidsRaceScene extends RaceScene {
  constructor() { super('KidsRaceScene'); }
  init(data = {}) {
    const carId = carOrder.includes(data.carId) ? data.carId : 'ae86';
    const region = REGION_CHAMPIONSHIP_ORDER.includes(data.region) ? data.region : 'ODAIBA';
    const color = Number.isInteger(data.color) ? data.color : 0xd62932;
    this.kidsMode = true;
    this.kidsOptions = { carId, region, color };
    const realRegistry = this.registry;
    // Use an actual Phaser data manager so existing read-only helper APIs work.
    // The impossible profile owner is an additional guard against persistence.
    const sandbox = new Phaser.Data.DataManager({}, new Phaser.Events.EventEmitter());
    sandbox.set({
      __profileSlotIndex: -1, gameMode: 'kidsArcade',
      selectedCarId: carId, selectedOpponentCarId: carId === 'ae86' ? 'mx5' : 'ae86',
      selectedOpponentEncounterRating: 1, selectedRaceCategory: 'KIDS',
      selectedRaceType: 'Standing Start', selectedRaceDeal: 'FREE',
      selectedRaceStake: 0, playerDifficulty: 'EASY', raceDistrict: region,
      raceTimeOfDay: 'day', raceLocationLabel: 'KIDS MODE',
      carStates: { [carId]: { paintColor: color, nosInstalled: true,
        exhaustNosTuning: { nosKit: 3, nitrousShot: 3 }, nosEnabled: true } },
    });
    this.registry = sandbox;
    this.events.once('shutdown', () => {
      this.registry = realRegistry;
      sandbox.destroy();
    });
    super.init({});
  }

  showKidsResults() {
    this.resultsShown = true;
    this.engineAudio?.fadeOut();
    this.cancelButton?.disableInteractive().setVisible(false);
    this.cancelButtonText?.setVisible(false);
    this.startButton?.disableInteractive().setVisible(false);
    this.rivalText?.setVisible(false);
    this.stakeText?.setVisible(false);
    this.treeSprite?.setVisible(false);
    this.treeLightsG?.clear();
    this.streetCountdownText?.setVisible(false);
    const won = this.playerFinishClock != null &&
      (this.opponentFinishClock == null || this.playerFinishClock <= this.opponentFinishClock);
    const depth = 210;
    this.add.rectangle(780, 360, 700, 360, 0x081522, .97)
      .setStrokeStyle(4, 0x62e8c7).setDepth(depth);
    const heading = won ? 'YOU WON!' : 'GREAT DRIVING!';
    this.add.text(780, 245, heading, { fontFamily: '"Silkscreen", monospace',
      fontSize: '27px', color: '#ffe08a' }).setOrigin(.5).setDepth(depth + 1);
    this.add.text(780, 316, this.times.finish == null ? 'RACE COMPLETE' :
      this.times.finish.toFixed(2) + ' s', { fontFamily: '"Rajdhani", sans-serif',
      fontSize: '23px', color: '#ffffff' }).setOrigin(.5).setDepth(depth + 1);
    const button = (x, text, action) => {
      const bg = this.add.rectangle(x, 425, 290, 88, 0x173f49)
        .setStrokeStyle(2, 0x62e8c7).setDepth(depth + 1).setInteractive({ useHandCursor: true });
      this.add.text(x, 425, text, { fontFamily: '"Silkscreen", monospace',
        fontSize: '13px', color: '#ffffff' }).setOrigin(.5).setDepth(depth + 2);
      bg.once('pointerdown', action);
    };
    // Do not let a fresh accidental tap from the finish activate navigation.
    this.time.delayedCall(350, () => {
      button(620, 'RACE AGAIN', () => this.scene.restart(this.kidsOptions));
      button(940, 'DRIVER MENU', () => this.scene.start('ProfileSelectScene'));
    });
  }
}
