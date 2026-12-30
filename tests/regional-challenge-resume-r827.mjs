import test from 'node:test';
import assert from 'node:assert/strict';
import './ci-phaser-math.mjs';
import * as saves from '../src/state/GameState.js';
import { REGION_CHAMPIONSHIP_ORDER, getTunerTeamChallengeState } from '../src/data/tunerChallenges.js';
import { MEET_LOCATIONS } from '../src/data/meetAssets.js';

function setupStorage() {
  const storage = new Map();
  globalThis.localStorage = {getItem:k=>storage.get(k)??null,
    setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
  globalThis.window = {addEventListener(){},alert(){}};
}
const makeRounds = () => Array.from({length:7},(_,i)=>({
  carId:'ae86',characterId:'renMizuno',raceType:'Standing Start',
  distanceM:402.336,encounterRating:3, marker:i
}));
const profile = (region, record) => ({
  ...saves.createDefaultGameState(), firstName:'Ryosuke',lastName:'Takahashi',
  wins:9,regionWins:{[region]:9},cash:123456, tunerTeamChallenges:{
    [region]:{firstAttemptStarted:true,offeredOnce:true,invited:true,activeSession:true,
      playerCarId:'ae86',rounds:makeRounds(),...record}
  }
});
function makeRace(Race, registry, region) {
  const scene = new Race();
  Object.assign(scene,{registry,raceMode:'TUNER_TEAM',raceDistrict:region,
    selectedCarId:'ae86',playerDifficulty:'STANDARD',
    processEasyCouponMilestone:()=>null,scene:{start(){}}});
  registry.set('raceDistrict',region);
  return scene;
}
function makeMeet(Meet, registry, region) {
  const scene = new Meet();
  Object.assign(scene,{registry,hasCar:true,selectedMeetLocation:
    Object.keys(MEET_LOCATIONS).find(k=>MEET_LOCATIONS[k].district===region),
    scene:{start(){}}});
  scene.getPreparedRegionalChallengeRounds = () => registry.get('tunerTeamChallenges')[region].rounds;
  return scene;
}

test('normal first-clear loss resumes racer three in every region, even with an invalid stale perfect flag', async()=>{
  setupStorage();
  const {default:Race}=await import('../src/scenes/RaceScene.js');
  const {default:Meet}=await import('../src/scenes/MeetScene.js');
  for(const region of REGION_CHAMPIONSHIP_ORDER){
    for(const stalePerfectFlag of [false,true]){
      setupStorage();
      const registry=new Map();
      saves.applyStateToRegistry(registry,profile(region,{stage:0,perfectAttempt:stalePerfectFlag}));
      for(let i=0;i<2;i++){
        const result=makeRace(Race,registry,region).settleRace(true);
        assert.equal(result.progress,i+1,region);
      }
      const lost=makeRace(Race,registry,region).settleRace(false);
      assert.equal(lost.progress,2,region+' stalePerfect='+stalePerfectFlag);
      assert.equal(lost.teamChallengePerfectAttempt,false);
      assert.equal(saves.readSessionState().tunerTeamChallenges[region].stage,2);
      const restored=new Map();
      saves.applyStateToRegistry(restored,saves.readSessionState());
      const meet=makeMeet(Meet,restored,region);
      assert.equal(meet.startMeetProgressionChallenge(region,'REGIONAL'),true,region);
      assert.equal(restored.get('raceLocationLabel'),'TEAM CHALLENGE // 3/7',region);
      assert.equal(restored.get('tunerTeamChallenges')[region].stage,2);
      assert.equal(restored.get('tunerTeamChallenges')[region].perfectEligible,false);
    }
  }
});

test('a genuine post-champion Perfect Streak loss resets only the streak',async()=>{
  setupStorage();
  const {default:Race}=await import('../src/scenes/RaceScene.js');
  const {default:Meet}=await import('../src/scenes/MeetScene.js');
  const region='YOKOHAMA', registry=new Map();
  saves.applyStateToRegistry(registry,profile(region,{stage:2,championEarned:true,
    completed:true,championRewardClaimed:true,perfectAttempt:true}));
  const result=makeRace(Race,registry,region).settleRace(false);
  assert.equal(result.teamChallengePerfectAttempt,true);
  assert.equal(result.progress,0);
  assert.equal(getTunerTeamChallengeState(registry,region).championEarned,true);
  const meet=makeMeet(Meet,registry,region);
  assert.equal(meet.startMeetProgressionChallenge(region,'PERFECT'),true);
  assert.equal(registry.get('raceLocationLabel'),'TEAM CHALLENGE // 1/7');
});

test('real Yokohama roster resumes the identical third driver with a saved first-clear checkpoint',async()=>{
  setupStorage();
  const {default:Race}=await import('../src/scenes/RaceScene.js');
  const {default:Meet}=await import('../src/scenes/MeetScene.js');
  const region='YOKOHAMA', registry=new Map();
  saves.applyStateToRegistry(registry,profile(region,{stage:0,rounds:[]}));
  const meet=makeMeet(Meet,registry,region);
  delete meet.getPreparedRegionalChallengeRounds; // use actual generated builds
  assert.equal(meet.startMeetProgressionChallenge(region,'REGIONAL'),true);
  const original=registry.get('tunerTeamChallenges')[region].rounds;
  assert.equal(original.length,7);
  assert.notEqual(original[0].characterId,original[2].characterId);
  for(let i=0;i<2;i++) makeRace(Race,registry,region).settleRace(true);
  makeRace(Race,registry,region).settleRace(false);
  const persisted=saves.readSessionState();
  assert.equal(persisted.tunerTeamChallenges[region].firstClearStage,2);
  // A stale stage cursor or mode flag cannot undo the independently saved wins.
  persisted.tunerTeamChallenges[region].stage=0;
  persisted.tunerTeamChallenges[region].perfectAttempt=true;
  const restored=new Map();
  saves.applyStateToRegistry(restored,persisted);
  const resume=makeMeet(Meet,restored,region);
  delete resume.getPreparedRegionalChallengeRounds;
  assert.equal(resume.startMeetProgressionChallenge(region,'REGIONAL'),true);
  assert.equal(restored.get('selectedOpponentCharacterId'),original[2].characterId);
  assert.equal(restored.get('selectedOpponentCarId'),original[2].carId);
  assert.equal(restored.get('raceLocationLabel'),'TEAM CHALLENGE // 3/7');
});

test('pausing or forfeiting keeps ordinary wins and breaks only perfect eligibility',async()=>{
  const {default:Race}=await import('../src/scenes/RaceScene.js');
  for(const action of ['pauseRegionalChallenge','forfeitRace']){
    setupStorage();
    const region='YOKOHAMA',registry=new Map();
    saves.applyStateToRegistry(registry,profile(region,{stage:2,perfectAttempt:true}));
    const scene=makeRace(Race,registry,region);
    scene[action]();
    const state=saves.readSessionState().tunerTeamChallenges[region];
    assert.equal(state.stage,2);
    assert.equal(state.firstClearStage,2);
    assert.equal(state.perfectEligible,false);
    assert.equal(state.activeSession,false);
    assert.equal(state.perfectAttempt,false);
  }
});
