import { applyProRaceNosLimit } from '../data/proRaceNos.js?v=20261105-r802';
import { getChampionshipKnockoutHeat, getChampionshipCrewHeat, getChampionshipFourWideHeat, settleChampionshipKnockout, settleChampionshipCrewHeat, settleChampionshipFourWideHeat, getChampionshipOpponentSkill, getChampionshipEventCar, getChampionshipAiCar, settleTokyoChampionship, championshipStandings } from '../data/tokyoChampionship.js?v=20261030-r724';
import { getProfessionalAttendance, settleLegacySeasonEvent, getPlayerCrewHeat, getCrewFixture, settlePlayerCrewHeat, recordProfessionalTimedAttempt, completeProfessionalTimedEvent, getProfessionalRoundEvents, getProfessionalOpponentBuild } from '../data/proSeason.js?v=20261030-r741';
import { saveProTransaction } from '../state/GameState.js?v=20261030-r739';
import { isOpenDriverBriefing, restoreDriverBriefingParts, getProDriverHelmetIndex } from '../data/proDriverBriefing.js?v=20261030-r740';
// Shared four-wide track: Arkon Den's free dev practice and the paid pro cup.
// Only pro-cup results enter professional standings; no street race settlement.
// Reuses production two-lane Vehicle/AI, car rendering and control systems.
import RaceScene from './RaceScene.js?v=20261011-r482';
import CentralTokyoScene from './CentralTokyoScene.js?v=20261030-r741';
import Vehicle from '../vehicles/Vehicle.js?v=20261026-r687';
import DragRacingAI from '../ai/DragRacingAI.js?v=20261026-r687';
import TouchControls from '../input/TouchControls.js?v=20261010-r462';
import RaceHUD from '../ui/RaceHUD.js?v=20261010-r458';
import EngineAudioSystem from '../audio/EngineAudioSystem.js?v=20260921-r81';
import { playRaceMusic } from '../audio/MusicManager.js?v=20260922-r99';
import { cars } from '../data/cars.js?v=20261026-r687';
import { characters, getCharacterAssetUrl, getCharacterVisualAsset, getProCircuitGenericDriverAsset } from '../data/characters.js?v=20261022-r635';
import { getBuiltCar } from '../vehicles/VehiclePerformance.js?v=20261026-r687';
import {
  applyDifficultyToPlayerCarConfig,
  applyDifficultyToRivalAi,
  normalisePlayerDifficulty,
} from '../data/playerDifficulty.js?v=20261007-r399';
import {
  getEncounterAi,
  boostAiForStandingStart,
} from '../data/encounterProfiles.js?v=20260926-r204';
import { createRivalBuildState } from '../data/rivalBuilds.js?v=20260928-r234';
import { scrutineerProOpponentRound, inspectProOpponent } from '../data/proOpponentScrutineering.js?v=20261030-r741';
import { PRO_DRAG_EVENTS } from '../data/centralTokyo.js?v=20261030-r721';
import {
  getCarPaintColor, preloadCarAppearanceAssets, preloadCarWheel,
  ensureDerivedModularCarTextures,
} from '../vehicles/CarAppearance.js?v=20260929-r246';
import { getProRaceRivalPaint } from '../data/proRacePaint.js?v=20261030-r726';
import { preloadVisualModSelectionAssets } from '../data/visualMods.js?v=20261011-r479';
import { preloadTunerDecalAssets } from '../vehicles/TunerDecals.js?v=20260929-r284';
import { saveSessionState } from '../state/GameState.js?v=20261030-r739';
import { getFourLaneFinishCue } from '../data/fourLaneFinish.js?v=20261009-r444';
import { getWorldPhase } from '../environment/WorldClock.js?v=20261029-r713';
import { resolveDragstripVenue } from '../data/dragstripVenue.js?v=20261009-r455';
import { getProfessionalDuelRound, settleProfessionalDuel, materialiseProDuelOpponentIdentities } from '../data/proDragDuel.js?v=20261030-r741';
import { createCharacterProfile } from '../characters/CharacterProfileRenderer.js?v=20261022-r635';
import { applyEasyCashWinBonus } from '../data/careerProgression.js?v=20260929-r272';
import { getProCircuitAccess, getProCircuitDriverSeeds, getProCircuitTeamSeeds, PRO_CIRCUIT_TROPHIES } from '../data/proCircuit.js?v=20261030-r741';
import {
  FOUR_WIDE_CUP, proCupHash, getPlayerProHeat, settleFourWideHeat,
} from '../data/proTournament.js?v=20261021-r628';
import { startSceneLoading, finishSceneLoading } from '../ui/LoadingScreen.js?v=20261005-r355';
import {
  FOUR_LANE_TEST_DISTANCE_M, FOUR_LANE_TEST_LANES,
  FOUR_LANE_TEST_PX_PER_M, FOUR_LANE_TEST_ANCHOR_X,
  fourLaneCarX, fourLaneCameraX, fourLaneDashSafeYOffset,
  fourLaneTreeLights, rankFourLaneFinishers,
} from '../data/fourLanePrototype.js?v=20261008-r440';

const PIXEL = '"Silkscreen", monospace';
const BODY = '"Rajdhani", monospace';
const WIDTH = 1560;
const HEIGHT = 720;
const STAND_Y = 130;
const ROAD_BOTTOM = 490;
// Two one-lane downward shifts relative to the original road. Keep the
// venue art and HUD fixed; only the Phaser road and car visuals move.
const ROAD_DROP_Y = 150;
// R437: move all road boundary lines down, with an extra inward shift on
// the distant shoulder so the far lane is narrower in perspective.
// Asphalt and lane bands are filled BETWEEN these exact same boundaries.
const ROAD_LINE_SHIFT_Y = 12;
const FAR_EDGE_EXTRA_INSET_Y = 26;
const ROAD_TOP_LINE_Y = STAND_Y + ROAD_DROP_Y +
  ROAD_LINE_SHIFT_Y + FAR_EDGE_EXTRA_INSET_Y;
const ROAD_BOTTOM_LINE_Y = ROAD_BOTTOM + ROAD_DROP_Y + ROAD_LINE_SHIFT_Y;
const ROAD_DIVIDER_LINE_YS = [233, 308, 383].map(y =>
  y + ROAD_DROP_Y + ROAD_LINE_SHIFT_Y
);
// In the close-up the cars should occupy the race area, with the lowest car
// fully above the actual top of the player's custom-positioned dashboard.
const ZOOM_CAR_FOCUS_X = 640;
const DASH_CLEARANCE_PX = 24;
// The establishing shot is deliberately wider than the standard race framing.
const PREVIEW_ZOOM = 0.52;
const TRACK_PIVOT_X = 780;
const TRACK_PIVOT_Y = 290;
// Pan the entire race world left. This brings the staged cars alongside the
// pit complex and keeps the eventual driving view focused on the four cars.
const TRACK_PAN_X = -235;
// Enlarge the start complex by exactly 50% from its R433 preview size.
// Retain the exact R433 top-left coordinates rather than a rounded pixel.
const COMPLEX_BASE_PREVIEW_WIDTH = 330;
const COMPLEX_PREVIEW_WIDTH = COMPLEX_BASE_PREVIEW_WIDTH * 1.5;
const COMPLEX_ORIGINAL_FENCE_FRAC = 0.67;
const TRACK_DRAW_LEFT = -800;
const TRACK_DRAW_RIGHT = 3400;
const TRACK_DRAW_WIDTH = TRACK_DRAW_RIGHT - TRACK_DRAW_LEFT;

// Venue modules: source PNGs share the same bottom-aligned barrier baseline.
// Width and overlap are specified in the opening preview's SCREEN pixels.
const STAND_PREVIEW_PIECE_WIDTH = 495;
const STAND_PREVIEW_OVERLAP = 32;
const STAND_PREVIEW_START_X = 360;
const STAND_BASE_GAP = 3; // bottom of concrete, just above top white line
// Starting crowd stays LEFT / MIDDLE / RIGHT. At the finish, eight middle
// pieces produce LEFT / MIDDLE x8 / RIGHT (+5 middles over R439).
const FINISH_STAND_MIDDLES = 8;
const FINISH_STAND_DISTANCE_M = FOUR_LANE_TEST_DISTANCE_M;
const SKYLINE_PARALLAX = 0.16;
const SKYLINE_WORLD_WIDTH = 4096;
const SKYLINE_SCALE_UP = 1.5;
const SKYLINE_MIN_WORLD_HEIGHT = 730;
// Phaser-drawn floodlit chain-link fence on concrete safety barriers.
const FENCE_TOP_Y = 134;
const FENCE_CONCRETE_HEIGHT = 84; // 2x R439, base stays at y=315
const FENCE_BASE_Y = ROAD_TOP_LINE_Y - STAND_BASE_GAP;
const FENCE_CONCRETE_TOP_Y = FENCE_BASE_Y - FENCE_CONCRETE_HEIGHT;
const FENCE_POST_INTERVAL = 112;
const FENCE_MESH_STEP = 20;
// Lower foreground spectator strip: three sections at the start and exactly
// the same section count as the long grandstand at the finish.
const FRONT_CROWD_PREVIEW_WIDTH = 1100;
const FRONT_CROWD_PREVIEW_OVERLAP = 70;
const FRONT_CROWD_PREVIEW_START_X = -25;
// The nearest white lane ends at y=652. Keep the spectator heads LOWER than
// the nearest car; the backing wall then continues down beneath the image.
const FRONT_CROWD_BASE_Y = ROAD_BOTTOM_LINE_Y + 180;
const FRONT_WALL_TOP_Y = FRONT_CROWD_BASE_Y - 28;
const FRONT_WALL_BOTTOM_Y = 1900;
// Between foreground crowd sets, the mesh starts fully BELOW the asphalt.
const FRONT_FENCE_TOP_Y = ROAD_BOTTOM_LINE_Y + 14;
const FRONT_FENCE_CONCRETE_TOP_Y = ROAD_BOTTOM_LINE_Y + 90;
const FRONT_FENCE_POST_SPACING = 112;
const FRONT_FENCE_MESH_SIZE = 18;
// Physical trackside Christmas tree only. The redundant fixed-screen light
// sequence and live standings box remain removed.
const START_TREE_OFFSET_X = 78;
const START_TREE_BASE_Y = ROAD_TOP_LINE_Y;
const START_TREE_PANEL_WIDTH = 54;
const START_TREE_PANEL_HEIGHT = 124;

export default class FourLaneTestScene extends RaceScene {
  constructor() {
    super('FourLaneTestScene');
  }

