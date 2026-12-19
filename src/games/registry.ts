import type { ArenaGameType } from '../types';
import type { ArenaGameMeta } from './types';

export const ARENA_GAME_REGISTRY: ArenaGameMeta[] = [
  {
    id: 'tribunal',
    title: 'Tribunal das Ideias',
    shortTitle: 'Tribunal',
    subtitle: 'Identifique o erro e corrija',
    description:
      'Analise afirmações e argumentos, aponte exatamente onde está a falha e selecione a correção correta.',
    accentGradient: 'from-[#5a1f7a] via-[#2c155b] to-[#11153a]',
    borderClass: 'border-fuchsia-400/50 hover:border-fuchsia-300',
    badgeClass: 'bg-fuchsia-500/20 border-fuchsia-400/40 text-fuchsia-200',
    defaultPoints: { easy: 20, medium: 30, hard: 40 },
  },
  {
    id: 'timeline_pro',
    title: 'Linha do Tempo',
    shortTitle: 'Linha do Tempo',
    subtitle: 'Ordem cronológica ou lógica',
    description:
      'Organize acontecimentos históricos, teorias e etapas de processos na sequência correta.',
    accentGradient: 'from-[#104f87] via-[#0e325c] to-[#081933]',
    borderClass: 'border-sky-400/50 hover:border-sky-300',
    badgeClass: 'bg-sky-500/20 border-sky-400/40 text-sky-200',
    defaultPoints: { easy: 20, medium: 30, hard: 40 },
  },
  {
    id: 'flashcards_sr',
    title: 'Flashcards Espaçados',
    shortTitle: 'Flashcards',
    subtitle: 'Revisão inteligente programada',
    description:
      'Cartões com repetição espaçada que se ajustam automaticamente ao seu desempenho individual.',
    accentGradient: 'from-[#0d6460] via-[#0a3c3c] to-[#081a2a]',
    borderClass: 'border-teal-400/50 hover:border-teal-300',
    badgeClass: 'bg-teal-500/20 border-teal-400/40 text-teal-200',
    defaultPoints: { easy: 10, medium: 15, hard: 20 },
  },
  {
    id: 'connection_map',
    title: 'Mapa de Conexões',
    shortTitle: 'Conexões',
    subtitle: 'Relacione e justifique',
    description:
      'Conecte conceitos relacionados e escolha a justificativa lógica que explica cada vínculo.',
    accentGradient: 'from-[#263f96] via-[#182761] to-[#10163b]',
    borderClass: 'border-indigo-400/50 hover:border-indigo-300',
    badgeClass: 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200',
    defaultPoints: { easy: 20, medium: 30, hard: 40 },
  },
  {
    id: 'conceptual_intruder',
    title: 'Intruso Conceitual',
    shortTitle: 'Intruso',
    subtitle: 'Descubra o elemento fora do grupo',
    description:
      'Aponte qual conceito, autor ou elemento não pertence ao conjunto e justifique sua escolha.',
    accentGradient: 'from-[#6b3c17] via-[#3c2313] to-[#1b142c]',
    borderClass: 'border-amber-400/50 hover:border-amber-300',
    badgeClass: 'bg-amber-500/20 border-amber-400/40 text-amber-200',
    defaultPoints: { easy: 15, medium: 25, hard: 35 },
  },
  {
    id: 'quote_detective',
    title: 'Detetive de Citações',
    shortTitle: 'Citações',
    subtitle: 'Pistas, autores e obras',
    description:
      'Identifique autores, obras, teorias e conceitos a partir de trechos curtos e pistas progressivas.',
    accentGradient: 'from-[#4f2885] via-[#2b1859] to-[#0f1738]',
    borderClass: 'border-violet-400/50 hover:border-violet-300',
    badgeClass: 'bg-violet-500/20 border-violet-400/40 text-violet-200',
    defaultPoints: { easy: 20, medium: 30, hard: 40 },
  },
  {
    id: 'subtlety_hunter',
    title: 'Caçador de Sutilezas',
    shortTitle: 'Sutilezas',
    subtitle: 'Diferenças finas entre conceitos',
    description:
      'Distinga conceitos parecidos, identifique definições imprecisas e evite armadilhas conceituais.',
    accentGradient: 'from-[#6e244d] via-[#3c1637] to-[#141236]',
    borderClass: 'border-rose-400/50 hover:border-rose-300',
    badgeClass: 'bg-rose-500/20 border-rose-400/40 text-rose-200',
    defaultPoints: { easy: 20, medium: 30, hard: 45 },
  },
];

export const ARENA_GAME_MAP: Record<ArenaGameType, ArenaGameMeta> =
  ARENA_GAME_REGISTRY.reduce(
    (acc, meta) => {
      acc[meta.id] = meta;
      return acc;
    },
    {} as Record<ArenaGameType, ArenaGameMeta>,
  );
