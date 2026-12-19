import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Crown,
  Medal,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { getLevelTier } from './BrandMark';
import type { RankingEntry, RankingPayload } from '../types';

const GAME_TYPE_LABELS: Record<string, string> = {
  quiz: 'Quiz',
  author: 'Descubra o autor',
  matching: 'Associação Master',
  timeline: 'Linha do tempo',
  essay: 'Discursiva',
  challenge: 'Desafio',
  tribunal: 'Tribunal das Ideias',
  timeline_pro: 'Linha do Tempo Master',
  flashcards_sr: 'Flashcards Espaçados',
  connection_map: 'Mapa de Conexões',
  conceptual_intruder: 'Intruso Conceitual',
  quote_detective: 'Detetive de Citações',
  subtlety_hunter: 'Caçador de Sutilezas',
};

interface RankingViewProps {
  isAdmin: boolean;
  refreshTrigger: number;
}

function AvatarBubble({ entry, sizeClass = 'h-10 w-10' }: { entry: RankingEntry; sizeClass?: string }) {
  const initial = (entry.name || 'E').slice(0, 1).toUpperCase();
  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden border-2 border-[#f5c451]/45 bg-gradient-to-br from-[#3b1d78] to-[#121942] flex items-center justify-center shrink-0`}
    >
      {entry.photoUrl ? (
        <img
          src={entry.photoUrl}
          alt={entry.name}
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="font-display font-bold text-sm text-[#fae28c]">{initial}</span>
      )}
    </div>
  );
}

