import type { ReactNode } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { ArenaDifficulty, ArenaGameMeta } from '../types';

export interface ArenaFeedbackState {
  isCorrect: boolean;
  pointsEarned: number;
  summary: string;
  nextReviewDays?: number | null;
}

export function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const DIFFICULTY_BADGE: Record<
  ArenaDifficulty,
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

export function GameConfigCard({
  meta,
  availableCount,
  difficulty,
  challengeCount,
  timeLimitSeconds,
  starting,
  onDifficultyChange,
  onCountChange,
  onTimeLimitChange,
  onStart,
  onBack,
  isAdmin,
  onSeedExamples,
}: {
  meta: ArenaGameMeta;
  availableCount: number;
  difficulty: ArenaDifficulty | 'all';
  challengeCount: number;
  timeLimitSeconds: number | null;
  starting: boolean;
  onDifficultyChange: (d: ArenaDifficulty | 'all') => void;
  onCountChange: (c: number) => void;
  onTimeLimitChange: (t: number | null) => void;
  onStart: () => void;
  onBack: () => void;
  isAdmin: boolean;
  onSeedExamples?: () => void;
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-[#38bdf8]/25 bg-gradient-to-br from-[#060b24] via-[#10113a] to-[#081736] p-5 sm:p-7 max-w-2xl shadow-[0_18px_56px_rgba(3,7,25,0.72)] space-y-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#7c3aed]/25 blur-3xl"
      />
      <div className="relative space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Voltar aos novos jogos</span>
        </button>

        <div>
          <span
            className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
          >
            {meta.subtitle}
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-2">
            {meta.title}
          </h2>
          <p className="text-sm text-slate-200/90 mt-1 leading-relaxed">
            {meta.description}
          </p>
        </div>
      </div>

      <div className="relative space-y-4">
        <div>
          <p className="text-xs font-semibold text-[#fae28c] mb-2">Dificuldade</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'easy', label: 'Fácil' },
                { id: 'medium', label: 'Médio' },
                { id: 'hard', label: 'Difícil' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onDifficultyChange(opt.id)}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-all ${
                  difficulty === opt.id
                    ? 'bg-gradient-to-br from-[#3d1f7f] to-[#1e2d6e] border-[#f5c451]/80 text-[#fae28c]'
                    : 'bg-[#0b1330]/90 border-white/10 text-slate-300 hover:border-white/30'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#fae28c] mb-2">
            Quantidade de desafios
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[3, 5, 10].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onCountChange(c)}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold tabular-nums transition-all ${
                  challengeCount === c
                    ? 'bg-[#1a224d] border-[#38bdf8] text-[#38bdf8]'
                    : 'bg-[#0b1330]/90 border-white/10 text-slate-300 hover:border-white/30'
                }`}
              >
                {c} desafios
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#fae28c] mb-2">
            Limite de tempo
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { value: null, label: 'Livre' },
                { value: 120, label: '2 min' },
                { value: 300, label: '5 min' },
                { value: 600, label: '10 min' },
              ] as Array<{ value: number | null; label: string }>
            ).map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => onTimeLimitChange(opt.value)}
                className={`min-h-[40px] rounded-xl border text-xs font-semibold transition-all ${
                  timeLimitSeconds === opt.value
                    ? 'bg-[#1a224d] border-[#a855f7] text-violet-200'
                    : 'bg-[#0b1330]/90 border-white/10 text-slate-300 hover:border-white/30'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {availableCount === 0 ? (
        <div className="relative rounded-2xl border border-amber-400/35 bg-amber-950/30 p-4 space-y-3">
          <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
            Ainda não há desafios publicados para <strong>{meta.title}</strong>.{' '}
            {isAdmin
              ? 'Você pode carregar exemplos ou gerar desafios com IA na área de Administração.'
              : 'Peça ao administrador para publicar desafios ou gerar novos conteúdos a partir dos materiais.'}
          </p>
          {isAdmin && onSeedExamples && (
            <button
              type="button"
              onClick={onSeedExamples}
              className="min-h-[40px] inline-flex items-center gap-2 rounded-xl mm-btn-gold px-4 text-xs font-bold"
            >
              <Sparkles className="h-4 w-4" />
              <span>Carregar exemplos dos 7 jogos</span>
            </button>
          )}
        </div>
      ) : (
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <span className="text-xs text-slate-300 tabular-nums">
            {availableCount} desafio(s) disponível(is) · Erro = 0 XP
          </span>
          <button
            type="button"
            disabled={starting}
            onClick={onStart}
            className="min-h-[46px] rounded-2xl mm-btn-gold px-6 text-sm font-extrabold shadow-[0_8px_24px_rgba(245,196,81,0.28)] disabled:opacity-60"
          >
            {starting ? 'Preparando...' : 'Iniciar partida'}
          </button>
        </div>
      )}
    </section>
  );
}

export function GameActiveShell({
  meta,
  difficulty,
  currentIndex,
  total,
  score,
  correctCount,
  wrongCount,
  remainingSeconds,
  elapsedSeconds,
  feedback,
  hasNext,
  onNext,
  onExit,
  children,
}: {
  meta: ArenaGameMeta;
  difficulty: ArenaDifficulty;
  currentIndex: number;
  total: number;
  score: number;
  correctCount: number;
  wrongCount: number;
  remainingSeconds: number | null;
  elapsedSeconds: number;
  feedback: ArenaFeedbackState | null;
  hasNext: boolean;
  onNext: () => void;
  onExit: () => void;
  children: ReactNode;
}) {
  const diff = DIFFICULTY_BADGE[difficulty] ?? DIFFICULTY_BADGE.medium;
  const pct = total > 0 ? Math.round(((currentIndex + (feedback ? 1 : 0)) / total) * 100) : 0;
  const timeLow = remainingSeconds !== null && remainingSeconds <= 20;

  return (
    <section className="relative overflow-hidden rounded-3xl border border-[#38bdf8]/25 bg-gradient-to-br from-[#060b24] via-[#10113a] to-[#081736] p-4 sm:p-6 lg:p-8 max-w-4xl shadow-[0_18px_56px_rgba(3,7,25,0.72)] space-y-5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#7c3aed]/20 blur-3xl"
      />

      <header className="relative space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#0b1330]/90 px-2.5 py-1.5 text-xs text-slate-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Sair</span>
            </button>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-white truncate">
              {meta.title}
            </h2>
            <span
              className={`inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${diff.className}`}
            >
              {diff.label}
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-xs font-bold tabular-nums ${
              timeLow
                ? 'border-orange-400/60 bg-orange-950/60 text-orange-200 animate-pulse'
                : 'border-[#38bdf8]/35 bg-[#0c163a] text-[#38bdf8]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>
              {remainingSeconds !== null
                ? formatSeconds(remainingSeconds)
                : formatSeconds(elapsedSeconds)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-xl border border-[#f5c451]/35 bg-[#12163b]/85 px-2 py-2">
            <p className="text-[10px] uppercase text-[#fae28c]/80">XP</p>
            <p className="font-mono text-sm sm:text-base font-extrabold text-[#f5c451] tabular-nums">
              {score}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 px-2 py-2">
            <p className="text-[10px] uppercase text-emerald-200/80">Acertos</p>
            <p className="font-mono text-sm sm:text-base font-extrabold text-emerald-300 tabular-nums">
              {correctCount}
            </p>
          </div>
          <div className="rounded-xl border border-orange-400/30 bg-orange-950/30 px-2 py-2">
            <p className="text-[10px] uppercase text-orange-200/80">Erros</p>
            <p className="font-mono text-sm sm:text-base font-extrabold text-orange-300 tabular-nums">
              {wrongCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#38bdf8]/30 bg-[#0d193d]/85 px-2 py-2">
            <p className="text-[10px] uppercase text-sky-200/80">Progresso</p>
            <p className="font-mono text-sm sm:text-base font-extrabold text-[#38bdf8] tabular-nums">
              {currentIndex + 1}/{total}
            </p>
          </div>
        </div>

        <div className="h-2 w-full rounded-full bg-[#090e26] border border-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] via-[#a855f7] to-[#f5c451] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </header>

      <div className="relative">{children}</div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`relative rounded-2xl border p-4 space-y-3 ${
            feedback.isCorrect
              ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-100'
              : 'bg-gradient-to-r from-orange-950/75 to-rose-950/75 border-orange-400/55 text-orange-50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              {feedback.isCorrect ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="h-5 w-5 text-orange-400 shrink-0" />
              )}
              <span>
                {feedback.isCorrect ? 'Excelente!' : 'Atenção à explicação'}
              </span>
            </div>
            <span className="font-mono text-xs font-extrabold text-[#fae28c] tabular-nums">
              +{feedback.pointsEarned} XP
            </span>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed opacity-95">
            {feedback.summary}
          </p>
          {typeof feedback.nextReviewDays === 'number' && (
            <p className="text-[11px] font-medium text-sky-200">
              Próxima revisão programada em {feedback.nextReviewDays} dia(s).
            </p>
          )}
          <div className="pt-1">
            <button
              type="button"
              onClick={onNext}
              className="min-h-[42px] rounded-xl mm-btn-gold px-5 text-xs sm:text-sm font-extrabold"
            >
              {hasNext ? 'Próximo desafio' : 'Ver resultado final'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function GameResultCard({
  meta,
  correctCount,
  wrongCount,
  scoreEarned,
  elapsedSeconds,
  timedOut,
  onReplay,
  onBack,
  onOpenRanking,
}: {
  meta: ArenaGameMeta;
  correctCount: number;
  wrongCount: number;
  scoreEarned: number;
  elapsedSeconds: number;
  timedOut: boolean;
  onReplay: () => void;
  onBack: () => void;
  onOpenRanking?: () => void;
}) {
  return (
    <section className="rounded-3xl border border-[#f5c451]/45 bg-gradient-to-br from-[#141747] via-[#1c1347] to-[#0a1d3d] p-6 sm:p-8 max-w-2xl space-y-6 shadow-[0_18px_50px_rgba(3,7,25,0.65)]">
      <div className="flex items-center gap-4">
        <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#fae28c] to-[#c98e1e] text-[#221403] flex items-center justify-center shrink-0 shadow-[0_0_28px_rgba(245,196,81,0.38)]">
          <Trophy className="h-7 w-7" />
        </div>
        <div>
          <h2 className="font-display text-2xl font-extrabold text-white">
            {timedOut ? 'Tempo encerrado!' : 'Partida concluída!'}
          </h2>
          <p className="text-sm text-sky-100/85 mt-0.5">{meta.title}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/35 p-3.5 text-center">
          <p className="text-[11px] text-emerald-200">Acertos</p>
          <p className="font-mono text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
            {correctCount}
          </p>
        </div>
        <div className="rounded-2xl border border-orange-400/35 bg-orange-950/35 p-3.5 text-center">
          <p className="text-[11px] text-orange-200">Erros</p>
          <p className="font-mono text-2xl font-extrabold text-orange-300 tabular-nums mt-1">
            {wrongCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#f5c451]/40 bg-[#f5c451]/10 p-3.5 text-center">
          <p className="text-[11px] text-[#fae28c]">Pontuação</p>
          <p className="font-mono text-2xl font-extrabold text-[#f5c451] tabular-nums mt-1">
            +{scoreEarned}
          </p>
        </div>
        <div className="rounded-2xl border border-[#38bdf8]/35 bg-[#0e193d]/80 p-3.5 text-center">
          <p className="text-[11px] text-sky-200">Tempo</p>
          <p className="font-mono text-2xl font-extrabold text-[#38bdf8] tabular-nums mt-1">
            {formatSeconds(elapsedSeconds)}
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          onClick={onReplay}
          className="min-h-[46px] flex-1 inline-flex items-center justify-center gap-2 rounded-2xl mm-btn-gold px-5 text-sm font-extrabold"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Jogar novamente</span>
        </button>
        {onOpenRanking && (
          <button
            type="button"
            onClick={onOpenRanking}
            className="min-h-[46px] flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-[#a855f7]/50 bg-[#21184c] px-5 text-sm font-semibold text-violet-100 hover:bg-[#2d2166]"
          >
            <Trophy className="h-4 w-4 text-[#f5c451]" />
            <span>Ver Ranking</span>
          </button>
        )}
        <button
          type="button"
          onClick={onBack}
          className="min-h-[46px] rounded-2xl border border-white/15 px-5 text-sm font-semibold text-slate-200 hover:bg-white/5"
        >
          Outros jogos
        </button>
      </div>
    </section>
  );
}
