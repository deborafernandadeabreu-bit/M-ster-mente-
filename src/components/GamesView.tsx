import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  Flame,
  Gamepad2,
  Link2,
  RotateCcw,
  Settings,
  Sparkles,
  Trophy,
  Volume1,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_MATCHING_SETTINGS,
  getMatchingSettings,
  playMatchingSoundDetailed,
  saveMatchingSettings,
  unlockMatchingAudio,
  type MatchingDifficultyPref,
  type MatchingPairLimit,
  type MatchingSettings,
  type MatchingSoundType,
  type MatchingTimerOption,
} from '../lib/matchingSound';
import {
  clearMatchingProgress,
  loadMatchingProgress,
  loadMatchingStreak,
  saveMatchingProgress,
  saveMatchingStreak,
} from '../lib/matchingProgress';
import ArenaHubView from '../games/ArenaHubView';
import type { ArenaGameType, GameType, QuestionItem } from '../types';

export interface QuestionRotationNotice {
  active: boolean;
  achievementTitle: string | null;
  refreshedCount: number | null;
  reason?: string | null;
}

const GAME_TYPES: Array<{ id: GameType | 'all'; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'author', label: 'Descubra o autor' },
  { id: 'matching', label: 'Associação' },
  { id: 'timeline', label: 'Linha do tempo' },
  { id: 'essay', label: 'Discursiva' },
  { id: 'challenge', label: 'Desafio' },
];

const GAME_LABELS: Record<GameType, string> = {
  quiz: 'Quiz de múltipla escolha',
  author: 'Descubra o autor',
  matching: 'Associação de conceitos',
  timeline: 'Linha do tempo',
  essay: 'Pergunta discursiva',
  challenge: 'Desafio de aplicação',
};

const DIFFICULTY_META: Record<
  QuestionItem['difficulty'],
  { label: string; className: string }
> = {
  easy: {
    label: 'Fácil',
    className: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200',
  },
  medium: {
    label: 'Médio',
    className: 'bg-[#38bdf8]/15 border-[#38bdf8]/45 text-sky-200',
  },
  hard: {
    label: 'Difícil',
    className: 'bg-orange-500/15 border-orange-400/45 text-orange-200',
  },
};

interface GamesViewProps {
  userId?: number | string;
  questions: QuestionItem[];
  xp: number;
  level: number;
  initialGameType?: GameType | 'all';
  rotationNotice?: QuestionRotationNotice | null;
  onDismissRotationNotice?: () => void;
  onSubmitAnswer: (input: {
    questionId: number;
    userAnswer: string;
    isCorrect: boolean;
    feedback?: string;
  }) => Promise<void>;
  onScheduleReviewTomorrow?: (questionId: number) => Promise<void>;
  onSeedStarter: () => Promise<void>;
  onOpenLibrary: () => void;
  isAdmin?: boolean;
  initialArenaTab?: boolean;
  initialArenaGame?: ArenaGameType | null;
  onXpUpdated?: () => Promise<void>;
  onOpenRanking?: () => void;
  onOpenAdmin?: () => void;
  onNotify?: (msg: string, kind?: 'success' | 'error') => void;
}

const MATCHING_DIFFICULTY_OPTIONS: Array<{
  id: MatchingDifficultyPref;
  label: string;
}> = [
  { id: 'all', label: 'Todas' },
  { id: 'easy', label: 'Fácil' },
  { id: 'medium', label: 'Médio' },
  { id: 'hard', label: 'Difícil' },
];

const MATCHING_PAIR_OPTIONS: Array<{ id: MatchingPairLimit; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 2, label: '2 pares' },
  { id: 3, label: '3 pares' },
  { id: 4, label: '4 pares' },
  { id: 5, label: '5 pares' },
];

const MATCHING_TIMER_OPTIONS: Array<{ id: MatchingTimerOption; label: string }> = [
  { id: 0, label: 'Sem tempo' },
  { id: 60, label: '60s' },
  { id: 90, label: '90s' },
  { id: 120, label: '120s' },
  { id: 180, label: '180s' },
];

function formatMatchingDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function GamesView({
  userId = 'anon',
  questions,
  xp,
  level,
  initialGameType = 'all',
  rotationNotice,
  onDismissRotationNotice,
  onSubmitAnswer,
  onScheduleReviewTomorrow,
  onSeedStarter,
  onOpenLibrary,
  isAdmin = false,
  initialArenaTab = false,
  initialArenaGame = null,
  onXpUpdated,
  onOpenRanking,
  onOpenAdmin,
  onNotify,
}: GamesViewProps) {
  const [arenaTab, setArenaTab] = useState<'classic' | 'modules'>(
    initialArenaTab || initialArenaGame ? 'modules' : 'classic',
  );
  const [filterType, setFilterType] = useState<GameType | 'all'>(initialGameType);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setFilterType(initialGameType);
    if (initialGameType !== 'all' && !initialArenaGame) {
      setArenaTab('classic');
    }
  }, [initialGameType, initialArenaGame]);

  useEffect(() => {
    if (initialArenaTab || initialArenaGame) {
      setArenaTab('modules');
    }
  }, [initialArenaTab, initialArenaGame]);

  // Interactive states per question
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [essayText, setEssayText] = useState('');
  const [showModelAnswer, setShowModelAnswer] = useState(false);

  // Matching state
  const [matchingSettings, setMatchingSettings] = useState<MatchingSettings>(() =>
    getMatchingSettings(userId),
  );
  const [showMatchingSettings, setShowMatchingSettings] = useState(false);
  const [draftMatchingSettings, setDraftMatchingSettings] = useState<MatchingSettings>(() =>
    getMatchingSettings(userId),
  );
  const [settingsSavedHint, setSettingsSavedHint] = useState<string | null>(null);
  const [soundTestStatus, setSoundTestStatus] = useState<{
    kind: 'ok' | 'warn';
    message: string;
  } | null>(null);
  const [lastSoundEvent, setLastSoundEvent] = useState<string>('');
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedMap, setMatchedMap] = useState<Record<string, string>>({});
  const [matchScore, setMatchScore] = useState(0);
  const [matchErrors, setMatchErrors] = useState(0);
  const [matchElapsedSeconds, setMatchElapsedSeconds] = useState(0);
  const [activeLeftOrder, setActiveLeftOrder] = useState<string[] | null>(null);
  const [matchingSaveStatus, setMatchingSaveStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle');
  const [matchStreak, setMatchStreak] = useState<number>(
    () => loadMatchingStreak(userId).streak,
  );
  const [streakCelebration, setStreakCelebration] = useState<number | null>(null);
  const [matchFeedback, setMatchFeedback] = useState<{
    kind: 'correct' | 'error';
    message: string;
  } | null>(null);
  const [wrongPairHighlight, setWrongPairHighlight] = useState<{
    left: string;
    right: string;
  } | null>(null);
  const completedPairsRef = useRef<Set<string>>(new Set());
  const lastCelebratedStreakRef = useRef<number>(
    loadMatchingStreak(userId).lastCelebratedStreak,
  );
  const activeMatchContextRef = useRef<{ userKey: string | number; questionId: number } | null>(
    null,
  );
  const matchElapsedRef = useRef(0);
  const feedbackTimerRef = useRef<number | null>(null);
  const streakTimerRef = useRef<number | null>(null);
  const settingsHintTimerRef = useRef<number | null>(null);

  const soundEnabled = matchingSettings.soundEnabled;
  const animationsEnabled = matchingSettings.animationsEnabled;

  // Timeline state
  const [timelineOrder, setTimelineOrder] = useState<Array<{ year: string; label: string }>>([]);

  // Feedback
  const [result, setResult] = useState<{
    isCorrect: boolean;
    message: string;
    points: number;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [schedulingReview, setSchedulingReview] = useState(false);

  // Refresh per-player Associação settings & streak when player changes
  useEffect(() => {
    const loadedSettings = getMatchingSettings(userId);
    setMatchingSettings(loadedSettings);
    setDraftMatchingSettings(loadedSettings);
    const loadedStreak = loadMatchingStreak(userId);
    setMatchStreak(loadedStreak.streak);
    lastCelebratedStreakRef.current = loadedStreak.lastCelebratedStreak;
  }, [userId]);

  const matchingDifficultyFallback = useMemo(() => {
    if (filterType !== 'matching' || matchingSettings.preferredDifficulty === 'all') {
      return false;
    }
    const matchingQuestions = questions.filter((q) => q.gameType === 'matching');
    return (
      matchingQuestions.length > 0 &&
      !matchingQuestions.some((q) => q.difficulty === matchingSettings.preferredDifficulty)
    );
  }, [questions, filterType, matchingSettings.preferredDifficulty]);

  const filtered = useMemo(() => {
    if (filterType === 'all') return questions;
    if (filterType === 'matching') {
      const matchingAll = questions.filter((q) => q.gameType === 'matching');
      if (matchingSettings.preferredDifficulty === 'all') return matchingAll;
      const byDiff = matchingAll.filter(
        (q) => q.difficulty === matchingSettings.preferredDifficulty,
      );
      return byDiff.length > 0 ? byDiff : matchingAll;
    }
    return questions.filter((q) => q.gameType === filterType);
  }, [questions, filterType, matchingSettings.preferredDifficulty]);

  const safeIndex = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;
  const currentQuestion = filtered[safeIndex] ?? null;

  useEffect(() => {
    matchElapsedRef.current = matchElapsedSeconds;
  }, [matchElapsedSeconds]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filterType]);

  useEffect(() => {
    if (activeIndex >= filtered.length && filtered.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, filtered.length]);

  useEffect(() => {
    setSelectedOption('');
    setEssayText('');
    setShowModelAnswer(false);
    setSelectedLeft(null);
    setMatchFeedback(null);
    setWrongPairHighlight(null);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }

    if (currentQuestion?.gameType === 'matching' && currentQuestion.matchingPairs) {
      const alreadyLoadedSameMatch =
        activeMatchContextRef.current?.userKey === userId &&
        activeMatchContextRef.current?.questionId === currentQuestion.id;

      if (!alreadyLoadedSameMatch) {
        activeMatchContextRef.current = {
          userKey: userId,
          questionId: currentQuestion.id,
        };
        const saved = loadMatchingProgress(
          userId,
          currentQuestion.id,
          currentQuestion.matchingPairs,
        );
        if (saved) {
          const restoredSet = new Set(
            Object.entries(saved.matchedMap).map(([left, right]) => `${left}|||${right}`),
          );
          completedPairsRef.current = restoredSet;
          setMatchedMap(saved.matchedMap);
          setMatchScore(saved.score);
          setMatchErrors(saved.errors);
          setMatchElapsedSeconds(saved.elapsedSeconds);
          matchElapsedRef.current = saved.elapsedSeconds;
          setActiveLeftOrder(saved.activeLeftOrder ?? null);
          setMatchingSaveStatus(saved.serverSynced ? 'saved' : 'idle');

          if (saved.completed) {
            setResult({
              isCorrect: true,
              message:
                currentQuestion.explanation ||
                'Você concluiu todas as associações desta rodada.',
              points: saved.score,
            });
          } else {
            setResult(null);
          }
        } else {
          completedPairsRef.current = new Set();
          setMatchedMap({});
          setMatchScore(0);
          setMatchErrors(0);
          setMatchElapsedSeconds(0);
          matchElapsedRef.current = 0;
          setActiveLeftOrder(null);
          setMatchingSaveStatus('idle');
          setResult(null);
        }
      }
    } else {
      activeMatchContextRef.current = null;
      completedPairsRef.current = new Set();
      setMatchedMap({});
      setMatchScore(0);
      setMatchErrors(0);
      setMatchElapsedSeconds(0);
      matchElapsedRef.current = 0;
      setActiveLeftOrder(null);
      setMatchingSaveStatus('idle');
      setResult(null);
    }

    if (currentQuestion?.gameType === 'timeline' && currentQuestion.timelineEvents) {
      // Shuffle deterministically so it's playable
      const copy = [...currentQuestion.timelineEvents];
      if (copy.length > 1) {
        const first = copy.shift()!;
        copy.push(first);
      }
      setTimelineOrder(copy);
    } else {
      setTimelineOrder([]);
    }
  }, [currentQuestion?.id, currentQuestion?.gameType, userId]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (streakTimerRef.current !== null) {
        window.clearTimeout(streakTimerRef.current);
      }
      if (settingsHintTimerRef.current !== null) {
        window.clearTimeout(settingsHintTimerRef.current);
      }
    };
  }, []);

  // Active pairs for Associação: respects saved activeLeftOrder so changing pairLimit mid-match never erases progress
  const activeMatchingPairs = useMemo(() => {
    const allPairs = currentQuestion?.matchingPairs;
    if (!allPairs || allPairs.length === 0) return [];
    if (activeLeftOrder && activeLeftOrder.length > 0) {
      const lookup = new Map(allPairs.map((p) => [p.left, p]));
      const ordered = activeLeftOrder
        .map((left) => lookup.get(left))
        .filter((p): p is { left: string; right: string } => Boolean(p));
      if (ordered.length > 0) return ordered;
    }
    if (
      matchingSettings.pairLimit !== 'all' &&
      matchingSettings.pairLimit > 0 &&
      matchingSettings.pairLimit < allPairs.length
    ) {
      return allPairs.slice(0, matchingSettings.pairLimit);
    }
    return allPairs;
  }, [currentQuestion?.id, currentQuestion?.matchingPairs, activeLeftOrder, matchingSettings.pairLimit]);

  const shuffledRightOptions = useMemo(() => {
    if (activeMatchingPairs.length === 0) return [];
    const rights = activeMatchingPairs.map((p) => p.right);
    return [...rights].reverse();
  }, [activeMatchingPairs]);

  // Elapsed timer for Associação (continues on errors, pauses while Settings panel is open or round is done)
  useEffect(() => {
    if (
      currentQuestion?.gameType !== 'matching' ||
      !currentQuestion.matchingPairs ||
      result ||
      showMatchingSettings
    ) {
      return;
    }
    const intervalId = window.setInterval(() => {
      setMatchElapsedSeconds((prev) => {
        const next = prev + 1;
        matchElapsedRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [currentQuestion?.id, currentQuestion?.gameType, result, showMatchingSettings]);

  const finishRound = async (
    isCorrect: boolean,
    userAnswer: string,
    customFeedback?: string,
  ) => {
    if (!currentQuestion) return;
    setSubmitting(true);
    try {
      await onSubmitAnswer({
        questionId: currentQuestion.id,
        userAnswer,
        isCorrect,
        feedback: customFeedback ?? currentQuestion.explanation,
      });
      setResult({
        isCorrect,
        message: customFeedback ?? currentQuestion.explanation,
        points: isCorrect ? currentQuestion.points : 0,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleMoveTimeline = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= timelineOrder.length) return;
    const copy = [...timelineOrder];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setTimelineOrder(copy);
  };

  const clearMatchingTimer = () => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
  };

  const handleToggleSound = () => {
    const nextEnabled = !matchingSettings.soundEnabled;
    const saved = saveMatchingSettings(
      { ...matchingSettings, soundEnabled: nextEnabled },
      userId,
    );
    setMatchingSettings(saved);
    setDraftMatchingSettings((prev) => ({ ...prev, soundEnabled: nextEnabled }));
    if (nextEnabled) {
      unlockMatchingAudio();
    }
  };

  const handleOpenMatchingSettings = () => {
    unlockMatchingAudio();
    setDraftMatchingSettings({ ...matchingSettings });
    setSettingsSavedHint(null);
    setSoundTestStatus(null);
    setShowMatchingSettings(true);
  };

  const handleCloseMatchingSettings = () => {
    setShowMatchingSettings(false);
    setSettingsSavedHint(null);
    setSoundTestStatus(null);
  };

  const handleTestMatchingSound = (type: MatchingSoundType) => {
    unlockMatchingAudio();
    const res = playMatchingSoundDetailed(
      type,
      draftMatchingSettings.soundEnabled,
      draftMatchingSettings.volume,
      { bypassDuplicateGuard: true },
    );
    const labelMap: Record<MatchingSoundType, string> = {
      error: 'erro',
      correct: 'acerto',
      streak5: 'conquista (5 acertos consecutivos)',
    };
    if (res.ok) {
      setLastSoundEvent(`${type}:${res.status}`);
      setSoundTestStatus({
        kind: 'ok',
        message: `Som de ${labelMap[type]} reproduzido em ${draftMatchingSettings.volume}%${
          res.engine === 'html_audio' ? ' (áudio alternativo)' : ''
        }.`,
      });
    } else if (res.status === 'muted') {
      setSoundTestStatus({
        kind: 'warn',
        message: 'Os efeitos sonoros estão desligados. Ative o interruptor acima para testar.',
      });
    } else if (res.status === 'volume_zero') {
      setSoundTestStatus({
        kind: 'warn',
        message: 'O volume está em 0%. Aumente o controle deslizante para ouvir o efeito.',
      });
    } else {
      setSoundTestStatus({
        kind: 'warn',
        message: 'Não foi possível reproduzir o som neste navegador. Verifique o volume do dispositivo.',
      });
    }
  };

  const handleSaveMatchingSettings = () => {
    const saved = saveMatchingSettings(draftMatchingSettings, userId);
    setMatchingSettings(saved);
    setDraftMatchingSettings(saved);
    if (saved.soundEnabled && saved.volume > 0) {
      unlockMatchingAudio();
    }
    setSettingsSavedHint('Configurações salvas! O progresso da partida foi preservado.');
    onNotify?.('Configurações de som salvas.');
    if (settingsHintTimerRef.current !== null) {
      window.clearTimeout(settingsHintTimerRef.current);
    }
    settingsHintTimerRef.current = window.setTimeout(() => {
      setSettingsSavedHint(null);
    }, 3200);
  };

  const persistMatchSnapshot = (snapshot: {
    questionId: number;
    matchedMap: Record<string, string>;
    errors: number;
    completed: boolean;
    activeLeftOrder: string[];
    serverSynced: boolean;
  }) => {
    saveMatchingProgress(userId, {
      questionId: snapshot.questionId,
      matchedMap: snapshot.matchedMap,
      score: Object.keys(snapshot.matchedMap).length * 10,
      errors: snapshot.errors,
      elapsedSeconds: matchElapsedRef.current,
      completed: snapshot.completed,
      activeLeftOrder: snapshot.activeLeftOrder,
      savedAt: new Date().toISOString(),
      serverSynced: snapshot.serverSynced,
    });
  };

  const submitMatchingPairToServer = async (payload: {
    questionId: number;
    userAnswer: string;
    isCorrect: boolean;
    feedback: string;
    matchedMap: Record<string, string>;
    errors: number;
    completed: boolean;
    activeLeftOrder: string[];
  }) => {
    setMatchingSaveStatus('saving');
    try {
      await onSubmitAnswer({
        questionId: payload.questionId,
        userAnswer: payload.userAnswer,
        isCorrect: payload.isCorrect,
        feedback: payload.feedback,
      });
      setMatchingSaveStatus('saved');
      persistMatchSnapshot({
        questionId: payload.questionId,
        matchedMap: payload.matchedMap,
        errors: payload.errors,
        completed: payload.completed,
        activeLeftOrder: payload.activeLeftOrder,
        serverSynced: true,
      });
    } catch {
      setMatchingSaveStatus('error');
      persistMatchSnapshot({
        questionId: payload.questionId,
        matchedMap: payload.matchedMap,
        errors: payload.errors,
        completed: payload.completed,
        activeLeftOrder: payload.activeLeftOrder,
        serverSynced: false,
      });
    }
  };

  const handleLeftClick = (leftVal: string) => {
    if (!currentQuestion?.matchingPairs || result || showMatchingSettings) return;
    if (matchedMap[leftVal]) return;
    if (soundEnabled) unlockMatchingAudio();
    setSelectedLeft((prev) => (prev === leftVal ? null : leftVal));
    setWrongPairHighlight(null);
  };

  const handleRightClick = (rightVal: string) => {
    if (!currentQuestion?.matchingPairs || result || showMatchingSettings) return;
    // Validate only when two items (left + right) have been selected
    if (!selectedLeft) return;
    // Ignore already matched items
    if (matchedMap[selectedLeft] || Object.values(matchedMap).includes(rightVal)) return;

    const currentLeft = selectedLeft;
    const pairKey = `${currentLeft}|||${rightVal}`;
    const pair = activeMatchingPairs.find((p) => p.left === currentLeft);
    const isCorrectMatch = Boolean(pair && pair.right === rightVal);
    const lockedLeftOrder = activeLeftOrder ?? activeMatchingPairs.map((p) => p.left);
    if (!activeLeftOrder) {
      setActiveLeftOrder(lockedLeftOrder);
    }

    clearMatchingTimer();

    if (isCorrectMatch) {
      // Guard against duplicate scoring and duplicate sounds from rapid repeated clicks
      if (completedPairsRef.current.has(pairKey)) {
        setSelectedLeft(null);
        return;
      }
      completedPairsRef.current.add(pairKey);

      const nextMatched = { ...matchedMap, [currentLeft]: rightVal };
      const nextScore = Object.keys(nextMatched).length * 10;
      const nextStreak = matchStreak + 1;
      const hitFiveStreak =
        nextStreak > 0 &&
        nextStreak % 5 === 0 &&
        lastCelebratedStreakRef.current !== nextStreak;
      const isRoundComplete =
        activeMatchingPairs.length > 0 &&
        Object.keys(nextMatched).length >= activeMatchingPairs.length;

      setMatchedMap(nextMatched);
      setMatchScore(nextScore);
      setMatchStreak(nextStreak);
      setSelectedLeft(null);
      setWrongPairHighlight(null);

      if (hitFiveStreak) {
        lastCelebratedStreakRef.current = nextStreak;
        setStreakCelebration(nextStreak);
        if (streakTimerRef.current !== null) {
          window.clearTimeout(streakTimerRef.current);
        }
        streakTimerRef.current = window.setTimeout(() => {
          setStreakCelebration(null);
        }, 4200);
        const soundRes = playMatchingSoundDetailed(
          'streak5',
          soundEnabled,
          matchingSettings.volume,
        );
        setLastSoundEvent(`streak5:${soundRes.status}`);
        setMatchFeedback({
          kind: 'correct',
          message: 'Associação correta! +10 pontos.',
        });
      } else {
        const soundRes = playMatchingSoundDetailed(
          'correct',
          soundEnabled,
          matchingSettings.volume,
        );
        setLastSoundEvent(`correct:${soundRes.status}`);
        setMatchFeedback({
          kind: 'correct',
          message: 'Associação correta! +10 pontos.',
        });
      }

      saveMatchingStreak(userId, {
        streak: nextStreak,
        lastCelebratedStreak: lastCelebratedStreakRef.current,
      });
      persistMatchSnapshot({
        questionId: currentQuestion.id,
        matchedMap: nextMatched,
        errors: matchErrors,
        completed: isRoundComplete,
        activeLeftOrder: lockedLeftOrder,
        serverSynced: false,
      });

      void submitMatchingPairToServer({
        questionId: currentQuestion.id,
        userAnswer: pairKey,
        isCorrect: true,
        feedback: 'Associação correta! +10 pontos.',
        matchedMap: nextMatched,
        errors: matchErrors,
        completed: isRoundComplete,
        activeLeftOrder: lockedLeftOrder,
      });

      if (isRoundComplete) {
        setResult({
          isCorrect: true,
          message:
            currentQuestion.explanation ||
            'Você concluiu todas as associações desta rodada.',
          points: nextScore,
        });
      } else {
        feedbackTimerRef.current = window.setTimeout(() => {
          setMatchFeedback((prev) => (prev?.kind === 'correct' ? null : prev));
        }, 1600);
      }
    } else {
      // Incorrect association: 0 points, reset streak, play short error sound, keep board open and timer running
      const nextErrors = matchErrors + 1;
      setSelectedLeft(null);
      setMatchErrors(nextErrors);
      setMatchStreak(0);
      lastCelebratedStreakRef.current = 0;
      setStreakCelebration(null);
      if (streakTimerRef.current !== null) {
        window.clearTimeout(streakTimerRef.current);
        streakTimerRef.current = null;
      }
      const errSoundRes = playMatchingSoundDetailed(
        'error',
        soundEnabled,
        matchingSettings.volume,
      );
      setLastSoundEvent(`error:${errSoundRes.status}`);

      saveMatchingStreak(userId, { streak: 0, lastCelebratedStreak: 0 });
      persistMatchSnapshot({
        questionId: currentQuestion.id,
        matchedMap,
        errors: nextErrors,
        completed: false,
        activeLeftOrder: lockedLeftOrder,
        serverSynced: false,
      });

      setWrongPairHighlight({ left: currentLeft, right: rightVal });
      setMatchFeedback({
        kind: 'error',
        message: 'Associação incorreta (0 pontos). Tente novamente.',
      });

      void submitMatchingPairToServer({
        questionId: currentQuestion.id,
        userAnswer: pairKey,
        isCorrect: false,
        feedback: 'Associação incorreta (0 pontos). Tente novamente.',
        matchedMap,
        errors: nextErrors,
        completed: false,
        activeLeftOrder: lockedLeftOrder,
      });

      feedbackTimerRef.current = window.setTimeout(() => {
        setWrongPairHighlight(null);
        setMatchFeedback((prev) => (prev?.kind === 'error' ? null : prev));
      }, 1500);
    }
  };

  const handleNext = () => {
    if (filtered.length === 0) return;
    setActiveIndex((i) => (i + 1) % filtered.length);
  };

  const handleRetryCurrent = () => {
    setSelectedOption('');
    setEssayText('');
    setShowModelAnswer(false);
    setSelectedLeft(null);
    setWrongPairHighlight(null);
    setMatchFeedback(null);
    clearMatchingTimer();
    setResult(null);

    if (currentQuestion?.gameType === 'timeline' && currentQuestion.timelineEvents) {
      const copy = [...currentQuestion.timelineEvents];
      if (copy.length > 1) {
        const first = copy.shift()!;
        copy.push(first);
      }
      setTimelineOrder(copy);
    }
  };

  const handleReplayMatching = () => {
    clearMatchingTimer();
    if (currentQuestion) {
      clearMatchingProgress(userId, currentQuestion.id);
    }
    setSelectedLeft(null);
    setMatchedMap({});
    setMatchScore(0);
    setMatchErrors(0);
    setMatchElapsedSeconds(0);
    matchElapsedRef.current = 0;
    setActiveLeftOrder(null);
    setMatchingSaveStatus('idle');
    setMatchFeedback(null);
    setWrongPairHighlight(null);
    completedPairsRef.current = new Set();
    setResult(null);
  };

  const handleReviewTomorrow = async () => {
    if (!currentQuestion || !onScheduleReviewTomorrow) return;
    setSchedulingReview(true);
    try {
      await onScheduleReviewTomorrow(currentQuestion.id);
      clearMatchingTimer();
      setMatchFeedback(null);
      setWrongPairHighlight(null);
      if (filtered.length > 1) {
        handleNext();
      } else {
        setResult(null);
      }
    } finally {
      setSchedulingReview(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
            Arena de Jogos
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            6 modalidades para fixação ativa, ganho de XP e agendamento automático de revisão.
          </p>
        </div>

        <div className="inline-flex items-center gap-3 rounded-xl bg-[#0d162b] border border-[#f5c451]/35 px-4 py-2 shrink-0 self-start md:self-auto">
          <Trophy className="h-4 w-4 text-[#f5c451]" />
          <span className="font-mono text-sm font-semibold text-[#f5c451] tabular-nums">
            Nível {level} · {xp} XP
          </span>
        </div>
      </div>

      {/* Achievement Question Rotation Banner */}
      {rotationNotice && (rotationNotice.active || rotationNotice.achievementTitle) && (
        <div
          role="status"
          className="rounded-2xl border border-[#f5c451]/45 bg-gradient-to-r from-[#281652]/95 via-[#181943]/95 to-[#2b2011]/90 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <Sparkles
              className={`h-5 w-5 text-[#f5c451] shrink-0 ${
                rotationNotice.active ? 'animate-pulse' : ''
              }`}
            />
            <div className="min-w-0">
              {rotationNotice.active ? (
                <p className="text-sm font-semibold text-[#fae28c]">
                  Nova conquista{rotationNotice.achievementTitle ? `: ${rotationNotice.achievementTitle}` : ''}! Renovando as perguntas com base no seu material...
                </p>
              ) : rotationNotice.reason === 'no_materials' ? (
                <p className="text-sm text-amber-100">
                  Conquista <strong>{rotationNotice.achievementTitle}</strong> desbloqueada! Envie um material na Biblioteca para que as perguntas mudem automaticamente a cada conquista.
                </p>
              ) : (
                <p className="text-sm font-semibold text-[#fae28c]">
                  Conquista <strong>{rotationNotice.achievementTitle}</strong>: {rotationNotice.refreshedCount ?? 0} novas perguntas geradas com base no seu material!
                </p>
              )}
            </div>
          </div>
          {!rotationNotice.active && (
            <div className="flex items-center gap-2 shrink-0">
              {rotationNotice.reason === 'no_materials' ? (
                <button
                  type="button"
                  onClick={() => {
                    onDismissRotationNotice?.();
                    onOpenLibrary();
                  }}
                  className="min-h-[34px] rounded-lg mm-btn-gold px-3.5 text-xs font-bold whitespace-nowrap"
                >
                  Enviar material
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFilterType('all');
                    setActiveIndex(0);
                    setResult(null);
                    onDismissRotationNotice?.();
                  }}
                  className="min-h-[34px] rounded-lg mm-btn-gold px-3.5 text-xs font-bold whitespace-nowrap"
                >
                  Jogar novas perguntas
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismissRotationNotice?.()}
                className="min-h-[34px] rounded-lg border border-slate-700 px-3 text-xs text-slate-300 hover:text-white"
              >
                Fechar
              </button>
            </div>
          )}
        </div>
      )}

      {/* Classic vs 7 Independent Arena Modules Switcher */}
      <div className="inline-flex p-1 rounded-2xl bg-[#0c102e] border border-violet-400/25">
        <button
          type="button"
          onClick={() => setArenaTab('classic')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
            arenaTab === 'classic'
              ? 'mm-nav-active text-[#fae28c]'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Jogos Clássicos (6)
        </button>
        <button
          type="button"
          onClick={() => setArenaTab('modules')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
            arenaTab === 'modules'
              ? 'mm-nav-active text-[#fae28c]'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Novos Jogos (7)
        </button>
      </div>

      {arenaTab === 'modules' ? (
        <ArenaHubView
          isAdmin={isAdmin}
          initialGameType={initialArenaGame}
          onXpUpdated={onXpUpdated ?? (async () => {})}
          onOpenRanking={onOpenRanking}
          onOpenAdmin={onOpenAdmin}
          onNotify={onNotify}
        />
      ) : (
        <>
      {/* Mode Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {GAME_TYPES.map((g) => {
          const active = filterType === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setFilterType(g.id)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                active
                  ? 'bg-[#211b44] border-[#a78bfa]/55 text-[#c4b5fd]'
                  : 'bg-[#0b1326] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {g.label}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="mm-surface rounded-2xl p-12 text-center space-y-4">
          <Gamepad2 className="h-9 w-9 text-slate-600 mx-auto" />
          <h2 className="font-display text-lg font-semibold text-white">
            Nenhuma atividade disponível neste modo
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Gere jogos automaticamente a partir de um material enviado na Biblioteca ou carregue os exemplos fictícios identificados.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenLibrary}
              className="min-h-[40px] rounded-xl bg-[#22d3ee] px-5 text-sm font-semibold text-[#05101e] hover:bg-[#38bdf8]"
            >
              Ir para Biblioteca
            </button>
            <button
              type="button"
              onClick={() => void onSeedStarter()}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#a78bfa]/45 bg-[#a78bfa]/15 px-5 text-sm font-medium text-[#c4b5fd] hover:bg-[#a78bfa]/25"
            >
              <Sparkles className="h-4 w-4" />
              <span>Carregar exemplos</span>
            </button>
            {filterType === 'matching' && (
              <button
                type="button"
                onClick={handleOpenMatchingSettings}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#f5c451]/60 bg-[#f5c451]/15 px-5 text-sm font-bold text-[#fae28c] hover:bg-[#f5c451]/25"
              >
                <Settings className="h-4 w-4" />
                <span>CONFIGURAÇÕES DE SOM</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        currentQuestion && currentQuestion.gameType === 'matching' && currentQuestion.matchingPairs ? (
          (() => {
            const totalPairs = activeMatchingPairs.length;
            const matchedCount = activeMatchingPairs.filter((p) =>
              Boolean(matchedMap[p.left]),
            ).length;
            const progressPct =
              totalPairs > 0 ? Math.round((matchedCount / totalPairs) * 100) : 0;
            const difficulty =
              DIFFICULTY_META[currentQuestion.difficulty] ?? DIFFICULTY_META.medium;
            const timerLimit = matchingSettings.timerSeconds;
            const remainingSeconds =
              timerLimit > 0 ? Math.max(0, timerLimit - matchElapsedSeconds) : 0;
            const isTimeExpired = timerLimit > 0 && remainingSeconds === 0 && !result;
            const cardTransitionClass = animationsEnabled
              ? 'transition-all duration-200 active:scale-[0.98]'
              : 'transition-none';

            return (
              <section
                aria-label="Associação Master"
                data-last-sound={lastSoundEvent}
                data-sound-enabled={String(soundEnabled)}
                data-sound-volume={String(matchingSettings.volume)}
                className="relative overflow-hidden rounded-3xl border border-[#38bdf8]/25 bg-gradient-to-br from-[#060b24] via-[#10113a] to-[#081736] p-4 sm:p-6 lg:p-8 max-w-4xl shadow-[0_18px_56px_rgba(3,7,25,0.72)] space-y-5"
              >
                {/* Decorative ambient glows */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#7c3aed]/25 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-[#38bdf8]/18 blur-3xl"
                />

                {/* CABEÇALHO */}
                <header className="relative space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-2xl bg-gradient-to-br from-[#7c3aed] via-[#4f46e5] to-[#0ea5e9] border border-white/20 flex items-center justify-center shadow-[0_8px_24px_rgba(124,58,237,0.4)] shrink-0">
                        <Link2 className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
                            Associação Master
                          </h2>
                          <span
                            className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${difficulty.className}`}
                          >
                            {difficulty.label}
                          </span>
                          {currentQuestion.isExample && (
                            <span className="inline-flex items-center rounded-lg border border-slate-600/70 bg-slate-800/60 px-2 py-0.5 text-[11px] text-slate-300">
                              Exemplo
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] sm:text-xs text-sky-200/75 mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>
                            Rodada {safeIndex + 1} de {filtered.length}
                          </span>
                          {matchingSaveStatus === 'saving' && (
                            <span className="text-sky-300">· Salvando progresso...</span>
                          )}
                          {matchingSaveStatus === 'saved' && (
                            <span className="text-emerald-300/90">· Progresso salvo</span>
                          )}
                          {matchingSaveStatus === 'error' && (
                            <span className="text-amber-300">
                              · Salvo localmente (sem conexão)
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleToggleSound}
                        aria-label={
                          soundEnabled
                            ? 'Desativar efeitos sonoros'
                            : 'Ativar efeitos sonoros'
                        }
                        aria-pressed={soundEnabled}
                        className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-xl border px-3 text-xs font-bold shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                          animationsEnabled ? 'transition-all' : ''
                        } ${
                          soundEnabled && matchingSettings.volume > 0
                            ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-100 hover:bg-emerald-900/60'
                            : 'border-slate-600 bg-[#0b1330]/95 text-slate-300 hover:text-white hover:border-slate-400'
                        }`}
                      >
                        {!soundEnabled || matchingSettings.volume <= 0 ? (
                          <VolumeX className="h-4 w-4 shrink-0" />
                        ) : matchingSettings.volume < 50 ? (
                          <Volume1 className="h-4 w-4 shrink-0" />
                        ) : (
                          <Volume2 className="h-4 w-4 shrink-0" />
                        )}
                        <span>
                          {soundEnabled && matchingSettings.volume > 0
                            ? `${matchingSettings.volume}%`
                            : 'Mudo'}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid="matching-sound-settings-btn"
                        onClick={handleOpenMatchingSettings}
                        aria-label="Configurações de som"
                        aria-expanded={showMatchingSettings}
                        className={`inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl border px-3.5 text-xs font-extrabold tracking-wide shrink-0 shadow-[0_6px_18px_rgba(245,196,81,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5c451] ${
                          animationsEnabled ? 'transition-all' : ''
                        } ${
                          showMatchingSettings
                            ? 'border-[#fae28c] bg-gradient-to-r from-[#f5c451] to-[#d99f26] text-[#1c1203]'
                            : 'border-[#f5c451]/65 bg-gradient-to-r from-[#3a2075] to-[#1a2963] text-[#fae28c] hover:border-[#fae28c] hover:from-[#4b2b96] hover:to-[#223580]'
                        }`}
                      >
                        <Settings className="h-4 w-4 shrink-0" />
                        <span>CONFIGURAÇÕES DE SOM</span>
                      </button>
                    </div>
                  </div>

                  {/* Stats row: Pontuação, Progresso, Sequência (+ Cronômetro opcional) */}
                  <div
                    className={`grid gap-2 sm:gap-3 ${
                      timerLimit > 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                    }`}
                  >
                    <div className="rounded-2xl border border-[#f5c451]/35 bg-[#12163b]/85 px-3 py-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.28)]">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-[#fae28c]/80">
                        Pontuação
                      </p>
                      <p className="font-mono text-base sm:text-xl font-extrabold text-[#f5c451] tabular-nums leading-tight mt-0.5">
                        {matchScore}
                        <span className="text-[11px] font-semibold text-amber-200/80 ml-1">
                          pts
                        </span>
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#38bdf8]/35 bg-[#0e193d]/85 px-3 py-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.28)]">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-sky-200/80">
                        Progresso
                      </p>
                      <p className="font-mono text-base sm:text-xl font-extrabold text-[#38bdf8] tabular-nums leading-tight mt-0.5">
                        {matchedCount}/{totalPairs}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#a855f7]/35 bg-[#1a1340]/85 px-3 py-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.28)]">
                      <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-violet-200/80">
                        Sequência
                      </p>
                      <p className="inline-flex items-center gap-1 font-mono text-base sm:text-xl font-extrabold text-violet-100 tabular-nums leading-tight mt-0.5">
                        <Flame className="h-4 w-4 text-[#f5c451] shrink-0" />
                        <span>{matchStreak}</span>
                      </p>
                    </div>

                    {timerLimit > 0 && (
                      <div
                        className={`rounded-2xl border px-3 py-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.28)] ${
                          isTimeExpired
                            ? 'border-orange-400/60 bg-orange-950/60'
                            : remainingSeconds <= 15 && !result
                              ? 'border-amber-400/60 bg-amber-950/45'
                              : 'border-emerald-400/35 bg-[#0c1d33]/85'
                        }`}
                      >
                        <p className="text-[10px] sm:text-[11px] font-medium uppercase tracking-wider text-sky-200/80">
                          {showMatchingSettings ? 'Pausado' : 'Tempo'}
                        </p>
                        <p
                          className={`inline-flex items-center gap-1 font-mono text-base sm:text-xl font-extrabold tabular-nums leading-tight mt-0.5 ${
                            isTimeExpired
                              ? 'text-orange-300'
                              : remainingSeconds <= 15 && !result
                                ? 'text-amber-300'
                                : 'text-emerald-200'
                          }`}
                        >
                          <Clock className="h-4 w-4 shrink-0" />
                          <span>{formatMatchingDuration(remainingSeconds)}</span>
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="h-2.5 w-full rounded-full bg-[#090e26] border border-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r from-[#38bdf8] via-[#a855f7] to-[#f5c451] shadow-[0_0_14px_rgba(56,189,248,0.5)] ${
                          animationsEnabled ? 'transition-all duration-500 ease-out' : ''
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300/80 tabular-nums">
                      <span>
                        {progressPct}% concluído · {formatMatchingDuration(matchElapsedSeconds)} decorridos
                      </span>
                      {matchErrors > 0 && (
                        <span className="text-orange-300 font-medium">
                          Erros: {matchErrors} (0 pts)
                        </span>
                      )}
                    </div>
                  </div>
                </header>

                {/* PAINEL FLUTUANTE DE CONFIGURAÇÕES DE SOM — agora renderizado no nível principal de GamesView */}

                {/* AVISO DE TEMPO ESGOTADO (não bloqueia nem apaga progresso) */}
                {isTimeExpired && !showMatchingSettings && (
                  <div
                    role="status"
                    className="relative rounded-2xl border border-orange-400/55 bg-orange-950/65 px-4 py-3 text-xs sm:text-sm text-orange-100 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-orange-300 shrink-0" />
                      <span>
                        Tempo configurado encerrado! Seu progresso foi mantido — você pode concluir os pares restantes ou reiniciar.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleReplayMatching}
                      className="min-h-[32px] rounded-xl border border-orange-300/45 bg-orange-900/50 px-3 text-xs font-semibold text-orange-50 hover:bg-orange-800/60"
                    >
                      Reiniciar rodada
                    </button>
                  </div>
                )}

                {/* INSTRUÇÕES */}
                <div className="relative rounded-2xl border border-[#38bdf8]/25 bg-[#0a1333]/85 px-4 py-3 space-y-1">
                  <p className="text-xs sm:text-sm font-semibold text-[#fae28c]">
                    Encontre os pares relacionados. Cada associação correta vale 10 pontos.
                  </p>
                  {currentQuestion.prompt && (
                    <p className="text-xs sm:text-[13px] text-sky-100/85 leading-relaxed">
                      {currentQuestion.prompt}
                    </p>
                  )}
                </div>

                {/* 5-in-a-row Streak Celebration Banner */}
                {streakCelebration !== null && (
                  <div
                    role="alert"
                    className={`relative overflow-hidden rounded-2xl border border-[#f5c451]/80 bg-gradient-to-r from-[#3b1b80] via-[#261657] to-[#4f350d] p-4 shadow-[0_0_32px_rgba(245,196,81,0.38)] flex items-center justify-between gap-3 ${
                      animationsEnabled ? 'animate-pulse' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-11 w-11 rounded-2xl bg-gradient-to-b from-[#fae28c] to-[#d99f26] text-[#241504] flex items-center justify-center shrink-0 shadow-lg ${
                          animationsEnabled ? 'animate-bounce' : ''
                        }`}
                      >
                        <Trophy className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-sm sm:text-base font-extrabold tracking-wide text-[#fae28c]">
                          INCRÍVEL! 5 ACERTOS CONSECUTIVOS!
                        </p>
                        <p className="text-xs text-violet-100 mt-0.5 tabular-nums">
                          Sequência atual: {streakCelebration} associações corretas seguidas (pontuação normal: +10 pts por par).
                        </p>
                      </div>
                    </div>
                    <Sparkles className="h-5 w-5 text-[#fae28c] shrink-0 hidden sm:block" />
                  </div>
                )}

                {/* FEEDBACK INLINE */}
                {matchFeedback && !result && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`relative rounded-2xl border px-4 py-3 text-xs sm:text-sm font-semibold flex flex-wrap items-center justify-between gap-2.5 shadow-lg ${
                      animationsEnabled ? 'transition-all duration-300' : ''
                    } ${
                      matchFeedback.kind === 'correct'
                        ? 'bg-emerald-950/70 border-emerald-400/55 text-emerald-100 shadow-emerald-900/30'
                        : 'bg-gradient-to-r from-orange-950/80 to-rose-950/80 border-orange-400/60 text-orange-100 shadow-orange-900/30'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {matchFeedback.kind === 'correct' ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="h-5 w-5 text-orange-400 shrink-0" />
                      )}
                      <span>{matchFeedback.message}</span>
                    </div>
                    {matchFeedback.kind === 'error' && onScheduleReviewTomorrow && (
                      <button
                        type="button"
                        disabled={schedulingReview}
                        onClick={() => void handleReviewTomorrow()}
                        className="inline-flex items-center gap-1.5 min-h-[34px] rounded-xl border border-orange-300/45 bg-orange-900/45 px-3 text-xs font-semibold text-orange-50 hover:bg-orange-800/60 disabled:opacity-50 transition-colors"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>{schedulingReview ? 'Agendando...' : 'Revisar amanhã'}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* RESULTADO DA PARTIDA */}
                {result ? (
                  <div className="relative overflow-hidden rounded-3xl border border-[#f5c451]/45 bg-gradient-to-br from-[#141747] via-[#1c1347] to-[#0a1d3d] p-5 sm:p-7 space-y-5 shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#fae28c] via-[#f5c451] to-[#c98e1e] text-[#221403] flex items-center justify-center shadow-[0_0_28px_rgba(245,196,81,0.4)] shrink-0">
                        <Trophy className="h-7 w-7" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                          Rodada concluída!
                        </h3>
                        <p className="text-xs sm:text-sm text-sky-100/85 leading-relaxed">
                          {result.message}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                      <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/35 p-3.5">
                        <p className="text-[11px] font-medium text-emerald-200/85">
                          Associações corretas
                        </p>
                        <p className="font-mono text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
                          {matchedCount}/{totalPairs}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#f5c451]/40 bg-[#f5c451]/10 p-3.5">
                        <p className="text-[11px] font-medium text-[#fae28c]/90">
                          Pontuação final
                        </p>
                        <p className="font-mono text-2xl font-extrabold text-[#f5c451] tabular-nums mt-1">
                          {matchScore}
                          <span className="text-xs font-semibold ml-1">pts</span>
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#38bdf8]/35 bg-[#0e193d]/60 p-3.5">
                        <p className="text-[11px] font-medium text-sky-200/85">
                          Tempo utilizado
                        </p>
                        <p className="font-mono text-2xl font-extrabold text-[#38bdf8] tabular-nums mt-1">
                          {formatMatchingDuration(matchElapsedSeconds)}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-orange-400/35 bg-orange-950/35 p-3.5">
                        <p className="text-[11px] font-medium text-orange-200/85">
                          Tentativas incorretas
                        </p>
                        <p className="font-mono text-2xl font-extrabold text-orange-300 tabular-nums mt-1">
                          {matchErrors}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-1">
                      <button
                        type="button"
                        onClick={handleReplayMatching}
                        className={`min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-2xl mm-btn-gold px-5 text-sm font-extrabold shadow-[0_8px_24px_rgba(245,196,81,0.28)] ${
                          animationsEnabled ? 'active:scale-[0.98] transition-transform' : ''
                        }`}
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Jogar novamente</span>
                      </button>
                      {filtered.length > 1 && (
                        <button
                          type="button"
                          onClick={handleNext}
                          className={`min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-[#38bdf8]/45 bg-[#0f1f4a] px-5 text-sm font-semibold text-sky-100 hover:bg-[#162d66] ${
                            animationsEnabled ? 'active:scale-[0.98] transition-all' : ''
                          }`}
                        >
                          <span>Próximo desafio</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  /* CARTAS — DUAS COLUNAS NO CELULAR */
                  <div className="relative grid grid-cols-2 gap-2.5 sm:gap-4 items-start">
                    <div className="space-y-2.5 sm:space-y-3 min-w-0">
                      <div className="flex items-center gap-2 px-1">
                        <span className="h-2 w-2 rounded-full bg-[#38bdf8] shadow-[0_0_8px_#38bdf8]" />
                        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-sky-200">
                          Conceitos
                        </p>
                      </div>
                      {activeMatchingPairs.map((pair) => {
                        const isMatched = Boolean(matchedMap[pair.left]);
                        const isSelected = selectedLeft === pair.left;
                        const isWrong = wrongPairHighlight?.left === pair.left;
                        return (
                          <button
                            key={pair.left}
                            type="button"
                            disabled={isMatched || Boolean(result)}
                            aria-pressed={isSelected}
                            onClick={() => handleLeftClick(pair.left)}
                            className={`group w-full min-h-[84px] sm:min-h-[96px] text-left rounded-2xl p-3 sm:p-4 border text-[13px] sm:text-sm font-medium leading-snug break-words flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${cardTransitionClass} ${
                              isMatched
                                ? 'bg-gradient-to-br from-emerald-950/90 to-emerald-900/55 border-emerald-400/65 text-emerald-100 shadow-[0_6px_18px_rgba(16,185,129,0.2)] cursor-default'
                                : isWrong
                                  ? 'bg-gradient-to-br from-orange-950/90 to-rose-950/85 border-orange-400/85 ring-2 ring-rose-500/45 text-orange-50 shadow-[0_0_22px_rgba(249,115,22,0.3)]'
                                  : isSelected
                                    ? `bg-gradient-to-br from-[#43208a] via-[#311f76] to-[#1e2d6e] border-[#38bdf8] ring-2 ring-[#f5c451]/75 text-white shadow-[0_0_26px_rgba(56,189,248,0.32)] ${
                                        animationsEnabled ? 'scale-[1.02]' : ''
                                      }`
                                    : 'bg-gradient-to-br from-[#0e193d] to-[#0a1330] border-[#38bdf8]/22 text-slate-100 shadow-[0_6px_18px_rgba(3,7,25,0.5)] hover:border-[#a855f7]/60 hover:bg-[#16214f]'
                            }`}
                          >
                            <span className="leading-snug">{pair.left}</span>
                            {isMatched ? (
                              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span>Correta</span>
                              </span>
                            ) : isWrong ? (
                              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-orange-300">
                                <XCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>Tente novamente</span>
                              </span>
                            ) : isSelected ? (
                              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#fae28c]">
                                <Sparkles className="h-3 w-3 shrink-0" />
                                <span>Selecionada</span>
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>

                    <div className="space-y-2.5 sm:space-y-3 min-w-0">
                      <div className="flex items-center gap-2 px-1">
                        <span className="h-2 w-2 rounded-full bg-[#a855f7] shadow-[0_0_8px_#a855f7]" />
                        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-violet-200">
                          Definições
                        </p>
                      </div>
                      {shuffledRightOptions.map((rightVal) => {
                        const isUsed = Object.values(matchedMap).includes(rightVal);
                        const isWrong = wrongPairHighlight?.right === rightVal;
                        return (
                          <button
                            key={rightVal}
                            type="button"
                            disabled={isUsed || !selectedLeft || Boolean(result)}
                            onClick={() => handleRightClick(rightVal)}
                            className={`group w-full min-h-[84px] sm:min-h-[96px] text-left rounded-2xl p-3 sm:p-4 border text-[13px] sm:text-sm font-medium leading-snug break-words flex flex-col justify-between gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a855f7] ${cardTransitionClass} ${
                              isUsed
                                ? 'bg-gradient-to-br from-emerald-950/90 to-emerald-900/55 border-emerald-400/65 text-emerald-100 shadow-[0_6px_18px_rgba(16,185,129,0.2)] cursor-default'
                                : isWrong
                                  ? 'bg-gradient-to-br from-orange-950/90 to-rose-950/85 border-orange-400/85 ring-2 ring-rose-500/45 text-orange-50 shadow-[0_0_22px_rgba(249,115,22,0.3)]'
                                  : selectedLeft
                                    ? 'bg-gradient-to-br from-[#171d4d] to-[#11153d] border-[#a855f7]/60 text-white shadow-[0_6px_22px_rgba(124,58,237,0.2)] hover:border-[#f5c451]/75 hover:from-[#222266] hover:to-[#191b4e]'
                                    : 'bg-gradient-to-br from-[#0b132e] to-[#080e24] border-slate-700/60 text-slate-300/85 shadow-[0_4px_14px_rgba(3,7,25,0.4)] cursor-not-allowed'
                            }`}
                          >
                            <span className="leading-snug">{rightVal}</span>
                            {isUsed ? (
                              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span>Correta</span>
                              </span>
                            ) : isWrong ? (
                              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-orange-300">
                                <XCircle className="h-3.5 w-3.5 shrink-0" />
                                <span>Tente novamente</span>
                              </span>
                            ) : selectedLeft ? (
                              <span className="text-[10px] sm:text-[11px] font-medium text-sky-300/90">
                                Toque para associar
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })()
        ) : (
        currentQuestion && (
          <section className="mm-surface rounded-2xl p-6 lg:p-8 max-w-3xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-[#a78bfa]">
                  {GAME_LABELS[currentQuestion.gameType]}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-[#f5c451] font-mono tabular-nums">
                  {`+${currentQuestion.points} XP`}
                </span>
                {currentQuestion.isExample && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400">Exemplo</span>
                  </>
                )}
              </div>

              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {safeIndex + 1}/{filtered.length}
              </span>
            </div>

            <h2 className="font-display text-xl lg:text-2xl font-bold text-white leading-snug">
              {currentQuestion.prompt}
            </h2>

            {/* QUIZ & AUTHOR */}
            {(currentQuestion.gameType === 'quiz' ||
              currentQuestion.gameType === 'author') && (
              <div className="space-y-3">
                {currentQuestion.options.map((opt) => {
                  const chosen = selectedOption === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(result) || submitting}
                      onClick={() => setSelectedOption(opt)}
                      className={`w-full text-left rounded-xl p-4 border text-sm transition-colors ${
                        chosen
                          ? 'bg-[#1a2248] border-[#f5c451]/70 text-white'
                          : 'bg-[#080f1f] border-slate-800 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}

                {!result && (
                  <button
                    type="button"
                    disabled={!selectedOption || submitting}
                    onClick={() =>
                      void finishRound(
                        selectedOption === currentQuestion.correctAnswer,
                        selectedOption,
                      )
                    }
                    className="min-h-[42px] rounded-xl bg-[#f5c451] text-[#090e1c] font-display text-sm font-semibold px-6 hover:bg-amber-300 disabled:opacity-50"
                  >
                    {submitting ? 'Verificando...' : 'Confirmar resposta'}
                  </button>
                )}
              </div>
            )}

            {/* TIMELINE */}
            {currentQuestion.gameType === 'timeline' && timelineOrder.length > 0 && (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  {timelineOrder.map((ev, idx) => (
                    <div
                      key={ev.year}
                      className="flex items-center justify-between gap-3 rounded-xl bg-[#080f1f] border border-slate-800 p-4"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-xs text-[#f5c451] mr-2">
                          {idx + 1}º
                        </span>
                        <span className="text-sm text-slate-100">{ev.label}</span>
                      </div>
                      {!result && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Mover para cima"
                            disabled={idx === 0}
                            onClick={() => handleMoveTimeline(idx, -1)}
                            className="h-8 w-8 rounded-lg border border-slate-700 inline-flex items-center justify-center text-slate-300 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Mover para baixo"
                            disabled={idx === timelineOrder.length - 1}
                            onClick={() => handleMoveTimeline(idx, 1)}
                            className="h-8 w-8 rounded-lg border border-slate-700 inline-flex items-center justify-center text-slate-300 disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {!result && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      const attempt = timelineOrder.map((e) => e.year).join('|');
                      void finishRound(attempt === currentQuestion.correctAnswer, attempt);
                    }}
                    className="min-h-[42px] rounded-xl bg-[#f5c451] text-[#090e1c] font-display text-sm font-semibold px-6 hover:bg-amber-300"
                  >
                    Verificar ordem cronológica
                  </button>
                )}
              </div>
            )}

            {/* ESSAY & CHALLENGE */}
            {(currentQuestion.gameType === 'essay' ||
              currentQuestion.gameType === 'challenge') && (
              <div className="space-y-4">
                <textarea
                  value={essayText}
                  onChange={(e) => setEssayText(e.target.value)}
                  rows={5}
                  disabled={Boolean(result)}
                  placeholder="Redija sua resposta com clareza antes de comparar com o gabarito esperado..."
                  className="w-full rounded-xl bg-[#080f1f] border border-slate-800 p-4 text-sm text-white placeholder:text-slate-500 focus:border-[#a78bfa] focus:outline-none"
                />

                {!showModelAnswer && !result && (
                  <button
                    type="button"
                    disabled={!essayText.trim()}
                    onClick={() => setShowModelAnswer(true)}
                    className="min-h-[42px] rounded-xl bg-[#a78bfa] text-[#0b1020] font-display text-sm font-semibold px-6 hover:bg-violet-300 disabled:opacity-50"
                  >
                    Comparar com resposta esperada
                  </button>
                )}

                {showModelAnswer && !result && (
                  <div className="rounded-xl bg-[#0b1227] border border-[#f5c451]/40 p-4 space-y-4">
                    <div>
                      <p className="text-xs font-medium text-[#f5c451] mb-1">
                        Resposta-modelo
                      </p>
                      <p className="text-sm text-slate-200 leading-relaxed">
                        {currentQuestion.correctAnswer}
                      </p>
                    </div>
                    <p className="text-xs text-slate-400">
                      Sua resposta contemplou os pontos essenciais?
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => void finishRound(true, essayText)}
                        className="min-h-[38px] rounded-lg bg-[#f5c451] text-[#090e1c] px-4 text-xs font-semibold"
                      >
                        Sim, acertei (+{currentQuestion.points} XP)
                      </button>
                      <button
                        type="button"
                        onClick={() => void finishRound(false, essayText)}
                        className="min-h-[38px] rounded-lg border border-slate-700 text-slate-200 px-4 text-xs font-medium hover:bg-slate-800"
                      >
                        Preciso revisar (0 XP)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Result Banner */}
            {result && (
              <div
                className={`rounded-xl border p-4 space-y-3 ${
                  result.isCorrect
                    ? 'bg-emerald-950/35 border-emerald-500/40'
                    : 'bg-rose-950/35 border-rose-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {result.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-400" />
                    )}
                    <span className="text-sm font-semibold text-white">
                      {result.isCorrect ? 'Excelente resposta!' : 'Vale revisar este conceito'}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#f5c451] tabular-nums">
                    +{result.points} XP
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{result.message}</p>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {!result.isCorrect && (
                    <>
                      <button
                        type="button"
                        onClick={handleRetryCurrent}
                        className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg mm-btn-gold px-4 text-xs font-bold"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Tentar novamente</span>
                      </button>
                      {onScheduleReviewTomorrow && (
                        <button
                          type="button"
                          disabled={schedulingReview}
                          onClick={() => void handleReviewTomorrow()}
                          className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-violet-400/45 bg-[#211b44] px-4 text-xs font-semibold text-violet-100 hover:bg-[#2d245e] disabled:opacity-50"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          <span>{schedulingReview ? 'Agendando...' : 'Revisar amanhã'}</span>
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleNext}
                    className={`min-h-[38px] rounded-lg px-4 text-xs font-semibold ${
                      result.isCorrect
                        ? 'bg-white text-[#070d1c] hover:bg-slate-200'
                        : 'border border-slate-700 text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    Próximo desafio
                  </button>
                </div>
              </div>
            )}
          </section>
        )
        )
      )}
        </>
      )}

      {/* PAINEL FLUTUANTE DE CONFIGURAÇÕES DE SOM (ASSOCIAÇÃO) */}
      {showMatchingSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#030616]/82 backdrop-blur-sm"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseMatchingSettings();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Configurações de Som"
            data-testid="matching-sound-settings-modal"
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#f5c451]/45 bg-gradient-to-br from-[#121340] via-[#0e1538] to-[#0a1936] p-4 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.8)] space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#f5c451]/25 to-[#7c3aed]/35 border border-[#f5c451]/50 flex items-center justify-center text-[#fae28c] shrink-0">
                  {draftMatchingSettings.soundEnabled && draftMatchingSettings.volume > 0 ? (
                    <Volume2 className="h-5 w-5" />
                  ) : (
                    <VolumeX className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-white">
                    Configurações de Som
                  </h3>
                  <p className="text-[11px] sm:text-xs text-sky-200/75">
                    Ajuste o áudio da Associação. O progresso da partida atual é preservado.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseMatchingSettings}
                aria-label="Fechar painel de configurações"
                className="h-9 w-9 rounded-xl border border-slate-700/90 bg-[#0b1330] text-slate-300 hover:text-white hover:border-slate-500 flex items-center justify-center shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* SEÇÃO PRINCIPAL: ÁUDIO */}
            <div className="rounded-2xl border border-[#38bdf8]/30 bg-[#090f2b]/90 p-4 space-y-4">
              {/* Interruptor: Ligados / Desligados */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-white">Efeitos sonoros</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Status atual:{' '}
                    <span
                      className={
                        draftMatchingSettings.soundEnabled
                          ? 'font-bold text-emerald-300'
                          : 'font-bold text-orange-300'
                      }
                    >
                      {draftMatchingSettings.soundEnabled ? 'Ligados' : 'Desligados'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="matching-sound-toggle"
                  aria-label="Ativar ou desativar efeitos sonoros"
                  aria-checked={draftMatchingSettings.soundEnabled}
                  onClick={() => {
                    setSoundTestStatus(null);
                    setDraftMatchingSettings((prev) => ({
                      ...prev,
                      soundEnabled: !prev.soundEnabled,
                    }));
                  }}
                  className={`relative h-8 w-14 rounded-full border shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5c451] ${
                    animationsEnabled ? 'transition-colors' : ''
                  } ${
                    draftMatchingSettings.soundEnabled
                      ? 'bg-[#f5c451] border-[#fae28c]'
                      : 'bg-slate-800 border-slate-500'
                  }`}
                >
                  <span
                    className={`block h-6 w-6 rounded-full bg-[#090f2b] shadow ${
                      animationsEnabled ? 'transition-transform' : ''
                    } ${
                      draftMatchingSettings.soundEnabled
                        ? 'translate-x-7'
                        : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Controle deslizante de volume 0% a 100% */}
              <div className="space-y-2 pt-1 border-t border-white/10">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <label
                    htmlFor="matching-volume-slider"
                    className="font-semibold text-sky-100"
                  >
                    Volume
                  </label>
                  <span
                    data-testid="matching-volume-value"
                    className="font-mono text-sm font-extrabold text-[#fae28c] tabular-nums"
                  >
                    {draftMatchingSettings.volume}%
                  </span>
                </div>
                <input
                  id="matching-volume-slider"
                  data-testid="matching-volume-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={draftMatchingSettings.volume}
                  onChange={(e) => {
                    setSoundTestStatus(null);
                    setDraftMatchingSettings((prev) => ({
                      ...prev,
                      volume: Number(e.target.value),
                    }));
                  }}
                  className="w-full h-2.5 accent-[#f5c451] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Botões para testar os 3 efeitos */}
              <div className="space-y-2 pt-1 border-t border-white/10">
                <p className="text-xs font-semibold text-sky-100">
                  Testar efeitos sonoros
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    data-testid="test-sound-error"
                    onClick={() => handleTestMatchingSound('error')}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-orange-400/55 bg-orange-950/60 px-3 text-xs font-bold text-orange-100 hover:bg-orange-900/70"
                  >
                    <XCircle className="h-4 w-4 text-orange-300 shrink-0" />
                    <span>Testar erro</span>
                  </button>
                  <button
                    type="button"
                    data-testid="test-sound-correct"
                    onClick={() => handleTestMatchingSound('correct')}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/55 bg-emerald-950/60 px-3 text-xs font-bold text-emerald-100 hover:bg-emerald-900/70"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                    <span>Testar acerto</span>
                  </button>
                  <button
                    type="button"
                    data-testid="test-sound-streak5"
                    onClick={() => handleTestMatchingSound('streak5')}
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#f5c451]/60 bg-[#f5c451]/18 px-3 text-xs font-bold text-[#fae28c] hover:bg-[#f5c451]/28"
                  >
                    <Trophy className="h-4 w-4 text-[#f5c451] shrink-0" />
                    <span>Testar conquista</span>
                  </button>
                </div>

                {soundTestStatus && (
                  <div
                    role="status"
                    data-testid="sound-test-status"
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold flex items-center gap-2 ${
                      soundTestStatus.kind === 'ok'
                        ? 'border-emerald-400/45 bg-emerald-950/55 text-emerald-100'
                        : 'border-amber-400/50 bg-amber-950/55 text-amber-100'
                    }`}
                  >
                    {soundTestStatus.kind === 'ok' ? (
                      <Volume2 className="h-4 w-4 text-emerald-300 shrink-0" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-amber-300 shrink-0" />
                    )}
                    <span>{soundTestStatus.message}</span>
                  </div>
                )}
              </div>
            </div>

            {/* PREFERÊNCIAS ADICIONAIS DA PARTIDA */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Animações */}
              <div className="rounded-2xl border border-white/10 bg-[#090f2b]/80 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Animações</p>
                  <p className="text-[11px] text-slate-400">
                    Pulso e transições das cartas.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Ativar ou desativar animações"
                  aria-checked={draftMatchingSettings.animationsEnabled}
                  onClick={() =>
                    setDraftMatchingSettings((prev) => ({
                      ...prev,
                      animationsEnabled: !prev.animationsEnabled,
                    }))
                  }
                  className={`relative h-7 w-12 rounded-full border shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38bdf8] ${
                    animationsEnabled ? 'transition-colors' : ''
                  } ${
                    draftMatchingSettings.animationsEnabled
                      ? 'bg-[#38bdf8] border-sky-200'
                      : 'bg-slate-800 border-slate-600'
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-[#090f2b] shadow ${
                      animationsEnabled ? 'transition-transform' : ''
                    } ${
                      draftMatchingSettings.animationsEnabled
                        ? 'translate-x-6'
                        : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Restaurar padrão */}
              <div className="rounded-2xl border border-white/10 bg-[#090f2b]/80 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Padrão</p>
                  <p className="text-[11px] text-slate-400">
                    Som ligado em 85% e sem limite.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSoundTestStatus(null);
                    setDraftMatchingSettings({ ...DEFAULT_MATCHING_SETTINGS });
                  }}
                  className="min-h-[34px] rounded-xl border border-slate-600 bg-slate-900/80 px-3 text-xs font-semibold text-slate-200 hover:text-white hover:border-slate-400 shrink-0"
                >
                  Restaurar
                </button>
              </div>

              {/* Dificuldade */}
              <div className="rounded-2xl border border-white/10 bg-[#090f2b]/80 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-white">Dificuldade</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {MATCHING_DIFFICULTY_OPTIONS.map((opt) => {
                    const selected =
                      draftMatchingSettings.preferredDifficulty === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraftMatchingSettings((prev) => ({
                            ...prev,
                            preferredDifficulty: opt.id,
                          }))
                        }
                        className={`min-h-[34px] rounded-xl border text-[11px] font-semibold ${
                          selected
                            ? 'border-[#38bdf8] bg-[#38bdf8]/20 text-white'
                            : 'border-slate-700/80 bg-[#0c1433] text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {matchingDifficultyFallback && (
                  <p className="text-[11px] text-amber-200">
                    Nenhuma rodada nesta dificuldade; exibindo rodadas disponíveis.
                  </p>
                )}
              </div>

              {/* Quantidade de associações */}
              <div className="rounded-2xl border border-white/10 bg-[#090f2b]/80 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-white">
                  Quantidade de associações
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {MATCHING_PAIR_OPTIONS.map((opt) => {
                    const selected = draftMatchingSettings.pairLimit === opt.id;
                    return (
                      <button
                        key={String(opt.id)}
                        type="button"
                        onClick={() =>
                          setDraftMatchingSettings((prev) => ({
                            ...prev,
                            pairLimit: opt.id,
                          }))
                        }
                        className={`min-h-[34px] rounded-xl border px-2.5 text-[11px] font-semibold ${
                          selected
                            ? 'border-[#a855f7] bg-[#a855f7]/25 text-white'
                            : 'border-slate-700/80 bg-[#0c1433] text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Cronômetro */}
            <div className="rounded-2xl border border-white/10 bg-[#090f2b]/80 p-3.5 space-y-2">
              <p className="text-xs font-semibold text-white">Cronômetro da rodada</p>
              <div className="flex flex-wrap gap-1.5">
                {MATCHING_TIMER_OPTIONS.map((opt) => {
                  const selected = draftMatchingSettings.timerSeconds === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setDraftMatchingSettings((prev) => ({
                          ...prev,
                          timerSeconds: opt.id,
                        }))
                      }
                      className={`min-h-[34px] rounded-xl border px-3 text-xs font-semibold ${
                        selected
                          ? 'border-[#f5c451] bg-[#f5c451]/20 text-[#fae28c]'
                          : 'border-slate-700/80 bg-[#0c1433] text-slate-300 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {settingsSavedHint && (
              <div
                role="status"
                data-testid="settings-saved-hint"
                className="rounded-xl border border-emerald-400/50 bg-emerald-950/60 px-3.5 py-2.5 text-xs font-semibold text-emerald-100 flex items-center gap-2"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>{settingsSavedHint}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                data-testid="close-sound-settings-btn"
                onClick={handleCloseMatchingSettings}
                className="min-h-[44px] flex-1 rounded-2xl border border-[#38bdf8]/45 bg-[#0f1f4a] px-4 text-sm font-semibold text-sky-100 hover:bg-[#162d66]"
              >
                Fechar
              </button>
              <button
                type="button"
                data-testid="save-sound-settings-btn"
                onClick={handleSaveMatchingSettings}
                className="min-h-[44px] flex-1 rounded-2xl mm-btn-gold px-4 text-sm font-extrabold"
              >
                Salvar configurações
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
