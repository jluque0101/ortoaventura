import { FINISHED_LEVEL_ID, FIRST_LEVEL_ID, getLevelInfo } from './catalog';
import { calculateLevelScore, MAX_LIVES } from './scoring';
import type { AvatarConfig, PlayContext, PlayerProfile } from './types';

export function newProfile(fields: {
  id: string;
  username: string;
  name: string;
  course: string;
  avatar: AvatarConfig;
}): PlayerProfile {
  return {
    ...fields,
    currentLevel: FIRST_LEVEL_ID,
    score: 0,
    perfectLevels: 0,
    extraLives: 0,
    lastCompletedDate: null,
    lastFailedDate: null,
    lastFailedLevelId: null,
    attempt: null,
    completedLevels: {},
  };
}

export interface DailyStatus {
  /** A new level was already completed today, so the next one opens tomorrow. */
  completedToday: boolean;
  /** The current level was failed today, so it is locked until tomorrow. */
  failedToday: boolean;
}

export function getDailyStatus(profile: PlayerProfile | null, today: string): DailyStatus {
  if (!profile) return { completedToday: false, failedToday: false };
  const outOfLives =
    profile.attempt?.date === today &&
    profile.attempt.levelId === profile.currentLevel &&
    profile.attempt.livesLeft <= 0;
  return {
    completedToday: profile.lastCompletedDate === today,
    failedToday:
      (profile.lastFailedDate === today && profile.lastFailedLevelId === profile.currentLevel) || outOfLives,
  };
}

export type LevelAccess = 'open' | 'locked' | 'completed-today' | 'failed-today';

/** Whether the player may start a level now. Earlier levels can always be replayed. */
export function getLevelAccess(profile: PlayerProfile, levelId: number, context: PlayContext): LevelAccess {
  if (context.teacherMode) return 'open';
  if (levelId > profile.currentLevel) return 'locked';
  if (levelId === profile.currentLevel) {
    const status = getDailyStatus(profile, context.today);
    if (status.completedToday) return 'completed-today';
    if (status.failedToday) return 'failed-today';
  }
  return 'open';
}

/**
 * Lives the player starts a level with. Leaving the current level and coming back
 * on the same day resumes with the lives that were left, not a fresh set.
 */
export function getStartingLives(profile: PlayerProfile, levelId: number, today: string): number {
  const { attempt } = profile;
  if (attempt && attempt.levelId === levelId && attempt.date === today) return attempt.livesLeft;
  return MAX_LIVES;
}

/** Remembers the lives left in an unfinished attempt. Only the current level has anything at stake. */
export function recordLivesLeft(
  profile: PlayerProfile,
  levelId: number,
  livesLeft: number,
  context: PlayContext,
): PlayerProfile {
  if (context.teacherMode || levelId !== profile.currentLevel) return profile;
  return { ...profile, attempt: { levelId, date: context.today, livesLeft } };
}

export function completeLevel(
  profile: PlayerProfile,
  levelId: number,
  livesLeft: number,
  context: PlayContext,
): { profile: PlayerProfile; pointsDelta: number } {
  const earned = calculateLevelScore(livesLeft, getLevelInfo(levelId).isBoss);
  const previous = profile.completedLevels[levelId];
  // Replaying a level only adds the improvement over the previous best.
  const pointsDelta = previous ? Math.max(0, earned - previous.score) : earned;
  const isAdvancing = levelId === profile.currentLevel;
  const perfectDelta = previous?.livesLeft !== MAX_LIVES && livesLeft === MAX_LIVES ? 1 : 0;

  return {
    pointsDelta,
    profile: {
      ...profile,
      currentLevel: isAdvancing ? Math.min(FINISHED_LEVEL_ID, levelId + 1) : profile.currentLevel,
      score: profile.score + pointsDelta,
      perfectLevels: profile.perfectLevels + perfectDelta,
      lastCompletedDate: isAdvancing && !context.teacherMode ? context.today : profile.lastCompletedDate,
      attempt: profile.attempt?.levelId === levelId ? null : profile.attempt,
      completedLevels: {
        ...profile.completedLevels,
        [levelId]: {
          score: Math.max(previous?.score ?? 0, earned),
          livesLeft: Math.max(previous?.livesLeft ?? 0, livesLeft),
          date: context.today,
        },
      },
    },
  };
}

/** Running out of lives on the current level locks it until the next day. */
export function failLevel(profile: PlayerProfile, levelId: number, context: PlayContext): PlayerProfile {
  if (context.teacherMode || levelId !== profile.currentLevel) return profile;
  return { ...profile, lastFailedDate: context.today, lastFailedLevelId: levelId, attempt: null };
}

export function spendExtraLife(profile: PlayerProfile): PlayerProfile {
  return { ...profile, extraLives: Math.max(0, profile.extraLives - 1) };
}

// Teacher actions

export function grantExtraLife(profile: PlayerProfile): PlayerProfile {
  return { ...profile, extraLives: profile.extraLives + 1 };
}

export function unlockNextLevel(profile: PlayerProfile): PlayerProfile {
  return {
    ...profile,
    currentLevel: Math.min(FINISHED_LEVEL_ID, profile.currentLevel + 1),
    lastFailedDate: null,
    lastFailedLevelId: null,
    attempt: null,
  };
}

export function clearDailyLock(profile: PlayerProfile): PlayerProfile {
  return {
    ...profile,
    lastCompletedDate: null,
    lastFailedDate: null,
    lastFailedLevelId: null,
    attempt: null,
  };
}
