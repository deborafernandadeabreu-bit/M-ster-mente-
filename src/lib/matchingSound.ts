export type MatchingSoundType = 'error' | 'correct' | 'streak5';
export type MatchingDifficultyPref = 'all' | 'easy' | 'medium' | 'hard';
export type MatchingPairLimit = 'all' | 2 | 3 | 4 | 5;
export type MatchingTimerOption = 0 | 60 | 90 | 120 | 180;
export type MatchingSoundStatus =
  | 'played'
  | 'queued_resume'
  | 'fallback_played'
  | 'muted'
  | 'volume_zero'
  | 'deduplicated'
  | 'unavailable'
  | 'blocked';

export interface MatchingSoundPlayResult {
  ok: boolean;
  status: MatchingSoundStatus;
  engine: 'webaudio' | 'html_audio' | 'none';
}

export interface MatchingSettings {
  soundEnabled: boolean;
  volume: number; // 0 to 100
  animationsEnabled: boolean;
  preferredDifficulty: MatchingDifficultyPref;
  pairLimit: MatchingPairLimit;
  timerSeconds: MatchingTimerOption;
}

export const DEFAULT_MATCHING_SETTINGS: MatchingSettings = {
  soundEnabled: true,
  volume: 85,
  animationsEnabled: true,
  preferredDifficulty: 'all',
  pairLimit: 'all',
  timerSeconds: 0,
};

const LEGACY_SOUND_STORAGE_KEY = 'mm_matching_sound_enabled';
const SETTINGS_STORAGE_PREFIX = 'mm_matching_settings_v1_';
const DUPLICATE_GUARD_MS = 140;

const VALID_DIFFICULTIES = new Set<MatchingDifficultyPref>(['all', 'easy', 'medium', 'hard']);
const VALID_PAIR_LIMITS = new Set<MatchingPairLimit>(['all', 2, 3, 4, 5]);
const VALID_TIMERS = new Set<MatchingTimerOption>([0, 60, 90, 120, 180]);

interface ToneSpec {
  freq: number;
  endFreq?: number;
  startOffset: number;
  duration: number;
  type: OscillatorType;
  peakGain: number;
}

const SOUND_PATTERNS: Record<MatchingSoundType, ToneSpec[]> = {
  error: [
    // Crisp, clearly audible descending double-buzz for wrong pair
    {
      freq: 290,
      endFreq: 215,
      startOffset: 0,
      duration: 0.16,
      type: 'triangle',
      peakGain: 0.42,
    },
    {
      freq: 210,
      endFreq: 145,
      startOffset: 0.13,
      duration: 0.22,
      type: 'triangle',
      peakGain: 0.38,
    },
  ],
  correct: [
    // Bright, pleasant rising confirmation chime (C5 -> E5 -> G5)
    {
      freq: 523.25,
      startOffset: 0,
      duration: 0.16,
      type: 'triangle',
      peakGain: 0.34,
    },
    {
      freq: 659.25,
      startOffset: 0.09,
      duration: 0.18,
      type: 'sine',
      peakGain: 0.38,
    },
    {
      freq: 783.99,
      startOffset: 0.18,
      duration: 0.28,
      type: 'sine',
      peakGain: 0.36,
    },
  ],
  streak5: [
    // Celebratory golden fanfare (C5 - E5 - G5 - C6 - E6) with warm fifth harmonics
    { freq: 523.25, startOffset: 0, duration: 0.2, type: 'triangle', peakGain: 0.34 },
    { freq: 659.25, startOffset: 0.085, duration: 0.2, type: 'triangle', peakGain: 0.34 },
    { freq: 783.99, startOffset: 0.17, duration: 0.22, type: 'triangle', peakGain: 0.36 },
    { freq: 1046.5, startOffset: 0.255, duration: 0.28, type: 'triangle', peakGain: 0.4 },
    { freq: 1567.98, startOffset: 0.275, duration: 0.26, type: 'sine', peakGain: 0.18 },
    { freq: 1318.51, startOffset: 0.35, duration: 0.52, type: 'triangle', peakGain: 0.42 },
    { freq: 1975.53, startOffset: 0.37, duration: 0.44, type: 'sine', peakGain: 0.18 },
  ],
};

