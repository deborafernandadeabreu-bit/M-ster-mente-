import type { ArenaGameType } from '../types';

export type ArenaDifficulty = 'easy' | 'medium' | 'hard';

export interface ArenaChallengePayloadMap {
  tribunal: {
    statement: string;
    context?: string;
    errorOptions: string[];
    correctErrorIndex: number;
    correctionOptions: string[];
    correctCorrectionIndex: number;
    correctedStatement: string;
  };
  timeline_pro: {
    orderingKind: 'chronological' | 'logical';
    events: Array<{ id: string; marker: string; label: string }>;
    correctOrderIds: string[];
  };
  flashcards_sr: {
    front: string;
    back: string;
    hint?: string;
    tag?: string;
  };
  connection_map: {
    concepts: Array<{ id: string; label: string }>;
    targets: Array<{ id: string; label: string }>;
    validPairs: Array<{ conceptId: string; targetId: string }>;
    justificationPrompt: string;
    justificationOptions: string[];
    correctJustificationIndex: number;
  };
  conceptual_intruder: {
    groupTheme: string;
    items: Array<{ id: string; label: string; detail?: string }>;
    intruderId: string;
    reasonOptions: string[];
    correctReasonIndex: number;
  };
  quote_detective: {
    excerpt: string;
    clues: string[];
    targetKind: 'author' | 'work' | 'theory' | 'concept';
    options: string[];
    correctOptionIndex: number;
  };
  subtlety_hunter: {
    conceptA: string;
    conceptB: string;
    question: string;
    options: string[];
    correctOptionIndex: number;
    keyDifference: string;
  };
}

export interface ArenaChallengeItem<T extends ArenaGameType = ArenaGameType> {
  id: number;
  gameType: T;
  title: string;
  difficulty: ArenaDifficulty;
  payload: ArenaChallengePayloadMap[T];
  explanation: string;
  points: number;
  materialId: number | null;
  courseId: number | null;
  isPublished: boolean;
  isExample: boolean;
  createdAt: string;
}

export interface ArenaSessionConfig {
  difficulty: ArenaDifficulty;
  challengeCount: number;
  timeLimitSeconds: number | null;
}

export interface ArenaGameMeta {
  id: ArenaGameType;
  title: string;
  shortTitle: string;
  subtitle: string;
  description: string;
  accentGradient: string;
  borderClass: string;
  badgeClass: string;
  defaultPoints: Record<ArenaDifficulty, number>;
}
