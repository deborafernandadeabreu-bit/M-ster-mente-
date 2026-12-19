import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Shield, Share2, Users } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import AdminArenaPanel from '../games/components/AdminArenaPanel';
import type { AdminOverviewPayload, UserRole } from '../types';

interface AdminViewProps {
  currentUserId: number;
  onCourseSharedCreated: () => Promise<void>;
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}

export default function AdminView({
  currentUserId,
  onCourseSharedCreated,
  onNotify,
}: AdminViewProps) {
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [courseTitle, setCourseTitle] = useState('');
  const [courseCategory, setCourseCategory] = useState('Geral');
  const [courseDesc, setCourseDesc] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/admin/overview');
      const json = (await res.json()) as AdminOverviewPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || 'Acesso negado.');
      setOverview(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar painel administrativo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleToggleRole = async (targetId: number, currentRole: UserRole) => {
    const nextRole: UserRole = currentRole === 'admin' ? 'student' : 'admin';
    try {
      const res = await authFetch(`/api/admin/users/${targetId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      if (!res.ok) throw new Error('Falha ao atualizar permissão.');
      await loadOverview();
      onNotify(`Perfil atualizado para ${nextRole === 'admin' ? 'Administrador' : 'Estudante'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao alterar papel.', 'error');
    }
  };

  const handleCreateSharedCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;
    setCreatingCourse(true);
    try {
      const res = await authFetch('/api/courses', {
        method: 'POST',
        body: JSON.stringify({
          title: courseTitle.trim(),
          category: courseCategory.trim() || 'Geral',
          description: courseDesc.trim(),
          color: 'gold',
          isShared: true,
        }),
      });
      if (!res.ok) throw new Error('Falha ao criar curso compartilhado.');
      setCourseTitle('');
      setCourseDesc('');
      await loadOverview();
      await onCourseSharedCreated();
      onNotify('Curso compartilhado criado e liberado para estudantes.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar curso.', 'error');
    } finally {
      setCreatingCourse(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        Carregando painel administrativo...
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="mm-surface rounded-2xl p-8 text-center text-sm text-rose-200">
        {error || 'Acesso restrito a administradores.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
          Administração
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Gerencie usuários, permissões e cursos compartilhados com todos os estudantes.
        </p>
      </div>

      {/* Platform KPIs */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="mm-surface rounded-2xl p-4">
          <p className="text-xs text-slate-400 mb-1">Usuários</p>
          <p className="font-mono text-2xl font-semibold text-white tabular-nums">
            {overview.users.length}
          </p>
        </div>
        <div className="mm-surface rounded-2xl p-4">
          <p className="text-xs text-slate-400 mb-1">Cursos totais</p>
          <p className="font-mono text-2xl font-semibold text-[#f5c451] tabular-nums">
            {overview.coursesCount}
          </p>
        </div>
        <div className="mm-surface rounded-2xl p-4">
          <p className="text-xs text-slate-400 mb-1">Compartilhados</p>
          <p className="font-mono text-2xl font-semibold text-[#a78bfa] tabular-nums">
            {overview.sharedCoursesCount}
          </p>
        </div>
        <div className="mm-surface rounded-2xl p-4">
          <p className="text-xs text-slate-400 mb-1">Materiais</p>
          <p className="font-mono text-2xl font-semibold text-[#22d3ee] tabular-nums">
            {overview.materialsCount}
          </p>
        </div>
        <div className="mm-surface rounded-2xl p-4">
          <p className="text-xs text-slate-400 mb-1">Questões</p>
          <p className="font-mono text-2xl font-semibold text-white tabular-nums">
            {overview.questionsCount}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Users Table */}
        <section className="lg:col-span-7 mm-surface rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800/80 flex items-center gap-2">
            <Users className="h-4 w-4 text-[#f5c451]" />
            <h2 className="font-display text-lg font-bold text-white">
              Usuários cadastrados
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#091124] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-5 py-3 font-medium">Usuário</th>
                  <th className="px-4 py-3 font-medium">Nível</th>
                  <th className="px-4 py-3 font-medium">Papel</th>
                  <th className="px-5 py-3 font-medium text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {overview.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-white">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#f5c451] tabular-nums">
                      Nv. {u.level} · {u.xp} XP
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-300">
                      {u.role === 'admin' ? 'Administrador' : 'Estudante'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {u.id === currentUserId ? (
                        <span className="text-xs text-slate-500">Você</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleToggleRole(u.id, u.role)}
                          className="min-h-[32px] rounded-lg border border-slate-700 px-3 text-xs text-slate-200 hover:border-[#f5c451] hover:text-[#f5c451] whitespace-nowrap"
                        >
                          {u.role === 'admin' ? 'Tornar estudante' : 'Tornar admin'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Create Shared Course */}
        <section className="lg:col-span-5 mm-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-800/80 pb-4">
            <Share2 className="h-4 w-4 text-[#a78bfa]" />
            <h2 className="font-display text-lg font-bold text-white">
              Criar curso compartilhado
            </h2>
          </div>

          <form onSubmit={handleCreateSharedCourse} className="space-y-3.5">
            <input
              type="text"
              required
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Título do curso compartilhado"
              className="w-full min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-800 px-3.5 text-sm text-white placeholder:text-slate-500"
            />
            <input
              type="text"
              value={courseCategory}
              onChange={(e) => setCourseCategory(e.target.value)}
              placeholder="Categoria (ex.: Concursos, ENEM, Idiomas)"
              className="w-full min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-800 px-3.5 text-sm text-white placeholder:text-slate-500"
            />
            <textarea
              value={courseDesc}
              onChange={(e) => setCourseDesc(e.target.value)}
              rows={3}
              placeholder="Descrição breve visível para todos os estudantes..."
              className="w-full rounded-xl bg-[#070d1c] border border-slate-800 p-3 text-sm text-white placeholder:text-slate-500 resize-none"
            />
            <button
              type="submit"
              disabled={creatingCourse || !courseTitle.trim()}
              className="w-full min-h-[42px] rounded-xl bg-[#a78bfa] text-[#090e1c] font-display text-sm font-semibold hover:bg-violet-300 disabled:opacity-50"
            >
              {creatingCourse ? 'Publicando...' : 'Publicar para todos os estudantes'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-800/80 flex items-start gap-2.5 text-xs text-slate-400">
            <Shield className="h-4 w-4 text-[#f5c451] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Estudantes visualizam apenas cursos compartilhados e seus próprios arquivos privados; respostas e anotações de outros alunos permanecem isoladas.
            </p>
          </div>
        </section>
      </div>

      {/* 7 New Arena Games Content & AI Generator */}
      <AdminArenaPanel onNotify={onNotify} />
    </div>
  );
}
