export interface MatchingPairItem {
  left: string;
  right: string;
}

export interface MatchingRoundProgress {
  questionId: number;
  matchedMap: Record<string, string>;
  score: number;
  errors: number;
  elapsedSeconds: number;
  completed: boolean;
  activeLeftOrder?: string[];
  savedAt: string;
  serverSynced: boolean;
}

export interface MatchingStreakState {
  streak: number;
  lastCelebratedStreak: number;
}

const PROGRESS_STORAGE_PREFIX = 'mm_matching_progress_v1_';
const STREAK_STORAGE_PREFIX = 'mm_matching_streak_v1_';

function normalizeUserKey(userKey?: string | number | null): string {
  const raw = String(userKey ?? 'anon').trim();
  return raw.length > 0 ? raw.replace(/[^a-zA-Z0-9_-]/g, '_') : 'anon';
}

function getProgressKey(userKey?: string | number | null): string {
  return `${PROGRESS_STORAGE_PREFIX}${normalizeUserKey(userKey)}`;
}

function getStreakKey(userKey?: string | number | null): string {
  return `${STREAK_STORAGE_PREFIX}${normalizeUserKey(userKey)}`;
}

function readProgressMap(
  userKey?: string | number | null,
): Record<string, MatchingRoundProgress> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(getProgressKey(userKey));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, MatchingRoundProgress>;
  } catch {
    return {};
  }
}

function writeProgressMap(
  userKey: string | number | null | undefined,
  map: Record<string, MatchingRoundProgress>,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getProgressKey(userKey), JSON.stringify(map));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

/**
 * Validates restored progress against the question's current matching pairs so stale
 * entries can never lock an invalid card or distort score.
 */
export function sanitizeMatchingProgress(
  raw: MatchingRoundProgress | null | undefined,
  allPairs: MatchingPairItem[],
): MatchingRoundProgress | null {
  if (!raw || typeof raw !== 'object') return null;

  const pairLookup = new Map<string, string>();
  for (const p of allPairs) {
    pairLookup.set(p.left, p.right);
  }

  const matchedMap: Record<string, string> = {};
  if (raw.matchedMap && typeof raw.matchedMap === 'object') {
    for (const [left, right] of Object.entries(raw.matchedMap)) {
      if (typeof right === 'string' && pairLookup.get(left) === right) {
        matchedMap[left] = right;
      }
    }
  }

  const matchedCount = Object.keys(matchedMap).length;
  const activeLeftOrder = Array.isArray(raw.activeLeftOrder)
    ? raw.activeLeftOrder.filter((left) => typeof left === 'string' && pairLookup.has(left))
    : undefined;

  const expectedTotal =
    activeLeftOrder && activeLeftOrder.length > 0 ? activeLeftOrder.length : allPairs.length;

  const safeErrors =
    typeof raw.errors === 'number' && Number.isFinite(raw.errors) && raw.errors >= 0
      ? Math.floor(raw.errors)
      : 0;
  const safeElapsed =
    typeof raw.elapsedSeconds === 'number' &&
    Number.isFinite(raw.elapsedSeconds) &&
    raw.elapsedSeconds >= 0
      ? Math.floor(raw.elapsedSeconds)
      : 0;

  return {
    questionId: raw.questionId,
    matchedMap,
    // Always derive score strictly from verified unique correct pairs (10 pts each, 0 on errors)
    score: matchedCount * 10,
    errors: safeErrors,
    elapsedSeconds: safeElapsed,
    completed: expectedTotal > 0 && matchedCount >= expectedTotal,
    activeLeftOrder: activeLeftOrder && activeLeftOrder.length > 0 ? activeLeftOrder : undefined,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
    serverSynced: Boolean(raw.serverSynced),
  };
}

export function loadMatchingProgress(
  userKey: string | number | null | undefined,
  questionId: number,
  allPairs: MatchingPairItem[],
): MatchingRoundProgress | null {
  const map = readProgressMap(userKey);
  const raw = map[String(questionId)];
  return sanitizeMatchingProgress(raw, allPairs);
}

export function saveMatchingProgress(
  userKey: string | number | null | undefined,
  progress: MatchingRoundProgress,
): void {
  const map = readProgressMap(userKey);
  map[String(progress.questionId)] = {
    ...progress,
    score: Object.keys(progress.matchedMap).length * 10,
    savedAt: new Date().toISOString(),
  };
  writeProgressMap(userKey, map);
}

export function clearMatchingProgress(
  userKey: string | number | null | undefined,
  questionId: number,
): void {
  const map = readProgressMap(userKey);
  delete map[String(questionId)];
  writeProgressMap(userKey, map);
}

export function loadMatchingStreak(
  userKey?: string | number | null,
): MatchingStreakState {
  if (typeof window === 'undefined') {
    return { streak: 0, lastCelebratedStreak: 0 };
  }
  try {
    const raw = window.localStorage.getItem(getStreakKey(userKey));
    if (!raw) return { streak: 0, lastCelebratedStreak: 0 };
    const parsed = JSON.parse(raw) as Partial<MatchingStreakState>;
    const streak =
      typeof parsed.streak === 'number' && Number.isFinite(parsed.streak) && parsed.streak >= 0
        ? Math.floor(parsed.streak)
        : 0;
    const lastCelebratedStreak =
      typeof parsed.lastCelebratedStreak === 'number' &&
      Number.isFinite(parsed.lastCelebratedStreak) &&
      parsed.lastCelebratedStreak >= 0
        ? Math.floor(parsed.lastCelebratedStreak)
        : 0;
    return { streak, lastCelebratedStreak };
  } catch {
    return { streak: 0, lastCelebratedStreak: 0 };
  }
}

export function saveMatchingStreak(
  userKey: string | number | null | undefined,
  state: MatchingStreakState,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getStreakKey(userKey),
      JSON.stringify({
        streak: Math.max(0, Math.floor(state.streak)),
        lastCelebratedStreak: Math.max(0, Math.floor(state.lastCelebratedStreak)),
      }),
    );
  } catch {
    // Ignore storage errors
  }
}
