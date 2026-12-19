import { useEffect, useState } from 'react';
import { Eye, Lightbulb, RotateCw } from 'lucide-react';
import type { ArenaChallengeItem } from '../../types';

export default function FlashcardsSrGameModule({
  challenge,
  disabled,
  onSubmit,
}: {
  challenge: ArenaChallengeItem<'flashcards_sr'>;
  disabled: boolean;
  onSubmit: (submission: Record<string, unknown>) => Promise<void>;
}) {
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setFlipped(false);
    setShowHint(false);
  }, [challenge.id]);

  const rate = async (quality: 'again' | 'hard' | 'good' | 'easy') => {
    if (disabled || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ quality });
    } finally {
      setSubmitting(false);
    }
  };

  const p = challenge.payload;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-teal-300">
          {p.tag || challenge.title}
        </span>
        {p.hint && !flipped && (
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#f5c451]/40 bg-[#f5c451]/10 px-2.5 py-1 text-[11px] font-semibold text-[#fae28c]"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>{showHint ? 'Ocultar pista' : 'Ver pista'}</span>
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => setFlipped((v) => !v)}
        className={`w-full min-h-[210px] rounded-3xl border p-6 sm:p-8 text-center flex flex-col items-center justify-center gap-4 transition-all duration-300 shadow-[0_14px_38px_rgba(3,7,25,0.5)] ${
          flipped
            ? 'bg-gradient-to-br from-[#0d4d4c] via-[#0e2d44] to-[#0a1632] border-teal-400/60'
            : 'bg-gradient-to-br from-[#16194a] via-[#1c1347] to-[#0b1536] border-[#38bdf8]/45'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-200/80">
          <RotateCw className="h-3.5 w-3.5" />
          <span>{flipped ? 'Resposta' : 'Pergunta · Toque para virar'}</span>
        </span>
        <p className="font-display text-lg sm:text-2xl font-bold text-white leading-snug max-w-2xl">
          {flipped ? p.back : p.front}
        </p>
        {showHint && !flipped && p.hint && (
          <p className="text-xs sm:text-sm text-[#fae28c] bg-black/25 rounded-xl px-3.5 py-2 border border-[#f5c451]/30">
            Pista: {p.hint}
          </p>
        )}
      </button>

      {!flipped && !disabled && (
        <button
          type="button"
          onClick={() => setFlipped(true)}
          className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#38bdf8]/45 bg-[#11204f] text-sm font-bold text-white hover:bg-[#192f70]"
        >
          <Eye className="h-4 w-4 text-[#38bdf8]" />
          <span>Mostrar resposta</span>
        </button>
      )}

      {flipped && !disabled && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-300 text-center">
            Como foi sua lembrança? O sistema programará a próxima revisão:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void rate('again')}
              className="min-h-[52px] rounded-2xl border border-orange-400/55 bg-orange-950/60 p-2.5 text-center hover:bg-orange-900/70"
            >
              <p className="text-xs font-bold text-orange-200">Rever</p>
              <p className="text-[10px] text-orange-300/80">10 min · 0 XP</p>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void rate('hard')}
              className="min-h-[52px] rounded-2xl border border-amber-400/55 bg-amber-950/55 p-2.5 text-center hover:bg-amber-900/60"
            >
              <p className="text-xs font-bold text-amber-200">Difícil</p>
              <p className="text-[10px] text-amber-300/80">1 dia</p>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void rate('good')}
              className="min-h-[52px] rounded-2xl border border-[#38bdf8]/55 bg-[#0e2a54] p-2.5 text-center hover:bg-[#163a70]"
            >
              <p className="text-xs font-bold text-sky-200">Bom</p>
              <p className="text-[10px] text-sky-300/80">+{challenge.points} XP</p>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void rate('easy')}
              className="min-h-[52px] rounded-2xl border border-emerald-400/55 bg-emerald-950/60 p-2.5 text-center hover:bg-emerald-900/70"
            >
              <p className="text-xs font-bold text-emerald-200">Fácil</p>
              <p className="text-[10px] text-emerald-300/80">Intervalo longo</p>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