export default function RankingView({ isAdmin, refreshTrigger }: RankingViewProps) {
  const [data, setData] = useState<RankingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRanking = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/ranking');
      const json = (await res.json()) as RankingPayload & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Não foi possível carregar o ranking.');
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar ranking.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRanking(false);
  }, [loadRanking, refreshTrigger]);

  if (loading && !data) {
    return (
      <div className="py-20 text-center text-sm text-slate-300">
        Carregando ranking real dos participantes...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="mm-surface rounded-2xl p-8 text-center space-y-3">
        <p className="text-sm text-rose-200">{error}</p>
        <button
          type="button"
          onClick={() => void loadRanking(true)}
          className="min-h-[38px] rounded-xl mm-btn-gold px-4 text-xs font-bold"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const entries = data?.entries ?? [];
  const topThree = entries.slice(0, 3);
  const myEntry = data?.currentUserEntry ?? null;
  const adminSummary = isAdmin ? data?.adminSummary : undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-white flex items-center gap-2.5">
            <Trophy className="h-7 w-7 text-[#f5c451] shrink-0" />
            <span>Ranking Master</span>
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Classificação real baseada no XP acumulado em partidas e revisões. Atualizado automaticamente após cada desafio.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => void loadRanking(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[40px] rounded-xl border border-[#f5c451]/40 bg-[#12163b] px-4 text-xs font-semibold text-[#fae28c] hover:bg-[#1c2052] disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Atualizando...' : 'Atualizar'}</span>
        </button>
      </div>

      {/* Participant's Own Position */}
      {myEntry && (
        <section
          aria-label="Sua posição no ranking"
          className="relative overflow-hidden rounded-3xl border border-[#f5c451]/50 bg-gradient-to-r from-[#281652] via-[#131942] to-[#2e2212] p-5 sm:p-6 shadow-[0_12px_36px_rgba(3,7,25,0.55)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#fae28c] to-[#c98e1e] text-[#221403] flex flex-col items-center justify-center shrink-0 shadow-[0_0_24px_rgba(245,196,81,0.35)]">
                <span className="text-[10px] font-bold uppercase leading-none">Posição</span>
                <span className="font-mono text-xl font-extrabold leading-tight tabular-nums">
                  {myEntry.position}º
                </span>
              </div>
              <AvatarBubble entry={myEntry} sizeClass="h-12 w-12" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#fae28c]">
                  Sua posição atual
                </p>
                <p className="font-display text-lg font-bold text-white truncate">
                  {myEntry.name}
                </p>
                <p className="text-xs text-sky-200/85">
                  Nível {myEntry.level} · {getLevelTier(myEntry.level)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-4 text-center sm:text-right">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-300">XP</p>
                <p className="font-mono text-lg sm:text-xl font-extrabold text-[#f5c451] tabular-nums">
                  {myEntry.xp.toLocaleString('pt-BR')}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-300">Acertos</p>
                <p className="font-mono text-lg sm:text-xl font-extrabold text-emerald-300 tabular-nums">
                  {myEntry.correctAnswers}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-300">Precisão</p>
                <p className="font-mono text-lg sm:text-xl font-extrabold text-[#38bdf8] tabular-nums">
                  {myEntry.accuracyPct}%
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Top 3 Podium */}
      {topThree.length > 0 && (
        <section
          aria-label="Pódio dos líderes"
          className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
        >
          {topThree.map((entry, idx) => {
            const styles = [
              {
                border: 'border-[#f5c451]/65',
                bg: 'from-[#3b2910] via-[#1c173d] to-[#0c1230]',
                badge: 'bg-gradient-to-b from-[#fae28c] to-[#d99f26] text-[#221403]',
                icon: Crown,
                label: '1º lugar',
              },
              {
                border: 'border-slate-300/45',
                bg: 'from-[#232b4a] via-[#14193a] to-[#0a1029]',
                badge: 'bg-gradient-to-b from-slate-100 to-slate-400 text-slate-900',
                icon: Medal,
                label: '2º lugar',
              },
              {
                border: 'border-amber-600/50',
                bg: 'from-[#362019] via-[#181533] to-[#0a1029]',
                badge: 'bg-gradient-to-b from-amber-500 to-amber-700 text-white',
                icon: Award,
                label: '3º lugar',
              },
            ][idx];
            const Icon = styles.icon;
            return (
              <div
                key={entry.userId}
                className={`rounded-3xl border ${styles.border} bg-gradient-to-br ${styles.bg} p-5 flex flex-col items-center text-center gap-3 shadow-[0_10px_28px_rgba(3,7,25,0.45)] ${
                  entry.isCurrentUser ? 'ring-2 ring-[#38bdf8]/60' : ''
                }`}
              >
                <div
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-extrabold ${styles.badge}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{styles.label}</span>
                </div>
                <AvatarBubble entry={entry} sizeClass="h-14 w-14" />
                <div className="min-w-0 w-full">
                  <p className="font-display text-base font-bold text-white truncate">
                    {entry.name}
                    {entry.isCurrentUser ? ' (Você)' : ''}
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Nível {entry.level} · {getLevelTier(entry.level)}
                  </p>
                </div>
                <div className="pt-1 border-t border-white/10 w-full flex items-center justify-between text-xs">
                  <span className="text-slate-300 tabular-nums">
                    {entry.achievementsCount} conquistas
                  </span>
                  <span className="font-mono text-sm font-extrabold text-[#f5c451] tabular-nums">
                    {entry.xp.toLocaleString('pt-BR')} XP
                  </span>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Full Leaderboard */}
      <section className="mm-surface rounded-3xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#f5c451]" />
            <h2 className="font-display text-lg font-bold text-white">
              Classificação geral
            </h2>
          </div>
          <span className="text-xs text-slate-400 tabular-nums">
            {data?.totalParticipants ?? 0} participante(s)
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Nenhum participante registrado ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#091124] text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-4 sm:px-5 py-3 font-semibold">#</th>
                  <th className="px-3 sm:px-4 py-3 font-semibold">Participante</th>
                  <th className="px-3 sm:px-4 py-3 font-semibold">Nível</th>
                  <th className="px-3 sm:px-4 py-3 font-semibold text-right">XP</th>
                  <th className="hidden sm:table-cell px-4 py-3 font-semibold text-right">
                    Acertos
                  </th>
                  <th className="hidden md:table-cell px-5 py-3 font-semibold text-right">
                    Conquistas
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {entries.map((entry) => (
                  <tr
                    key={entry.userId}
                    className={
                      entry.isCurrentUser
                        ? 'bg-[#211b44]/65'
                        : 'hover:bg-white/[0.03] transition-colors'
                    }
                  >
                    <td className="px-4 sm:px-5 py-3.5 font-mono text-sm font-bold text-[#fae28c] tabular-nums whitespace-nowrap">
                      {entry.position}º
                    </td>
                    <td className="px-3 sm:px-4 py-3.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <AvatarBubble entry={entry} sizeClass="h-9 w-9" />
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {entry.name}
                            {entry.isCurrentUser && (
                              <span className="ml-1.5 text-[11px] font-medium text-[#38bdf8]">
                                (Você)
                              </span>
                            )}
                          </p>
                          {isAdmin && entry.email && (
                            <p className="text-[11px] text-slate-400 truncate">
                              {entry.email}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-3 sm:px-4 py-3.5 text-xs text-slate-200 whitespace-nowrap tabular-nums">
                      Nv. {entry.level}
                    </td>
                    <td className="px-3 sm:px-4 py-3.5 text-right font-mono text-sm font-extrabold text-[#f5c451] whitespace-nowrap tabular-nums">
                      {entry.xp.toLocaleString('pt-BR')}
                    </td>
                    <td className="hidden sm:table-cell px-4 py-3.5 text-right text-xs text-emerald-300 tabular-nums whitespace-nowrap">
                      {entry.correctAnswers}/{entry.totalAnswers} ({entry.accuracyPct}%)
                    </td>
                    <td className="hidden md:table-cell px-5 py-3.5 text-right text-xs text-violet-200 tabular-nums whitespace-nowrap">
                      {entry.achievementsCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Admin Overall Performance View */}
      {isAdmin && adminSummary && (
        <section
          aria-label="Desempenho geral da plataforma"
          className="rounded-3xl border border-[#a855f7]/35 bg-gradient-to-br from-[#14103a] via-[#0c1433] to-[#08152e] p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center gap-2.5 border-b border-white/10 pb-3.5">
            <Shield className="h-5 w-5 text-[#f5c451]" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Visão Geral do Administrador
              </h2>
              <p className="text-xs text-slate-300">
                Desempenho agregado de todos os participantes (visível apenas para administradores).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-white/10 bg-[#090f28]/80 p-4">
              <p className="text-[11px] text-slate-400">XP total da plataforma</p>
              <p className="font-mono text-2xl font-extrabold text-[#f5c451] tabular-nums mt-1">
                {adminSummary.totalXpPlatform.toLocaleString('pt-BR')}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#090f28]/80 p-4">
              <p className="text-[11px] text-slate-400">Média de XP / aluno</p>
              <p className="font-mono text-2xl font-extrabold text-[#38bdf8] tabular-nums mt-1">
                {adminSummary.avgXpPerUser.toLocaleString('pt-BR')}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#090f28]/80 p-4">
              <p className="text-[11px] text-slate-400">Tentativas totais</p>
              <p className="font-mono text-2xl font-extrabold text-white tabular-nums mt-1">
                {adminSummary.totalAnswers.toLocaleString('pt-BR')}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#090f28]/80 p-4">
              <p className="text-[11px] text-slate-400">Taxa geral de acerto</p>
              <p className="font-mono text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
                {adminSummary.overallAccuracyPct}%
              </p>
            </div>
          </div>

          {adminSummary.byGameType.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-200">
                <BarChart3 className="h-4 w-4 text-[#a855f7]" />
                <span>Desempenho por modalidade</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {adminSummary.byGameType.map((item) => (
                  <div
                    key={item.gameType}
                    className="rounded-2xl border border-white/10 bg-[#090f28]/70 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {GAME_TYPE_LABELS[item.gameType] ?? item.gameType}
                      </span>
                      <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
                        {item.accuracyPct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] via-[#a855f7] to-[#f5c451]"
                        style={{ width: `${Math.max(3, item.accuracyPct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                      <span>
                        {item.correct}/{item.attempts} acertos
                      </span>
                      <span className="text-[#fae28c] font-mono">{item.totalXp} XP</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-1">
            <Sparkles className="h-3.5 w-3.5 text-[#f5c451] shrink-0" />
            <span>
              Os emails são exibidos exclusivamente nesta visão administrativa; estudantes veem apenas nome, nível, XP e conquistas.
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
