import assert from 'node:assert/strict';
import {run,random} from './ai-driving.mjs';
import {cars} from '../src/data/cars.js';
import {createRivalBuildState} from '../src/data/rivalBuilds.js';
import {buildTunerTeamChallengeRounds,REGION_CHAMPIONSHIP_ORDER} from '../src/data/tunerChallenges.js';
import {materialiseRegionalChallengeRounds} from '../src/data/regionalChallengeBuilds.js';
import {getNormalMeetCandidateCars} from '../src/data/normalMeetCarSelection.js';
import {LOCATION_ENCOUNTERS} from '../src/data/encounterProfiles.js';
import {createMeetOpponentMatch} from '../src/data/meetMatchmaking.js';

const modes=['EASY','STANDARD','HARD'];
const state=createRivalBuildState(cars.r32,4,{archetype:'turboRoll'});
for(const rating of [4,5]){
  const averages=modes.map(difficulty=>{
    const times=Array.from({length:12},(_,i)=>run('r32',rating,{
      state,difficulty,streetCareer:true,dt:1/60,seed:100+i
    }).diagnostics.splits.quarterMile.et);
    return times.reduce((a,b)=>a+b)/times.length;
  });
  console.log('Daikoku R32',rating,averages.map(v=>v.toFixed(2)));
  const [easy,standard,hard]=averages;
  assert(easy>standard && standard>hard && easy-standard<1.3 && standard-hard<1.9);
  assert(standard>13 && standard<13.8);
}

const source={garageTier:1,tunerTeamChallenges:{}};
for(const region of REGION_CHAMPIONSHIP_ORDER.slice(0,4))source.tunerTeamChallenges[region]={championEarned:true};
const before=JSON.stringify(source);
let races=0;
for(const difficulty of modes){
  for(const region of REGION_CHAMPIONSHIP_ORDER){
    const rounds=materialiseRegionalChallengeRounds(buildTunerTeamChallengeRounds(region,'',difficulty,source));
    assert.equal(rounds.length,7);
    for(const round of rounds){
      if(region==='DAIKOKU'){
        assert.equal(round.maxTuningLevel,2);
        assert.equal(round.opponentBuildState.championshipSpecialistUpgrades,0);
        assert.equal(round.workshopEra,'CANAL');
      }
      const result=run(round.carId,round.encounterRating,{
        streetCareer:true,difficulty,rolling:round.raceType==='Roll Race',
        state:round.opponentBuildState,skillOverride:round.encounterAi,dt:1/60
      });
      assert(Number.isFinite(result.finish));
      races++;
    }
  }
  for(const [locationId,profile] of Object.entries(LOCATION_ENCOUNTERS)){
    const rng=random(22);
    const candidateCarIds=getNormalMeetCandidateCars({locationId,random:rng,playerCarId:'dc2'});
    const match=createMeetOpponentMatch({streetCareer:true,playerDifficulty:difficulty,
      playerCarId:'dc2',locationId,candidateCarIds,random:rng,slotIndex:0,
      difficulty:profile.difficulty,raceType:'Standing Start'});
    assert(candidateCarIds.includes(match.carId));
    if(difficulty!=='HARD')assert.equal(match.performanceBand,'comparable');
  }
}
for(const extra of [{garageTier:2},{tunerTeamChallenges:{DAIKOKU:{championEarned:true}}}]){
  const rounds=buildTunerTeamChallengeRounds('DAIKOKU','','STANDARD',{...source,...extra});
  assert(rounds.every(r=>r.maxTuningLevel===3 && r.tuningPointCap===48));
}
assert.equal(JSON.stringify(source),before);
console.log(races,'regional heats completed and all location profiles checked');

// A conservative AWD launch must not invert driver tiers on low-load axles.
for(const id of ['dc2','ae86','r32','rx7fd']){
  for(const difficulty of modes){
    const times=[2,3,4,5].map(rating=>run(id,rating,{difficulty,streetCareer:true,dt:1/60}).quarter);
    assert(times.every((t,i)=>!i||t<times[i-1]),id+' '+difficulty+' '+times);
  }
}
