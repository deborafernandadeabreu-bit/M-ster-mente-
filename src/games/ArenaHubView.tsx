import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  HelpCircle,
  Layers,
  Network,
  Scale,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { ARENA_GAME_MAP, ARENA_GAME_REGISTRY } from './registry';
import {
  formatSeconds,
  GameActiveShell,
  GameConfigCard,
  GameResultCard,
  type ArenaFeedbackState,
} from './components/GameModuleShell';
import TribunalGameModule from './modules/tribunal';
import TimelineProGameModule from './modules/timeline_pro';
import FlashcardsSrGameModule from './modules/flashcards_sr';
import ConnectionMapGameModule from './modules/connection_map';
import ConceptualIntruderGameModule from './modules/conceptual_intruder';
import QuoteDetectiveGameModule from './modules/quote_detective';
import SubtletyHunterGameModule from './modules/subtlety_hunter';
import type { ArenaGameType } from '../types';
import type { ArenaChallengeItem, ArenaDifficulty } from './types';

const GAME_ICONS: Record<ArenaGameType, typeof Scale> = {
  tribunal: Scale,
  timeline_pro: Clock,
  flashcards_sr: Layers,
  connection_map: Network,
  conceptual_intruder: HelpCircle,
  quote_detective: Search,
  subtlety_hunter: Sparkles,
};

interface ArenaSummaryPayload {
  countsByGame: Record<string, number>;
  dueFlashcards: number;
  recentSessions: Array<{
    id: number;
    gameType: ArenaGameType;
    difficulty: ArenaDifficulty;
    totalChallenges: number;
    correctCount: number;
    wrongCount: number;
    scoreEarned: number;
    elapsedSeconds: number;
    status: string;
    startedAt: string;
    completedAt: string | null;
  }>;
}

interface ActiveSessionState {
  id: number;
  gameType: ArenaGameType;
  difficulty: ArenaDifficulty;
  totalChallenges: number;
  timeLimitSeconds: number | null;
  challenges: ArenaChallengeItem[];
  currentIndex: number;
  correctCount: number;
  wrongCount: number;
  scoreEarned: number;
  feedback: ArenaFeedbackState | null;
  finished: boolean;
  timedOut: boolean;
}

