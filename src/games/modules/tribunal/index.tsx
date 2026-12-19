import { useEffect, useState } from 'react';
import { Scale } from 'lucide-react';
import type { ArenaChallengeItem } from '../../types';

export default function TribunalGameModule({
  challenge,
  disabled,
  onSubmit,
}: {
  challenge: ArenaChallengeItem<'tribunal'>;
  disabled: boolean;
  onSubmit: (submission: Record<string, unknown>) => Promise<void>;
}) {
  const [errorIndex, setErrorIndex] = useState<number | null>(null);
  const [correctionIndex, setCorrectionIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setErrorIndex(null);
    setCorrectionIndex(null);
  }, [challenge.id]);

  const p = challenge.payload;

  const handleConfirm = async () => {
    if (errorIndex === null || correctionIndex === null || disabled || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ errorIndex, correctionIndex });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-fuchsia-400/35 bg-[#120e33]/90 p-4 sm:p-5 space-y-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-fuchsia-300">
          <Scale className="h-3.5 w-3.5" />
          <span>{challenge.title}</span>
        </div>
        <p className="text-sm sm:text-base font-medium text-white leading-relaxed">
          “{p.statement}”
        </p>
        {p.context && <p className="text-xs text-slate-400">{p.context}</p>}
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-wider text-[#fae28c]">
          1. Identifique o erro na afirmação
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {p.errorOptions.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={disabled || submitting}
              onClick={() => setErrorIndex(idx)}
              className={`min-h-[56px] text-left rounded-2xl border p-3.5 text-xs sm:text-sm font-medium transition-all ${
                errorIndex === idx
                  ? 'bg-gradient-to-br from-[#43208a] to-[#1e2d6e] border-[#38bdf8] ring-2 ring-[#f5c451]/60 text-white'
                  : 'bg-[#0b1330]/90 border-white/15 text-slate-200 hover:border-fuchsia-400/60'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
          2. Escolha a correção correta
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {p.correctionOptions.map((opt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={disabled || submitting}
              onClick={() => setCorrectionIndex(idx)}
              className={`min-h-[56px] text-left rounded-2xl border p-3.5 text-xs sm:text-sm font-medium transition-all ${
                correctionIndex === idx
                  ? 'bg-gradient-to-br from-[#0e4e6e] to-[#1d2d6e] border-[#f5c451] ring-2 ring-[#38bdf8]/50 text-white'
                  : 'bg-[#0b1330]/90 border-white/15 text-slate-200 hover:border-sky-400/60'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>

      {disabled && p.correctedStatement && (
        <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/30 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-1">
            Versão corrigida
          </p>
          <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
            {p.correctedStatement}
          </p>
        </div>
      )}

      {!disabled && (
        <button
          type="button"
          disabled={errorIndex === null || correctionIndex === null || submitting}
          onClick={() => void handleConfirm()}
          className="min-h-[46px] w-full sm:w-auto rounded-2xl mm-btn-gold px-6 text-sm font-extrabold disabled:opacity-50"
        >
          {submitting ? 'Julgando...' : 'Proferir veredito'}
        </button>
      )}
    </div>
  );
}
