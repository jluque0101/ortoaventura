import type { SupabaseClient } from '@supabase/supabase-js';

import type { PlayerProfile } from '../../domain/types';
import { normalizeUsername } from '../../domain/username';
import { AuthError, type Backend, type NewPlayer, type ProfileChanges } from '../ports';

// Accounts and game data in Supabase. Every read and write is a call to one of the
// database functions in supabase/schemas/03_functions.sql, which apply the game rules
// with the server's clock and the account's role. The `PlayContext` the screens pass
// to the game actions is therefore not used here.

export interface SupabaseBackendOptions {
  /**
   * Players sign in with a username; the account service wants an email, so the username
   * becomes the local part of an address at this domain. No mail is ever sent to it.
   */
  usernameDomain?: string;
}

interface Session {
  profile: PlayerProfile | null;
  isTeacher: boolean;
}

export class SupabaseBackend implements Backend {
  readonly requiresClassCode = true;
  readonly teacherAccess = 'account';
  readonly canSimulateDays = false;

  private readonly usernameDomain: string;

  constructor(
    private readonly client: SupabaseClient,
    { usernameDomain = 'players.ortoaventura.invalid' }: SupabaseBackendOptions = {},
  ) {
    this.usernameDomain = usernameDomain;
  }

  // AuthService

  async restoreSession(): Promise<PlayerProfile | null> {
    const { data } = await this.client.auth.getSession();
    if (!data.session) return null;
    return (await this.session()).profile;
  }

  async signIn(username: string, password: string): Promise<PlayerProfile> {
    const { error } = await this.client.auth.signInWithPassword({ email: this.address(username), password });
    if (error) {
      // The service deliberately does not say whether the user exists.
      if (error.code === 'invalid_credentials') throw new AuthError('invalid-credentials');
      throw error;
    }
    return this.requireProfile();
  }

  async signUp({ username, password, classCode, name, course, avatar }: NewPlayer): Promise<PlayerProfile> {
    const { error } = await this.client.auth.signUp({
      email: this.address(username),
      password,
      // Read by the sign-up trigger, which checks the code and creates the profile.
      options: { data: { class_code: classCode.trim(), name, course, avatar } },
    });
    if (error) {
      if (error.code === 'user_already_exists') throw new AuthError('username-taken');
      // The trigger refusing the class code surfaces as a database error on sign-up.
      if (error.code === 'unexpected_failure' || /database error/i.test(error.message)) {
        throw new AuthError('invalid-class-code');
      }
      throw error;
    }
    return this.requireProfile();
  }

  async changePassword(newPassword: string): Promise<void> {
    const { error } = await this.client.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    // Only this device: signing out at school should not sign the player out at home.
    const { error } = await this.client.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }

  async unlockTeacherMode(): Promise<boolean> {
    return (await this.session()).isTeacher;
  }

  // PlayerRepository

  async listPlayers(): Promise<PlayerProfile[]> {
    // The database refuses this to visitors who are not signed in, and logs the refusal
    // as an error. The answer would be empty anyway, so do not ask.
    const { data } = await this.client.auth.getSession();
    if (!data.session) return [];
    return this.call('list_players');
  }

  updateProfile({ name, course, avatar }: ProfileChanges): Promise<PlayerProfile> {
    return this.call('update_profile', { p_name: name, p_course: course, p_avatar: avatar });
  }

  recordLivesLeft(levelId: number, livesLeft: number): Promise<PlayerProfile> {
    return this.call('record_lives_left', { p_level: levelId, p_lives: livesLeft });
  }

  spendExtraLife(levelId: number): Promise<PlayerProfile> {
    return this.call('spend_extra_life', { p_level: levelId });
  }

  completeLevel(
    levelId: number,
    livesLeft: number,
  ): Promise<{ profile: PlayerProfile; pointsDelta: number }> {
    return this.call('complete_level', { p_level: levelId, p_lives: livesLeft });
  }

  failLevel(levelId: number): Promise<PlayerProfile> {
    return this.call('fail_level', { p_level: levelId });
  }

  grantExtraLife(playerId: string): Promise<PlayerProfile> {
    return this.call('teacher_grant_life', { p_player: playerId });
  }

  unlockNextLevel(playerId: string): Promise<PlayerProfile> {
    return this.call('teacher_unlock_next', { p_player: playerId });
  }

  clearDailyLock(playerId: string): Promise<PlayerProfile> {
    return this.call('teacher_clear_daily_lock', { p_player: playerId });
  }

  async setPassword(playerId: string, newPassword: string): Promise<void> {
    await this.call('teacher_set_password', { p_player: playerId, p_password: newPassword });
  }

  async removePlayer(playerId: string): Promise<void> {
    await this.call('teacher_remove_player', { p_player: playerId });
  }

  // Internals

  private address(username: string): string {
    return `${normalizeUsername(username)}@${this.usernameDomain}`;
  }

  private session(): Promise<Session> {
    return this.call('get_session');
  }

  /** The signed-in player's profile; an account without one cannot play, so it is signed out. */
  private async requireProfile(): Promise<PlayerProfile> {
    const { profile } = await this.session();
    if (!profile) {
      await this.client.auth.signOut({ scope: 'local' });
      throw new AuthError('unknown-user');
    }
    return profile;
  }

  private async call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.client.rpc(fn, args);
    if (error) throw new Error(`${fn}: ${error.message}`, { cause: error });
    return data as T;
  }
}
