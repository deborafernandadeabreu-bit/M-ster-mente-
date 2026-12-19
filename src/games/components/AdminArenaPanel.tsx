import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Gamepad2, Sparkles, Trash2 } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { ARENA_GAME_MAP, ARENA_GAME_REGISTRY } from '../registry';
import type { ArenaGameType } from '../../types';
import type { ArenaChallengeItem, ArenaDifficulty } from '../types';

interface AdminMaterialOption {
  id: number;
  title: string;
  isShared: boolean;
  isExample: boolean;
}

export default function AdminArenaPanel({
  onNotify,
}: {
  onNotify: (msg: string, kind?: 'success' | 'error') => void;
}) {
  const [challenges, setChallenges] = useState<ArenaChallengeItem[]>([]);
  const [materials, setMaterials] = useState<AdminMaterialOption[]>([]);
  const [filterGame, setFilterGame] = useState<ArenaGameType | 'all'>('all');
  const [loading, setLoading] = useState(true);

  // AI generation form
  const [aiGameType, setAiGameType] = useState<ArenaGameType>('tribunal');
  const [aiMaterialId, setAiMaterialId] = useState<number | ''>('');
  const [aiDifficulty, setAiDifficulty] = useState<ArenaDifficulty>('medium');
  const [aiCount, setAiCount] = useState(3);
  const [generating, setGenerating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = filterGame !== 'all' ? `?gameType=${filterGame}` : '';
      const res = await authFetch(`/api/arena/admin/challenges${qs}`);
      const json = (await res.json()) as {
        challenges?: ArenaChallengeItem[];
        materials?: AdminMaterialOption[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || 'Erro ao carregar desafios.');
      setChallenges(json.challenges ?? []);
      const mats = json.materials ?? [];
      setMaterials(mats);
      setAiMaterialId((prev) => (prev === '' && mats.length > 0 ? mats[0].id : prev));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao carregar Arena.', 'error');
    } finally {
      setLoading(false);
    }
  }, [filterGame, onNotify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSeedExamples = async () => {
    try {
      const res = await authFetch('/api/arena/admin/seed-examples', { method: 'POST' });
      const json = (await res.json()) as { insertedCount?: number; error?: string };
      if (!res.ok) throw new Error(json.error || 'Erro ao criar exemplos.');
      onNotify(
        json.insertedCount
          ? `${json.insertedCount} desafio(s) [Exemplo] adicionados!`
          : 'Exemplos já existentes.',
      );
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao criar exemplos.', 'error');
    }
  };

  const handleGenerateAI = async (e: FormEvent) => {
    e.preventDefault();
    if (!aiMaterialId) {
      onNotify('Selecione um material enviado na Biblioteca primeiro.', 'error');
      return;
    }
    setGenerating(true);
    try {
      const res = await authFetch('/api/arena/admin/generate', {
        method: 'POST',
        body: JSON.stringify({
          gameType: aiGameType,
          materialId: Number(aiMaterialId),
          difficulty: aiDifficulty,
          count: aiCount,
        }),
      });
      const json = (await res.json()) as { count?: number; error?: string };
      if (!res.ok) throw new Error(json.error || 'Falha ao gerar desafios.');
      onNotify(`${json.count ?? 0} desafio(s) gerado(s) com IA para ${ARENA_GAME_MAP[aiGameType].title}!`);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao gerar com IA.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleTogglePublished = async (item: ArenaChallengeItem) => {
    const res = await authFetch(`/api/arena/admin/challenges/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPublished: !item.isPublished }),
    });
    if (!res.ok) {
      onNotify('Erro ao alterar publicação.', 'error');
      return;
    }
    await loadData();
    onNotify(item.isPublished ? 'Desafio ocultado dos alunos.' : 'Desafio publicado!');
  };

  const handleDelete = async (id: number) => {
    const res = await authFetch(`/api/arena/admin/challenges/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      onNotify('Erro ao excluir desafio.', 'error');
      return;
    }
    await loadData();
    onNotify('Desafio excluído.');
  };

  return (
    <section className="mm-surface rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex items-center gap-2.5">
          <Gamepad2 className="h-5 w-5 text-[#f5c451]" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Gerenciar os 7 Novos Jogos (IA + Conteúdo)
            </h2>
            <p className="text-xs text-slate-400">
              Gere desafios automaticamente a partir dos materiais enviados na Biblioteca e controle a publicação.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSeedExamples()}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-violet-400/45 bg-violet-950/40 px-3.5 text-xs font-semibold text-violet-100 hover:bg-violet-900/50 self-start sm:self-auto"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#f5c451]" />
          <span>Carregar exemplos</span>
        </button>
      </div>

      {/* AI Generator Form */}
      <form
        onSubmit={handleGenerateAI}
        className="rounded-2xl border border-[#f5c451]/30 bg-[#0b122b] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
            Modalidade
          </label>
          <select
            value={aiGameType}
            onChange={(e) => setAiGameType(e.target.value as ArenaGameType)}
            className="w-full min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-700 px-3 text-xs text-white"
          >
            {ARENA_GAME_REGISTRY.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
            Material-fonte
          </label>
          <select
            value={aiMaterialId}
            onChange={(e) => setAiMaterialId(e.target.value ? Number(e.target.value) : '')}
            className="w-full min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-700 px-3 text-xs text-white"
          >
            {materials.length === 0 ? (
              <option value="">Envie um material na Biblioteca</option>
            ) : (
              materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
            Dificuldade
          </label>
          <select
            value={aiDifficulty}
            onChange={(e) => setAiDifficulty(e.target.value as ArenaDifficulty)}
            className="w-full min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-700 px-3 text-xs text-white"
          >
            <option value="easy">Fácil</option>
            <option value="medium">Médio</option>
            <option value="hard">Difícil</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-300 mb-1">
            Quantidade
          </label>
          <select
            value={aiCount}
            onChange={(e) => setAiCount(Number(e.target.value))}
            className="w-full min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-700 px-3 text-xs text-white"
          >
            <option value={1}>1 desafio</option>
            <option value={3}>3 desafios</option>
            <option value={5}>5 desafios</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={generating || !aiMaterialId}
          className="min-h-[40px] rounded-xl mm-btn-gold px-4 text-xs font-extrabold disabled:opacity-50"
        >
          {generating ? 'Gerando...' : 'Gerar com IA'}
        </button>
      </form>

      {/* Filter & List */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterGame('all')}
          className={`min-h-[32px] px-3 rounded-lg text-[11px] font-semibold whitespace-nowrap border ${
            filterGame === 'all'
              ? 'bg-[#211b44] border-[#a78bfa] text-violet-200'
              : 'bg-[#080f1f] border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          Todos
        </button>
        {ARENA_GAME_REGISTRY.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setFilterGame(g.id)}
            className={`min-h-[32px] px-3 rounded-lg text-[11px] font-semibold whitespace-nowrap border ${
              filterGame === g.id
                ? 'bg-[#211b44] border-[#a78bfa] text-violet-200'
                : 'bg-[#080f1f] border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            {g.shortTitle}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-xs text-slate-400 py-6 text-center">
          Carregando desafios cadastrados...
        </p>
      ) : challenges.length === 0 ? (
        <p className="text-xs text-slate-400 py-6 text-center">
          Nenhum desafio encontrado. Use o botão “Carregar exemplos” ou “Gerar com IA” acima.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#091124] text-slate-400 border-b border-slate-800">
              <tr>
                <th className="px-4 py-2.5">Título</th>
                <th className="px-3 py-2.5">Jogo</th>
                <th className="px-3 py-2.5">Nível</th>
                <th className="px-3 py-2.5 text-right">XP</th>
                <th className="px-4 py-2.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {challenges.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium text-white max-w-[260px] truncate">
                    {c.title}
                  </td>
                  <td className="px-3 py-3 text-slate-300 whitespace-nowrap">
                    {ARENA_GAME_MAP[c.gameType]?.shortTitle ?? c.gameType}
                  </td>
                  <td className="px-3 py-3 text-slate-300 whitespace-nowrap">
                    {c.difficulty === 'easy'
                      ? 'Fácil'
                      : c.difficulty === 'hard'
                        ? 'Difícil'
                        : 'Médio'}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-[#f5c451] tabular-nums">
                    {c.points}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                    <button
                      type="button"
                      onClick={() => void handleTogglePublished(c)}
                      title={c.isPublished ? 'Ocultar' : 'Publicar'}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                        c.isPublished
                          ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                          : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                    >
                      {c.isPublished ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c.id)}
                      title="Excluir"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/35 bg-rose-950/30 text-rose-300 hover:bg-rose-900/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
