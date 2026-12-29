import { beforeEach, describe, expect, it } from 'vitest';

import { LocalBackend } from '../../src/data/local/LocalBackend';
import type { PlayContext } from '../../src/domain/types';
import { DEFAULT_AVATAR } from '../../src/ui/avatar-options';

const ana = {
  username: 'Ana',
  password: 'secreta',
  name: 'Ana',
  course: '1º ESO',
  avatar: DEFAULT_AVATAR,
  classCode: '',
};
const today: PlayContext = { today: '2027-01-10', teacherMode: false };

beforeEach(() => window.localStorage.clear());

describe('accounts', () => {
  it('registers, keeps the session and signs in again', async () => {
    const backend = new LocalBackend();
    await backend.signUp(ana);
    expect((await backend.restoreSession())?.username).toBe('ana');

    await backend.signOut();
    expect(await backend.restoreSession()).toBeNull();
    expect((await backend.signIn(' ANA ', 'secreta')).name).toBe('Ana');
  });

  it('rejects a taken username, an unknown user and a wrong password', async () => {
    const backend = new LocalBackend();
    await backend.signUp(ana);
    await expect(backend.signUp(ana)).rejects.toMatchObject({ code: 'username-taken' });
    await expect(backend.signIn('nadie', 'x')).rejects.toMatchObject({ code: 'unknown-user' });
    await expect(backend.signIn('ana', 'otra')).rejects.toMatchObject({ code: 'wrong-password' });
  });

  it('never stores the password itself', async () => {
    await new LocalBackend().signUp(ana);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain('secreta');
  });

  it('changes and resets passwords', async () => {
    const backend = new LocalBackend();
    await backend.signUp(ana);
    await backend.changePassword('nueva-clave');
    await expect(backend.signIn('ana', 'secreta')).rejects.toMatchObject({ code: 'wrong-password' });

    const temporary = await backend.resetPassword('ana');
    expect(temporary).toHaveLength(8);
    await expect(backend.signIn('ana', 'nueva-clave')).rejects.toMatchObject({ code: 'wrong-password' });
    expect((await backend.signIn('ana', temporary)).username).toBe('ana');
  });
});

describe('teacher mode', () => {
  it('is unavailable without a configured PIN', async () => {
    const backend = new LocalBackend();
    expect(backend.teacherAccess).toBe('none');
    expect(await backend.unlockTeacherMode('')).toBe(false);
  });

  it('accepts only the configured PIN', async () => {
    const backend = new LocalBackend({ teacherPin: 'faro-42' });
    expect(backend.teacherAccess).toBe('pin');
    expect(await backend.unlockTeacherMode('faro-42')).toBe(true);
    expect(await backend.unlockTeacherMode('otro')).toBe(false);
  });
});

describe('game data', () => {
  it('saves a completed level and lists it in the ranking data', async () => {
    const backend = new LocalBackend();
    await backend.signUp(ana);
    const { profile, pointsDelta } = await backend.completeLevel(1, 3, today);
    expect(pointsDelta).toBe(1300);
    expect(profile.currentLevel).toBe(2);
    expect(await backend.listPlayers()).toEqual([profile]);
  });

  it('spends an extra life only when there is one', async () => {
    const backend = new LocalBackend();
    await backend.signUp(ana);
    expect((await backend.spendExtraLife(1, 3, today)).attempt).toBeNull();

    await backend.grantExtraLife('ana');
    const profile = await backend.spendExtraLife(1, 2, today);
    expect(profile.extraLives).toBe(0);
    expect(profile.attempt).toEqual({ levelId: 1, date: today.today, livesLeft: 2 });
  });

  it('removes a player and their session', async () => {
    const backend = new LocalBackend();
    await backend.signUp(ana);
    await backend.removePlayer('ana');
    expect(await backend.listPlayers()).toEqual([]);
    expect(await backend.restoreSession()).toBeNull();
    await expect(backend.signIn('ana', 'secreta')).rejects.toMatchObject({ code: 'unknown-user' });
  });

  it('refuses game actions when nobody is signed in', async () => {
    await expect(new LocalBackend().completeLevel(1, 3, today)).rejects.toMatchObject({
      code: 'not-signed-in',
    });
  });
});
