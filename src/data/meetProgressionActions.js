// Meet progress calls-to-action. Only unfinished, player-initiated regional
// hurdles appear here; invitations are optional narrative, not a progression gate.
import {
  getTunerTeamChallengeState, isTunerTeamChallengeEligible, REGION_CHAMPIONSHIP_ORDER,
} from './tunerChallenges.js?v=20261231-r827';
import { isCrewComplete, getCrewBattleProgress } from './crewSystem.js?v=20261016-r550';

export const MEET_PROGRESSION_BADGES = Object.freeze({
  REGIONAL: 'meetProgressBadgeRegional',
  PERFECT: 'meetProgressBadgePerfect',
  CREW: 'meetProgressBadgeCrew',
});

export function getMeetProgressionActions(source, regionId, hasCar = true) {
  const region = String(regionId || '').trim().toUpperCase();
  if (!hasCar || !REGION_CHAMPIONSHIP_ORDER.includes(region)) return [];
  const state = getTunerTeamChallengeState(source, region);
  const actions = [];
  // Arkon earns his FIRST regional challenge through his Chapter 02 story.
  // The normal crowned action is available immediately afterwards at Odaiba.
  const get=key=>typeof source?.get==='function'?source.get(key):source?.[key];
  const arkonFirstRegional=region==='ODAIBA' &&
    get('gameMode')==='arkonStory' && Boolean(get('arkonStoryChapter02Done')) &&
    !state.championEarned;
  const storyAllowsRegional = get('gameMode') !== 'arkonStory' ||
    Boolean(get('arkonStoryChapter02Done'));
  // Derive availability from saved qualification, not the invitation timer.
  // An invitation or a started attempt is also durable evidence of eligibility
  // for older saves whose win counters may no longer agree. No save rewrite.
  const qualified = arkonFirstRegional || state.offeredOnce ||
    state.firstAttemptStarted || isTunerTeamChallengeEligible(source, region);
  if (storyAllowsRegional && !state.championEarned && !state.perfectEarned &&
      !state.perfectRewardClaimed && qualified) {
    actions.push({ id: 'REGIONAL', label: state.firstAttemptStarted
      ? 'CONTINUE REGIONAL CHALLENGE' : 'START REGIONAL CHALLENGE',
      badge: MEET_PROGRESSION_BADGES.REGIONAL });
  }
  if (storyAllowsRegional && state.championEarned && !state.perfectEarned && !state.perfectRewardClaimed) {
    actions.push({ id: 'PERFECT', label: 'ATTEMPT PERFECT STREAK',
      badge: MEET_PROGRESSION_BADGES.PERFECT });
  }
  if (isCrewComplete(source) && !getCrewBattleProgress(source)[region]?.completed) {
    actions.push({ id: 'CREW', label: 'START A CREW BATTLE',
      badge: MEET_PROGRESSION_BADGES.CREW });
  }
  return actions.slice(0, 2);
}
