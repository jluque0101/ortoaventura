export interface AvatarConfig {
  skin: string;
  hairStyle: string;
  hairColor: string;
  accessory: string;
  shirtColor: string;
  companion: string;
}

/** Best result a player has on one level. */
export interface LevelRecord {
  score: number;
  livesLeft: number;
  /** Calendar date (`YYYY-MM-DD`) of the latest completion. */
  date: string;
}

/** Lives left in today's unfinished attempt at the player's current level. */
export interface LevelAttempt {
  levelId: number;
  date: string;
  livesLeft: number;
}

export interface PlayerProfile {
  /** Stable identifier, safe to show to other players' browsers. */
  id: string;
  /** Sign-in name. Unique, lower case, never shown in the ranking. Empty on other players' records unless the reader is a teacher. */
  username: string;
  /** Name shown on the map and in the ranking. */
  name: string;
  course: string;
  avatar: AvatarConfig;
  /** Next level to beat. One past the last level means the game is finished. */
  currentLevel: number;
  score: number;
  /** Levels completed without losing a life. */
  perfectLevels: number;
  /** Lives granted by the teacher, spent one at a time during a level. */
  extraLives: number;
  lastCompletedDate: string | null;
  lastFailedDate: string | null;
  lastFailedLevelId: number | null;
  attempt: LevelAttempt | null;
  completedLevels: Record<number, LevelRecord>;
}

/** Where and when a game action happens. A server-backed adapter uses its own clock and the account's role instead. */
export interface PlayContext {
  /** Calendar date, `YYYY-MM-DD`. */
  today: string;
  teacherMode: boolean;
}