  init(data = {}) {
    this.champMode = ['CHAMP_KO','CHAMP_CREW','CHAMP_FOUR'].includes(data.mode) ? data.mode : null;
    this.champCarId = data.carId || null;
    this.champState = this.champMode ? this.registry.get('proCircuit')?.activeChampionship : null;
    this.champHeat = this.champMode === 'CHAMP_KO' ? getChampionshipKnockoutHeat(this.champState) : this.champMode === 'CHAMP_CREW' ? getChampionshipCrewHeat(this.champState) : this.champMode === 'CHAMP_FOUR' ? getChampionshipFourWideHeat(this.champState) : null;
    this.proCup = data.mode === 'PRO_CUP';
    this.proCrew = data.mode === 'PRO_CREW';
    this.proTimed = data.mode === 'PRO_TIMED';
    this.timedEvent = this.proTimed ? this.registry.get('proCircuit')?.activeTimedEvent : null;
    if(this.proTimed&&(!this.timedEvent||!Array.isArray(this.timedEvent.attempts)||
      !Array.isArray(this.timedEvent.rivalAttempts)||
      this.timedEvent.attempts.length!==this.timedEvent.rivalAttempts.length||
      this.timedEvent.attempts.length>=3||
      this.timedEvent.round!==this.registry.get('proCircuit')?.calendar?.round||
      !cars[this.timedEvent.carId]||
      !(this.registry.get('ownedCarIds')||[]).includes(this.timedEvent.carId))) {
      this.scene.start('CentralTokyoScene',{locationId:'tokyoDragComplex'});
      return;
    }
    this.crewHeat = this.proCrew ? getPlayerCrewHeat(this.registry.get('proCircuit')) : null;
    this.crewFourWide=this.proCrew&&getCrewFixture(this.registry.get('proCircuit'))?.format==='FOUR_WIDE';
    this.crewTechnical=this.proCrew&&getCrewFixture(this.registry.get('proCircuit'))?.format==='TECHNICAL';
    this.crewRelay=this.proCrew&&getCrewFixture(this.registry.get('proCircuit'))?.format==='RELAY';
    this.proDuel = data.mode === 'PRO_DUEL' || this.proCrew || this.proTimed;
    this.proDuelState = this.proDuel ? this.registry.get('competitionState') : null;
    if(data.mode==='PRO_DUEL'&&this.proDuelState?.active){
      const named=materialiseProDuelOpponentIdentities(
        this.proDuelState,this.registry.get('proCircuit'));
      if(named!==this.proDuelState){
        this.proDuelState=named;
        try{saveProTransaction(this.registry,{competitionState:named});}
        catch(error){console.warn('[Tokyo SHIFT] Could not persist professional rival names',error);}
      }
    }
    // Old installed saves can contain a 5-star rival built before NPC
    // scrutineering existed. Repair ONLY the current paid heat, preserving
    // the event/round and payment ledger; this runs before preload/Vehicle.
    if(data.mode==='PRO_DUEL' && this.proDuelState?.active){
      const entry=this.proDuelState;
      const index=Number(entry.roundIndex||0);
      const original=entry.rounds?.[index];
      const event=PRO_DRAG_EVENTS.find(e=>e.id===entry.eventId)||
        PRO_CIRCUIT_TROPHIES.find(e=>e.id===entry.openTrophyId)||{};
      const official=!entry.openCircuit ?
        getProfessionalRoundEvents(this.registry.get('proCircuit')?.calendar?.round).driver : {};
      const rules=entry.briefingRules||{
        maxPowerKW:event.maxPowerKW??official.maxPowerKW??null,
        noNos:Boolean(event.noNos||official.noNos),
        stock:Boolean(event.stock||official.stock),
        drivetrain:event.drivetrain||official.drivetrain||'',
      };
      const own=(this.registry.get('carStates')||{})[entry.playerCarId]||{};
      const ownKW=getBuiltCar(entry.playerCarId,own)?.car?.powerKW||0;
      const result=scrutineerProOpponentRound(original,rules,{
        targetPowerKW:ownKW,
        seed:'pro-resume:'+entry.proSeasonId+':'+index,
        excludedCarId:entry.playerCarId,
      });
      if(!result){
        console.error('[Tokyo SHIFT] Race blocked: no legal opponent for',entry.eventId,index);
        this.registry.set('proScrutineeringError','NO CLASS-LEGAL RIVAL AVAILABLE');
        this.scene.start('CentralTokyoScene',{locationId:'tokyoDragComplex'});
        return;
      }
      if(result.repaired || !entry.briefingRules){
        const updated={...entry,briefingRules:rules,
          rounds:entry.rounds.map((r,i)=>i===index?result.round:r)};
        try{
          saveProTransaction(this.registry,{competitionState:updated});
          this.proDuelState=updated;
          console.warn('[Tokyo SHIFT] Repaired legacy illegal pro rival:',
            result.priorViolations.join(' / '));
        }catch(error){
          console.error('[Tokyo SHIFT] Unable to save legal rival:',error);
          this.scene.start('CentralTokyoScene',{locationId:'tokyoDragComplex'});
          return;
        }
      }
    }
    if(this.proTimed && this.timedEvent){
      const event=this.timedEvent,circuit=this.registry.get('proCircuit');
      const rules=getProfessionalRoundEvents(event.round).driver;
      const checked=scrutineerProOpponentRound({
        carId:event.opponentCarId,opponentBuildState:event.opponentCarState,
        encounterRating:event.opponentRating,
      },rules,{
        targetPowerKW:getBuiltCar(event.carId,event.carState||{})?.car?.powerKW||0,
        seed:'pro-timed-resume:'+event.id,
        excludedCarId:event.carId,
      });
      if(!checked){
        this.registry.set('proScrutineeringError','NO CLASS-LEGAL TIMED RIVAL AVAILABLE');
        this.scene.start('CentralTokyoScene',{locationId:'tokyoDragComplex'});
        return;
      }
      if(checked.repaired){
        const patched={...event,opponentCarId:checked.round.carId,
          opponentCarState:checked.round.opponentBuildState};
        try{
          saveProTransaction(this.registry,{proCircuit:{...circuit,activeTimedEvent:patched}});
          this.timedEvent=patched;
        }catch(error){
          console.error('[Tokyo SHIFT] Timed opponent repair failed:',error);
          this.scene.start('CentralTokyoScene',{locationId:'tokyoDragComplex'});
          return;
        }
      }
    }
    if(this.proCrew) {
      const h=this.crewHeat;
      this.proDuelState=h?{active:true,proEvent:true,eventId:'crewOpen',playerCarId:h.carId,roundIndex:h.index,
        rounds:[0,1,2].map(()=>({carId:h.opponent.carId,opponentBuildState:h.opponent.state,
          encounterRating:Math.max(2,Math.min(5,Math.round(2+(h.opponent.skill-.72)*15)))}))}:null;
    }
    if(this.proTimed) {
      const e=this.timedEvent;
      // Stable opponent across all three attempts, including after a reload.
      // Choose a car near the player's power class rather than always using an R34.
      const candidates=['ae86','ek9','s2000','r32','rx7fd','evo6','r34','jza80']
        .filter(id=>cars[id]&&id!==e?.carId);
      const playerPower=Number(cars[e?.carId]?.powerKW)||0;
      const rival=candidates.sort((a,b)=>
        Math.abs((Number(cars[a]?.powerKW)||0)-playerPower)-
        Math.abs((Number(cars[b]?.powerKW)||0)-playerPower))[0]||'ae86';
      this.proDuelState=e?{active:true,proEvent:true,eventId:'timed',playerCarId:e.carId,
        roundIndex:e.attempts.length,rounds:[0,1,2].map(()=>({
          carId:e.opponentCarId||rival,
          encounterRating:e.opponentRating||3,
          opponentBuildState:e.opponentCarState||null,
        }))}:null;
    }
    this.proDuelInfo = this.proDuel ? getProfessionalDuelRound(this.proDuelState) : null;
    const circuit = this.registry.get('proCircuit') || {};
    this.proTournament = this.proCup ? circuit.activeTournament : null;
    this.proHeat = this.proCup ? getPlayerProHeat(this.proTournament) : null;
    if (this.proTournament) this.proTournament = { ...this.proTournament,
      crowdTier: getProfessionalAttendance(circuit, { prestige: 2, stage: this.proTournament.stage, final: this.proTournament.stage === 2 }) };
    if (this.proDuelState) this.proDuelState = { ...this.proDuelState,
      crowdTier: getProfessionalAttendance(circuit, { prestige: this.proDuelState.eventId === 'streetShootout' ? 1 : 2,
        stage: this.proDuelInfo?.roundIndex || 0, final: this.proDuelInfo?.roundNumber === this.proDuelInfo?.totalRounds }) };
    // Snapshot the live Tokyo map clock when this heat starts. Lock the art
    // for the race; the next heat will select the current world phase again.
    const eventId = this.proCup
      ? this.proTournament?.eventId || FOUR_WIDE_CUP.id
      : this.proDuelState?.eventId || 'streetShootout';
    this.venueArt = resolveDragstripVenue({
      eventId,
      phase: getWorldPhase(),
      // Phase 3 season/ranking systems may set this optional attendance value.
      crowdTier: this.proCup
        ? this.proTournament?.crowdTier
        : this.proCrew ? getProfessionalAttendance(circuit,{team:true,prestige:2,stage:this.crewHeat?.round||0,final:this.crewHeat?.round===2}) : this.proDuelState?.crowdTier,
    });
    const selected = this.champMode ? this.champCarId : this.proCup ? this.proTournament?.carId
      : this.proDuel ? this.proDuelState?.playerCarId
        : this.registry.get('selectedCarId');
    this.playerCarId = cars[selected] ? selected : 'ae86';
    const candidates = ['evo6', 'r34', 'rx7fd', 's2000', 'r32', 'jza80']
      .filter(id => Boolean(cars[id]));
    this.aiEntrants = this.proHeat
      ? this.proHeat.entrants
        .filter(id => id !== 'player:driver')
        .map(id => this.proTournament.entrants.find(r => r.id === id))
      : [];
    if(this.champMode){
      const ids=this.champMode==='CHAMP_FOUR' ? this.champHeat?.entrants.filter(id=>id!=='player:driver') : [this.champMode==='CHAMP_KO'?this.champHeat?.opponentId:this.champHeat?.opponent?.id];
      this.aiEntrants=(ids||[]).map(id=>this.champState?.entrants.find(e=>e.id===id)).filter(Boolean);
    }
    // Build only the three cars in the current professional four-wide heat,
    // using the same eligibility rules as the player. Repeated scene loads
    // reconstruct the same legal builds from deterministic seeds.
    this.proRivalBuilds=null;
    if(this.proCup&&this.proHeat){
      const round=circuit.calendar?.round||0;
      const rules=getProfessionalRoundEvents(round).driver;
      const ownState=(this.registry.get('carStates')||{})[this.playerCarId]||{};
      const ownPower=getBuiltCar(this.playerCarId,ownState)?.car?.powerKW||0;
      this.proRivalBuilds=Object.fromEntries(this.aiEntrants.map((e,i)=>[
        e.id,getProfessionalOpponentBuild(rules,ownPower,
          e.skillTier||Math.max(3,Math.min(5,Math.round(3+(e.rating-1400)/250))),
          this.proHeat.id+':'+e.id,this.playerCarId),
      ]));
    }
    this.aiCarIds = this.champMode ? this.aiEntrants.map((e,i)=>getChampionshipAiCar(this.champState,e.id,this.champState.stage,this.champHeat?.round||0)?.carId||['r34','evo6','rx7fd','s2000','r32','jza80'][(e.seed+i)%6]) : this.proDuel
      ? (this.proDuelInfo ? [this.proDuelInfo.round.carId] : [])
      : this.aiEntrants.length === 3
        ? this.aiEntrants.map(e => {
            const available = candidates.filter(id => id !== this.playerCarId);
            return this.proRivalBuilds?.[e.id]?.carId||
              available[proCupHash(this.proTournament.id + e.id) % available.length];
          })
        : candidates.filter(id => id !== this.playerCarId).slice(0, 3);
    if(this.crewFourWide&&this.crewHeat) {
      // Four real lanes: the player's registered crew car against three
      // persistent rival builds from the saved fixture.
      const rivals=this.registry.get('proCircuit')?.activeCrewEvent?.entrants
        ?.filter(e=>e.id!=='player:team')||[];
      const opponent=this.crewHeat.opponent;
      const extras=rivals.filter(e=>e.name!==this.crewHeat.opponentName);
      this.aiCarIds=[opponent.carId,...extras.slice(0,2).map((e,i)=>e.drivers[this.crewHeat.index]?.carId||'ae86')];
      this.aiEntrants=[{id:'ai-1',name:this.crewHeat.opponentName,
        rating:1400,skillTier:opponent.skillTier||null,buildState:opponent.state},
        {id:'ai-2',name:extras[0]?.name||'RIVAL 2',rating:extras[0]?.rating||1400,
          skillTier:extras[0]?.drivers?.[this.crewHeat.index]?.skillTier||null,
          buildState:extras[0]?.drivers?.[this.crewHeat.index]?.state},
        {id:'ai-3',name:extras[1]?.name||'RIVAL 3',rating:extras[1]?.rating||1400,
          skillTier:extras[1]?.drivers?.[this.crewHeat.index]?.skillTier||null,
          buildState:extras[1]?.drivers?.[this.crewHeat.index]?.state}];
    }
    if (!this.proDuel && !this.champMode) while (this.aiCarIds.length < 3) this.aiCarIds.push('ae86');
  }

  preload() {
    // Keep only the selected five art PNGs and matching skyline in Phaser's
    // global texture cache. Thirty full-resolution sets would otherwise build
    // up on memory-constrained iPhones across repeated day/night races.
    const retained = new Set([
      ...Object.values(this.venueArt.sprites).flatMap(({ key }) =>
        [key, key + 'SceneTrim']
      ),
      this.venueArt.skyline.key,
    ]);
    for (const key of Object.keys(this.textures.list || {})) {
      if ((/^dragstrip_(low|half|full)_(complex|frontcrowd|standleft|standmid|standright)_(day|night)(SceneTrim)?$/.test(key) ||
          /^dragstrip_shinjuku_skyline_(day|night)$/.test(key)) &&
          !retained.has(key)) {
        this.textures.remove(key);
      }
    }
    let queued = 0;
    const loadImage = (key, path) => {
      if (this.textures.exists(key)) return;
      this.load.image(key, path);
      queued++;
    };
    loadImage('hudCluster', 'assets/Ui/hud_cluster.png');
    loadImage('clutchPedal', 'assets/Controls/clutch_pedal.png');
    loadImage('throttlePedal', 'assets/Controls/throttle_pedal.png');
    loadImage('nosButton', 'assets/Controls/nos_button.png');
    loadImage('shifterNeutral', 'assets/Controls/shifter_neutral.png');
    loadImage('shifterDown', 'assets/Controls/shifter_down.png');
    if (this.proCup || this.proDuel || this.champMode) {
      const playerId = this.registry.get('playerCharacterId') || 'renMizuno';
      for (const pose of ['idle', 'win', 'loss']) {
        const asset = getCharacterVisualAsset(playerId, pose, { proCircuit: true });
        if (asset?.key && asset.path) {
          loadImage(asset.key, getCharacterAssetUrl(asset.path));
        }
      }
    }
    // Prepare only the next driver's lightweight portrait while this heat
    // loads. No next-car textures are queued: the result card must not add
    // substantial delay to race startup or trigger a second loading screen.
    if (this.proDuelInfo && isOpenDriverBriefing(this.proDuelState)) {
      const nextIndex = Number(this.proDuelState.roundIndex) + 1;
      const nextRound = this.proDuelState.rounds?.[nextIndex];
      if (nextRound && cars[nextRound.carId]) {
        const character = characters[nextRound.characterId] || {};
        if (nextRound.mainRivalTier || character.mainRival) {
          const asset = getCharacterVisualAsset(nextRound.characterId, 'idle', {
            playerCharacterId: this.registry.get('playerCharacterId') || 'renMizuno',
            rivalContext: true, proCircuit: true,
          });
          if (asset?.key && asset.path)
            loadImage(asset.key, getCharacterAssetUrl(asset.path));
        } else {
          const upcoming = {...this.proDuelState, roundIndex:nextIndex};
          const index = getProDriverHelmetIndex(upcoming, nextRound);
          const asset = getProCircuitGenericDriverAsset(index);
          if (asset?.path)
            loadImage('proDriverHelmet' + index, getCharacterAssetUrl(asset.path));
        }
      }
    }
    // Load ONLY this heat's complete matching crowd/day-night set.
    // Variant-specific Phaser texture keys prevent old cached night/low art
    // being accidentally reused after a world-clock or event change.
    Object.values(this.venueArt.sprites).forEach(sprite =>
      loadImage(sprite.key, sprite.path)
    );
    loadImage(this.venueArt.skyline.key, this.venueArt.skyline.path);
    const states = this.registry.get('carStates') || {};
    const playerState = this.proCrew ? this.crewHeat?.playerState || {} : states[this.playerCarId] || {};
    [...new Set([this.playerCarId, ...this.aiCarIds])].forEach(id => {
      queued += preloadCarAppearanceAssets(this, { [id]: cars[id] }, '20261008-r431');
      queued += preloadCarWheel(this, cars[id], id === this.playerCarId ? playerState : {});
    });
    // The between-heat card previews the SAVED next rival, not the just-raced car.
    if(this.proDuel && this.proDuelState?.rounds?.[this.proDuelInfo?.roundIndex+1]){
      const upcoming=this.proDuelState.rounds[this.proDuelInfo.roundIndex+1];
      if(cars[upcoming.carId]){
        queued+=preloadCarAppearanceAssets(this,{[upcoming.carId]:cars[upcoming.carId]},'20261008-r431');
        queued+=preloadCarWheel(this,cars[upcoming.carId],upcoming.opponentBuildState||{});
      }
    }
    queued += preloadVisualModSelectionAssets(this, this.playerCarId, playerState, '20261008-r431');
    queued += preloadTunerDecalAssets(this, playerState, '20261008-r431');
    startSceneLoading(this, 'TOKYO DRAG COMPLEX', queued);
  }

