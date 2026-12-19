import { useEffect, useMemo, useState } from 'react';
import { Network, X } from 'lucide-react';
import type { ArenaChallengeItem } from '../../types';

export default function ConnectionMapGameModule({
  challenge,
  disabled,
  onSubmit,
}: {
  challenge: ArenaChallengeItem<'connection_map'>;
  disabled: boolean;
  onSubmit: (submission: Record<string, unknown>) => Promise<void>;
}) {
  const [selectedConcept, setSelectedConcept] = useState<string | null>(null);
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [justificationIndex, setJustificationIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const p = challenge.payload;

  useEffect(() => {
    setSelectedConcept(null);
    setPairs({});
    setJustificationIndex(null);
  }, [challenge.id]);

  const shuffledTargets = useMemo(() => {
    return [...p.targets].reverse();
  }, [challenge.id]);

  const allPaired = Object.keys(pairs).length === p.concepts.length;

  const handleTargetClick = (targetId: string) => {
    if (!selectedConcept || disabled) return;
    setPairs((prev) => {
      const next = { ...prev };
      // Remove any concept previously linked to this target
      for (const key of Object.keys(next)) {
        if (next[key] === targetId) delete next[key];
      }
      next[selectedConcept] = targetId;
      return next;
    });
    setSelectedConcept(null);
  };

  const handleClearPair = (conceptId: string) => {
    if (disabled) return;
    setPairs((prev) => {
      const next = { ...prev };
      delete next[conceptId];
      return next;
    });
  };

  const handleConfirm = async () => {
    if (!allPaired || justificationIndex === null || disabled || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({
        pairs: Object.entries(pairs).map(([conceptId, targetId]) => ({
          conceptId,
          targetId,
        })),
        justificationIndex,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const targetLabel = (id?: string) => p.targets.find((t) => t.id === id)?.label ?? '';

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-indigo-400/35 bg-[#101640]/90 p-4 space-y-1">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
          <Network className="h-3.5 w-3.5" />
          <span>{challenge.title}</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-200">
          1. Conecte cada conceito ao elemento correspondente. 2. Justifique a lógica do mapa.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 items-start">
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200 px-1">
            Conceitos
          </p>
          {p.concepts.map((c) => {
            const linkedTargetId = pairs[c.id];
            const isSelected = selectedConcept === c.id;
            return (
              <div
                key={c.id}
                className={`rounded-2xl border p-3 sm:p-3.5 transition-all space-y-1.5 ${
                  isSelected
                    ? 'bg-gradient-to-br from-[#43208a] to-[#1e2d6e] border-[#38bdf8] ring-2 ring-[#f5c451]/60'
                    : linkedTargetId
                      ? 'bg-indigo-950/75 border-indigo-400/60'
                      : 'bg-[#0b1330]/95 border-white/15'
                }`}
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    setSelectedConcept((prev) => (prev === c.id ? null : c.id))
                  }
                  className="w-full text-left text-xs sm:text-sm font-bold text-white leading-snug"
                >
                  {c.label}
                </button>
                {linkedTargetId && (
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] text-sky-200 border-t border-white/10 pt-1.5">
                    <span className="truncate">→ {targetLabel(linkedTargetId)}</span>
                    {!disabled && (
                      <button
                        type="button"
                        aria-label="Desfazer conexão"
                        onClick={() => handleClearPair(c.id)}
                        className="text-slate-400 hover:text-orange-300 shrink-0"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-violet-200 px-1">
            Relações
          </p>
          {shuffledTargets.map((t) => {
            const isUsed = Object.values(pairs).includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                disabled={disabled || !selectedConcept}
                onClick={() => handleTargetClick(t.id)}
                className={`w-full min-h-[68px] text-left rounded-2xl border p-3 sm:p-3.5 text-xs sm:text-sm font-medium leading-snug transition-all ${
                  isUsed
                    ? 'bg-indigo-950/60 border-indigo-400/50 text-indigo-100'
                    : selectedConcept
                      ? 'bg-[#171d4d] border-[#a855f7]/65 text-white hover:border-[#f5c451]'
                      : 'bg-[#0b1330]/80 border-white/10 text-slate-300'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-wider text-[#fae28c]">
          Justificativa lógica: {p.justificationPrompt}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {p.justificationOptions.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={disabled || submitting}
              onClick={() => setJustificationIndex(idx)}
              className={`min-h-[54px] text-left rounded-2xl border p-3.5 text-xs sm:text-sm font-medium transition-all ${
                justificationIndex === idx
                  ? 'bg-gradient-to-br from-[#3d1f7f] to-[#1e2d6e] border-[#f5c451] text-white'
                  : 'bg-[#0b1330]/90 border-white/15 text-slate-200 hover:border-[#a855f7]/60'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {!disabled && (
        <button
          type="button"
          disabled={!allPaired || justificationIndex === null || submitting}
          onClick={() => void handleConfirm()}
          className="min-h-[46px] w-full sm:w-auto rounded-2xl mm-btn-gold px-6 text-sm font-extrabold disabled:opacity-50"
        >
          {submitting ? 'Validando...' : 'Validar mapa de conexões'}
        </button>
      )}
    </div>
  );
}
