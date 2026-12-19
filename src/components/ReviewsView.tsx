import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  History,
  RotateCcw,
  Target,
  XCircle,
} from 'lucide-react';
import type { AnswerItem, ConceptItem, ReviewItem } from '../types';

interface ReviewsViewProps {
  reviews: ReviewItem[];
  concepts: ConceptItem[];
  answers: AnswerItem[];
  onCompleteReview: (
    reviewId: number,
    quality: 'again' | 'good' | 'easy',
  ) => Promise<void>;
}

export default function ReviewsView({
  reviews,
  concepts,
  answers,
  onCompleteReview,
}: ReviewsViewProps) {
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const now = Date.now();
  const dueReviews = reviews.filter((r) => new Date(r.dueAt).getTime() <= now);
  const scheduledReviews = reviews.filter((r) => new Date(r.dueAt).getTime() > now);

  const totalAnswers = answers.length;
  const correctAnswers = answers.filter((a) => a.isCorrect).length;
  const accuracyPct =
    totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : 0;

  const handleRate = async (reviewId: number, quality: 'again' | 'good' | 'easy') => {
    setBusyId(reviewId);
    try {
      await onCompleteReview(reviewId, quality);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
          Revisão & Repetição Espaçada
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Acompanhe seu histórico de acertos e erros, domine conceitos e revise no intervalo ideal.
        </p>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="mm-surface rounded-2xl p-5">
          <p className="text-xs text-slate-400 mb-2">Para revisar hoje</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#f5c451]">
            {dueReviews.length}
          </p>
        </div>
        <div className="mm-surface rounded-2xl p-5">
          <p className="text-xs text-slate-400 mb-2">Taxa de acerto</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#22d3ee]">
            {accuracyPct}%
          </p>
        </div>
        <div className="mm-surface rounded-2xl p-5">
          <p className="text-xs text-slate-400 mb-2">Respostas registradas</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-white">
            {totalAnswers}
          </p>
        </div>
        <div className="mm-surface rounded-2xl p-5">
          <p className="text-xs text-slate-400 mb-2">Conceitos mapeados</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#a78bfa]">
            {concepts.length}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Spaced Repetition Queue */}
        <section className="lg:col-span-7 space-y-5">
          <div className="mm-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-[#f5c451]" />
                <h2 className="font-display text-lg font-bold text-white">
                  Fila de revisão ({dueReviews.length})
                </h2>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {scheduledReviews.length} agendadas
              </span>
            </div>

            {dueReviews.length === 0 ? (
              <div className="py-10 text-center">
                <CheckCircle2 className="h-8 w-8 text-[#22d3ee] mx-auto mb-2" />
                <p className="text-sm font-medium text-white">Tudo em dia por aqui.</p>
                <p className="text-xs text-slate-400 mt-1">
                  Novos conceitos aparecem automaticamente quando você envia materiais ou erra questões.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {dueReviews.map((rev) => {
                  const revealed = Boolean(revealedIds[rev.id]);
                  const isBusy = busyId === rev.id;
                  return (
                    <div
                      key={rev.id}
                      className="rounded-xl bg-[#080f1f] border border-slate-800 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-white">
                            {rev.conceptTitle}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            Domínio: {rev.masteryScore}% · Intervalo atual: {rev.intervalDays} dia(s)
                          </p>
                        </div>
                        {rev.lastResult === 'wrong' && (
                          <span className="text-[11px] text-rose-300 font-medium shrink-0">
                            Erro recente
                          </span>
                        )}
                      </div>

                      {!revealed ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({ ...prev, [rev.id]: true }))
                          }
                          className="min-h-[36px] rounded-lg border border-[#a78bfa]/40 bg-[#a78bfa]/10 px-4 text-xs font-medium text-[#c4b5fd] hover:bg-[#a78bfa]/20"
                        >
                          Mostrar definição
                        </button>
                      ) : (
                        <div className="space-y-3 pt-1">
                          <p className="text-sm text-slate-300 leading-relaxed">
                            {rev.conceptDefinition || 'Sem definição registrada.'}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRate(rev.id, 'again')}
                              className="min-h-[36px] rounded-lg border border-rose-500/40 bg-rose-950/35 px-3.5 text-xs font-medium text-rose-200 hover:bg-rose-900/40"
                            >
                              Rever amanhã
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRate(rev.id, 'good')}
                              className="min-h-[36px] rounded-lg bg-[#22d3ee]/20 border border-[#22d3ee]/45 px-3.5 text-xs font-medium text-[#22d3ee] hover:bg-[#22d3ee]/30"
                            >
                              Lembrei bem (+15 XP)
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRate(rev.id, 'easy')}
                              className="min-h-[36px] rounded-lg bg-[#f5c451] px-3.5 text-xs font-semibold text-[#090e1c] hover:bg-amber-300"
                            >
                              Fácil (+20 XP)
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Concept Mastery Bars */}
          <div className="mm-surface rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800/80">
              <Target className="h-4 w-4 text-[#a78bfa]" />
              <h2 className="font-display text-lg font-bold text-white">
                Domínio por conceito
              </h2>
            </div>

            {concepts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                Envie materiais na Biblioteca ou carregue os exemplos para acompanhar seu domínio por conceito.
              </p>
            ) : (
              <div className="space-y-3.5">
                {concepts.map((c) => {
                  const barColor =
                    c.masteryScore >= 75
                      ? 'bg-[#f5c451]'
                      : c.masteryScore >= 40
                        ? 'bg-[#22d3ee]'
                        : 'bg-[#a78bfa]';
                  return (
                    <div key={c.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-slate-200 truncate">{c.title}</span>
                        <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
                          {c.masteryScore}% · {c.correctCount}/{c.attemptsCount}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{ width: `${c.masteryScore}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Answer History */}
        <section className="lg:col-span-5 mm-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800/80 flex items-center gap-2">
            <History className="h-4 w-4 text-[#22d3ee]" />
            <h2 className="font-display text-lg font-bold text-white">
              Histórico de respostas
            </h2>
          </div>

          {answers.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Nenhuma resposta registrada ainda. Complete um desafio na Arena de Jogos.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/60 max-h-[620px] overflow-y-auto">
              {answers.map((ans) => (
                <div key={ans.id} className="p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      {ans.isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <p className="text-xs font-medium text-white leading-snug">
                        {ans.questionPrompt}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#f5c451] tabular-nums shrink-0">
                      +{ans.pointsEarned}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 pl-6">
                    {ans.isCorrect ? 'Acerto' : 'Erro'} · Sua resposta: {ans.userAnswer || '—'}
                  </p>
                  <p className="text-[11px] text-slate-500 pl-6 inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(ans.createdAt).toLocaleDateString('pt-BR')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
