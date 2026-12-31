// @vitest-environment node
//
// Exercises the Supabase adapter against a running local stack, end to end through the
// account service and the database functions. Skipped unless the stack's details are in
// the environment; `npm run test:integration` provides them.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Backend } from '../../src/data/ports';
import { SupabaseBackend } from '../../src/data/supabase/SupabaseBackend';
import type { PlayContext } from '../../src/domain/types';
import { DEFAULT_AVATAR } from '../../src/ui/avatar-options';

const { API_URL, PUBLISHABLE_KEY, SECRET_KEY } = process.env;
const run = Boolean(API_URL && PUBLISHABLE_KEY && SECRET_KEY);

describe.skipIf(!run)('SupabaseBackend against the local stack', () => {
  const suffix = Math.random().toString(36).slice(2, 8);
  const classCode = `test-${suffix}`;
  const context: PlayContext = { today: 'ignored', teacherMode: false };
  // Uses the local stack's secret key to prepare what the dashboard would: class codes and teachers.
  let admin: SupabaseClient;
  const newBackend = (): Backend =>
    new SupabaseBackend(createClient(API_URL!, PUBLISHABLE_KEY!, { auth: { persistSession: false } }));
  const player = (username: string, code = classCode) => ({
    username: `${username}-${suffix}`,
    password: 'secreta',
    name: username,
    course: '1º ESO',
    avatar: DEFAULT_AVATAR,
    classCode: code,
  });
  const created: string[] = [];

  beforeAll(async () => {
    admin = createClient(API_URL!, SECRET_KEY!, { auth: { persistSession: false } });
    const { error } = await admin.from('class_codes').insert({ code: classCode });
    if (error) throw error;
  });

  afterAll(async () => {
    for (const id of created) await admin.auth.admin.deleteUser(id);
    await admin.from('class_codes').delete().eq('code', classCode);
  });

  it('shows a visitor who is not signed in an empty ranking, without asking the database', async () => {
    const requests: string[] = [];
    const visitor = new SupabaseBackend(
      createClient(API_URL!, PUBLISHABLE_KEY!, {
        auth: { persistSession: false },
        global: {
          fetch: (input, init) => {
            requests.push(String(input));
            return fetch(input, init);
          },
        },
      }),
    );
    expect(await visitor.listPlayers()).toEqual([]);
    expect(requests).toEqual([]);
  });

  it('refuses to register with a wrong class code and leaves the username free', async () => {
    const backend = newBackend();
    await expect(backend.signUp(player('ana', 'adivinado'))).rejects.toMatchObject({
      code: 'invalid-class-code',
    });

    const profile = await backend.signUp(player('ana'));
    created.push(profile.id);
    expect(profile).toMatchObject({ username: `ana-${suffix}`, name: 'ana', currentLevel: 1, score: 0 });
  });

  it('refuses an account made without a class code, however it is made', async () => {
    const address = `intruso-${suffix}@example.com`;
    const direct = createClient(API_URL!, PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    const signUp = await direct.auth.signUp({ email: address, password: 'secreta' });
    expect(signUp.error).toBeTruthy();
    expect(signUp.data.session).toBeNull();

    const byAdmin = await admin.auth.admin.createUser({
      email: address,
      password: 'secreta',
      email_confirm: true,
    });
    expect(byAdmin.error).toBeTruthy();

    const signIn = await direct.auth.signInWithPassword({ email: address, password: 'secreta' });
    expect(signIn.error?.code).toBe('invalid_credentials');
  });

  it('refuses to take a username from another address, even with the class code', async () => {
    const direct = createClient(API_URL!, PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    const { data, error } = await direct.auth.signUp({
      email: `bea-${suffix}@example.com`,
      password: 'secreta',
      options: { data: { class_code: classCode, name: 'bea', course: '1º ESO', avatar: DEFAULT_AVATAR } },
    });
    expect(error).toBeTruthy();
    expect(data.session).toBeNull();

    const bea = await newBackend().signUp(player('bea'));
    created.push(bea.id);
    expect(bea.username).toBe(`bea-${suffix}`);
  });

  it('refuses a taken username and wrong credentials', async () => {
    const backend = newBackend();
    await expect(backend.signUp(player('ana'))).rejects.toMatchObject({ code: 'username-taken' });
    await expect(backend.signIn(`ana-${suffix}`, 'equivocada')).rejects.toMatchObject({
      code: 'invalid-credentials',
    });
    await expect(backend.signIn(`nadie-${suffix}`, 'secreta')).rejects.toMatchObject({
      code: 'invalid-credentials',
    });
  });

  it('plays a level and shows up on the ranking', async () => {
    const backend = newBackend();
    await backend.signIn(`ana-${suffix}`, 'secreta');
    expect((await backend.restoreSession())?.name).toBe('ana');

    expect((await backend.recordLivesLeft(1, 2, context)).attempt?.livesLeft).toBe(2);
    const { profile, pointsDelta } = await backend.completeLevel(1, 3, context);
    expect(pointsDelta).toBe(1100);
    expect(profile).toMatchObject({ currentLevel: 2, score: 1100, attempt: null });
    expect(profile.completedLevels[1]).toMatchObject({ score: 1100, livesLeft: 2 });
    await expect(backend.completeLevel(2, 3, context)).rejects.toThrow('completed-today');

    const updated = await backend.updateProfile({ name: 'Ana B', course: '2º ESO', avatar: DEFAULT_AVATAR });
    expect(updated).toMatchObject({ name: 'Ana B', course: '2º ESO' });
    expect((await backend.listPlayers()).find((p) => p.id === profile.id)?.score).toBe(1100);
  });

  it('shows an account without a profile an empty ranking', async () => {
    const backend = newBackend();
    const stray = await backend.signUp(player('sinperfil'));
    created.push(stray.id);
    expect((await backend.listPlayers()).length).toBeGreaterThan(0);

    // What is left of an account made before a class code was required, or of a removed player's session.
    const { error } = await admin.from('profiles').delete().eq('id', stray.id);
    if (error) throw error;
    expect(await backend.listPlayers()).toEqual([]);
    expect(await backend.restoreSession()).toBeNull();
  });

  it('gives teacher powers to a teacher account only', async () => {
    const student = newBackend();
    const ana = await student.signIn(`ana-${suffix}`, 'secreta');
    expect(await student.unlockTeacherMode('')).toBe(false);
    await expect(student.grantExtraLife(ana.id)).rejects.toThrow('not-a-teacher');

    const teacher = newBackend();
    const profe = await teacher.signUp(player('profe'));
    created.push(profe.id);
    const { error } = await admin.from('teachers').insert({ user_id: profe.id });
    if (error) throw error;
    expect(await teacher.unlockTeacherMode('')).toBe(true);

    expect((await teacher.grantExtraLife(ana.id)).extraLives).toBe(1);
    expect((await teacher.clearDailyLock(ana.id)).lastCompletedDate).toBeNull();
    expect((await teacher.unlockNextLevel(ana.id)).currentLevel).toBe(3);
    const listed = await teacher.listPlayers();
    expect(listed.map((p) => p.id)).not.toContain(profe.id);
    expect(listed.find((p) => p.id === ana.id)?.username).toBe(`ana-${suffix}`);
  });

  it('sets a password that works, and removes a player', async () => {
    const teacher = newBackend();
    await teacher.signIn(`profe-${suffix}`, 'secreta');
    const ana = (await teacher.listPlayers()).find((p) => p.username === `ana-${suffix}`)!;

    const temporary = 'clave-del-profe';
    await expect(teacher.setPassword(ana.id, 'corta')).rejects.toBeTruthy();
    await teacher.setPassword(ana.id, temporary);
    const student = newBackend();
    await expect(student.signIn(`ana-${suffix}`, 'secreta')).rejects.toMatchObject({
      code: 'invalid-credentials',
    });
    expect((await student.signIn(`ana-${suffix}`, temporary)).id).toBe(ana.id);

    await student.changePassword('otra-clave');
    await student.signOut();
    expect((await student.signIn(`ana-${suffix}`, 'otra-clave')).id).toBe(ana.id);

    await teacher.removePlayer(ana.id);
    await expect(newBackend().signIn(`ana-${suffix}`, 'otra-clave')).rejects.toMatchObject({
      code: 'invalid-credentials',
    });
    expect((await teacher.listPlayers()).map((p) => p.id)).not.toContain(ana.id);
  });
});
