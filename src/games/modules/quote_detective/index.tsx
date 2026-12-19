import { useEffect, useState } from 'react';
import { Eye, Search } from 'lucide-react';
import type { ArenaChallengeItem } from '../../types';

const TARGET_KIND_LABEL: Record<string, string> = {
  author: 'Identifique o autor',
  work: 'Identifique a obra',
  theory: 'Identifique a teoria',
  concept: 'Identifique o conceito',
};

export default function QuoteDetectiveGameModule({
  challenge,
  disabled,
  onSubmit,
}: {
  challenge: ArenaChallengeItem<'quote_detective'>;
  disabled: boolean;
  onSubmit: (submission: Record<string, unknown>) => Promise<void>;
}) {
  const [revealedClues, setRevealedClues] = useState(1);
  const [optionIndex, setOptionIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const p = challenge.payload;

  useEffect(() => {
    setRevealedClues(1);
    setOptionIndex(null);
  }, [challenge.id]);

  const handleConfirm = async () => {
    if (optionIndex === null || disabled || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ optionIndex });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-violet-400/40 bg-gradient-to-br from-[#23144a] to-[#0f1638] p-5 space-y-3">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-violet-300">
          <Search className="h-3.5 w-3.5" />
          <span>{TARGET_KIND_LABEL[p.targetKind] ?? 'Detetive de Citações'}</span>
        </div>
        <blockquote className="font-quote italic text-base sm:text-xl text-white leading-relaxed border-l-2 border-[#f5c451] pl-4">
          “{p.excerpt}”
        </blockquote>
      </div>

      {/* Progressive Clues */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#fae28c]">
            Pistas ({Math.min(revealedClues, p.clues.length)}/{p.clues.length})
          </p>
          {revealedClues < p.clues.length && !disabled && (
            <button
              type="button"
              onClick={() => setRevealedClues((n) => Math.min(p.clues.length, n + 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#f5c451]/45 bg-[#f5c451]/10 px-3 py-1 text-[11px] font-semibold text-[#fae28c] hover:bg-[#f5c451]/20"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Revelar próxima pista</span>
            </button>
          )}
        </div>
        <div className="space-y-1.5">
          {p.clues.slice(0, revealedClues).map((clue, i) => (
            <div
              key={i}
              className="rounded-xl border border-white/10 bg-[#0b1330]/90 px-3.5 py-2.5 text-xs sm:text-sm text-sky-100"
            >
              <span className="font-mono text-[#f5c451] font-bold mr-2">#{i + 1}</span>
              {clue}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {p.options.map((opt, idx) => {
          const selected = optionIndex === idx;
          const revealCorrect = disabled && idx === p.correctOptionIndex;
          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || submitting}
              onClick={() => setOptionIndex(idx)}
              className={`min-h-[56px] text-left rounded-2xl border p-3.5 text-xs sm:text-sm font-semibold transition-all ${
                revealCorrect
                  ? 'bg-emerald-950/75 border-emerald-400 text-emerald-100'
                  : selected
                    ? 'bg-gradient-to-br from-[#43208a] to-[#1e2d6e] border-[#38bdf8] ring-2 ring-[#f5c451]/60 text-white'
                    : 'bg-[#0b1330]/95 border-white/15 text-slate-200 hover:border-violet-400/60'
              }`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {!disabled && (
        <button
          type="button"
          disabled={optionIndex === null || submitting}
          onClick={() => void handleConfirm()}
          className="min-h-[46px] w-full sm:w-auto rounded-2xl mm-btn-gold px-6 text-sm font-extrabold disabled:opacity-50"
        >
          {submitting ? 'Investigando...' : 'Confirmar dedução'}
        </button>
      )}
    </div>
  );
}
