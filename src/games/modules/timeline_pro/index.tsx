import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Clock } from 'lucide-react';
import type { ArenaChallengeItem } from '../../types';

export default function TimelineProGameModule({
  challenge,
  disabled,
  onSubmit,
}: {
  challenge: ArenaChallengeItem<'timeline_pro'>;
  disabled: boolean;
  onSubmit: (submission: Record<string, unknown>) => Promise<void>;
}) {
  const [ordered, setOrdered] = useState(challenge.payload.events);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const copy = [...challenge.payload.events];
    if (copy.length > 1) {
      // Deterministic shuffle so it never starts already solved
      const first = copy.shift()!;
      copy.push(first);
    }
    setOrdered(copy);
  }, [challenge.id]);

  const move = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= ordered.length || disabled) return;
    const copy = [...ordered];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setOrdered(copy);
  };

  const handleConfirm = async () => {
    if (disabled || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ orderedIds: ordered.map((e) => e.id) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-sky-400/30 bg-[#0b1738]/90 p-4 space-y-1">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-300">
          <Clock className="h-3.5 w-3.5" />
          <span>
            {challenge.payload.orderingKind === 'logical'
              ? 'Ordem lógica'
              : 'Ordem cronológica'}
          </span>
        </div>
        <h3 className="text-sm sm:text-base font-bold text-white">{challenge.title}</h3>
        <p className="text-xs text-slate-300">
          Use as setas para organizar do primeiro ao último item.
        </p>
      </div>

      <div className="space-y-2.5">
        {ordered.map((ev, idx) => (
          <div
            key={ev.id}
            className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#0c1433]/95 p-3.5 sm:p-4 shadow-md"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#38bdf8] to-[#7c3aed] text-white font-mono text-xs font-extrabold flex items-center justify-center shrink-0">
                {idx + 1}º
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-white leading-snug">
                  {ev.label}
                </p>
                {disabled && (
                  <p className="text-[11px] font-mono text-[#fae28c] mt-0.5">
                    {ev.marker}
                  </p>
                )}
              </div>
            </div>
            {!disabled && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Mover para cima"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  className="h-9 w-9 rounded-xl border border-white/15 bg-[#121c47] inline-flex items-center justify-center text-sky-200 hover:border-[#38bdf8] disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Mover para baixo"
                  disabled={idx === ordered.length - 1}
                  onClick={() => move(idx, 1)}
                  className="h-9 w-9 rounded-xl border border-white/15 bg-[#121c47] inline-flex items-center justify-center text-sky-200 hover:border-[#38bdf8] disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {!disabled && (
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleConfirm()}
          className="min-h-[46px] w-full sm:w-auto rounded-2xl mm-btn-gold px-6 text-sm font-extrabold disabled:opacity-50"
        >
          {submitting ? 'Verificando...' : 'Confirmar sequência'}
        </button>
      )}
    </div>
  );
}
