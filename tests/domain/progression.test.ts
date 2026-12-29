import { describe, expect, it } from 'vitest';

import { FINISHED_LEVEL_ID, LAST_LEVEL_ID } from '../../src/domain/catalog';
import {
  clearDailyLock,
  completeLevel,
  failLevel,
  getDailyStatus,
  getLevelAccess,
  getStartingLives,
  grantExtraLife,
  newProfile,
  recordLivesLeft,
  spendExtraLife,
  unlockNextLevel,
} from '../../src/domain/progression';
import type { PlayContext, PlayerProfile } from '../../src/domain/types';
import { DEFAULT_AVATAR } from '../../src/ui/avatar-options';

const today: PlayContext = { today: '2027-01-10', teacherMode: false };
const tomorrow: PlayContext = { today: '2027-01-11', teacherMode: false };
const asTeacher: PlayContext = { today: '2027-01-10', teacherMode: true };

const fresh = (overrides: Partial<PlayerProfile> = {}): PlayerProfile => ({
  ...newProfile({ id: 'ana', username: 'ana', name: 'Ana', course: '1º ESO', avatar: DEFAULT_AVATAR }),
  ...overrides,
});

describe('completeLevel', () => {
  it('advances, scores and locks the next level until tomorrow', () => {
    const { profile, pointsDelta } = completeLevel(fresh(), 1, 3, today);
    expect(pointsDelta).toBe(1300);
    expect(profile).toMatchObject({
      currentLevel: 2,
      score: 1300,
      perfectLevels: 1,
      lastCompletedDate: '2027-01-10',
    });
    expect(profile.completedLevels[1]).toEqual({ score: 1300, livesLeft: 3, date: '2027-01-10' });
    expect(getLevelAccess(profile, 2, today)).toBe('completed-today');
    expect(getLevelAccess(profile, 2, tomorrow)).toBe('open');
  });

  it('adds only the improvement when a level is replayed', () => {
    const first = completeLevel(fresh(), 1, 1, today).profile;
    const better = completeLevel(first, 1, 3, tomorrow);
    expect(better.pointsDelta).toBe(300);
    expect(better.profile).toMatchObject({ currentLevel: 2, score: 1300, perfectLevels: 1 });

    const worse = completeLevel(better.profile, 1, 1, tomorrow);
    expect(worse.pointsDelta).toBe(0);
    expect(worse.profile.completedLevels[1]).toMatchObject({ score: 1300, livesLeft: 3 });
    expect(worse.profile.perfectLevels).toBe(1);
  });

  it('does not use up the day when replaying an earlier level', () => {
    const profile = completeLevel(fresh({ currentLevel: 5 }), 2, 3, today).profile;
    expect(profile.currentLevel).toBe(5);
    expect(profile.lastCompletedDate).toBeNull();
  });

  it('gives the boss bonus and stops at the end of the game', () => {
    const { profile, pointsDelta } = completeLevel(
      fresh({ currentLevel: LAST_LEVEL_ID }),
      LAST_LEVEL_ID,
      3,
      today,
    );
    expect(pointsDelta).toBe(1800);
    expect(profile.currentLevel).toBe(FINISHED_LEVEL_ID);
  });

  it('does not start the daily lock in teacher mode', () => {
    expect(completeLevel(fresh(), 1, 3, asTeacher).profile.lastCompletedDate).toBeNull();
  });
});

describe('level access', () => {
  it('locks levels beyond the current one, except for a teacher', () => {
    expect(getLevelAccess(fresh(), 2, today)).toBe('locked');
    expect(getLevelAccess(fresh(), 2, asTeacher)).toBe('open');
  });

  it('locks the current level for the day after failing it, but not earlier levels', () => {
    const failed = failLevel(fresh({ currentLevel: 3 }), 3, today);
    expect(getDailyStatus(failed, today.today).failedToday).toBe(true);
    expect(getLevelAccess(failed, 3, today)).toBe('failed-today');
    expect(getLevelAccess(failed, 2, today)).toBe('open');
    expect(getLevelAccess(failed, 3, tomorrow)).toBe('open');
  });

  it('ignores failing a replayed level', () => {
    const profile = fresh({ currentLevel: 3 });
    expect(failLevel(profile, 1, today)).toBe(profile);
  });
});

describe('lives across a quit', () => {
  it('resumes the current level with the lives that were left', () => {
    const profile = recordLivesLeft(fresh(), 1, 1, today);
    expect(getStartingLives(profile, 1, today.today)).toBe(1);
  });

  it('starts fresh the next day, on another level, and after finishing', () => {
    const profile = recordLivesLeft(fresh(), 1, 1, today);
    expect(getStartingLives(profile, 1, tomorrow.today)).toBe(3);
    expect(getStartingLives(profile, 2, today.today)).toBe(3);
    expect(completeLevel(profile, 1, 1, today).profile.attempt).toBeNull();
  });

  it('treats quitting with no lives left as a failed day', () => {
    const profile = recordLivesLeft(fresh(), 1, 0, today);
    expect(getLevelAccess(profile, 1, today)).toBe('failed-today');
    expect(getLevelAccess(profile, 1, tomorrow)).toBe('open');
  });

  it('does not track replays or teacher mode', () => {
    const profile = fresh({ currentLevel: 3 });
    expect(recordLivesLeft(profile, 1, 1, today)).toBe(profile);
    expect(recordLivesLeft(profile, 3, 1, asTeacher)).toBe(profile);
  });
});

describe('extra lives and teacher actions', () => {
  it('grants and spends extra lives, never below zero', () => {
    expect(grantExtraLife(fresh()).extraLives).toBe(1);
    expect(spendExtraLife(fresh({ extraLives: 1 })).extraLives).toBe(0);
    expect(spendExtraLife(fresh()).extraLives).toBe(0);
  });

  it('unlocks the next level and clears a failed day', () => {
    const failed = failLevel(fresh(), 1, today);
    const unlocked = unlockNextLevel(failed);
    expect(unlocked.currentLevel).toBe(2);
    expect(getLevelAccess(unlocked, 2, today)).toBe('open');
    expect(unlockNextLevel(fresh({ currentLevel: FINISHED_LEVEL_ID })).currentLevel).toBe(FINISHED_LEVEL_ID);
  });

  it('lifts the daily lock', () => {
    const done = completeLevel(fresh(), 1, 3, today).profile;
    expect(getLevelAccess(clearDailyLock(done), 2, today)).toBe('open');
  });
});
