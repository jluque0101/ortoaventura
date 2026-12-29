import * as game from '../../domain/progression';
import type { PlayContext, PlayerProfile } from '../../domain/types';
import { normalizeUsername } from '../../domain/username';
import { AuthError, type Backend, type NewPlayer, type ProfileChanges } from '../ports';

// Everything lives in this browser's localStorage: nothing is shared between devices and
// anyone with access to the browser can edit it. It exists for development, tests and
// trying the game out. Passwords are stored as salted hashes so they are not readable in
// passing, which is not the same as being secure.

const STORAGE_KEY = 'ortoaventura_local_v3';

interface Credential {
  salt: string;
  hash: string;
}

interface Store {
  active: string | null;
  players: Record<string, PlayerProfile>;
  credentials: Record<string, Credential>;
}

export interface LocalBackendOptions {
  /** PIN that unlocks teacher mode. Teacher mode is unavailable when empty. */
  teacherPin?: string;
  storage?: Storage;
}

export class LocalBackend implements Backend {
  private readonly teacherPin: string;
  private readonly storage: Storage;

  constructor({ teacherPin = '', storage = window.localStorage }: LocalBackendOptions = {}) {
    this.teacherPin = teacherPin.trim();
    this.storage = storage;
  }

  // AuthService

  async restoreSession(): Promise<PlayerProfile | null> {
    const store = this.read();
    return (store.active && store.players[store.active]) || null;
  }

  async signIn(rawUsername: string, password: string): Promise<PlayerProfile> {
    const username = normalizeUsername(rawUsername);
    const store = this.read();
    const profile = store.players[username];
    const credential = store.credentials[username];
    if (!profile || !credential) throw new AuthError('unknown-user');
    if ((await hashPassword(password, credential.salt)) !== credential.hash)
      throw new AuthError('wrong-password');
    this.write({ ...store, active: username });
    return profile;
  }

  async signUp({ username: rawUsername, password, name, course, avatar }: NewPlayer): Promise<PlayerProfile> {
    const username = normalizeUsername(rawUsername);
    const store = this.read();
    if (store.players[username]) throw new AuthError('username-taken');
    // Locally the username doubles as the id.
    const profile = game.newProfile({ id: username, username, name, course, avatar });
    this.write({
      active: username,
      players: { ...store.players, [username]: profile },
      credentials: { ...store.credentials, [username]: await newCredential(password) },
    });
    return profile;
  }

  async changePassword(newPassword: string): Promise<void> {
    const store = this.read();
    if (!store.active) throw new AuthError('not-signed-in');
    this.write({
      ...store,
      credentials: { ...store.credentials, [store.active]: await newCredential(newPassword) },
    });
  }

  async signOut(): Promise<void> {
    this.write({ ...this.read(), active: null });
  }

  readonly requiresClassCode = false;
  readonly canSimulateDays = true;

  get teacherAccess(): 'pin' | 'none' {
    return this.teacherPin === '' ? 'none' : 'pin';
  }

  async unlockTeacherMode(pin: string): Promise<boolean> {
    return this.teacherPin !== '' && pin.trim() === this.teacherPin;
  }

  // PlayerRepository

  async listPlayers(): Promise<PlayerProfile[]> {
    return Object.values(this.read().players);
  }

  async updateProfile(changes: ProfileChanges): Promise<PlayerProfile> {
    return this.updateActive((profile) => ({ ...profile, ...changes }));
  }

  async recordLivesLeft(levelId: number, livesLeft: number, context: PlayContext): Promise<PlayerProfile> {
    return this.updateActive((profile) => game.recordLivesLeft(profile, levelId, livesLeft, context));
  }

  async spendExtraLife(levelId: number, livesLeft: number, context: PlayContext): Promise<PlayerProfile> {
    return this.updateActive((profile) => {
      if (profile.extraLives <= 0) return profile;
      return game.recordLivesLeft(game.spendExtraLife(profile), levelId, livesLeft, context);
    });
  }

  async completeLevel(levelId: number, livesLeft: number, context: PlayContext) {
    let pointsDelta = 0;
    const profile = this.updateActive((current) => {
      const result = game.completeLevel(current, levelId, livesLeft, context);
      pointsDelta = result.pointsDelta;
      return result.profile;
    });
    return { profile, pointsDelta };
  }

  async failLevel(levelId: number, context: PlayContext): Promise<PlayerProfile> {
    return this.updateActive((profile) => game.failLevel(profile, levelId, context));
  }

  async grantExtraLife(playerId: string): Promise<PlayerProfile> {
    return this.update(playerId, game.grantExtraLife);
  }

  async unlockNextLevel(playerId: string): Promise<PlayerProfile> {
    return this.update(playerId, game.unlockNextLevel);
  }

  async clearDailyLock(playerId: string): Promise<PlayerProfile> {
    return this.update(playerId, game.clearDailyLock);
  }

  async resetPassword(playerId: string): Promise<string> {
    const store = this.read();
    if (!store.players[playerId]) throw new AuthError('unknown-user');
    const password = randomPassword();
    this.write({
      ...store,
      credentials: { ...store.credentials, [playerId]: await newCredential(password) },
    });
    return password;
  }

  async removePlayer(playerId: string): Promise<void> {
    const store = this.read();
    const players = { ...store.players };
    const credentials = { ...store.credentials };
    delete players[playerId];
    delete credentials[playerId];
    this.write({ active: store.active === playerId ? null : store.active, players, credentials });
  }

  // Storage

  private updateActive(change: (profile: PlayerProfile) => PlayerProfile): PlayerProfile {
    const { active } = this.read();
    if (!active) throw new AuthError('not-signed-in');
    return this.update(active, change);
  }

  private update(username: string, change: (profile: PlayerProfile) => PlayerProfile): PlayerProfile {
    const store = this.read();
    const current = store.players[username];
    if (!current) throw new AuthError('unknown-user');
    const updated = change(current);
    this.write({ ...store, players: { ...store.players, [username]: updated } });
    return updated;
  }

  private read(): Store {
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Store;
    } catch {
      // Unreadable or blocked storage: start empty.
    }
    return { active: null, players: {}, credentials: {} };
  }

  private write(store: Store): void {
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Storage full or blocked: the change is lost when the page closes.
    }
  }
}

async function newCredential(password: string): Promise<Credential> {
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await hashPassword(password, salt) };
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Eight characters from an alphabet without look-alikes (no 0/o, 1/l/i). */
function randomPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (byte) => alphabet[byte % alphabet.length],
  ).join('');
}
