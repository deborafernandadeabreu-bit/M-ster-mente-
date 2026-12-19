import { useState, type FormEvent } from 'react';
import { Award, Lock, Save, User as UserIcon } from 'lucide-react';
import type { AchievementItem, UserProfile } from '../types';

interface ProfileViewProps {
  user: UserProfile;
  achievements: AchievementItem[];
  onSaveProfile: (input: {
    name: string;
    bio: string;
    goalHoursWeek: number;
  }) => Promise<void>;
}

export default function ProfileView({
  user,
  achievements,
  onSaveProfile,
}: ProfileViewProps) {
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  const [goalHours, setGoalHours] = useState(String(user.goalHoursWeek));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({
        name: name.trim() || user.name,
        bio: bio.trim(),
        goalHoursWeek: Math.max(1, Math.min(80, Number(goalHours) || 12)),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
          Perfil individual
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Personalize sua meta semanal, acompanhe sua evolução e confira suas conquistas.
        </p>
      </div>

      <section className="mm-surface rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-[#161c36] border border-[#f5c451]/40 flex items-center justify-center shrink-0">
            <UserIcon className="h-6 w-6 text-[#f5c451]" />
          </div>
          <div>
            <p className="font-display text-lg font-bold text-white">{user.name}</p>
            <p className="text-xs text-slate-400">
              {user.email} · {user.role === 'admin' ? 'Administrador' : 'Estudante'}
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <p className="font-mono text-xl font-bold text-[#f5c451] tabular-nums">
            Nível {user.level}
          </p>
          <p className="text-xs text-slate-400 tabular-nums">{user.xp} XP acumulados</p>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="mm-surface rounded-2xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Nome de exibição
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[42px] rounded-xl bg-[#070d1c] border border-slate-800 px-3.5 text-sm text-white focus:border-[#f5c451] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Objetivo de estudo / bio
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            placeholder="Ex.: Preparação para concursos e aprofundamento em lógica aplicada."
            className="w-full rounded-xl bg-[#070d1c] border border-slate-800 p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#f5c451] focus:outline-none resize-none"
          />
        </div>

        <div className="max-w-[200px]">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">
            Meta semanal (horas)
          </label>
          <input
            type="number"
            min={1}
            max={80}
            value={goalHours}
            onChange={(e) => setGoalHours(e.target.value)}
            className="w-full min-h-[42px] rounded-xl bg-[#070d1c] border border-slate-800 px-3.5 text-sm text-white tabular-nums focus:border-[#f5c451] focus:outline-none"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#f5c451] text-[#090e1c] font-display text-sm font-semibold px-6 hover:bg-amber-300 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Salvando...' : 'Salvar perfil'}</span>
          </button>
        </div>
      </form>

      <section className="mm-surface rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#f5c451]" />
          <h2 className="font-display text-base font-bold text-white">
            Medalhas conquistadas ({achievements.length})
          </h2>
        </div>
        {achievements.length === 0 ? (
          <p className="text-xs text-slate-500">Nenhuma medalha desbloqueada ainda.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {achievements.map((a) => (
              <div
                key={a.id}
                className="rounded-xl bg-[#080f1f] border border-slate-800 p-3.5"
              >
                <p className="text-sm font-semibold text-[#f5c451]">{a.title}</p>
                <p className="text-xs text-slate-400 mt-1">{a.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-start gap-2.5 text-xs text-slate-500 px-1">
        <Lock className="h-4 w-4 text-[#a78bfa] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Seus arquivos, histórico de respostas, revisões e anotações no Caderno Master são privados e verificados por token autenticado em todas as rotas da API.
        </p>
      </div>
    </div>
  );
}