let sharedCtx: AudioContext | null = null;
let lastPlayedKey: MatchingSoundType | null = null;
let lastPlayedAt = 0;
const wavUriCache = new Map<MatchingSoundType, string>();

function normalizeUserKey(userKey?: string | number | null): string {
  const raw = String(userKey ?? 'anon').trim();
  return raw.length > 0 ? raw.replace(/[^a-zA-Z0-9_-]/g, '_') : 'anon';
}

function getSettingsStorageKey(userKey?: string | number | null): string {
  return `${SETTINGS_STORAGE_PREFIX}${normalizeUserKey(userKey)}`;
}

export function sanitizeMatchingSettings(
  partial?: Partial<MatchingSettings> | null,
): MatchingSettings {
  const rawVolume = Number(partial?.volume);
  const volume = Number.isFinite(rawVolume)
    ? Math.max(0, Math.min(100, Math.round(rawVolume)))
    : DEFAULT_MATCHING_SETTINGS.volume;

  const preferredDifficulty =
    partial?.preferredDifficulty && VALID_DIFFICULTIES.has(partial.preferredDifficulty)
      ? partial.preferredDifficulty
      : DEFAULT_MATCHING_SETTINGS.preferredDifficulty;

  const pairLimit =
    partial?.pairLimit !== undefined && VALID_PAIR_LIMITS.has(partial.pairLimit)
      ? partial.pairLimit
      : DEFAULT_MATCHING_SETTINGS.pairLimit;

  const timerSeconds =
    partial?.timerSeconds !== undefined && VALID_TIMERS.has(partial.timerSeconds)
      ? partial.timerSeconds
      : DEFAULT_MATCHING_SETTINGS.timerSeconds;

  return {
    soundEnabled:
      typeof partial?.soundEnabled === 'boolean'
        ? partial.soundEnabled
        : DEFAULT_MATCHING_SETTINGS.soundEnabled,
    volume,
    animationsEnabled:
      typeof partial?.animationsEnabled === 'boolean'
        ? partial.animationsEnabled
        : DEFAULT_MATCHING_SETTINGS.animationsEnabled,
    preferredDifficulty,
    pairLimit,
    timerSeconds,
  };
}

export function getMatchingSettings(userKey?: string | number | null): MatchingSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_MATCHING_SETTINGS };
  try {
    const key = getSettingsStorageKey(userKey);
    const saved = window.localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<MatchingSettings>;
      return sanitizeMatchingSettings(parsed);
    }
    const legacySound = window.localStorage.getItem(LEGACY_SOUND_STORAGE_KEY);
    if (legacySound !== null) {
      return {
        ...DEFAULT_MATCHING_SETTINGS,
        soundEnabled: legacySound === 'true',
      };
    }
    return { ...DEFAULT_MATCHING_SETTINGS };
  } catch {
    return { ...DEFAULT_MATCHING_SETTINGS };
  }
}

export function saveMatchingSettings(
  settings: Partial<MatchingSettings>,
  userKey?: string | number | null,
): MatchingSettings {
  const sanitized = sanitizeMatchingSettings(settings);
  if (typeof window === 'undefined') return sanitized;
  try {
    const key = getSettingsStorageKey(userKey);
    window.localStorage.setItem(key, JSON.stringify(sanitized));
    window.localStorage.setItem(LEGACY_SOUND_STORAGE_KEY, String(sanitized.soundEnabled));
  } catch {
    // Ignore storage quota/private mode errors
  }
  return sanitized;
}

export function getMatchingSoundEnabled(userKey?: string | number | null): boolean {
  return getMatchingSettings(userKey).soundEnabled;
}

