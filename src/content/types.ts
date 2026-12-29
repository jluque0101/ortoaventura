/** A question where the player picks one of several written forms. `fill` shows a gap (`___`) in the prompt. */
export interface ChoiceQuestion {
  type: 'choice' | 'fill';
  /** Optional for `choice`: a standard prompt is used when omitted. */
  prompt?: string;
  options: string[];
  answer: string;
  explanation: string;
}

/** A question where the player clicks the misspelled word in a sentence. */
export interface ErrorQuestion {
  type: 'error';
  prompt: string;
  sentence: string;
  /** Must be exactly one of the space-separated words of `sentence`. */
  errorWord: string;
  explanation: string;
}

export type Question = ChoiceQuestion | ErrorQuestion;

export interface LevelRule {
  summary: string;
  examples: string[];
}

/** One file in `levels/`. */
export interface Level {
  /** Permanent: saved progress refers to it. */
  id: number;
  block: number;
  title: string;
  /** A boss level has no questions of its own; it draws from the other levels of its block. */
  boss: boolean;
  rule: LevelRule;
  questions: Question[];
}

/** One entry in `blocks.json`. */
export interface Block {
  id: number;
  shortName: string;
  name: string;
  color: string;
  islandAccent: string;
  description: string;
}

export interface Content {
  courses: string[];
  blocks: Block[];
  levels: Level[];
}
