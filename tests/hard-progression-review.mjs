import assert from 'node:assert/strict';
import { carOrder } from '../src/data/cars.js';
import { run,tuned } from './ai-driving.mjs';
import { buildTunerTeamChallengeRounds, REGION_CHAMPIONSHIP_ORDER } from '../src/data/tunerChallenges.js';
import { materialiseRegionalChallengeRounds } from '../src/data/regionalChallengeBuilds.js';
import { WORKSHOP_TIERS, canInstallTuningLevel } from '../src/data/workshopProgression.js';
const groups={tuning:'engine',drivetrainTuning:'drivetrain',chassisTuning:'chassis',exhaustNosTuning:'exhaustNos'};
function legal(tier,wins) {
  const state={};
  for(const [group,category] of Object.entries(groups)){
    state[group]={};
    for(const part of Object.keys(tuned[group])){
      state[group][part]=[3,2,1,0].find(level=>canInstallTuningLevel(category,part,level,WORKSHOP_TIERS[tier].id,wins));
    }
  }
  return state;
}
const candidates=['ae86','ef',...carOrder.filter(id=>!['ae86','ef'].includes(id))];
const results=[];
for(const [index,region] of REGION_CHAMPIONSHIP_ORDER.entries()){
  const tier=index<2?0:index<6?1:2, wins=[9,25,41,57,73,89,105][index];
  const source={garageTier:tier,wins,tunerTeamChallenges:Object.fromEntries(REGION_CHAMPIONSHIP_ORDER.slice(0,index).map(id=>[id,{championEarned:true}]))};
  const rounds=materialiseRegionalChallengeRounds(buildTunerTeamChallengeRounds(region,'','HARD',source),wins);
  const times={};
  for(const rolling of [false,true]){
    for(const id of candidates){
      const p=run(id,5,{state:legal(tier,wins),rolling,difficulty:'HARD',streetCareer:true,dt:1/60,seed:20});
      times[id+rolling]=[p.quarter,p.finish];
    }
  }
  let starter=0, candidate=0, worst=0;
  let viable = [...candidates];
  for(const round of rounds){
    const rolling=round.raceType==='Roll Race', idx=round.distanceM>500?1:0;
    const opp=run(round.carId,round.encounterRating,{state:round.opponentBuildState,skillOverride:round.encounterAi,rolling,difficulty:'HARD',streetCareer:true,seed:20,dt:1/60});
    const rival=idx?opp.finish:opp.quarter;
    assert(Number.isFinite(rival));
    const bestStarter=Math.min(...candidates.slice(0,2).map(id=>times[id+rolling][idx]));
    const best=Math.min(...candidates.map(id=>times[id+rolling][idx]));
    if(bestStarter<rival) starter++;
    if(best<rival) candidate++;
    viable=viable.filter(id=>times[id+rolling][idx]<rival);
    worst=Math.max(worst,best-rival);
  }
  results.push({region,tier,starterWins:starter,candidateWins:candidate,allHeatsCars:viable.join(", "),worstGapSeconds:+worst.toFixed(2)});
}
console.table(results);
assert.equal(results.length,7);
assert(results.every(row=>row.candidateWins===7));