  create() {
    const access = getProCircuitAccess(this.registry);
    if (this.champMode) {
      const owned=this.registry.get('ownedCarIds')||[];
      const stage=this.champMode==='CHAMP_KO'?'KNOCKOUT':
        this.champMode==='CHAMP_FOUR'?'FOUR_WIDE':null;
      const locked=stage?getChampionshipEventCar(this.champState,stage):null;
      const registered=this.registry.get('proCircuit')?.registeredDriverCars;
      if(!this.champState||!this.champHeat||!owned.includes(this.playerCarId)||
        this.registry.get('competitionState')?.active||
        (stage&&locked&&locked!==this.playerCarId)||
        (stage&&!this.champState.devBypass&&Array.isArray(registered)&&
          !registered.includes(this.playerCarId))){
        this.returnToDrag();return;
      }
    } else if (this.proCup) {
      const owned = this.registry.get('ownedCarIds') || [];
      if (!access.unlocked || !this.proHeat ||
          !owned.includes(this.playerCarId) ||
          this.registry.get('competitionState')?.active) {
        this.returnToDrag();
        return;
      }
    } else if (this.proDuel) {
      const owned = this.registry.get('ownedCarIds') || [];
      if (!this.proDuelInfo || !this.proDuelState?.active ||
          !owned.includes(this.playerCarId)) {
        this.returnToDrag();
        return;
      }
    } else {
      // The standalone dev tester is retired; only registered professional
      // brackets can enter the shared two/four-lane race scene.
      this.returnToDrag();
      return;
    }
    document.body.dataset.scene = 'race';
    this.scale.resize(WIDTH, HEIGHT);
    playRaceMusic();
    this.playerState = this.proCrew ? this.crewHeat.playerState || {} : this.proTimed && this.timedEvent.carState ? this.timedEvent.carState : (this.registry.get('carStates') || {})[this.playerCarId] || {};
    const difficulty = normalisePlayerDifficulty(this.registry.get('playerDifficulty'));
    const playerBuild = getBuiltCar(this.playerCarId, this.playerState);
    if (!playerBuild) {
      this.returnToDrag();
      return;
    }
    let playerConfig = applyDifficultyToPlayerCarConfig(playerBuild.car, difficulty);
    const eventNosRules=this.proDuel&&!this.proCrew
      ? this.proDuelState?.briefingRules
      : this.proCup
        ? getProfessionalRoundEvents(this.registry.get('proCircuit')?.calendar?.round).driver
        : this.proTimed
          ? getProfessionalRoundEvents(this.timedEvent?.round).driver : null;
    playerConfig = applyProRaceNosLimit(playerConfig, eventNosRules);
    const player = new Vehicle(playerConfig, playerBuild.engine);
    player.transmission.currentGear = 0;
    player.transmission.lastShiftQuality = 'NEUTRAL';

    this.runners = [{
      id: this.proCup || this.champMode ? 'player:driver' : 'player', lane: 1, label: 'YOU', carId: this.playerCarId,
      carState: this.playerState, carLabel: cars[this.playerCarId].shortName,
      vehicle: player, ai: null, config: playerConfig,
      paint: getCarPaintColor(this.playerState), finishSeconds: null,
      disqualified: false,
    }];
    this._proOpponentInvalid=false;
    this.aiCarIds.forEach((id, index) => {
      const entrant = this.aiEntrants[index];
      const rivalRound = this.proDuel&&!this.crewFourWide ? this.proDuelInfo.round : null;
      const championshipTier=this.champMode?
        getChampionshipOpponentSkill(this.champState,entrant?.id,
          this.champState?.stage,this.champHeat?.round||0):null;
      const rating = championshipTier|| (rivalRound ? Number(rivalRound.encounterRating || 4)
        : entrant?.skillTier|| (entrant ? Math.max(2, Math.min(5,
            Math.round(3 + (entrant.rating - 1400) / 250))) : index === 2 ? 5 : 4));
      const state = (this.champMode?getChampionshipAiCar(this.champState,entrant?.id,this.champState?.stage,this.champHeat?.round||0)?.state:null)||this.proRivalBuilds?.[entrant?.id]?.state||entrant?.buildState||
        (this.crewFourWide&&index===0?this.crewHeat.opponent.state:null)||
        rivalRound?.opponentBuildState || createRivalBuildState(cars[id], rating, {
        seed: this.proCup ? this.proHeat.id + ':' + entrant.id
          : this.proTimed ? 'pro-timed:' + this.timedEvent.id + ':' + id
          : this.proDuel ? 'pro-duel:' + this.proDuelInfo.roundIndex + ':' + id
          : 'four-lane-dev:' + id + ':' + index,
        raceType: 'Standing Start',
      });
      const built = getBuiltCar(id, state) || getBuiltCar(id, {});
      // Never instantiate a professional opponent that can violate the
      // official power, stock, drivetrain or NOS limits in live physics.
      const activeRules=this.proCup
        ? getProfessionalRoundEvents(this.registry.get('proCircuit')?.calendar?.round).driver
        : this.proTimed
          ? getProfessionalRoundEvents(this.timedEvent?.round).driver
          : this.proDuel&&!this.proCrew
            ? this.proDuelState?.briefingRules : null;
      if(activeRules){
        const scrutineering=inspectProOpponent(id,state,activeRules);
        if(!scrutineering.eligible){
          console.error('[Tokyo SHIFT] BLOCKED illegal AI vehicle',id,
            scrutineering.reasons);
          this.registry.set('proScrutineeringError',
            'AI SCRUTINEERING FAILED // '+scrutineering.reasons.join(' / '));
          this._proOpponentInvalid=true;
          return;
        }
      }
      const rivalConfig = applyProRaceNosLimit(built.car, activeRules);
      const vehicle = new Vehicle(rivalConfig, built.engine);
      vehicle.transmission.currentGear = 1;
      vehicle.transmission.lastShiftQuality = 'STAGED';
      const skill = applyDifficultyToRivalAi(
        boostAiForStandingStart(rivalRound?.encounterAi || getEncounterAi(rating), rating),
        difficulty, { rollingStart: false }
      );
      this.runners.push({
        id: entrant?.id || 'ai-' + (index + 1), lane: index + 2,
        label: this.proCrew&&!this.crewFourWide ? this.crewHeat.opponentName.toUpperCase().slice(0,16) : rivalRound ? String(rivalRound.opponentName || characters[rivalRound.characterId]?.name || 'RIVAL').toUpperCase().slice(0, 16)
          : entrant ? entrant.name.toUpperCase().slice(0, 16)
          : 'RIVAL ' + (index + 1), carId: id,
        carState: {}, carLabel: cars[id].shortName,
        vehicle, ai: new DragRacingAI(vehicle, skill, {
          rating, playerDifficulty: difficulty, rollingStart: false,
          raceDistanceM: FOUR_LANE_TEST_DISTANCE_M,
        }),
        config: rivalConfig,
        paint: this.champMode ? getCarPaintColor(state)
          : rivalRound?.paintColor??getProRaceRivalPaint(index),
        finishSeconds: null, disqualified: false,
      });
    });
    if(this._proOpponentInvalid){
      this.returnToDrag();
      return;
    }

    ensureDerivedModularCarTextures(
      this, Object.fromEntries([...new Set(this.runners.map(r => r.carId))]
        .map(id => [id, cars[id]]))
    );

    // The opening zoom-out reveals space outside the close-up track crop.
    // Fill that space with neutral venue architecture, never black gutters.
    this.add.rectangle(780, 360, WIDTH, HEIGHT, 0x10212d).setDepth(-2);
    this.trackG = this.add.graphics().setDepth(0);
    // Shinjuku behind the stands, but in front of the generated venue wall.
    // The skyline ends above the outermost road line and never covers asphalt.
    this.skylineSprites = this.createShinjukuSkyline();
    this.standSets = [
      this.createStandSet(0),
      this.createStandSet(FINISH_STAND_DISTANCE_M),
    ].filter(Boolean);
    this.roadsideFence = this.add.graphics().setDepth(0.8);
    this.frontCrowdSets = this.standSets.map(set =>
      this.createFrontCrowdSet(set.distanceM, set.images.length)
    ).filter(Boolean);
    this.frontGapFence = this.add.graphics().setDepth(18.1);
    this.frontConcreteWall = this.add.graphics().setDepth(18.2);
    this.startTree = this.add.graphics().setDepth(2.5);
    // Transparent building, crew, lights and barriers. The road stays Phaser-generated.
    // Keep the art in the SAME WORLD as the road and cars: the cinematic zoom
    // must grow all three together, revealing progressively less of the venue.
    const complexKey = this.venueArt.sprites.complex.key;
    this.complexArt = this.textures.exists(complexKey)
      ? this.add.image(0, 0, complexKey).setOrigin(0, 0).setDepth(2)
      : null;
    this.trackFX = this.add.graphics().setDepth(18);
    this.runners.forEach((runner, index) => {
      const lane = FOUR_LANE_TEST_LANES[index];
      runner.visual = this.createCarVisual(
        cars[runner.carId],
        12 - index * 2,
        lane.scale,
        runner.paint,
        null,
        runner.carState
      );
    });

    // Only the track and car sprites zoom. The controls and HUD never move.
    const carObjects = this.runners.flatMap(({ visual: v }) =>
      [v.roadShadow, v.rearWheelBacking, v.frontWheelBacking,
        v.rearWheel, v.frontWheel, v.driverSilhouette, ...v.bodyObjects]
        .filter(Boolean)
    );
    this.trackRoot = this.add.container(0, 0, [
      this.trackG,
      ...this.skylineSprites,
      this.roadsideFence,
      ...this.standSets.flatMap(set => set.images),
      ...(this.complexArt ? [this.complexArt] : []),
      this.startTree,
      this.trackFX, ...carObjects,
      this.frontGapFence,
      this.frontConcreteWall,
      ...this.frontCrowdSets.flatMap(set => set.images),
    ])
      .setDepth(1);
    // Containers render children in list order, not scene Display List depth order.
    // Preserve standard wheels/body/decals/FX layering across all four cars.
    this.trackRoot.list.sort((a, b) => a.depth - b.depth);
    this.configureComplexArt();
    this.setTrackZoom(PREVIEW_ZOOM);

    const hasNitrous = Number(playerConfig.nosPower || 0) > 0 &&
      Number(playerConfig.nosCapacitySeconds || 0) > 0;
    this.controls = new TouchControls(this, { nosEnabled: hasNitrous });
    this.hud = new RaceHUD(this, {
      hasTurbo: Number(playerConfig.maximumBoost || 0) > 0.01,
      hasNitrous,
    });
    this.engineAudio = new EngineAudioSystem(
      playerConfig.engine, this.runners[1].config.engine,
      this.playerState, {}
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.controls?.destroy();
      this.hud?.destroy();
      this.engineAudio?.destroy();
    });

    this.raceClock = 0;
    this.greenClock = null;
    this.countdownActive = false;
    this.countdownClock = 0;
    this.falseStart = false;
    this.raceStarted = false;
     this.zooming = false;
    this.finished = false;
    this.resultsShown = false;
    this.firstFinishClock = null;
    this.finishCameraPx = null;
    this.finishTransitioning = false;
    this.cameraPx = fourLaneCameraX(0);

    this.header = this.add.text(780, 22, this.champMode ? 'TOKYO CHAMPIONSHIP // '+this.champState.stage : this.proCup
      ? 'TOKYO FOUR-WIDE OPEN  //  ' + FOUR_WIDE_CUP.stageNames[this.proTournament.stage]
      : this.proCrew ? 'CREW FIXTURE '+(this.crewHeat.round+1)+'/3 // HEAT '+(this.crewHeat.index+1)+'/3'
      : this.proDuel ? 'PRO CUP // ROUND ' + this.proDuelInfo.roundNumber + '/' + this.proDuelInfo.totalRounds
      : 'TOKYO DRAG COMPLEX', {
      fontFamily: PIXEL, fontSize: '10px', color: '#d7f4ff',
      backgroundColor: '#061019dd', padding: { x: 13, y: 6 },
    }).setDepth(48).setOrigin(0.5).setScrollFactor(0);
    this.subheader = this.add.text(
      780, 113, this.champMode ? 'TOKYO CHAMPIONSHIP // LIVE RACE' : this.proCup
        ? 'TOP TWO ADVANCE  //  1/4 MILE'
        : this.proCrew ? 'YOU DRIVE // '+cars[this.playerCarId].shortName+' // WIN TWO HEATS FOR YOUR TEAM'
        : this.proDuel ? 'WIN TO ADVANCE // 1/4 MILE'
        : 'FOUR LANES  //  NO STAKES', {
        fontFamily: PIXEL, fontSize: '8px', color: '#b0deeb',
        backgroundColor: '#07111dcc', padding: { x: 10, y: 5 },
      }
    ).setDepth(48).setOrigin(0.5).setScrollFactor(0);

    this.startButton = this.makeButton(780, 64, 245,
      this.champMode ? 'START HEAT' : this.proCup ? 'START HEAT' : this.proDuel ? 'START ROUND' : 'START 4-WIDE', 0x52dbd1,
      () => this.startFourLaneRace());
    this.exitButton = this.makeButton(150, 64, 215, this.proCrew?'FORFEIT EVENT':'BACK TO DRAG', 0xffa9b3,
      () => this.proCrew?this.promptCrewForfeit():this.returnToDrag());