export function setMatchingSoundEnabled(
  enabled: boolean,
  userKey?: string | number | null,
): void {
  const current = getMatchingSettings(userKey);
  saveMatchingSettings({ ...current, soundEnabled: enabled }, userKey);
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!sharedCtx || (sharedCtx as { state?: string }).state === 'closed') {
      sharedCtx = new AudioCtx();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function needsResume(ctx: AudioContext): boolean {
  const state = String(ctx.state ?? 'running');
  return state === 'suspended' || state === 'interrupted';
}

/**
 * Unlocks AudioContext on a direct user gesture (required by mobile/autoplay policies).
 */
export function unlockMatchingAudio(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    if (needsResume(ctx) && typeof ctx.resume === 'function') {
      const maybePromise = ctx.resume();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {});
      }
    }
  } catch {
    // Never interrupt gameplay due to audio restrictions
  }
}

function sampleWave(type: OscillatorType, phase: number): number {
  const wrapped = phase - Math.floor(phase);
  if (type === 'triangle') {
    return wrapped < 0.5 ? wrapped * 4 - 1 : 3 - wrapped * 4;
  }
  if (type === 'square') {
    return wrapped < 0.5 ? 0.65 : -0.65;
  }
  if (type === 'sawtooth') {
    return wrapped * 2 - 1;
  }
  return Math.sin(wrapped * 2 * Math.PI);
}

function encodeBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

/**
 * Generates a real 16-bit mono PCM WAV data URI for fallback playback via HTML5 Audio.
 */
export function createMatchingWavDataUri(type: MatchingSoundType): string {
  const cached = wavUriCache.get(type);
  if (cached) return cached;

  const sampleRate = 22050;
  const tones = SOUND_PATTERNS[type];
  const totalDuration =
    tones.reduce((max, t) => Math.max(max, t.startOffset + t.duration), 0) + 0.04;
  const numSamples = Math.max(1, Math.ceil(sampleRate * totalDuration));
  const mix = new Float32Array(numSamples);

  for (const tone of tones) {
    const startSample = Math.floor(tone.startOffset * sampleRate);
    const toneSamples = Math.max(1, Math.floor(tone.duration * sampleRate));
    const attackSamples = Math.min(toneSamples, Math.floor(0.015 * sampleRate));
    let phase = 0;

    for (let i = 0; i < toneSamples; i++) {
      const idx = startSample + i;
      if (idx >= numSamples) break;
      const progress = i / toneSamples;
      const freq =
        tone.endFreq && tone.endFreq !== tone.freq
          ? tone.freq * Math.pow(tone.endFreq / tone.freq, progress)
          : tone.freq;
      phase += freq / sampleRate;

      let env = 1;
      if (i < attackSamples && attackSamples > 0) {
        env = i / attackSamples;
      } else {
        const releaseProg = (i - attackSamples) / Math.max(1, toneSamples - attackSamples);
        env = Math.pow(1 - Math.min(1, releaseProg), 1.6);
      }

      mix[idx] += sampleWave(tone.type, phase) * tone.peakGain * env;
    }
  }

  const dataByteLen = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLen, true);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-0.98, Math.min(0.98, mix[i]));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  const uri = `data:audio/wav;base64,${encodeBase64(new Uint8Array(buffer))}`;
  wavUriCache.set(type, uri);
  return uri;
}

function playHtmlAudioFallback(type: MatchingSoundType, gainScale: number): boolean {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return false;
  try {
    const uri = createMatchingWavDataUri(type);
    const el = new Audio(uri);
    el.volume = Math.max(0, Math.min(1, gainScale));
    const maybePromise = el.play();
    if (maybePromise && typeof maybePromise.catch === 'function') {
      maybePromise.catch(() => {});
    }
    return true;
  } catch {
    return false;
  }
}

