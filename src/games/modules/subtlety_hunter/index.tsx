import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { ArenaChallengeItem } from '../../types';

export default function SubtletyHunterGameModule({
  challenge,
  disabled,
  onSubmit,
}: {
  challenge: ArenaChallengeItem<'subtlety_hunter'>;
  disabled: boolean;
  onSubmit: (submission: Record<string, unknown>) => Promise<void>;
}) {
  const [optionIndex, setOptionIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const p = challenge.payload;

  useEffect(() => {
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
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
        <div className="rounded-2xl border border-[#38bdf8]/40 bg-[#0d1c42]/90 p-3.5 sm:p-4 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
            Conceito A
          </p>
          <p className="font-display text-sm sm:text-lg font-extrabold text-white mt-1 leading-snug">
            {p.conceptA}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-400/40 bg-[#321431]/90 p-3.5 sm:p-4 text-center">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
            Conceito B
          </p>
          <p className="font-display text-sm sm:text-lg font-extrabold text-white mt-1 leading-snug">
            {p.conceptB}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/15 bg-[#0b1330]/90 p-4 space-y-1">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#fae28c]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{challenge.title}</span>
        </div>
        <p className="text-sm sm:text-base font-semibold text-white leading-relaxed">
          {p.question}
        </p>
      </div>

      <div className="space-y-2.5">
        {p.options.map((opt, idx) => {
          const selected = optionIndex === idx;
          const revealCorrect = disabled && idx === p.correctOptionIndex;
          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || submitting}
              onClick={() => setOptionIndex(idx)}
              className={`w-full min-h-[56px] text-left rounded-2xl border p-3.5 sm:p-4 text-xs sm:text-sm font-medium leading-snug transition-all ${
                revealCorrect
                  ? 'bg-emerald-950/75 border-emerald-400 text-emerald-100'
                  : selected
                    ? 'bg-gradient-to-br from-[#6e244d] to-[#232268] border-[#f5c451] ring-2 ring-[#38bdf8]/45 text-white'
                    : 'bg-[#0b1330]/95 border-white/15 text-slate-200 hover:border-rose-400/60'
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
          {submitting ? 'Analisando...' : 'Apontar sutileza'}
        </button>
      )}
    </div>
  );
}