    this.renderTrack(0);
    if (this.proCup && this.proTournament?.stage === 0 &&
        !this.proTournament?.briefingSeen) {
      this.showTournamentBriefing();
    }
    finishSceneLoading('READY FOR FOUR-WIDE TEST');
  }

  showTournamentBriefing() {
    if (!this.proCup || !this.proHeat || this.briefingOpen) return;
    this.briefingOpen = true;
    this.controls.enabled = false;
    this.startButton.bg.disableInteractive();
    this.exitButton.bg.disableInteractive();

    const overlay = [];
    const place = obj => {
      overlay.push(obj);
      return obj;
    };
    const text = (x, y, value, fontSize, color = '#eafaff', options = {}) =>
      place(this.add.text(x, y, value, {
        fontFamily: PIXEL,
        fontSize: fontSize + 'px',
        color,
        ...options,
      }).setDepth(112).setScrollFactor(0));
    place(this.add.rectangle(780, 360, WIDTH, HEIGHT, 0x020810, 0.83)
      .setDepth(109).setScrollFactor(0).setInteractive());
    place(this.add.rectangle(780, 360, 1010, 564, 0x091b2b, 0.99)
      .setStrokeStyle(3, 0x5de3f0, 1)
      .setDepth(110).setScrollFactor(0));

    text(780, 111, 'TOKYO FOUR-WIDE OPEN', 18, '#e9fbff').setOrigin(0.5);
    text(780, 153, '16 DRIVERS  /  4 CARS PER HEAT  /  QUARTER MILE', 9, '#a1dbe9')
      .setOrigin(0.5);
    place(this.add.rectangle(780, 181, 876, 2, 0x33576a, 1)
      .setDepth(111).setScrollFactor(0));

    const stages = [
      'QUALIFYING     4 HEATS OF FOUR      TOP TWO ADVANCE',
      'SEMIFINALS    2 HEATS OF FOUR      TOP TWO ADVANCE',
      'FINAL         1 HEAT OF FOUR      FINISH 1ST-4TH',
    ];
    stages.forEach((line, i) => {
      text(346, 211 + 36 * i, line, 8, i === 0 ? '#7cf2e5' : '#e4f0fa');
    });
    text(344, 341, 'YOUR FIRST HEAT', 10, '#8df6e5');

    const rivals = this.runners.slice(1);
    rivals.forEach((runner, i) => {
      const label = runner.label + '   /   ' + runner.carLabel.toUpperCase();
      text(345, 375 + i * 31, (i + 1) + '.  ' + label, 9, '#f0f7fc');
    });
    text(347, 483,
      'ENTRY PAID  ¥' + FOUR_WIDE_CUP.entryFee.toLocaleString('en-US') +
      '     FIRST PRIZE  ¥' + FOUR_WIDE_CUP.prizeCash[0].toLocaleString('en-US'),
      8, '#ffd993');
    text(347, 513, 'SAVES BETWEEN HEATS  /  SAME CAR FOR THE EVENT',
      8, '#9ac7d6');

    const confirm = place(this.add.rectangle(780, 581, 356, 44, 0x124249, 1)
      .setStrokeStyle(2, 0x6af0e0, 1)
      .setInteractive({ useHandCursor: true })
      .setDepth(113).setScrollFactor(0));
    text(780, 581, 'READY TO RACE', 11, '#f0fffe')
      .setOrigin(0.5).setDepth(114);
    confirm.on('pointerdown', () => {
      if (!this.briefingOpen) return;
      const state = this.registry.get('proCircuit');
      if (state?.activeTournament?.id === this.proTournament.id) {
        const tournament = { ...state.activeTournament, briefingSeen: true };
        this.registry.set('proCircuit', { ...state, activeTournament: tournament });
        this.proTournament = tournament;
        saveSessionState(this.registry);
      }
      overlay.forEach(obj => obj.destroy());
      this.briefingOpen = false;
      this.controls.enabled = true;
      this.startButton.bg.setInteractive({ useHandCursor: true });
      this.exitButton.bg.setInteractive({ useHandCursor: true });
    });
  }

  makeButton(x, y, width, label, color, onPress) {
    const bg = this.add.rectangle(x, y, width, 43, 0x091928, 0.98)
      .setStrokeStyle(2, color, 1).setInteractive({ useHandCursor: true })
      .setDepth(60).setScrollFactor(0);
    const text = this.add.text(x, y, label, {
      fontFamily: PIXEL, fontSize: '10px', color: '#f1fcff',
    }).setOrigin(0.5).setDepth(61).setScrollFactor(0);
    bg.on('pointerdown', onPress);
    return { bg, text };
  }

  prepareStandTexture(key) {
    // The authored grandstand PNGs may contain a white preview backdrop and
    // canvas padding. Remove ONLY edge-connected white, retaining white logos,
    // floodlight bulbs and spectator clothing, then trim empty margins.
    const cleanKey = key + 'SceneTrim';
    if (this.textures.exists(cleanKey)) return cleanKey;
    const source = this.textures.get(key)?.getSourceImage();
    if (!source) return key;
    const w = source.width, h = source.height;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return key;
    ctx.drawImage(source, 0, 0);
    const frame = ctx.getImageData(0, 0, w, h);
    const px = frame.data;
    const isWhite = p => {
      const a = p * 4;
      return px[a + 3] > 0 &&
        Math.min(px[a], px[a + 1], px[a + 2]) > 235 &&
        Math.max(px[a], px[a + 1], px[a + 2]) -
          Math.min(px[a], px[a + 1], px[a + 2]) < 16;
    };
    // Flood-fill only if the actual outside edge looks like white paper.
    if ([0, w - 1, (h - 1) * w, h * w - 1].some(isWhite)) {
      const seen = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0, tail = 0;
      const offer = p => {
        if (p < 0 || p >= w * h || seen[p] || !isWhite(p)) return;
        seen[p] = 1;
        queue[tail++] = p;
      };
      for (let x = 0; x < w; x++) {
        offer(x); offer((h - 1) * w + x);
      }
      for (let y = 0; y < h; y++) {
        offer(y * w); offer(y * w + w - 1);
      }
      while (head < tail) {
        const p = queue[head++];
        px[p * 4 + 3] = 0;
        const x = p % w;
        if (x > 0) offer(p - 1);
        if (x + 1 < w) offer(p + 1);
        if (p >= w) offer(p - w);
        if (p < (h - 1) * w) offer(p + w);
      }
      ctx.putImageData(frame, 0, 0);
    }
    // Trim to actual drawn alpha so all concrete barrier bases meet the same
    // world-space top road boundary when anchored at image origin (0, 1).
    let left = w, top = h, right = -1, bottom = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (px[p + 3] < 8) continue;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    if (right < left) return key;
    left = Math.max(0, left - 1); top = Math.max(0, top - 1);
    right = Math.min(w - 1, right + 1);
    bottom = Math.min(h - 1, bottom + 1);
    const trimmed = document.createElement('canvas');
    trimmed.width = right - left + 1;
    trimmed.height = bottom - top + 1;
    trimmed.getContext('2d').drawImage(canvas, left, top,
      trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);
    this.textures.addCanvas(cleanKey, trimmed);
    return cleanKey;
  }

  createShinjukuSkyline() {
    const skylineKey = this.venueArt.skyline.key;
    if (!this.textures.exists(skylineKey)) return [];
    // Use a larger aspect-correct panorama. At minimum it reaches ABOVE
    // screen y=0 even in the 52% preview; its lower edge stays at the road.
    const source = this.textures.get(skylineKey).getSourceImage();
    const baseHeight = SKYLINE_WORLD_WIDTH * source.height / source.width;
    const scale = Math.max(SKYLINE_SCALE_UP,
      SKYLINE_MIN_WORLD_HEIGHT / baseHeight);
    this.skylineWorldWidth = SKYLINE_WORLD_WIDTH * scale;
    const skylineHeight = baseHeight * scale;
    return [-1, 0, 1].map(() =>
      this.add.image(0, ROAD_TOP_LINE_Y - STAND_BASE_GAP, skylineKey)
        .setOrigin(0, 1).setDepth(0.4)
        .setDisplaySize(this.skylineWorldWidth, skylineHeight)
        .setAlpha(0.78)
    );
  }

  createStandSet(distanceM) {
    const standKeys = [
      this.venueArt.sprites.standleft.key,
      this.venueArt.sprites.standmid.key,
      this.venueArt.sprites.standright.key,
    ];
    if (!standKeys.every(key => this.textures.exists(key))) return null;
    const imageKeys = standKeys.map(key => this.prepareStandTexture(key));
    // A single left and right end-cap at both venues. Only the finish uses
    // eight middle sections; every section reuses the same cached texture.
    if (distanceM > 0) {
      imageKeys.splice(1, 1, ...Array(FINISH_STAND_MIDDLES).fill(imageKeys[1]));
    }
    // Scale all images with one shared pixel scale, so the bottom
    // concrete walls and crowd proportions line up even for different crops.
    const midWidth = this.textures.get(imageKeys[1]).getSourceImage().width;
    const worldScale = (STAND_PREVIEW_PIECE_WIDTH / PREVIEW_ZOOM) / midWidth;
    const rootPreviewX = TRACK_PIVOT_X * (1 - PREVIEW_ZOOM) + TRACK_PAN_X;
    const initialWorldX = (STAND_PREVIEW_START_X - rootPreviewX) / PREVIEW_ZOOM;
    const overlap = STAND_PREVIEW_OVERLAP / PREVIEW_ZOOM;
    const images = [];
    let x = 0;
    imageKeys.forEach(key => {
      const img = this.add.image(0, 0, key).setOrigin(0, 1)
        .setScale(worldScale).setDepth(1);
      // Full-height common barrier baseline; each module overlaps at joins.
      img.standLocalX = x;
      img.setPosition(x, ROAD_TOP_LINE_Y - STAND_BASE_GAP);
      images.push(img);
      x += img.width * worldScale - overlap;
    });
    // x includes one final unused overlap; compensate to obtain right edge.
    const worldWidth = x + overlap;
    return { images, initialWorldX, distanceM, worldWidth };
  }

  createFrontCrowdSet(distanceM, count) {
    const crowdKey = this.venueArt.sprites.frontcrowd.key;
    if (!this.textures.exists(crowdKey)) return null;
    // The asset is transparent. Trimming its empty canvas ensures the
    // spectator heads are measured from the actual visible silhouettes.
    const key = this.prepareStandTexture(crowdKey);
    const source = this.textures.get(key).getSourceImage();
    // R442: twice the R441 scale in both axes. The bottom-origin y stays
    // untouched, so the heads become 2x taller without moving the baseline.
    const scale = (FRONT_CROWD_PREVIEW_WIDTH / PREVIEW_ZOOM) / source.width;
    const rootPreviewX = TRACK_PIVOT_X * (1 - PREVIEW_ZOOM) + TRACK_PAN_X;
    const initialWorldX = (FRONT_CROWD_PREVIEW_START_X - rootPreviewX) / PREVIEW_ZOOM;
    const overlap = FRONT_CROWD_PREVIEW_OVERLAP / PREVIEW_ZOOM;
    const images = [];
    let x = 0;
    for (let i = 0; i < count; i++) {
      const img = this.add.image(0, FRONT_CROWD_BASE_Y, key)
        .setOrigin(0, 1).setScale(scale).setDepth(19);
      img.crowdLocalX = x;
      images.push(img);
      x += img.width * scale - overlap;
    }
    return { images, distanceM, initialWorldX, worldWidth: x + overlap };
  }

  drawFrontCrowdSurfaces(cameraTravel) {
    const wall = this.frontConcreteWall;
    const fence = this.frontGapFence;
    if (!wall || !fence || !this.frontCrowdSets?.length) return;
    wall.clear();
    fence.clear();
    const zoom = Math.max(0.01, this.trackRoot.scaleX);
    const screenToWorld = screenX =>
      (screenX - this.trackRoot.x) / zoom + cameraTravel;
    const viewLeft = screenToWorld(-120);
    const viewRight = screenToWorld(WIDTH + 120);

    const visiblePart = (fromWorld, toWorld) => {
      const start = Math.max(fromWorld, viewLeft);
      const end = Math.min(toWorld, viewRight);
      return end > start ? [start - cameraTravel, end - cameraTravel,
        start, end] : null;
    };
    // Behind all foreground silhouettes, these tall panels continue to the
    // bottom of the screen at both the 52% preview and full racing zoom.
    for (const set of this.frontCrowdSets) {
      const worldX = set.initialWorldX +
        set.distanceM * FOUR_LANE_TEST_PX_PER_M;
      const clip = visiblePart(worldX, worldX + set.worldWidth);
      if (!clip) continue;
      const [left, right, start, end] = clip;
      const w = right - left;
      wall.fillStyle(0x141b25, 1).fillRect(left, FRONT_WALL_TOP_Y,
        w, FRONT_WALL_BOTTOM_Y - FRONT_WALL_TOP_Y);
      wall.fillStyle(0x34414d, 1).fillRect(left, FRONT_WALL_TOP_Y, w, 7);
      wall.fillStyle(0x56616a, 0.68).fillRect(left, FRONT_WALL_TOP_Y + 6, w, 2);
      const first = Math.floor(start / 126);
      const last = Math.ceil(end / 126);
      for (let i = first; i <= last; i++) {
        const x = i * 126 - cameraTravel;
        if (x < left || x > right) continue;
        wall.fillStyle(0x080f18, 0.85).fillRect(x, FRONT_WALL_TOP_Y + 9,
          5, FRONT_WALL_BOTTOM_Y - FRONT_WALL_TOP_Y - 9);
        wall.fillStyle(0x7d8a94, 0.34).fillRect(x + 15,
          FRONT_WALL_TOP_Y + 16, 4, 4);
      }
    }

    // Continuous low fencing + concrete for ONLY the clear strip between the
    // near spectator sets. The fence top is 14px below the white road edge.
    if (this.frontCrowdSets.length < 2) return;
    const startSet = this.frontCrowdSets[0];
    const finishSet = this.frontCrowdSets[1];
    const fromWorld = startSet.initialWorldX + startSet.worldWidth;
    const toWorld = finishSet.initialWorldX +
      finishSet.distanceM * FOUR_LANE_TEST_PX_PER_M;
    const clip = visiblePart(fromWorld, toWorld);
    if (!clip) return;
    const [left, right, firstVisible, lastVisible] = clip;
    const width = right - left;

    fence.fillStyle(0x27313b, 1).fillRect(left, FRONT_FENCE_CONCRETE_TOP_Y,
      width, FRONT_WALL_BOTTOM_Y - FRONT_FENCE_CONCRETE_TOP_Y);
    fence.fillStyle(0x7a8893, 1).fillRect(left, FRONT_FENCE_CONCRETE_TOP_Y,
      width, 6);
    fence.fillStyle(0x141e29, 1).fillRect(left,
      FRONT_FENCE_CONCRETE_TOP_Y + 12, width, 5);
    const firstPost = Math.floor(firstVisible / FRONT_FENCE_POST_SPACING);
    const lastPost = Math.ceil(lastVisible / FRONT_FENCE_POST_SPACING);
    for (let i = firstPost; i <= lastPost; i++) {
      const x = i * FRONT_FENCE_POST_SPACING - cameraTravel;
      if (x < left - 4 || x > right + 4) continue;
      fence.fillStyle(0x0d151f, 0.92).fillRect(x - 2,
        FRONT_FENCE_CONCRETE_TOP_Y + 7, 4,
        FRONT_WALL_BOTTOM_Y - FRONT_FENCE_CONCRETE_TOP_Y - 7);
      if (i % 3 === 0) fence.fillStyle(0xe6ba67, 0.85)
        .fillRect(x + 18, FRONT_FENCE_CONCRETE_TOP_Y + 23, 16, 4);
    }

    // Mesh is drawn with limited visible extents, not a 28,000px world strip.
    fence.lineStyle(1, 0x9db3c0, 0.18).beginPath();
    for (let y = FRONT_FENCE_TOP_Y + 9;
      y < FRONT_FENCE_CONCRETE_TOP_Y - 9; y += FRONT_FENCE_MESH_SIZE) {
      const meshPeriod = FRONT_FENCE_MESH_SIZE * 2;
      for (let worldX = Math.floor(firstVisible / meshPeriod) * meshPeriod;
        worldX <= lastVisible; worldX += meshPeriod) {
        const x = worldX - cameraTravel;
        if (x < left + 8 || x > right - 8) continue;
        fence.moveTo(x - 8, y).lineTo(x, y + 8)
          .lineTo(x + 8, y).lineTo(x, y - 8);
      }
    }
    fence.strokePath();
    fence.fillStyle(0x283b4b, 1).fillRect(left, FRONT_FENCE_TOP_Y,
      width, 5);
    fence.fillStyle(0x8da1ad, 0.86).fillRect(left, FRONT_FENCE_TOP_Y,
      width, 2);
    fence.fillStyle(0x233543, 1).fillRect(left,
      FRONT_FENCE_CONCRETE_TOP_Y - 4, width, 4);
    for (let i = firstPost; i <= lastPost; i++) {
      const x = i * FRONT_FENCE_POST_SPACING - cameraTravel;
      if (x < left - 5 || x > right + 5) continue;
      fence.fillStyle(0x192a37, 1).fillRect(x - 3, FRONT_FENCE_TOP_Y,
        6, FRONT_FENCE_CONCRETE_TOP_Y - FRONT_FENCE_TOP_Y);
      fence.fillStyle(0x8da1ad, 0.72).fillRect(x - 2, FRONT_FENCE_TOP_Y,
        2, FRONT_FENCE_CONCRETE_TOP_Y - FRONT_FENCE_TOP_Y);
      fence.fillStyle(0xa5b8c4, 0.86).fillCircle(x, FRONT_FENCE_TOP_Y, 4);
    }
  }

  positionTrackside() {
    if (!this.trackRoot) return;
    const cameraTravel = this.cameraPx == null ? 0 :
      Math.max(0, this.cameraPx - fourLaneCameraX(0));
    // A modest, slower parallax keeps the Shinjuku skyline distant.
    const skylineWidth = this.skylineWorldWidth || SKYLINE_WORLD_WIDTH;
    const skylinePhase = (cameraTravel * SKYLINE_PARALLAX) % skylineWidth;
    this.skylineSprites.forEach((image, i) => {
      image.x = (i - 1) * skylineWidth - skylinePhase;
    });
    // World-anchored scenery: the finish group returns as we approach 402 m.
    this.standSets.forEach(set => {
      const deltaX = set.initialWorldX +
        set.distanceM * FOUR_LANE_TEST_PX_PER_M - cameraTravel;
      set.images.forEach(image => {
        // Preserve each image's local join position while translating the set.
        image.x = deltaX + image.standLocalX;
      });
    });
    this.drawRoadsideFence(cameraTravel);
    this.frontCrowdSets.forEach(set => {
      const baseX = set.initialWorldX +
        set.distanceM * FOUR_LANE_TEST_PX_PER_M - cameraTravel;
      set.images.forEach(image => { image.x = baseX + image.crowdLocalX; });
    });
    this.drawFrontCrowdSurfaces(cameraTravel);
  }

  drawRoadsideFence(cameraTravel) {
    const g = this.roadsideFence;
    if (!g) return;
    g.clear();
    if (this.standSets.length < 2) return;

    // A single bounded world interval between the two grandstand groups.
    // The start and finish artworks cover the first/last few fence panels.
    const start = this.standSets[0];
    const finish = this.standSets[1];
    const joinOverlap = STAND_PREVIEW_OVERLAP / PREVIEW_ZOOM * 0.5;
    const worldStart = start.initialWorldX + start.worldWidth - joinOverlap;
    const worldEnd = finish.initialWorldX +
      finish.distanceM * FOUR_LANE_TEST_PX_PER_M + joinOverlap;
    if (worldEnd <= worldStart) return;

    // Convert visible SCREEN area back into track-root coordinates, then
    // render only these segments. No 28,000px-wide Graphics mesh/allocation.
    const zoom = Math.max(0.01, this.trackRoot.scaleX);
    const viewStart = (-this.trackRoot.x) / zoom + cameraTravel - 160;
    const viewEnd = (WIDTH - this.trackRoot.x) / zoom + cameraTravel + 160;
    const minWorld = Math.max(worldStart, viewStart);
    const maxWorld = Math.min(worldEnd, viewEnd);
    if (maxWorld <= minWorld) return;
    const left = minWorld - cameraTravel;
    const right = maxWorld - cameraTravel;
    const width = right - left;

    // Concrete trackside bollards, adapted from the normal race guardrail
    // palette but shaped as discrete bolted modular panels.
    g.fillStyle(0x333d48, 1).fillRect(left, FENCE_CONCRETE_TOP_Y,
      width, FENCE_CONCRETE_HEIGHT);
    g.fillStyle(0x7a8791, 1).fillRect(left, FENCE_CONCRETE_TOP_Y, width, 5);
    g.fillStyle(0x161f28, 0.96).fillRect(left,
      FENCE_BASE_Y - 6, width, 6);
    g.fillStyle(0xabb4bc, 0.3).fillRect(left,
      FENCE_CONCRETE_TOP_Y + 8, width, 2);
    const firstPanel = Math.floor(minWorld / FENCE_POST_INTERVAL);
    const lastPanel = Math.ceil(maxWorld / FENCE_POST_INTERVAL);
    for (let i = firstPanel; i <= lastPanel; i++) {
      const x = i * FENCE_POST_INTERVAL - cameraTravel;
      if (x < left - 3 || x > right + 3) continue;
      g.fillStyle(0x1a242e, 0.86).fillRect(x - 2,
        FENCE_CONCRETE_TOP_Y + 5, 4, FENCE_CONCRETE_HEIGHT - 11);
      g.fillStyle(0x9fabb5, 0.7).fillRect(x + 9,
        FENCE_CONCRETE_TOP_Y + 14, 3, 3);
      if (i % 3 === 0) {
        g.fillStyle(0xe4ae61, 0.86).fillRect(x + 20,
          FENCE_BASE_Y - 16, 16, 4);
      }
    }

    // Taller-than-street-racing fence; diagonal open mesh lets the enlarged
    // Shinjuku night skyline remain visible between structural elements.
    const meshBottom = FENCE_CONCRETE_TOP_Y;
    g.lineStyle(1, 0x9bb3c0, 0.18);
    g.beginPath();
    for (let y = FENCE_TOP_Y + 9; y < meshBottom - 8; y += FENCE_MESH_STEP) {
      for (let worldX = Math.floor(minWorld / (FENCE_MESH_STEP * 2)) *
          FENCE_MESH_STEP * 2; worldX <= maxWorld; worldX += FENCE_MESH_STEP * 2) {
        const x = worldX - cameraTravel;
        if (x < left + 8 || x > right - 8) continue;
        g.moveTo(x - 8, y);
        g.lineTo(x, y + 9);
        g.lineTo(x + 8, y);
        g.lineTo(x, y - 9);
      }
    }
    g.strokePath();
    // Fence posts and rails align to the concrete's repeat grid.
    g.fillStyle(0x263b4d, 0.95).fillRect(left, FENCE_TOP_Y, width, 5);
    g.fillStyle(0x718899, 0.87).fillRect(left, FENCE_TOP_Y, width, 2);
    g.fillStyle(0x304554, 0.86).fillRect(left, meshBottom - 4, width, 5);
    for (let i = firstPanel; i <= lastPanel; i++) {
      const x = i * FENCE_POST_INTERVAL - cameraTravel;
      if (x < left - 4 || x > right + 4) continue;
      g.fillStyle(0x1b2c3a, 0.98).fillRect(x - 3, FENCE_TOP_Y, 6,
        meshBottom - FENCE_TOP_Y);
      g.fillStyle(0x8097a8, 0.8).fillRect(x - 2, FENCE_TOP_Y, 2,
        meshBottom - FENCE_TOP_Y);
      g.fillStyle(0xa9b9c4, 0.9).fillCircle(x, FENCE_TOP_Y, 4);
    }
  }

  drawStartTree() {
    const g = this.startTree;
    if (!g || !this.runners?.length) return;
    g.clear();
    // Use exactly the same world-space camera and start-line calculation as
    // the road's actual starting stripe; no drifting screen overlay.
    const playerNose = this.runners[0].visual?.noseOffsetPx || 110;
    const startX = fourLaneCarX(0, this.cameraPx, 0, playerNose);
    const x = startX + START_TREE_OFFSET_X;
    if (x < -90 || x > TRACK_DRAW_RIGHT + 90) return;

    const phase = this.racePhase();
    const lamps = fourLaneTreeLights(phase, this.falseStart);
    const baseY = START_TREE_BASE_Y;
    const panelTop = baseY - START_TREE_PANEL_HEIGHT - 18;
    const panelLeft = x - START_TREE_PANEL_WIDTH / 2;

    // Steel baseplate and anchored stem.
    g.fillStyle(0x131b25, 1)
      .fillRect(x - 22, baseY - 8, 44, 8);
    g.fillStyle(0x697d89, 0.9)
      .fillRect(x - 17, baseY - 8, 34, 2);
    g.fillStyle(0x172431, 1)
      .fillRect(x - 5, panelTop - 4, 10, baseY - panelTop);
    g.fillStyle(0x617887, 0.92)
      .fillRect(x - 4, panelTop - 4, 2, baseY - panelTop);

    // Two illuminated columns evoke a professional drag strip tree. One
    // light assembly serves the dev tester's four simultaneous lanes.
    g.fillStyle(0x080f18, 1)
      .fillRoundedRect(panelLeft - 3, panelTop - 3,
        START_TREE_PANEL_WIDTH + 6, START_TREE_PANEL_HEIGHT + 6, 5);
    g.fillStyle(0x25333e, 1)
      .fillRoundedRect(panelLeft, panelTop,
        START_TREE_PANEL_WIDTH, START_TREE_PANEL_HEIGHT, 4);
    g.lineStyle(2, 0x91a8b8, 0.66)
      .strokeRoundedRect(panelLeft, panelTop,
        START_TREE_PANEL_WIDTH, START_TREE_PANEL_HEIGHT, 4);

    const rows = [
      { offset: 13, color: 0xd9f5ff, on: lamps.preStage },
      { offset: 29, color: 0xf7fbff, on: lamps.stage },
      { offset: 47, color: 0xffb94b, on: lamps.ambers[0] },
      { offset: 63, color: 0xffb94b, on: lamps.ambers[1] },
      { offset: 79, color: 0xffb94b, on: lamps.ambers[2] },
      { offset: 98, color: 0x61fda1, on: lamps.green },
      { offset: 114, color: 0xff5167, on: lamps.red },
    ];
    for (const row of rows) {
      const cy = panelTop + row.offset;
      for (const dx of [-11, 11]) {
        g.fillStyle(0x03080d, 1).fillCircle(x + dx, cy, 7.7);
        if (row.on) {
          g.fillStyle(row.color, 0.19).fillCircle(x + dx, cy, 10);
          g.fillStyle(row.color, 1).fillCircle(x + dx, cy, 5.2);
          g.fillStyle(0xffffff, 0.72).fillCircle(x + dx - 1.1, cy - 1.2, 2);
        } else {
          g.fillStyle(row.color, 0.14).fillCircle(x + dx, cy, 4.5);
        }
      }
    }
  }

  configureComplexArt() {
    if (!this.complexArt) return;
    const art = this.complexArt;
    // Establish the PNG once in track world coordinates. Unlike R432 we do
    // NOT re-fit its on-screen dimensions for every zoom frame.
    const previewImageScale = COMPLEX_PREVIEW_WIDTH / art.width;
    const worldImageScale = previewImageScale / PREVIEW_ZOOM;
    const previewRootX = TRACK_PIVOT_X * (1 - PREVIEW_ZOOM) + TRACK_PAN_X;
    const previewRootY = TRACK_PIVOT_Y * (1 - PREVIEW_ZOOM);
    // Recover the precise OLD preview top-left using R433's original fence
    // registration. The 50% larger picture then expands only down/right.
    const originalImageScale = COMPLEX_BASE_PREVIEW_WIDTH / art.width;
    const originalRoadTop = previewRootY + STAND_Y * PREVIEW_ZOOM;
    const originalArtTop = originalRoadTop -
      art.height * COMPLEX_ORIGINAL_FENCE_FRAC * originalImageScale;
    this.complexBaseX = -previewRootX / PREVIEW_ZOOM;
    const artWorldY = (originalArtTop - previewRootY) / PREVIEW_ZOOM;
    art.setPosition(this.complexBaseX, artWorldY).setScale(worldImageScale);
  }

  getStagedCarBottomWorld() {
    // Measure the real sprite bottoms after renderTrack() has positioned
    // the current player's body, wheels and road shadow. This is more robust
    // than assuming a particular car model, tyre size or tuned body kit.
    const v = this.runners?.[0]?.visual;
    const parts = v
      ? [v.roadShadow, v.rearWheel, v.frontWheel, ...(v.bodyObjects || [])]
      : [];
    const bottoms = parts
      .filter(obj => obj && Number.isFinite(obj.y) &&
        Number.isFinite(obj.displayHeight))
      .map(obj => obj.y + (1 - Number(obj.originY ?? 0.5)) * obj.displayHeight);
    return Math.max(
      FOUR_LANE_TEST_LANES[0].bodyY + ROAD_DROP_Y + 35,
      ...bottoms
    );
  }

  configureZoomFocus() {
    const carBottom = this.getStagedCarBottomWorld();
    // The player's HUD can move and scale in control settings. Read its real
    // position rather than depending on a hardcoded 720px-device cutoff.
    const dashBounds = this.hud?.cluster?.getBounds?.();
    const hudTop = Number.isFinite(dashBounds?.top) ? dashBounds.top : 462;
    this.zoomFocusShiftY = fourLaneDashSafeYOffset(
      carBottom, hudTop, DASH_CLEARANCE_PX
    );
    // Move a little toward the cars horizontally at close-up, without
    // changing the established wider start composition.
    this.zoomFocusShiftX = ZOOM_CAR_FOCUS_X -
      (FOUR_LANE_TEST_ANCHOR_X + TRACK_PAN_X);
  }

  setTrackZoom(scale) {
    // Scale the complete world, but ease the frame toward the four staged
    // cars during the push-in. At full zoom the lowest pixel stays at least
    // DASH_CLEARANCE_PX above the user's actual dashboard image.
    const progress = Phaser.Math.Clamp(
      (scale - PREVIEW_ZOOM) / (1 - PREVIEW_ZOOM), 0, 1
    );
    this.trackRoot.setScale(scale);
    this.trackRoot.setPosition(
      TRACK_PIVOT_X * (1 - scale) + TRACK_PAN_X +
        (this.zoomFocusShiftX || 0) * progress,
      TRACK_PIVOT_Y * (1 - scale) +
        (this.zoomFocusShiftY || 0) * progress
    );
    this.positionComplexArt();
  }

  positionComplexArt() {
    if (!this.complexArt || !this.trackRoot) return;
    // World-space travel makes the venue disappear after the launch, with no
    // abrupt removal and no arbitrary time-based slide animation.
    const travelledPx = this.cameraPx == null ? 0 :
      Math.max(0, this.cameraPx - fourLaneCameraX(0));
    const art = this.complexArt;
    art.x = this.complexBaseX - travelledPx;
    // Culling avoids drawing the building once it is fully off the left edge.
    const rightEdge = this.trackRoot.x +
      (art.x + art.displayWidth) * this.trackRoot.scaleX;
    art.setVisible(rightEdge > -8);
  }

  startFourLaneRace() {
    if (this.raceStarted || this.resultsShown) return;
    this.raceStarted = true;
    this.zooming = true;
    this.startButton.bg.disableInteractive().setVisible(false);
    this.startButton.text.setVisible(false);
    this.exitButton?.bg?.disableInteractive().setVisible(false);
    this.exitButton?.text?.setVisible(false);
    this.configureZoomFocus();
    // All pre-race overlay copy fades away before green. Track, tree and HUD remain.
    this.tweens.add({
      targets: [this.header, this.subheader],
      alpha: 0, delay: 550, duration: 450,
    });
    this.tweens.addCounter({
      from: PREVIEW_ZOOM, to: 1, duration: 1250, ease: 'Sine.InOut',
      onUpdate: tween => this.setTrackZoom(tween.getValue()),
      onComplete: () => {
        this.setTrackZoom(1);
        this.zooming = false;
        // The same 3.3s pre-stage / amber / green timing as the original
        // physical tree (R440); no fixed-screen lights are reintroduced.
        this.countdownActive = true;
        this.countdownClock = 0;
      },
    });
  }

  racePhase() {
    if (!this.raceStarted) return 'PREVIEW';
    if (this.zooming) return 'ZOOM';
    if (this.greenClock != null) return 'GREEN';
    if (this.countdownClock < 0.9) return 'PRE-STAGE';
    if (this.countdownClock < 1.8) return 'STAGE';
    if (this.countdownClock < 2.3) return 'AMBER 1';
    if (this.countdownClock < 2.8) return 'AMBER 2';
    return 'AMBER 3';
  }

  update(_time, deltaMs) {
    if (!this.runners || this.resultsShown) return;
    const dt = Math.min(deltaMs / 1000, 1 / 30);
    this.raceClock += dt;
    const control = this.controls.update();
    const gearRequest = this.controls.consumeGearRequest();
    if (gearRequest != null && !this.finished) this.handleGearRequest(gearRequest);

    if (this.countdownActive && this.greenClock == null) {
      this.countdownClock += dt;
      if (this.countdownClock >= 3.3) {
        this.greenClock = this.raceClock;
        this.countdownActive = false;
      }
    }

    let playerTelemetry = null;
    let firstAiTelemetry = null;
    const inPreview = !this.raceStarted || this.zooming;
    this.runners.forEach((runner, index) => {
      // Let finished cars keep rolling past the line while others finish;
      // only their official crossing time is frozen.
      let state;
      if (index === 0) {
        // Staged cars cannot creep during preview/zoom; a launch before
        // green is a genuine red-light disqualification.
        state = inPreview
          ? { throttle: control.throttle, clutch: 1, nos: false }
          : control;
      } else {
        state = runner.ai.update(dt, this.raceClock, this.greenClock);
      }
      const telemetry = runner.vehicle.update(dt, state);
      runner.lastTelemetry = telemetry;
      if (index === 0) playerTelemetry = telemetry;
      if (index === 1) firstAiTelemetry = telemetry;
      if (index === 0 && this.raceStarted && this.greenClock == null &&
          !this.zooming && runner.vehicle.positionM > 0.25) {
        runner.disqualified = true;
        this.falseStart = true;
      }
      if (this.greenClock != null && runner.finishSeconds == null &&
          runner.vehicle.positionM >= FOUR_LANE_TEST_DISTANCE_M) {
        // Interpolate across the crossing within the frame for fair placings.
        const speed = Math.max(0.1, telemetry.speedMps || 0.1);
        const overshoot = Math.max(0, runner.vehicle.positionM - FOUR_LANE_TEST_DISTANCE_M);
        runner.finishSeconds = Math.max(
          0, this.raceClock - this.greenClock - Math.min(dt, overshoot / speed)
        );
        if (this.firstFinishClock == null) this.firstFinishClock = this.raceClock;
      }
    });

    if (this.engineAudio && playerTelemetry) {
      this.engineAudio.update(playerTelemetry, firstAiTelemetry,
        this.runners[0].config, this.runners[1].config, dt);
    }

    const livePlayer = playerTelemetry || this.runners[0].lastTelemetry ||
      this.runners[0].vehicle.telemetry;
    this.renderTrack(dt);
    this.hud.update(livePlayer, this.falseStart ? 'RED LIGHT'
      : !this.raceStarted && this.proCup ? 'TOP TWO ADVANCE'
      : !this.raceStarted && this.proCrew ? 'YOU DRIVE THE CREW CAR'
      : !this.raceStarted && this.proDuel ? 'WIN TO ADVANCE'
      : !this.raceStarted ? 'TAP START TO STAGE'
      : '');

    if (!this.finished) {
      const cue = getFourLaneFinishCue({
        now: this.raceClock,
        greenClock: this.greenClock,
        firstFinishClock: this.firstFinishClock,
        allFinished: this.runners.every(r => r.finishSeconds != null),
      });
      if (cue.showResults) this.beginFinishTransition();
    }
  }

  beginFinishTransition() {
    if (this.finishTransitioning || this.resultsShown) return;
    this.finishTransitioning = true;
    this.finished = true;
    this.controls.enabled = false;
    this.engineAudio?.fadeOut?.();
    this.hud?.status?.setText('');
    // RaceScene's cinematic pause: a tiny beat after the frozen camera
    // before the results panel takes over. No extra 10-second driving loop.
    this.time.delayedCall(160, () => {
      if (this.sys?.isActive?.() === false || this.resultsShown) return;
      this.showFourLaneResults();
    });
  }

  handleGearRequest(request) {
    if (!this.raceStarted || this.zooming || this.finished) return;
    const v = this.runners[0].vehicle;
    const gearbox = v.transmission;
    if (gearbox.shiftTimer > 0) return;
    if (request === 'UP') {
      const next = gearbox.currentGear <= 0 ? 1 : gearbox.currentGear + 1;
      if (next <= v.config.gearRatios.length) v.requestGear(next);
    } else if (request === 'DOWN') {
      if (gearbox.currentGear > 1) v.requestGear(gearbox.currentGear - 1);
    } else if (typeof request === 'number') {
      v.requestGear(request);
    }
  }

  renderTrack(dt) {
    const player = this.runners[0];
    const playerM = player.vehicle.positionM;
    const chaseCameraPx = fourLaneCameraX(playerM);
    const finishCue = getFourLaneFinishCue({
      now: this.raceClock,
      greenClock: this.greenClock,
      firstFinishClock: this.firstFinishClock,
      allFinished: this.runners.every(r => r.finishSeconds != null),
    });
    // Match RaceScene's finish choreography: follow briefly, then pin the
    // venue so all cars accelerate out of the camera and fly past the line.
    if (finishCue.lockCamera && this.finishCameraPx == null) {
      this.finishCameraPx = chaseCameraPx;
    }
    this.cameraPx = this.finishCameraPx ?? chaseCameraPx;
    this.positionComplexArt();
    this.positionTrackside();
    this.drawStartTree();
    const g = this.trackG;
    g.clear();
    // Close-up professional venue, not a distant city skyline.
    g.fillStyle(0x050c14).fillRect(TRACK_DRAW_LEFT, -140, TRACK_DRAW_WIDTH, HEIGHT + 280);
    g.fillStyle(0x0c2330).fillRect(TRACK_DRAW_LEFT, 0, TRACK_DRAW_WIDTH, STAND_Y);
    g.fillStyle(0x183240).fillRect(TRACK_DRAW_LEFT, 26, TRACK_DRAW_WIDTH, 35);
    // Venue wall now stops at the far white shoulder; asphalt is strictly
    // contained between the top and bottom white outer borders.
    g.fillStyle(0x091b26).fillRect(
      TRACK_DRAW_LEFT, 75, TRACK_DRAW_WIDTH, ROAD_TOP_LINE_Y - 75
    );
    const drift = (((this.cameraPx * 0.08) % 165) + 165) % 165;
    for (let x = -900 - drift; x < TRACK_DRAW_RIGHT; x += 165) {
      g.fillStyle(0x5e8496, 0.42).fillRect(x, 14, 4, 100);
      g.fillStyle(0x36d5e4, 0.30).fillRect(x + 12, 40, 82, 4);
      g.fillStyle(0xd9f6ff, 0.67).fillCircle(x + 60, 117, 3);
    }

    // Four perspective lanes. The far lane becomes 26px thinner than before,
    // while the three other divider lines move down by the same 12px.
    // Painting each band between adjacent white lines prevents stray grey
    // patches above the distant border or below the near border.
    const laneEdges = [
      ROAD_TOP_LINE_Y, ...ROAD_DIVIDER_LINE_YS, ROAD_BOTTOM_LINE_Y,
    ];
    for (let index = 0; index < 4; index++) {
      const top = laneEdges[index];
      const bottom = laneEdges[index + 1];
      g.fillStyle(index % 2 ? 0x252d35 : 0x222c34, 1)
        .fillRect(TRACK_DRAW_LEFT, top, TRACK_DRAW_WIDTH, bottom - top);
    }

    // Both outer shoulder lines are deliberately restrained.
    g.fillStyle(0x8ea8b7, 0.6)
      .fillRect(TRACK_DRAW_LEFT, ROAD_TOP_LINE_Y, TRACK_DRAW_WIDTH, 3);
    g.fillStyle(0xc2d5e0, 0.72)
      .fillRect(TRACK_DRAW_LEFT, ROAD_BOTTOM_LINE_Y - 2, TRACK_DRAW_WIDTH, 2);

    // Three interior dividers follow the new road geometry.
    for (const y of ROAD_DIVIDER_LINE_YS) {
      g.lineStyle(2, 0xc2d5e0, 0.48).beginPath()
        .moveTo(TRACK_DRAW_LEFT, y)
        .lineTo(TRACK_DRAW_RIGHT, y).strokePath();
    }
    const trackShift = (((this.cameraPx * 0.90) % 150) + 150) % 150;
    for (let x = -900 - trackShift; x < TRACK_DRAW_RIGHT; x += 150) {
      for (const y of ROAD_DIVIDER_LINE_YS) {
        g.fillStyle(0xe6eff2, 0.28).fillRect(x, y - 3, 54, 2);
      }
      g.fillStyle(0x58b6c4, 0.40).fillRect(x + 12, 118, 4, 10);
    }
    // Start and finish mark are actual world-space positions.
    const front = player.visual.noseOffsetPx;
    const startX = fourLaneCarX(0, this.cameraPx, 0, front);
    const finishX = fourLaneCarX(FOUR_LANE_TEST_DISTANCE_M, this.cameraPx, 0, front);
    if (startX > -30 && startX < WIDTH + 30) {
      g.fillStyle(0xffffff, 0.7).fillRect(
        startX, ROAD_TOP_LINE_Y + 5, 4, ROAD_BOTTOM_LINE_Y - ROAD_TOP_LINE_Y - 10
      );
    }
    if (finishX > -30 && finishX < WIDTH + 30) {
      const finishStartY = ROAD_TOP_LINE_Y + 5;
      const finishEndY = ROAD_BOTTOM_LINE_Y - 5;
      for (let y = finishStartY; y < finishEndY; y += 16) {
        const cellH = Math.min(16, finishEndY - y);
        const light = ((y - finishStartY) / 16) % 2 === 0;
        g.fillStyle(light ? 0xffffff : 0x15202a, 0.92)
          .fillRect(finishX, y, 14, cellH);
        g.fillStyle(light ? 0x15202a : 0xffffff, 0.92)
          .fillRect(finishX + 14, y, 14, cellH);
      }
    }
    // The lower shoulder starts outside the white line, not inside the road.
    g.fillStyle(0x121b23).fillRect(
      TRACK_DRAW_LEFT, ROAD_BOTTOM_LINE_Y + 2, TRACK_DRAW_WIDTH, 26
    );
    g.fillStyle(0x68adba, 0.24).fillRect(
      TRACK_DRAW_LEFT, ROAD_BOTTOM_LINE_Y + 2, TRACK_DRAW_WIDTH, 3
    );

    this.trackFX.clear();
    this.runners.forEach((runner, index) => {
      const t = runner.lastTelemetry || runner.vehicle.telemetry;
      const v = runner.visual;
      const x = fourLaneCarX(runner.vehicle.positionM, this.cameraPx,
        v.noseOffsetPx, front);
      this.updateCarVisual(v, x, FOUR_LANE_TEST_LANES[index].bodyY + ROAD_DROP_Y, t, dt);
      if (t.wheelspin) {
        this.trackFX.fillStyle(0xe0eff6, 0.16).fillCircle(v.rearX - 23, v.rearY + 5, 15);
      }
      if (t.nosActive) {
        this.trackFX.fillStyle(0x5acfff, 0.95)
          .fillTriangle(v.exhaustX, v.exhaustY,
            v.exhaustX - 28, v.exhaustY - 6,
            v.exhaustX - 28, v.exhaustY + 6);
      }
    });
  }

  drawProfessionalNextOpponentCard(nextState, depth = 210) {
    // This is only shown after the current individual heat has ALREADY been
    // settled. Read the saved next-round snapshot, never guess a rival.
    const next = getProfessionalDuelRound(nextState);
    if (!next || !cars[next.round.carId]) return false;
    const round = next.round;
    const rival = characters[round.characterId] || {};
    const car = cars[round.carId];
    const driverName = String(round.opponentName || rival.name ||
      round.characterId || 'PRO DRIVER').toUpperCase();
    const carName = String(car.name || car.shortName || round.carId).toUpperCase();
    const rule = nextState.briefingRules || {};
    const text = (x,y,value,size,color='#f4f7fa',pixel=false) =>
      this.add.text(x,y,value,{fontFamily:pixel?PIXEL:'"Rajdhani",sans-serif',
        fontSize:size+'px',fontStyle:pixel?'normal':'700',color,
      }).setDepth(depth+4).setScrollFactor(0);

    // Exact briefing card dimensions, type scale and element placements.
    // The only change is translation (+28, -122) into the result screen.
    const dx=28,dy=-122;
    const panelPoints=[
      new Phaser.Geom.Point(52+25+dx,643+dy),
      new Phaser.Geom.Point(52+654+25+dx+55,643+dy),
      new Phaser.Geom.Point(52+654-25+dx+55,643+164+dy),
      new Phaser.Geom.Point(52-25+dx,643+164+dy),
    ];
    const panel=this.add.graphics().setDepth(depth+1).setScrollFactor(0);
    panel.fillStyle(0x071728,.84).fillPoints(panelPoints,true);
    panel.lineStyle(3,0x35d6ff,1).strokePoints(panelPoints,true);
    this.add.text(89+dx,652+dy,'NEXT OPPONENT',{
      fontFamily:'"Exo 2", sans-serif',fontSize:'17px',
      fontStyle:'italic 900',color:'#35d6ff',
      stroke:'#081321',strokeThickness:2,
    }).setDepth(depth+4).setScrollFactor(0);
    const frameX=74+dx,frameY=683+dy,frameW=129,frameH=106,skew=16;
    const framePoints=[
      new Phaser.Geom.Point(frameX+skew,frameY),
      new Phaser.Geom.Point(frameX+frameW+skew,frameY),
      new Phaser.Geom.Point(frameX+frameW-skew,frameY+frameH),
      new Phaser.Geom.Point(frameX-skew,frameY+frameH),
    ];
    const frame=this.add.graphics().setDepth(depth+2).setScrollFactor(0);
    frame.fillStyle(0x165578,.87).fillPoints(framePoints,true);
    frame.lineStyle(4,0x050a10,1).strokePoints(framePoints,true);
    const maskShape=this.make.graphics({add:false});
    maskShape.fillStyle(0xffffff,1).fillPoints(framePoints,true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>maskShape.destroy());
    const clip=image=>image?.setScrollFactor(0).setMask(maskShape.createGeometryMask());
    const px=frameX+frameW/2-9,py=frameY+frameH/2;
    const mainRival=Boolean(round.mainRivalTier||rival.mainRival);
    const key='proDriverHelmet'+getProDriverHelmetIndex(nextState,round);
    if(!mainRival&&this.textures.exists(key)){
      const source=this.textures.get(key).getSourceImage();
      const scale=Math.max(frameW*1.6/Math.max(1,source.width),
        frameH*2.2/Math.max(1,source.height));
      this.textures.get(key).setFilter?.(Phaser.Textures.FilterMode.NEAREST);
      clip(this.add.image(px,frameY+18,key).setOrigin(.5,0).setScale(scale)
        .setDepth(depth+3).setScrollFactor(0));
    }else{
      const portrait=createCharacterProfile(this,{
        characterId:round.characterId,pose:'idle',x:px,y:py+10,
        frameWidth:frameW*1.55,frameHeight:frameH*1.5,
        side:'center',depth:depth+3,mask:false,rivalContext:true,proCircuit:true,
        playerCharacterId:this.registry.get('playerCharacterId')||'renMizuno',
      });
      if(portrait?.image)clip(portrait.image);
    }
    // Identical briefing text positions and typography.
    const briefingText=(x,y,value,size,color='#f4f7fa',pixel=false)=>
      this.add.text(x+dx,y+dy,value,{
        fontFamily:pixel?PIXEL:'"Rajdhani",sans-serif',
        fontSize:size+'px',fontStyle:pixel?'normal':'600',color,
        wordWrap:{width:780},
      }).setDepth(depth+4).setScrollFactor(0);
    const fit=(label,width)=>{if(label.width>width)label.setScale(width/label.width);};
    fit(briefingText(231,684,driverName,15,'#ffffff'),217);
    fit(briefingText(231,706,carName,12,'#7fe0f1'),217);
    briefingText(245,738,'CLASS CAP',8,'#b1cddb',true);
    fit(briefingText(378,735,rule.maxPowerKW==null?'OPEN':rule.maxPowerKW+' KW MAX',12),118);
    briefingText(245,758,'NOS',8,'#b1cddb',true);
    fit(briefingText(378,755,rule.noNos?'PROHIBITED':'PERMITTED',12),118);
    briefingText(245,777,'CLASS',8,'#b1cddb',true);
    fit(briefingText(378,774,rule.stock?'FACTORY STOCK':rule.drivetrain||'OPEN',12),118);
    const nextPaint=round.paintColor??getProRaceRivalPaint(0);
    const carParts=CentralTokyoScene.prototype.createCarDisplay.call(
      this,car,624+dx,743+dy,178,depth+3,nextPaint,null,false,{
        ...(round.opponentBuildState||{}),paintColor:nextPaint,
      });
    carParts.forEach((part,i)=>{
      if(i===2){part?.destroy?.();return;}
      part?.setScrollFactor?.(0);
    });
    return true;
  }

  showProfessionalMangaResult(standings, outcome) {
    // Unlike the old opaque popup, this is a frozen-race manga tableau in the
    // same visual language as RaceScene's regular end-of-race cutscene.
    const depth = 200;
    [
      this.controls?.graphics,
      this.controls?.clutchSprite,
      this.controls?.nosSprite,
      this.controls?.shifterSprite,
      this.controls?.throttleSprite,
      this.hud?.cluster, this.hud?.status,
      this.hud?.gearBack, this.hud?.gearText, this.hud?.speedText,
      this.hud?.auxLabel,
      this.header, this.subheader,
      this.startButton?.bg, this.startButton?.text,
      this.exitButton?.bg, this.exitButton?.text,
    ].forEach(item => item?.setVisible?.(false));
    this.hud?.g?.clear?.();
    const duel = this.proDuel;
    const driverId = duel ? 'player' : 'player:driver';
    const mine = standings.find(r => r.id === driverId);
    const total = standings.length;
    const phase = duel
      ? (this.proDuelState?.trophyStages?.[this.proDuelInfo.roundIndex]||
        'ROUND ' + this.proDuelInfo.roundNumber + '/' + this.proDuelInfo.totalRounds)
      : FOUR_WIDE_CUP.stageNames[this.proTournament.stage];
    const advanced = outcome?.status === 'ADVANCED';
    // Season knockout heats use the same winning tableau and return-to-
    // briefing choice as Open Circuit, not an automatic next-race jump.
    const individualHeatPreview = advanced && duel &&
      (isOpenDriverBriefing(this.registry.get('competitionState')) ||
       (this.proDuelState?.openCircuit===false));
    const champion = outcome?.status === 'CHAMPION' ||
      (outcome?.summary?.stagesCompleted === 3 && outcome?.summary?.placing === 1);
    const finalist = !duel && outcome?.summary?.stagesCompleted === 3;
    const failure = outcome?.status === 'ERROR' || outcome?.status === 'STALE_HEAT' ||
      outcome?.status === 'NO_EVENT';
    const titleText = failure ? 'RACE COMPLETE'
      : this.crewFourWide ? 'PLACE '+(outcome?.place||4)
      : this.crewTechnical ? 'CONSISTENCY RUN'
      : this.crewRelay ? 'RELAY LEG RECORDED'
      : this.proCrew ? outcome?.tied?'HEAT DRAW':outcome?.won ? 'HEAT WIN' : 'HEAT LOSS'
      : champion ? 'CHAMPION'
      : advanced ? 'QUALIFIED'
      : finalist ? ['CHAMPION', 'RUNNER-UP', 'PODIUM', 'FOURTH PLACE'][
          Math.max(0, Math.min(3, outcome.summary.placing - 1))
        ]
      : 'ELIMINATED';
    const accent = 0xd44953;
    const accentCSS = failure ? '#bdb9b8' : '#f6f3f1';
    const name = [
      this.registry.get('firstName'), this.registry.get('lastName'),
    ].map(v => String(v || '').trim()).filter(Boolean).join(' ') || 'YOU';

    // Let the location beneath show through, as in the regular meet result.
    this.add.rectangle(780, 360, 1560, 720, 0x0b0a0d, 0.68)
      .setDepth(depth).setScrollFactor(0);

    // Large, angled manga face panel on the LEFT, using the same mask/profile
    // renderer as RaceScene (not a loosely scaled full-body PNG).
    const points = [
      new Phaser.Geom.Point(individualHeatPreview ? 112 : 88, individualHeatPreview ? 58 : 114),
      new Phaser.Geom.Point(individualHeatPreview ? 508 : 497, individualHeatPreview ? 82 : 129),
      new Phaser.Geom.Point(individualHeatPreview ? 491 : 462, individualHeatPreview ? 448 : 572),
      new Phaser.Geom.Point(individualHeatPreview ? 89 : 65, individualHeatPreview ? 463 : 593),
    ];
    const frame = this.add.graphics().setDepth(depth + 2).setScrollFactor(0);
    frame.fillStyle(0xe9e6e3, 0.92).fillPoints(points, true);
    frame.lineStyle(6, 0x151417, 1).strokePoints(points, true);
    const portrait = createCharacterProfile(this, {
      characterId: this.registry.get('playerCharacterId') || 'renMizuno',
      pose: champion || advanced ? 'win' : 'loss',
      x: individualHeatPreview ? 298 : 283, y: individualHeatPreview ? 248 : 345,
      frameWidth: individualHeatPreview ? 421 : 455,
      frameHeight: individualHeatPreview ? 392 : 460,
      side: 'left', depth: depth + 3, flipInward: true, mask: false,
      profileOverride: { scale: 1.10, offsetX: 0, offsetY: 22 },
      proCircuit: true,
    });
    const maskShape = this.make.graphics({ add: false });
    maskShape.fillStyle(0xffffff, 1).fillPoints(points, true);
    portrait?.image?.setMask(maskShape.createGeometryMask());
    frame.setAlpha(0);
    portrait?.image?.setAlpha(0);
    this.tweens.add({
      targets: [frame, ...(portrait?.image ? [portrait.image] : [])],
      alpha: 1, duration: 260, ease: 'Sine.Out',
    });
    if (!individualHeatPreview) this.add.text(90, 607, name.toUpperCase(), {
      fontFamily: PIXEL, fontSize: '11px', color: '#faf7f6',
      backgroundColor: '#171518ed', padding: { x: 12, y: 8 },
    }).setDepth(depth + 5).setScrollFactor(0);

    const title = this.add.text(1010, 151, titleText, {
      fontFamily: '"Exo 2", sans-serif', fontStyle: '900 italic',
      fontSize: titleText.length > 9 ? '66px' : '87px',
      color: accentCSS, stroke: '#180c0e', strokeThickness: 8,
    }).setOrigin(0.5).setDepth(depth + 6).setScrollFactor(0)
      .setAlpha(0).setScale(0.63);
    // Phaser graphics/lines keep race finish visible beneath the headline.
    const accentShape = this.add.graphics().setDepth(depth + 2).setScrollFactor(0);
    accentShape.lineStyle(7, accent, 0.95)
      .lineBetween(607, 218, 1490, 203);
    accentShape.lineStyle(2, 0xe7e4e3, 0.75)
      .lineBetween(610, 229, 1420, 217);
    this.tweens.add({
      targets: title, alpha: 1, scaleX: 1, scaleY: 1,
      duration: 360, ease: 'Back.Out',
    });

    const label = (x, y, value, size, color = '#d9eefa') =>
      this.add.text(x, y, value, {
        fontFamily: PIXEL, fontSize: size + 'px', color,
      }).setDepth(depth + 8).setScrollFactor(0);
    const stageNumber = duel ? this.proDuelInfo.roundNumber
      : this.proTournament.stage + 1;
    const stageCount = duel ? this.proDuelInfo.totalRounds : 3;
    const nextStage = duel
      ? stageNumber < stageCount ? (this.proDuelState?.trophyStages?.[stageNumber]||'ROUND ' + (stageNumber + 1)) : 'EVENT COMPLETE'
      : stageNumber === 1 ? 'SEMIFINAL' : stageNumber === 2 ? 'FINAL' : 'EVENT COMPLETE';
    const prestige=PRO_CIRCUIT_TROPHIES.find(t=>t.id===this.proDuelState?.openTrophyId);
    const eventLabel = this.proCrew ? 'CREW FIXTURE '+(this.crewHeat.round+1)+'/3' : duel
      ? String(prestige?.label || (this.proDuelState?.eventId === 'midnightCup' ? 'MIDNIGHT CUP'
        : this.proDuelState?.eventId === 'tokyoInvitational' ? 'TOKYO INVITATIONAL'
        : 'STREET SHOOTOUT'))
      : 'FOUR-WIDE OPEN';
    label(675, 246, individualHeatPreview ? eventLabel : eventLabel + ' // ' + phase, 11, '#dfdbda');
    label(677, 282, this.proCrew ? (failure ? 'RESULT NOT SAVED // RETURN AND RETRY' :
      'HEAT '+outcome.heatNumber+'/3 SAVED // '+(this.crewTechnical?'SCORE IS THREE-RUN SPREAD':
        this.crewRelay?'SCORE IS TOTAL RELAY TIME':
        this.crewFourWide?'PLACE '+outcome.place+'/4':outcome.wins+' TEAM WINS')+
        ' // '+(outcome.heatNumber<3?'PREPARE NEXT HEAT':'REVIEW FIXTURE')) : advanced
      ? 'STAGE ' + stageNumber + '/' + stageCount + ' COMPLETE  //  NEXT: ' + nextStage
      : 'STAGE ' + stageNumber + '/' + stageCount + ' COMPLETE  //  ' +
        (failure ? 'RESULT NOT SAVED' : 'EVENT FINISHED'), 10, '#e0a0a4');
    label(677, 329, 'FINISH ' + String(mine?.placing || total) + '/' + total, 15, accentCSS);

    standings.forEach((row, index) => {
      const y = 384 + 40 * index;
      const isMine = row.id === driverId;
      const colour = isMine ? '#f8f6f4' : '#c6c0c1';
      const who = String(row.label || row.id).slice(0, 15);
      const et = row.status === 'FINISHED'
        ? row.finishSeconds.toFixed(3) + 's' : row.status;
      label(677, y, String(row.placing) + '  ' + who + '  ' +
        row.carLabel.toUpperCase().slice(0, 10), 10, colour);
      label(1340, y, et, 10, colour).setOrigin(1, 0);
    });

    if (outcome?.summary && !duel) {
      const cash = outcome.summary.cashPrize;
      label(679, 571, 'PRIZE   +¥' + cash.toLocaleString('en-US'), 11, '#f3e2de');
    } else if (duel && outcome?.cashPrize > 0) {
      label(679, 571,
        'PRIZE   +¥' + outcome.cashPrize.toLocaleString('en-US'),
        11, '#f3e2de');
    }

    // Compact white/grey pro ranking counter overlaps the manga frame's
    // lower-right edge, using the same Exo 2 italic headline typography.
    const standingsState = this.registry.get('proCircuit') || {};
    const openCrew=Boolean(this.proCrew&&standingsState.activeCrewEvent?.openCircuit);
    if(!openCrew){
    const ranked = this.proCrew ? getProCircuitTeamSeeds(standingsState) : getProCircuitDriverSeeds(standingsState);
    const rankCurrent = ranked.find(r => r.id === (this.proCrew?'player:team':'player:driver'))?.seed || 32;
    const rankBefore = outcome?.summary?.rankBefore || rankCurrent;
    const rankAfter = outcome?.summary?.rankAfter || rankCurrent;
    const rankBadge = this.add.circle(individualHeatPreview ? 492 : 470, individualHeatPreview ? 412 : 557, 66, 0x171619, 0.99)
      .setStrokeStyle(4, 0xcac6c6, 1)
      .setDepth(depth + 12).setScrollFactor(0).setScale(0.25).setAlpha(0);
    this.tweens.add({
      targets: rankBadge, scaleX: 1, scaleY: 1, alpha: 1,
      duration: 360, ease: 'Back.Out',
    });
    const rankValue = this.add.text(individualHeatPreview ? 492 : 470, individualHeatPreview ? 402 : 547, '#' + rankBefore, {
      fontFamily: '"Exo 2", sans-serif', fontStyle: '900 italic',
      fontSize: '34px', color: '#f4f1f0',
      stroke: '#080808', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(depth + 14).setScrollFactor(0);
    this.add.text(individualHeatPreview ? 492 : 470, individualHeatPreview ? 444 : 589, this.proCrew?'TEAM RANK':'PRO RANK', {
      fontFamily: PIXEL, fontSize: '7px', color: '#cfcbca',
    }).setOrigin(0.5).setDepth(depth + 14).setScrollFactor(0);
    this.tweens.addCounter({
      from: rankBefore, to: rankAfter, duration: 820, delay: 180,
      ease: 'Cubic.Out',
      onUpdate: tween => rankValue.setText('#' + Math.round(tween.getValue())),
    });

    }
    if (outcome?.summary && !openCrew) {
      label(679, 615, 'RATING ' + outcome.summary.ratingBefore + ' → ' + outcome.summary.ratingAfter +
        (outcome.summary.points != null ? ' // +' + outcome.summary.points + ' SEASON PTS' : '') +
        (this.registry.get('proCircuit')?.calendar?.round >= 8 ? ' // SEASON COMPLETE' : ''), 9, '#f3e2de');
    }
    const paidNextDriver = individualHeatPreview;
    if(paidNextDriver){
      this.drawProfessionalNextOpponentCard(this.registry.get('competitionState'),depth+3);
    }
    const nextText = this.proCrew&&outcome?.status==='CREW_HEAT'?
      (outcome.heatNumber<3?'NEXT HEAT':'REVIEW FIXTURE'):
      paidNextDriver?'NEXT HEAT':
      failure?'RETURN TO COMPLEX // RETRY HEAT':advanced?'NEXT ROUND':'RETURN TO COMPLEX';
    // The default action (including ENTER) skips the briefing and stages the
    // next paid race immediately. RACE BRIEFING is an explicit second choice:
    // it opens the real, saved preparation room for Sayaka/Daichi/Hiroshi.
    let armed = false, navigating = false;
    const tap = this.add.rectangle(780, 360, 1560, 720, 0xffffff, 0.001)
      .setDepth(depth + 95).setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    const navigate = (briefing = false) => {
      if (!armed || navigating) return;
      navigating = true;
      tap.disableInteractive();
      if(briefing && paidNextDriver){
        this.scene.start('CentralTokyoScene',{
          locationId:'tokyoDragComplex',
          ...(this.proDuelState?.openCircuit===false
            ? {autoOpenProSeasonHeatBriefing:true}
            : {autoOpenProDriverBriefing:true}),
        });
      } else if(this.proCrew&&outcome?.status==='CREW_HEAT'){
        this.scene.start('CentralTokyoScene',{
          locationId:'tokyoDragComplex',autoOpenProCrewFixture:true,
        });
      } else if (paidNextDriver) {
        this.scene.restart({mode:'PRO_DUEL'});
      } else if (advanced && (this.proCup || duel)) {
        this.scene.restart({ mode: duel ? 'PRO_DUEL' : 'PRO_CUP' });
      } else this.returnToDrag();
    };
    const advance = () => navigate(false);
    tap.on('pointerdown', advance);
    const nextHit=this.add.rectangle(paidNextDriver ? 1370 : 1363,paidNextDriver ? 637 : 678,282,48,0x16364a,.96)
      .setStrokeStyle(2,0x65d9ef,1).setDepth(depth+98).setScrollFactor(0)
      .setInteractive({useHandCursor:true})
      .on('pointerdown',(_pointer,_x,_y,event)=>{
        event?.stopPropagation?.();advance();
      });
    const nextLabel=this.add.text(paidNextDriver ? 1370 : 1363,paidNextDriver ? 637 : 678,nextText,{
      fontFamily:PIXEL,fontSize:'12px',color:'#ffffff',
    }).setOrigin(.5).setDepth(depth+99).setScrollFactor(0);
    if(nextLabel.width>264)nextLabel.setScale(264/nextLabel.width);
    if(paidNextDriver){
      const briefingHit=this.add.rectangle(1059,637,282,48,0x102536,.98)
        .setStrokeStyle(2,0xffbfda,.92).setDepth(depth+98).setScrollFactor(0)
        .setInteractive({useHandCursor:true})
        .on('pointerdown',(_pointer,_x,_y,event)=>{
          event?.stopPropagation?.();navigate(true);
        });
      this.add.text(1059,637,'RACE BRIEFING',{
        fontFamily:PIXEL,fontSize:'12px',color:'#fff1f7',
      }).setOrigin(.5).setDepth(depth+99).setScrollFactor(0);
    }
    const enter = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    enter.on('down', advance);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => enter.off('down', advance));
    // Prevent an incidental last racing touch from immediately skipping.
    this.time.delayedCall(360, () => { armed = true; });
  }

  showFourLaneResults() {
    if (this.resultsShown) return;
    this.resultsShown = true;
    this.controls.enabled = false;
    this.engineAudio?.fadeOut?.();
    const standings = rankFourLaneFinishers(this.runners);
    const own = standings.find(r => r.id === (this.proCup || this.champMode ? 'player:driver' : 'player'));
    let outcome = null;
    if (this.champMode) {
      try {
        const c=this.registry.get('proCircuit');
        let next;
        if(this.champMode==='CHAMP_KO')next=settleChampionshipKnockout(c.activeChampionship,own?.placing===1);
        else if(this.champMode==='CHAMP_CREW')next=settleChampionshipCrewHeat(c.activeChampionship,{carId:this.playerCarId,won:own?.placing===1,opponentId:this.champHeat.opponent.id});
        else next=settleChampionshipFourWideHeat(c.activeChampionship,this.champHeat.id,this.runners.map(r=>({id:r.id,finishSeconds:r.disqualified?null:r.finishSeconds,disqualified:Boolean(r.disqualified)})));
        const changes={...c,activeChampionship:next};
        const award=next.completed?settleTokyoChampionship(changes):null;
        if(award?.error)throw Error(award.error);
        // Commit championship result, title, trophy record and cash together.
        // Reopening the saved finale can never pay again.
        saveProTransaction(this.registry,{
          proCircuit:award?.circuit||changes,
          ...(award&&!award.alreadySettled?{
            cash:Number(this.registry.get('cash')||0)+award.cashPrize,
          }:{})
        });
        const rows=championshipStandings(next);
        outcome={status:'CHAMP_SAVED',nextStage:next.stage,
          completed:next.completed,
          playerPlace:rows.findIndex(r=>r.id==='player:driver')+1,
          championName:rows[0]?.name||'CHAMPION',
          playerChampion:next.championId==='player:driver',
          cashPrize:award?.cashPrize||0};
      } catch(error){console.error('[Tokyo SHIFT] Championship settlement failed',error);outcome={status:'ERROR'};}
      // Match Open Circuit / Pro Season: use the same illustrated win/loss
      // results sequence after every saved Championship race. Championship
      // standings and awards were already committed above; this is visual only.
      if(outcome?.status==='CHAMP_SAVED'){
        const won=own?.status==='FINISHED'&&own.placing===1;
        const stageName={KNOCKOUT:'KNOCKOUT',CREW:'CREW BATTLE',FOUR_WIDE:'FOUR-WIDE FINALE'}[this.champState?.stage]||'CHAMPIONSHIP';
        this.scene.start('CentralTokyoScene',{
          locationId:'tokyoDragComplex',
          autoShowProVictory:{
            kind:'driver',winner:won,eventName:'TOKYO CHAMPIONSHIP // '+stageName,
            carId:this.playerCarId,
            opponent:this.aiEntrants.map(e=>e.name).filter(Boolean).join(' / ').slice(0,50),
            heats:[{roundNumber:(this.champHeat?.round||0)+1,
              name:stageName,result:won?'WIN':'LOSS',won,
              ownSeconds:own?.status==='FINISHED'?own.finishSeconds:null}],
            wins:won?1:0,rounds:1,
            cashPrize:outcome.completed?outcome.cashPrize:0,
            statusLabel:outcome.completed?'CHAMPIONSHIP COMPLETE':'RESULT RECORDED',
            championshipDestination:outcome.completed?'HUB':
              outcome.nextStage===this.champState?.stage?'EVENT':'HUB',
          },
        });
      }else this.showChampionshipRaceResult(standings,outcome);
      return;
    }
    if (this.proTimed) {
      try {
        const e=this.timedEvent;
        const ownRun=this.runners.find(r=>r.id==='player');
        const rivalRun=this.runners.find(r=>r.ai);
        if(!ownRun||!rivalRun)throw Error('MISSING TIMED RACE RUNNER');
        const saved=recordProfessionalTimedAttempt(this.registry.get('proCircuit'),e.id,e.attempts.length,
          {finishSeconds:ownRun.disqualified?null:ownRun.finishSeconds??null,disqualified:Boolean(ownRun.disqualified)},
          {finishSeconds:rivalRun.disqualified?null:rivalRun.finishSeconds??null,disqualified:Boolean(rivalRun.disqualified)});
        if(saved.error)throw Error(saved.error);
        const final=saved.complete?completeProfessionalTimedEvent(saved.circuit):null;
        if(final?.error)throw Error(final.error);
        saveProTransaction(this.registry,{proCircuit:final?.circuit||saved.circuit,
          ...(final?{cash:Number(this.registry.get('cash')||0)+final.cashPrize}:{})});
        outcome={status:final?'COMPLETE':'ADVANCED',summary:final?.summary,cashPrize:final?.cashPrize||0};
      }catch(error){console.error('[Tokyo SHIFT] Timed run save failed',error);outcome={status:'ERROR'};}
    } else if (this.proCrew) {
      try {
        outcome=settlePlayerCrewHeat(this.registry.get('proCircuit'),this.crewHeat.id,
          this.runners.map(r=>({id:r.id,finishSeconds:r.disqualified?null:r.finishSeconds??null,disqualified:Boolean(r.disqualified)})));
        if(outcome.status==='CREW_HEAT')saveProTransaction(this.registry,{proCircuit:outcome.circuit});
      } catch(error) { console.error('[Tokyo SHIFT] Crew heat save failed',error);outcome={status:'ERROR'}; }
    } else if (this.proCup) {
      try {
        outcome = settleFourWideHeat(
          this.registry.get('proCircuit'),
          this.runners.map(r => ({
            id: r.id, finishSeconds: r.finishSeconds,
            disqualified: r.disqualified,
          })),
          this.proHeat.id
        );
        if (outcome.status === 'ADVANCED' || (outcome.status === 'COMPLETE' && outcome.settled)) {
          saveProTransaction(this.registry, { proCircuit: outcome.circuit,
            cash: Number(this.registry.get('cash') || 0) + outcome.cashPrize });
        }
      } catch (error) {
        // A damaged or legacy saved bracket must NEVER strand the player on
        // the frozen race scene. Do not award/replace the saved result: return
        // to the complex and let the pending heat be safely retried.
        console.error('[Tokyo SHIFT] Four-wide cup settlement failed', error);
        outcome = { status: 'ERROR', cashPrize: 0 };
      }
    } else if (this.proDuel) {
      const state = this.registry.get('competitionState');
      const playerWon = own?.status === 'FINISHED' && own?.placing === 1;
      outcome = state?.proSeasonId === this.proDuelState?.proSeasonId && state?.roundIndex === this.proDuelInfo?.roundIndex
        ? settleProfessionalDuel(state, playerWon) : { status: 'NO_EVENT', cashPrize: 0 };
      if (outcome.status !== 'NO_EVENT') {
        try {
          const completed = outcome.status === 'CHAMPION' || outcome.status === 'ELIMINATED';
          const cashBefore = Number(this.registry.get('cash') || 0);
          // The regular difficulty multiplier applies first.  The shared
          // Pro Rank sponsor commission is then settled with the event result
          // for either Open Circuit or official Season cash prizes.
          let earned = outcome.status === 'CHAMPION'
            ? applyEasyCashWinBonus(this.registry, outcome.cashPrize) : 0;
          const changes = { competitionState: outcome.nextState,
            cash: cashBefore + earned,
            competitionWins: Number(this.registry.get('competitionWins') || 0) + outcome.competitionWinsDelta };
          if (completed) {
            changes.proCircuit = settleLegacySeasonEvent(this.registry.get('proCircuit'), state,
              outcome.status === 'CHAMPION' ? state.rounds.length : Number(state.roundIndex), earned);
            outcome.summary = changes.proCircuit.lastTournament;
            earned = Number(outcome.summary?.cashPrize || 0);
            changes.cash = cashBefore + earned;
            // Return bench-stored NOS equipment only when the saved Open
            // Circuit driver event actually finishes; never lose paid parts.
            const restored=restoreDriverBriefingParts(this.registry.get('carStates')||{},state);
            if(restored)changes.carStates=restored;
          }
          saveProTransaction(this.registry, changes);
          outcome.cashPrize = earned;
        } catch (error) {
          console.error('[Tokyo SHIFT] Two-lane pro settlement failed', error);
          outcome = { status: 'ERROR', cashPrize: 0 };
        }
      }
    }
    // A third crew heat leads straight to the awards rather than making
    // the player dismiss a heat card, confirm the fixture, then dismiss a
    // second result page. The already-saved heat is settled on venue entry.
    if(this.proCrew&&outcome?.status==='CREW_HEAT'&&outcome.heatNumber===3){
      this.scene.start('CentralTokyoScene',{
        locationId:'tokyoDragComplex',autoOpenProCrewFixture:true,
      });
      return;
    }
    // One definitive professional end page in the Drag Complex, after the
    // existing atomic race settlement. Interim heats retain manga finishes.
    if(!this.proTimed&&!this.proCrew&&outcome?.summary&&
      ((this.proDuel&&['CHAMPION','ELIMINATED'].includes(outcome.status))||
       (this.proCup&&outcome.status==='COMPLETE'))){
      const summary=outcome.summary;
      const winner=outcome.status==='CHAMPION'||summary.placing===1;
      const lastRun=this.runners.find(r=>r.id===(this.proCup?'player:driver':'player'));
      const lastET=lastRun?.disqualified?null:lastRun?.finishSeconds;
      let heats=[];
      if(this.proDuel){
        const count=this.proDuelState?.rounds?.length||3;
        const current=this.proDuelInfo?.roundNumber||1;
        heats=this.proDuelState.rounds.slice(0,current).map((round,i)=>({
          roundNumber:i+1,
          name:characters[round?.characterId]?.name||'PRO RIVAL',
          result:i<current-1||winner?'WIN':'LOSS',
          won:i<current-1||winner,
          ownSeconds:i===current-1?lastET:null,
        }));
      } else {
        const stage=this.proTournament?.stage||0;
        const names=['QUALIFIER','SEMIFINAL','FINAL'];
        heats=names.slice(0,stage+1).map((name,i)=>({
          roundNumber:i+1,name,
          result:i===stage?'PLACE #'+(summary.placing||4):'ADVANCED',
          won:winner||i<stage,
          ownSeconds:i===stage?lastET:null,
        }));
      }
      this.scene.start('CentralTokyoScene',{
        locationId:'tokyoDragComplex',
        autoShowProVictory:{
          kind:'driver',winner,eventId:summary.id,eventName:summary.label||'DRIVER EVENT',
          carId:summary.carId||this.proDuelState?.playerCarId||
            this.proTournament?.carId||this.playerCarId,
          opponent:summary.trophyId?'PRESTIGE TROPHY FINAL':'DRIVER CHALLENGE',
          heats,wins:this.proDuel?(winner?heats.length:Math.max(0,heats.length-1)):
            heats.filter(h=>h.won).length,
          rounds:this.proDuel?(this.proDuelState?.rounds?.length||3):3,
          cashPrize:Number(outcome.cashPrize??summary.cashPrize??0),
          sponsorBonus:summary.sponsorBonus||0,sponsorPercent:summary.sponsorPercent||0,
          points:summary.points||0,rankBefore:summary.rankBefore,
          rankAfter:summary.rankAfter,openCircuit:Boolean(summary.openCircuit),
          statusLabel:this.registry.get('proCircuit')?.calendar?.round>=8?
            'SEASON COMPLETE':'RESULT RECORDED',
        },
      });
      return;
    }
    if(this.proTimed) {
      this.showTimedRaceResult(outcome);
      return;
    }
    // Only registered professional races can reach results. The retired
    // standalone test's opaque popup and Retry button no longer exist.
    this.showProfessionalMangaResult(standings, outcome);
  }

  showTimedRaceResult(outcome) {
    const ok=outcome?.status==='ADVANCED'||outcome?.status==='COMPLETE';
    const complete=outcome?.status==='COMPLETE';
    const next=complete?'RETURN TO DRAG COMPLEX':'NEXT TIMED ATTEMPT';
    this.add.rectangle(780,360,1560,720,0x0b0a0d,.93).setDepth(300).setScrollFactor(0);
    this.add.text(780,185,ok?(complete?'TIMED EVENT COMPLETE':'ATTEMPT SAVED'):'RESULT NOT SAVED',
      {fontFamily:'Rajdhani',fontSize:'44px',color:'#f5e6e4'}).setOrigin(.5).setDepth(301).setScrollFactor(0);
    this.add.text(780,330,complete?
      (outcome.summary.won?'EVENT VICTORY':outcome.summary.tied?'EVENT DRAW':'EVENT DEFEAT')+'  ·  +'+outcome.summary.points+' SEASON POINTS':
      ok?'ATTEMPT '+(this.timedEvent.attempts.length+1)+'/3':'RETURN TO COMPLEX AND RETRY',
      {fontFamily:'Rajdhani',fontSize:'29px',color:'#f0c2a2'}).setOrigin(.5).setDepth(301).setScrollFactor(0);
    if(ok&&complete) {
      const summary=outcome.summary;
      const fmt=value=>value===null||!Number.isFinite(value)?'NO VALID TIME':value.toFixed(3)+' S';
      this.add.text(780,400,'YOU  '+fmt(summary.playerScore)+'    RIVAL  '+fmt(summary.rivalScore),
        {fontFamily:'Rajdhani',fontSize:'27px',color:'#f5e6e4'}).setOrigin(.5).setDepth(301).setScrollFactor(0);
    } else if(ok) {
      const c=this.registry.get('proCircuit')?.activeTimedEvent;
      const formatTime=r=>r?.disqualified?'DQ':Number.isFinite(r?.finishSeconds)?r.finishSeconds.toFixed(3)+' S':'—';
      this.add.text(780,405,'YOU  '+formatTime(c?.attempts?.at(-1))+'    RIVAL  '+formatTime(c?.rivalAttempts?.at(-1)),
        {fontFamily:'Rajdhani',fontSize:'27px',color:'#f5e6e4'}).setOrigin(.5).setDepth(301).setScrollFactor(0);
    }
    this.add.text(780,480,'TAP TO '+(ok?next:'RETURN TO COMPLEX'),
      {fontFamily:'Rajdhani',fontSize:'25px',color:'#ffffff'}).setOrigin(.5).setDepth(301).setScrollFactor(0);
    let armed=false;
    this.time.delayedCall(350,()=>{armed=true;});
    this.add.rectangle(780,360,1560,720,0xffffff,.001).setDepth(302).setScrollFactor(0).setInteractive().on('pointerdown',()=>{
      if(!armed)return;
      if(ok&&!complete)this.scene.restart({mode:'PRO_TIMED'});
      else this.returnToDrag();
    });
  }

  showChampionshipRaceResult(standings,outcome){
    const ok=outcome?.status==='CHAMP_SAVED';
    const own=standings.find(r=>r.id==='player:driver');
    const final=ok&&outcome.completed;
    const sameEvent=ok&&!final&&outcome.nextStage===this.champState?.stage;
    const title=!ok?'RESULT NOT SAVED // RETRY':
      final?(outcome.playerChampion?'TOKYO CHAMPION':'TOKYO CHAMPIONSHIP // COMPLETE'):
      sameEvent?'TOKYO CHAMPIONSHIP // HEAT RECORDED':'CHAMPIONSHIP EVENT COMPLETE';
    const detail=final?
      'FOUR-WIDE  #'+(own?.placing||'?')+' / '+standings.length+'   //   OVERALL  #'+outcome.playerPlace+' / 16':
      'HEAT #'+(own?.placing||'?')+' / '+standings.length+'  //  NEXT '+(outcome?.nextStage||'RETRY').replace('_',' ');
    this.add.rectangle(780,420,1560,840,0x050e1c,.76).setDepth(300).setScrollFactor(0).setInteractive();
    this.add.rectangle(780,355,1050,530,0x091323,.9).setDepth(300).setScrollFactor(0);
    this.add.rectangle(780,90,1050,5,final?0xeabd6a:0xd54a5b).setDepth(301).setScrollFactor(0);
    this.add.text(780,175,title,{fontFamily:'Rajdhani',fontSize:'45px',
      color:outcome?.playerChampion?'#f6d18a':'#f5e6e4',fontStyle:'900 italic'}).setFontSize(53).setOrigin(.5).setDepth(301).setScrollFactor(0);
    this.add.text(780,310,detail,{fontFamily:'Rajdhani',fontSize:'28px',
      color:'#e6edf6'}).setFontSize(32).setOrigin(.5).setDepth(301).setScrollFactor(0);
    if(final)this.add.text(780,392,'OFFICIAL PRIZE  ¥'+Number(outcome.cashPrize||0).toLocaleString('en-US'),{
      fontFamily:'Rajdhani',fontSize:'24px',color:'#f6d18a'}).setFontSize(30).setOrigin(.5).setDepth(301).setScrollFactor(0);
    if(ok&&!sameEvent&&!final)this.add.text(780,408,
      'CHAMPIONSHIP POINTS SAVED  //  RETURN TO THE HUB FOR THE NEXT EVENT',{
      fontFamily:'Rajdhani',fontSize:'23px',color:'#f6d18a',
    }).setFontSize(23).setOrigin(.5).setDepth(301).setScrollFactor(0);

    let armed=false;
    this.time.delayedCall(350,()=>{armed=true;});
    const action=(x,label,primary,callback)=>{
      const surface=this.add.rectangle(x,532,sameEvent?540:720,64,
        primary?0x8d2636:0x1d3043,.98).setStrokeStyle(2,
        primary?0xe7737f:0x91aabf).setDepth(302).setScrollFactor(0)
        .setInteractive({useHandCursor:true});
      this.add.text(x,532,label,{fontFamily:'Rajdhani',fontSize:'25px',
        color:'#ffffff',fontStyle:'700'}).setFontSize(25).setOrigin(.5).setDepth(303).setScrollFactor(0);
      surface.on('pointerdown',()=>{if(armed){armed=false;callback();}});
    };
    if(sameEvent){
      action(485,'RETURN TO EVENT BRIEFING',false,
        ()=>this.returnToDrag(true,'EVENT'));
      action(1075,this.champMode==='CHAMP_CREW'?'NEXT HEAT / SELECT CAR':'NEXT HEAT',true,()=>{
        if(this.champMode==='CHAMP_CREW'){
          this.returnToDrag(true,'CREW_PICK');
          return;
        }
        // Next knockout/four-wide heat is already saved by the previous race
        // and reloaded on restart; it never reuses a completed heat.
        this.scene.restart({mode:this.champMode,carId:this.champCarId||this.playerCarId});
      });
    }else action(780,final?'CONTINUE TO CHAMPIONSHIP RESULTS':
      ok?'RETURN TO CHAMPIONSHIP HUB':'RETURN TO EVENT BRIEFING',true,
      ()=>this.returnToDrag(true,final?'FINALE':ok?'HUB':'EVENT'));
  }

  promptCrewForfeit() {
    // Take the player to their saved crew prep room before showing the normal
    // confirmation. Declining keeps them in this paid event, never outside it.
    this.scene.start('CentralTokyoScene',{
      locationId:'tokyoDragComplex',autoOpenProCrewFixture:true,
      promptProCrewForfeit:true,
    });
  }

  returnToDrag(openChampionship=false,championshipDestination='HUB') {
    this.scene.start('CentralTokyoScene',{
      locationId:'tokyoDragComplex',
      autoOpenTokyoChampionship:Boolean(openChampionship&&this.champMode),
      championshipDestination,
      autoOpenProCrewFixture:Boolean(this.proCrew&&
        this.registry.get('proCircuit')?.activeCrewEvent),
    });
  }
}
