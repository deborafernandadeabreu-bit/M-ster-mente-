import { useEffect, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import type { ArenaChallengeItem } from '../../types';

export default function ConceptualIntruderGameModule({
  challenge,
  disabled,
  onSubmit,
}: {
  challenge: ArenaChallengeItem<'conceptual_intruder'>;
  disabled: boolean;
  onSubmit: (submission: Record<string, unknown>) => Promise<void>;
}) {
  const [intruderId, setIntruderId] = useState<string | null>(null);
  const [reasonIndex, setReasonIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const p = challenge.payload;

  useEffect(() => {
    setIntruderId(null);
    setReasonIndex(null);
  }, [challenge.id]);

  const handleConfirm = async () => {
    if (!intruderId || reasonIndex === null || disabled || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ intruderId, reasonIndex });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-amber-400/35 bg-[#291b14]/85 p-4 space-y-1">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
          <HelpCircle className="h-3.5 w-3.5" />
          <span>{challenge.title}</span>
        </div>
        <p className="text-xs sm:text-sm font-medium text-white">
          Grupo: <strong>{p.groupTheme}</strong>
        </p>
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-wider text-[#fae28c]">
          1. Toque no elemento intruso (não pertence ao grupo)
        </p>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          {p.items.map((item) => {
            const selected = intruderId === item.id;
            const revealCorrect = disabled && item.id === p.intruderId;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled || submitting}
                onClick={() => setIntruderId(item.id)}
                className={`min-h-[82px] text-left rounded-2xl border p-3.5 sm:p-4 transition-all space-y-1 ${
                  revealCorrect
                    ? 'bg-emerald-950/75 border-emerald-400 text-emerald-100'
                    : selected
                      ? 'bg-gradient-to-br from-[#6b3c17] to-[#311f76] border-[#f5c451] ring-2 ring-[#f5c451]/55 text-white'
                      : 'bg-[#0b1330]/95 border-white/15 text-slate-100 hover:border-amber-400/60'
                }`}
              >
                <p className="text-xs sm:text-sm font-bold leading-snug">{item.label}</p>
                {item.detail && (
                  <p className="text-[11px] text-slate-300/85 leading-snug">
                    {item.detail}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
          2. Justifique por que ele é o intruso
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {p.reasonOptions.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={disabled || submitting}
              onClick={() => setReasonIndex(idx)}
              className={`min-h-[54px] text-left rounded-2xl border p-3.5 text-xs sm:text-sm font-medium transition-all ${
                reasonIndex === idx
                  ? 'bg-gradient-to-br from-[#0e4e6e] to-[#1e2d6e] border-[#38bdf8] text-white'
                  : 'bg-[#0b1330]/90 border-white/15 text-slate-200 hover:border-sky-400/60'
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
          disabled={!intruderId || reasonIndex === null || submitting}
          onClick={() => void handleConfirm()}
          className="min-h-[46px] w-full sm:w-auto rounded-2xl mm-btn-gold px-6 text-sm font-extrabold disabled:opacity-50"
        >
          {submitting ? 'Verificando...' : 'Confirmar intruso'}
        </button>
      )}
    </div>
  );
}
