import { useState } from 'react';
import { BookOpen, LogIn, ShieldCheck, Trophy } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';
import { MenteMasterLogo } from './BrandMark';

const AUTH_IMAGE = '/src/assets/images/auth_navy_academy_1797622532304.jpg';

interface AuthGateProps {
  errorMessage?: string | null;
}

export default function AuthGate({ errorMessage }: AuthGateProps) {
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setLocalError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível concluir o login.';
      if (msg.includes('popup-closed-by-user')) {
        setLocalError('A janela de login foi fechada antes da confirmação.');
      } else {
        setLocalError('Não foi possível autenticar agora. Tente novamente.');
      }
      setLoading(false);
    }
  };

  const displayError = localError || errorMessage;

  return (
    <div className="min-h-screen w-full text-[#f5f3ff] flex flex-col lg:flex-row">
      {/* Left Visual Column */}
      <div className="relative lg:w-[50%] min-h-[280px] lg:min-h-screen overflow-hidden border-b lg:border-b-0 lg:border-r border-[#f5c451]/20 bg-[#090c26] flex flex-col justify-between p-8 lg:p-14">
        {!imgFailed && (
          <img
            src={AUTH_IMAGE}
            alt="Geometria em azul-marinho, dourado e roxo"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#06081c]/90 via-[#1b0d42]/65 to-[#06081c]/92"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3.5">
          <MenteMasterLogo className="h-12 w-12 shrink-0" />
          <div>
            <p className="font-brand text-xl font-bold tracking-wider mm-text-gold">
              MENTE MASTER
            </p>
            <p className="text-xs text-[#f5c451]/90 font-medium">
              Aprenda. Memorize. Domine. Evolua.
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-md pt-10 lg:pt-0">
          <h1 className="font-quote italic text-3xl lg:text-4xl text-white leading-snug mb-4">
            “Conhecer a si mesmo é o início de toda sabedoria.”
          </h1>
          <p className="text-sm text-amber-200/85 font-medium">— Sócrates</p>
        </div>
      </div>

      {/* Right Sign-In Column */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 lg:px-16">
        <div className="w-full max-w-md mm-surface-elevated rounded-2xl p-8">
          <div className="mb-7">
            <h2 className="font-display text-2xl font-bold text-white mb-2">
              Acesse sua conta
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Entre com sua conta Google para acessar seus cursos, biblioteca privada (até 50 MB), desafios e conquistas.
            </p>
          </div>

          {displayError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
            >
              {displayError}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full min-h-[48px] flex items-center justify-center gap-3 rounded-xl mm-btn-gold font-display text-sm font-bold px-6 py-3 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4 shrink-0" />
            <span>{loading ? 'Conectando...' : 'Continuar com Google'}</span>
          </button>

          <div className="mt-8 pt-6 border-t border-violet-400/20 space-y-4">
            <div className="flex items-start gap-3">
              <Trophy className="h-4 w-4 text-[#f5c451] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Aprendizagem gamificada</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Quiz, Descubra o Autor, Associação, Linha do Tempo e Desafios com XP e medalhas.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <BookOpen className="h-4 w-4 text-[#c084fc] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Biblioteca Inteligente & IA</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Envie PDFs, slides, documentos ou imagens de até 50 MB e gere jogos fiéis ao conteúdo.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ShieldCheck className="h-4 w-4 text-[#38d9c0] mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Privacidade por estudante</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Seus arquivos, anotações e resultados são isolados e autenticados no servidor.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