export default function ArenaHubView({
  isAdmin,
  initialGameType = null,
  onXpUpdated,
  onOpenRanking,
  onOpenAdmin,
  onNotify,
}: {
  isAdmin: boolean;
  initialGameType?: ArenaGameType | null;
  onXpUpdated: () => Promise<void>;
  onOpenRanking?: () => void;
  onOpenAdmin?: () => void;
  onNotify?: (msg: string, kind?: 'success' | 'error') => void;
}) {
  const [summary, setSummary] = useState<ArenaSummaryPayload | null>(null);
  const [selectedGame, setSelectedGame] = useState<ArenaGameType | null>(initialGameType);

  // Config options
  const [difficulty, setDifficulty] = useState<ArenaDifficulty | 'all'>('all');
  const [challengeCount, setChallengeCount] = useState(5);
  const [timeLimitSeconds, setTimeLimitSeconds] = useState<number | null>(null);
  const [starting, setStarting] = useState(false);

  // Active session
  const [session, setSession] = useState<ActiveSessionState | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialGameType) {
      setSelectedGame(initialGameType);
      setSession(null);
    }
  }, [initialGameType]);

  const loadSummary = useCallback(async () => {
    try {
      const res = await authFetch('/api/arena/summary');
      if (!res.ok) return;
      const json = (await res.json()) as ArenaSummaryPayload;
      setSummary(json);
    } catch {
      // silent retry on next open
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!session || session.finished) {
      stopTimer();
      return;
    }
    stopTimer();
    timerRef.current = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => stopTimer();
  }, [session?.id, session?.finished, stopTimer]);

  // Handle time limit reached
  useEffect(() => {
    if (
      session &&
      !session.finished &&
      session.timeLimitSeconds !== null &&
      elapsedSeconds >= session.timeLimitSeconds
    ) {
      stopTimer();
      void authFetch(`/api/arena/sessions/${session.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ elapsedSeconds }),
      });
      setSession((prev) => (prev ? { ...prev, finished: true, timedOut: true } : prev));
      void loadSummary();
    }
  }, [elapsedSeconds, session, stopTimer, loadSummary]);

  const handleSeedExamples = async () => {
    try {
      const res = await authFetch('/api/arena/admin/seed-examples', {
        method: 'POST',
      });
      const json = (await res.json()) as { insertedCount?: number; error?: string };
      if (!res.ok) throw new Error(json.error || 'Erro ao carregar exemplos.');
      onNotify?.(
        json.insertedCount
          ? `${json.insertedCount} desafio(s) [Exemplo] carregado(s) para os 7 jogos!`
          : 'Os desafios de exemplo já estavam carregados.',
      );
      await loadSummary();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erro ao carregar exemplos.', 'error');
    }
  };

  const handleStartSession = async (gameType: ArenaGameType) => {
    setStarting(true);
    try {
      const idempotencyKey = `${gameType}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await authFetch('/api/arena/sessions/start', {
        method: 'POST',
        body: JSON.stringify({
          gameType,
          difficulty,
          challengeCount,
          timeLimitSeconds,
          idempotencyKey,
        }),
      });
      const json = (await res.json()) as {
        session: {
          id: number;
          gameType: ArenaGameType;
          difficulty: ArenaDifficulty;
          totalChallenges: number;
          timeLimitSeconds: number | null;
        } | null;
        challenges: ArenaChallengeItem[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || 'Erro ao iniciar partida.');
      if (!json.session || json.challenges.length === 0) {
        onNotify?.('Nenhum desafio publicado para esta modalidade ainda.', 'error');
        return;
      }
      setElapsedSeconds(0);
      setSession({
        id: json.session.id,
        gameType,
        difficulty: json.session.difficulty,
        totalChallenges: json.challenges.length,
        timeLimitSeconds: json.session.timeLimitSeconds,
        challenges: json.challenges,
        currentIndex: 0,
        correctCount: 0,
        wrongCount: 0,
        scoreEarned: 0,
        feedback: null,
        finished: false,
        timedOut: false,
      });
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erro ao iniciar jogo.', 'error');
    } finally {
      setStarting(false);
    }
  };

  const handleSubmitChallenge = async (submission: Record<string, unknown>) => {
    if (!session) return;
    const challenge = session.challenges[session.currentIndex];
    if (!challenge) return;

    const res = await authFetch(`/api/arena/sessions/${session.id}/submit`, {
      method: 'POST',
      body: JSON.stringify({
        challengeId: challenge.id,
        submission,
        elapsedSeconds,
      }),
    });
    const json = (await res.json()) as {
      isCorrect: boolean;
      pointsEarned: number;
      summary: string;
      nextReviewDays?: number | null;
      session: {
        correctCount: number;
        wrongCount: number;
        scoreEarned: number;
      };
      error?: string;
    };
    if (!res.ok) {
      onNotify?.(json.error || 'Erro ao registrar resposta.', 'error');
      return;
    }

    setSession((prev) =>
      prev
        ? {
            ...prev,
            correctCount: json.session.correctCount,
            wrongCount: json.session.wrongCount,
            scoreEarned: json.session.scoreEarned,
            feedback: {
              isCorrect: json.isCorrect,
              pointsEarned: json.pointsEarned,
              summary: json.summary,
              nextReviewDays: json.nextReviewDays,
            },
          }
        : prev,
    );

    if (json.pointsEarned > 0) {
      await onXpUpdated();
    }
  };

  const handleNextChallenge = async () => {
    if (!session) return;
    const nextIdx = session.currentIndex + 1;
    if (nextIdx >= session.challenges.length) {
      stopTimer();
      await authFetch(`/api/arena/sessions/${session.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ elapsedSeconds }),
      });
      setSession((prev) => (prev ? { ...prev, finished: true, feedback: null } : prev));
      await loadSummary();
      await onXpUpdated();
      return;
    }
    setSession((prev) =>
      prev ? { ...prev, currentIndex: nextIdx, feedback: null } : prev,
    );
  };

  // RESULT VIEW
  if (session && session.finished) {
    const meta = ARENA_GAME_MAP[session.gameType];
    return (
      <GameResultCard
        meta={meta}
        correctCount={session.correctCount}
        wrongCount={session.wrongCount}
        scoreEarned={session.scoreEarned}
        elapsedSeconds={elapsedSeconds}
        timedOut={session.timedOut}
        onReplay={() => void handleStartSession(session.gameType)}
        onBack={() => {
          setSession(null);
          setSelectedGame(null);
        }}
        onOpenRanking={onOpenRanking}
      />
    );
  }

  // ACTIVE GAME VIEW
  if (session) {
    const meta = ARENA_GAME_MAP[session.gameType];
    const current = session.challenges[session.currentIndex];
    if (!current) return null;
    const remainingSeconds =
      session.timeLimitSeconds !== null
        ? Math.max(0, session.timeLimitSeconds - elapsedSeconds)
        : null;
    const disabled = Boolean(session.feedback);

    return (
      <GameActiveShell
        meta={meta}
        difficulty={current.difficulty}
        currentIndex={session.currentIndex}
        total={session.challenges.length}
        score={session.scoreEarned}
        correctCount={session.correctCount}
        wrongCount={session.wrongCount}
        remainingSeconds={remainingSeconds}
        elapsedSeconds={elapsedSeconds}
        feedback={session.feedback}
        hasNext={session.currentIndex + 1 < session.challenges.length}
        onNext={() => void handleNextChallenge()}
        onExit={() => {
          stopTimer();
          setSession(null);
        }}
      >
        {current.gameType === 'tribunal' && (
          <TribunalGameModule
            challenge={current as ArenaChallengeItem<'tribunal'>}
            disabled={disabled}
            onSubmit={handleSubmitChallenge}
          />
        )}
        {current.gameType === 'timeline_pro' && (
          <TimelineProGameModule
            challenge={current as ArenaChallengeItem<'timeline_pro'>}
            disabled={disabled}
            onSubmit={handleSubmitChallenge}
          />
        )}
        {current.gameType === 'flashcards_sr' && (
          <FlashcardsSrGameModule
            challenge={current as ArenaChallengeItem<'flashcards_sr'>}
            disabled={disabled}
            onSubmit={handleSubmitChallenge}
          />
        )}
        {current.gameType === 'connection_map' && (
          <ConnectionMapGameModule
            challenge={current as ArenaChallengeItem<'connection_map'>}
            disabled={disabled}
            onSubmit={handleSubmitChallenge}
          />
        )}
        {current.gameType === 'conceptual_intruder' && (
          <ConceptualIntruderGameModule
            challenge={current as ArenaChallengeItem<'conceptual_intruder'>}
            disabled={disabled}
            onSubmit={handleSubmitChallenge}
          />
        )}
        {current.gameType === 'quote_detective' && (
          <QuoteDetectiveGameModule
            challenge={current as ArenaChallengeItem<'quote_detective'>}
            disabled={disabled}
            onSubmit={handleSubmitChallenge}
          />
        )}
        {current.gameType === 'subtlety_hunter' && (
          <SubtletyHunterGameModule
            challenge={current as ArenaChallengeItem<'subtlety_hunter'>}
            disabled={disabled}
            onSubmit={handleSubmitChallenge}
          />
        )}
      </GameActiveShell>
    );
  }

  // CONFIGURATION VIEW FOR A SELECTED GAME
  if (selectedGame) {
    const meta = ARENA_GAME_MAP[selectedGame];
    return (
      <GameConfigCard
        meta={meta}
        availableCount={summary?.countsByGame[selectedGame] ?? 0}
        difficulty={difficulty}
        challengeCount={challengeCount}
        timeLimitSeconds={timeLimitSeconds}
        starting={starting}
        onDifficultyChange={setDifficulty}
        onCountChange={setChallengeCount}
        onTimeLimitChange={setTimeLimitSeconds}
        onStart={() => void handleStartSession(selectedGame)}
        onBack={() => setSelectedGame(null)}
        isAdmin={isAdmin}
        onSeedExamples={isAdmin ? () => void handleSeedExamples() : undefined}
      />
    );
  }

  // HUB GRID OF THE 7 NEW INDEPENDENT GAMES
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
            Novos Jogos da Arena (7 Modalidades)
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
            Módulos independentes com níveis, tempo configurável, salvamento de progresso e integração direta com o Ranking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenRanking && (
            <button
              type="button"
              onClick={onOpenRanking}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#f5c451]/45 bg-[#12163b] px-3.5 text-xs font-semibold text-[#fae28c] hover:bg-[#1d2254]"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Ver Ranking</span>
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => void handleSeedExamples()}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-violet-400/45 bg-violet-950/50 px-3.5 text-xs font-semibold text-violet-100 hover:bg-violet-900/60"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#f5c451]" />
              <span>Carregar exemplos</span>
            </button>
          )}
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl mm-btn-gold px-3.5 text-xs font-bold"
            >
              <span>Gerenciar / Gerar IA</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ARENA_GAME_REGISTRY.map((meta) => {
          const Icon = GAME_ICONS[meta.id];
          const count = summary?.countsByGame[meta.id] ?? 0;
          const isFlash = meta.id === 'flashcards_sr';
          return (
            <button
              key={meta.id}
              type="button"
              onClick={() => setSelectedGame(meta.id)}
              className={`group rounded-3xl border bg-gradient-to-br ${meta.accentGradient} ${meta.borderClass} p-5 text-left flex flex-col justify-between gap-4 min-h-[188px] shadow-[0_10px_30px_rgba(3,7,25,0.45)] transition-all hover:-translate-y-0.5`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="h-12 w-12 rounded-2xl bg-black/30 border border-white/15 flex items-center justify-center text-[#fae28c] shrink-0">
                  <Icon className="h-6 w-6" />
                </div>
                <span className="rounded-lg border border-white/15 bg-black/25 px-2.5 py-1 font-mono text-[11px] font-semibold text-white tabular-nums">
                  {isFlash && (summary?.dueFlashcards ?? 0) > 0
                    ? `${summary!.dueFlashcards} p/ revisar`
                    : `${count} desafio${count === 1 ? '' : 's'}`}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="font-display text-lg font-extrabold text-white leading-tight">
                  {meta.title}
                </h3>
                <p className="text-[11px] font-semibold text-[#fae28c]/90">
                  {meta.subtitle}
                </p>
                <p className="text-xs text-slate-200/85 leading-relaxed pt-1">
                  {meta.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Recent saved sessions */}
      {summary && summary.recentSessions.length > 0 && (
        <section className="mm-surface rounded-2xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-white">
            Suas últimas partidas salvas
          </h3>
          <div className="divide-y divide-white/10">
            {summary.recentSessions.slice(0, 5).map((s) => {
              const meta = ARENA_GAME_MAP[s.gameType];
              return (
                <div
                  key={s.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-white">
                      {meta?.title ?? s.gameType}
                    </span>
                    <span className="text-slate-400 ml-2">
                      · {formatSeconds(s.elapsedSeconds)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span className="text-emerald-300">
                      {s.correctCount}/{s.totalChallenges} acertos
                    </span>
                    <span className="text-[#f5c451] font-bold">
                      +{s.scoreEarned} XP
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