function scheduleTone(ctx: AudioContext, opts: ToneSpec, gainScale: number) {
  const start = ctx.currentTime + opts.startOffset;
  const stop = start + opts.duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freq, start);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), stop);
  }

  const peak = Math.max(0.0005, Math.min(0.85, opts.peakGain * gainScale));
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, stop);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.onended = () => {
    try {
      osc.disconnect();
      gain.disconnect();
    } catch {
      // Safe disconnect
    }
  };
  osc.start(start);
  osc.stop(stop + 0.025);
}

function dispatchSoundTones(
  ctx: AudioContext,
  type: MatchingSoundType,
  gainScale: number,
): boolean {
  try {
    const tones = SOUND_PATTERNS[type];
    for (const tone of tones) {
      scheduleTone(ctx, tone, gainScale);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays a synthesized sound effect with detailed playback status for UI diagnostics/testing.
 * Uses Web Audio API as primary engine (handling both 'suspended' and 'interrupted' states)
 * and falls back to an inline PCM WAV <audio> element if Web Audio is unavailable or blocked.
 */
export function playMatchingSoundDetailed(
  type: MatchingSoundType,
  enabled: boolean,
  volume = 85,
  options?: { bypassDuplicateGuard?: boolean },
): MatchingSoundPlayResult {
  if (!enabled) {
    return { ok: false, status: 'muted', engine: 'none' };
  }
  const numericVolume = Number.isFinite(volume) ? Math.max(0, Math.min(100, volume)) : 85;
  if (numericVolume <= 0) {
    return { ok: false, status: 'volume_zero', engine: 'none' };
  }

  const now = Date.now();
  if (
    !options?.bypassDuplicateGuard &&
    lastPlayedKey === type &&
    now - lastPlayedAt < DUPLICATE_GUARD_MS
  ) {
    return { ok: false, status: 'deduplicated', engine: 'none' };
  }

  lastPlayedKey = type;
  lastPlayedAt = now;
  const gainScale = numericVolume / 100;

  const ctx = getAudioContext();
  if (!ctx) {
    const fallbackOk = playHtmlAudioFallback(type, gainScale);
    return fallbackOk
      ? { ok: true, status: 'fallback_played', engine: 'html_audio' }
      : { ok: false, status: 'unavailable', engine: 'none' };
  }

  try {
    if (needsResume(ctx) && typeof ctx.resume === 'function') {
      const resumePromise = ctx.resume();
      if (resumePromise && typeof resumePromise.then === 'function') {
        resumePromise
          .then(() => {
            if (String(ctx.state) === 'running') {
              dispatchSoundTones(ctx, type, gainScale);
            } else {
              playHtmlAudioFallback(type, gainScale);
            }
          })
          .catch(() => {
            playHtmlAudioFallback(type, gainScale);
          });
        return { ok: true, status: 'queued_resume', engine: 'webaudio' };
      }
    }

    const ok = dispatchSoundTones(ctx, type, gainScale);
    if (ok) {
      return { ok: true, status: 'played', engine: 'webaudio' };
    }
    const fallbackOk = playHtmlAudioFallback(type, gainScale);
    return fallbackOk
      ? { ok: true, status: 'fallback_played', engine: 'html_audio' }
      : { ok: false, status: 'blocked', engine: 'none' };
  } catch {
    const fallbackOk = playHtmlAudioFallback(type, gainScale);
    return fallbackOk
      ? { ok: true, status: 'fallback_played', engine: 'html_audio' }
      : { ok: false, status: 'blocked', engine: 'none' };
  }
}

/**
 * Plays a synthesized sound effect for the Associação game.
 * Returns true if the sound was triggered or safely queued, false if muted/volume=0/deduplicated.
 */
export function playMatchingSound(
  type: MatchingSoundType,
  enabled: boolean,
  volume = 85,
): boolean {
  return playMatchingSoundDetailed(type, enabled, volume).ok;
}

export function __resetMatchingSoundGuardForTest(): void {
  lastPlayedKey = null;
  lastPlayedAt = 0;
  sharedCtx = null;
}
