// The two interfaces the screens use to reach accounts and saved data.
// `local/` implements them in the browser; a server-backed adapter will implement the same ones.
import type { AvatarConfig, PlayContext, PlayerProfile } from '../domain/types';

export type AuthErrorCode =
  | 'unknown-user'
  | 'wrong-password'
  /** Used when the service does not say which of the two above it was. */
  | 'invalid-credentials'
  | 'username-taken'
  | 'invalid-class-code'
  | 'not-signed-in';

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode) {
    super(code);
    this.name = 'AuthError';
  }
}

export interface NewPlayer {
  username: string;
  password: string;
  name: string;
  course: string;
  avatar: AvatarConfig;
  /** Code the teacher gives the class. Ignored where `requiresClassCode` is false. */
  classCode: string;
}

export interface ProfileChanges {
  name: string;
  course: string;
  avatar: AvatarConfig;
}

export interface AuthService {
  /** The player signed in on this device, if any. */
  restoreSession(): Promise<PlayerProfile | null>;
  /** Rejects with an `AuthError` (`unknown-user` or `wrong-password`). */
  signIn(username: string, password: string): Promise<PlayerProfile>;
  /** Rejects with an `AuthError` (`username-taken`). */
  signUp(player: NewPlayer): Promise<PlayerProfile>;
  changePassword(newPassword: string): Promise<void>;
  signOut(): Promise<void>;

  /** Whether sign-up asks for a class code. */
  readonly requiresClassCode: boolean;
  /**
   * How teacher mode is entered: with a PIN, by being signed in to a teacher account,
   * or not at all in this installation.
   */
  readonly teacherAccess: 'pin' | 'account' | 'none';
  /** Whether the "next day" simulation makes sense (it does not when a server keeps the clock). */
  readonly canSimulateDays: boolean;
  /** Resolves to whether teacher mode may be entered. `pin` is ignored for account-based access. */
  unlockTeacherMode(pin: string): Promise<boolean>;
}

/** Every change to saved game data. Player actions apply to the signed-in player. */
export interface PlayerRepository {
  /**
   * All players, for the ranking and the teacher panel. Other players' private details
   * (sign-in name, extra lives, per-level results) may be blank unless the caller is a teacher.
   */
  listPlayers(): Promise<PlayerProfile[]>;
  updateProfile(changes: ProfileChanges): Promise<PlayerProfile>;

  recordLivesLeft(levelId: number, livesLeft: number, context: PlayContext): Promise<PlayerProfile>;
  /** Spends one extra life; `livesLeft` is the count after adding it. */
  spendExtraLife(levelId: number, livesLeft: number, context: PlayContext): Promise<PlayerProfile>;
  completeLevel(
    levelId: number,
    livesLeft: number,
    context: PlayContext,
  ): Promise<{ profile: PlayerProfile; pointsDelta: number }>;
  failLevel(levelId: number, context: PlayContext): Promise<PlayerProfile>;

  // Teacher actions, on any player.
  grantExtraLife(playerId: string): Promise<PlayerProfile>;
  unlockNextLevel(playerId: string): Promise<PlayerProfile>;
  clearDailyLock(playerId: string): Promise<PlayerProfile>;
  /** Replaces the player's password with one the teacher chose. */
  setPassword(playerId: string, newPassword: string): Promise<void>;
  removePlayer(playerId: string): Promise<void>;
}

export type Backend = AuthService & PlayerRepository;
