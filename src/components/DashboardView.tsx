import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Crown,
  HelpCircle,
  Play,
  Plus,
  Puzzle,
  Sparkles,
  Star,
  Trophy,
  UserSearch,
} from 'lucide-react';
import type {
  AchievementItem,
  AnswerItem,
  AppSection,
  ArenaGameType,
  ConceptItem,
  CourseItem,
  DisciplineColor,
  DisciplineItem,
  GameType,
  QuestionItem,
  ReviewItem,
  UserProfile,
} from '../types';
import { ARENA_GAME_REGISTRY } from '../games/registry';
import {
  CourseVisualArtwork,
  CrownBadge,
  getLevelTier,
  GlowingBrainIllustration,
} from './BrandMark';

const COURSE_CARD_THEMES: Record<
  DisciplineColor,
  { bg: string; border: string; bar: string }
> = {
  violet: {
    bg: 'from-[#561a99]/90 via-[#2a105c]/95 to-[#120b2e]',
    border: 'border-fuchsia-400/55 hover:border-fuchsia-300',
    bar: 'bg-gradient-to-r from-[#f5c451] to-[#fbe499]',
  },
  cyan: {
    bg: 'from-[#0e6b62]/85 via-[#0a3c3c]/95 to-[#081c24]',
    border: 'border-teal-400/55 hover:border-teal-300',
    bar: 'bg-gradient-to-r from-[#34d399] to-[#6ee7b7]',
  },
  sky: {
    bg: 'from-[#115a8f]/85 via-[#0c355c]/95 to-[#08182e]',
    border: 'border-sky-400/55 hover:border-sky-300',
    bar: 'bg-gradient-to-r from-[#60a5fa] to-[#7dd3fc]',
  },
  gold: {
    bg: 'from-[#6b4814]/85 via-[#332110]/95 to-[#161028]',
    border: 'border-[#f5c451]/60 hover:border-[#fae28c]',
    bar: 'bg-gradient-to-r from-[#d99f26] to-[#fae28c]',
  },
};

const GAME_TILES: Array<{
  type: GameType;
  title: string;
  subtitle: string;
  cardClass: string;
  iconBg: string;
  icon: typeof HelpCircle;
}> = [
  {
    type: 'quiz',
    title: 'Quiz',
    subtitle: 'Teste conhecimentos',
    cardClass:
      'from-[#472089] via-[#2c155b] to-[#1a1040] border-violet-400/50 hover:border-violet-300',
    iconBg: 'bg-gradient-to-b from-purple-400 to-violet-700 text-white shadow-[0_0_20px_rgba(168,85,247,0.55)]',
    icon: HelpCircle,
  },
  {
    type: 'author',
    title: 'Descubra o Autor',
    subtitle: 'Identifique o pensador',
    cardClass:
      'from-[#69441f] via-[#3e2916] to-[#201614] border-amber-400/50 hover:border-amber-300',
    iconBg: 'bg-gradient-to-b from-amber-300 to-amber-600 text-[#231506] shadow-[0_0_18px_rgba(245,196,81,0.45)]',
    icon: UserSearch,
  },
  {
    type: 'matching',
    title: 'Associação',
    subtitle: 'Relacione conceitos',
    cardClass:
      'from-[#243d91] via-[#182761] to-[#11173b] border-blue-400/50 hover:border-blue-300',
    iconBg: 'bg-gradient-to-b from-emerald-300 via-sky-400 to-amber-400 text-[#0a132b] shadow-[0_0_18px_rgba(56,189,248,0.45)]',
    icon: Puzzle,
  },
  {
    type: 'timeline',
    title: 'Linha do Tempo',
    subtitle: 'Organize os eventos',
    cardClass:
      'from-[#144f88] via-[#0e325c] to-[#0a1b36] border-sky-400/50 hover:border-sky-300',
    iconBg: 'bg-gradient-to-b from-sky-100 to-sky-400 text-[#0b2342] shadow-[0_0_18px_rgba(125,211,252,0.45)]',
    icon: Clock,
  },
  {
    type: 'challenge',
    title: 'Desafio Clínico',
    subtitle: 'Resolva casos reais',
    cardClass:
      'from-[#5a2678] via-[#33174a] to-[#1d1030] border-fuchsia-400/50 hover:border-fuchsia-300',
    iconBg: 'bg-gradient-to-b from-amber-200 to-amber-500 text-[#241504] shadow-[0_0_18px_rgba(245,196,81,0.45)]',
    icon: Crown,
  },
];

interface DashboardViewProps {
  user: UserProfile;
  courses: CourseItem[];
  disciplines: DisciplineItem[];
  concepts: ConceptItem[];
  questions: QuestionItem[];
  answers: AnswerItem[];
  reviews: ReviewItem[];
  achievements: AchievementItem[];
  onNavigate: (section: AppSection, disciplineId?: number) => void;
  onOpenGameMode: (mode: GameType | 'all') => void;
  onOpenArenaGame?: (mode: ArenaGameType | null) => void;
  onSeedStarter: () => Promise<void>;
  onOpenNewCourse: () => void;
}

export default function DashboardView({
  user,
  courses,
  disciplines,
  concepts,
  questions,
  answers,
  reviews,
  achievements,
  onNavigate,
  onOpenGameMode,
  onOpenArenaGame,
  onSeedStarter,
  onOpenNewCourse,
}: DashboardViewProps) {
  const [seeding, setSeeding] = useState(false);

  const allLessons = disciplines.flatMap((d) => d.modules.flatMap((m) => m.lessons));
  const masteredLessons = allLessons.filter((l) => l.status === 'mastered').length;
  const lessonPct =
    allLessons.length > 0 ? Math.round((masteredLessons / allLessons.length) * 100) : 0;

  const avgMastery =
    concepts.length > 0
      ? Math.round(concepts.reduce((s, c) => s + c.masteryScore, 0) / concepts.length)
      : 0;

  // Overall progress blends completed lessons + concept mastery cleanly
  const overallProgress =
    allLessons.length > 0 && concepts.length > 0
      ? Math.round((lessonPct + avgMastery) / 2)
      : allLessons.length > 0
        ? lessonPct
        : avgMastery;

  const correctAnswers = answers.filter((a) => a.isCorrect).length;
  const accuracyPct =
    answers.length > 0 ? Math.round((correctAnswers / answers.length) * 100) : 0;

  const dueReviewsCount = reviews.filter(
    (r) => new Date(r.dueAt).getTime() <= Date.now(),
  ).length;

  const featuredCourse = courses[0] ?? null;
  const tierLabel = getLevelTier(user.level);

  // Next achievement logic (real progress!)
  const unlockedCodes = new Set(achievements.map((a) => a.code));
  const nextGoal = !unlockedCodes.has('FIVE_CORRECT')
    ? {
        title: 'Acertar 5 desafios nos jogos',
        pct: Math.min(100, Math.round((correctAnswers / 5) * 100)),
      }
    : !unlockedCodes.has('LEVEL_TWO')
      ? {
          title: 'Alcançar 200 XP (Nível Prata)',
          pct: Math.min(100, Math.round((user.xp / 200) * 100)),
        }
      : !unlockedCodes.has('MASTER_CONCEPT')
        ? {
            title: 'Atingir 80% de domínio em 1 conceito',
            pct: Math.min(
              100,
              concepts.length > 0
                ? Math.round(Math.max(...concepts.map((c) => c.masteryScore)))
                : 0,
            ),
          }
        : {
            title: 'Acertar 90% nos desafios',
            pct: accuracyPct,
          };

  // Ring math (radius 50, circumference = 314.16)
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (overallProgress / 100) * circumference;

  // Evolution bar heights (visually ascending, gently weighted by real accuracy & XP)
  const baseBars = [28, 42, 56, 70, 88];
  const progressFactor = Math.max(0.55, Math.min(1.05, 0.55 + overallProgress / 220));
  const evolutionBars = baseBars.map((h, i) =>
    Math.min(96, Math.max(18, Math.round(h * progressFactor) + (i === 4 && answers.length > 0 ? 6 : 0))),
  );

  const visibleCourses = courses.slice(0, 3);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedStarter();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* CENTER MAIN COLUMN */}
      <div className="xl:col-span-9 flex flex-col gap-5">
        {/* TOP ROW: Seu progresso geral + Desafio Diário */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Seu progresso geral */}
          <section className="lg:col-span-7 mm-surface rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
            <h2 className="font-display text-lg font-bold text-white">
              Seu progresso geral
            </h2>

            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-5">
              {/* Circular Ring */}
              <div className="relative h-[126px] w-[126px] shrink-0 mx-auto sm:mx-0">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
                  <defs>
                    <linearGradient id="mmRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#f5c451" />
                      <stop offset="55%" stopColor="#5eead4" />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.16)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke="url(#mmRingGrad)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="font-display text-3xl font-extrabold text-white tabular-nums">
                    {overallProgress}%
                  </span>
                </div>
              </div>

              {/* 3 Metrics */}
              <div className="flex-1 grid grid-cols-3 gap-3 text-center sm:text-left">
                <div className="space-y-1.5">
                  <BookOpen className="h-6 w-6 text-violet-400 mx-auto sm:mx-0" />
                  <p className="text-[11px] sm:text-xs text-slate-300 leading-tight">
                    Cursos ativos
                  </p>
                  <p className="font-display text-2xl sm:text-[26px] font-bold text-white tabular-nums leading-none">
                    {courses.length}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Star className="h-6 w-6 text-[#f5c451] fill-[#f5c451] mx-auto sm:mx-0" />
                  <p className="text-[11px] sm:text-xs text-slate-300 leading-tight">
                    Pontos totais
                  </p>
                  <p className="font-display text-2xl sm:text-[26px] font-bold text-white tabular-nums leading-none">
                    {user.xp.toLocaleString('pt-BR')}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Trophy className="h-6 w-6 text-[#f5c451] mx-auto sm:mx-0" />
                  <p className="text-[11px] sm:text-xs text-slate-300 leading-tight">
                    Conquistas
                  </p>
                  <p className="font-display text-2xl sm:text-[26px] font-bold text-white tabular-nums leading-none">
                    {achievements.length}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-center font-quote italic text-xs sm:text-[13px] text-slate-200/90 pt-1">
              “O conhecimento é a chave da liberdade.”
            </p>
          </section>

          {/* Desafio Diário */}
          <section className="lg:col-span-5 mm-daily-card rounded-2xl p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between min-h-[225px]">
            <div className="relative z-10 flex items-center gap-2.5">
              <Calendar className="h-6 w-6 text-[#f5c451]" />
              <h2 className="font-display text-xl font-bold text-[#fae28c]">
                Desafio Diário
              </h2>
            </div>

            <div className="relative z-10 max-w-[62%] my-4">
              <p className="text-sm text-amber-50/95 leading-snug">
                {questions.length > 0
                  ? `Responda ${Math.min(5, questions.length)} perguntas sobre ${
                      featuredCourse ? featuredCourse.title.replace('[Exemplo] ', '') : 'seus estudos'
                    }.`
                  : dueReviewsCount > 0
                    ? `Você tem ${dueReviewsCount} conceitos esperando revisão hoje.`
                    : 'Adicione um curso ou carregue exemplos para iniciar o desafio.'}
              </p>
            </div>

            <div className="relative z-10">
              <button
                type="button"
                onClick={() => onOpenGameMode('all')}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-full mm-btn-gold font-display text-sm font-bold px-5 py-2 whitespace-nowrap"
              >
                <span>Começar Agora</span>
                <Play className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>

            <div className="pointer-events-none absolute -right-4 bottom-0 opacity-95">
              <GlowingBrainIllustration className="h-44 w-44" />
            </div>
          </section>
        </div>

        {/* MIDDLE ROW: Meus Cursos */}
        <section className="mm-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold text-white">
              Meus Cursos
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5c451] hover:text-amber-200 transition-colors whitespace-nowrap"
            >
              <span>Ver todos</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleCourses.map((course, idx) => {
              const fallbackColors: DisciplineColor[] = ['violet', 'cyan', 'sky'];
              const paletteKey = COURSE_CARD_THEMES[course.color]
                ? course.color
                : fallbackColors[idx % 3];
              const theme = COURSE_CARD_THEMES[paletteKey];

              const linkedDiscs = disciplines.filter((d) => d.courseId === course.id);
              const cLessons = linkedDiscs.flatMap((d) => d.modules.flatMap((m) => m.lessons));
              const done = cLessons.filter((l) => l.status === 'mastered').length;
              const pct = cLessons.length > 0 ? Math.round((done / cLessons.length) * 100) : 0;

              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => onNavigate('courses')}
                  className={`group rounded-2xl border bg-gradient-to-b ${theme.bg} ${theme.border} p-4 text-left flex flex-col justify-between min-h-[196px] transition-all hover:-translate-y-0.5`}
                >
                  <div className="flex items-center justify-center py-4">
                    <CourseVisualArtwork color={paletteKey} title={course.title} />
                  </div>

                  <div>
                    <p className="font-display text-base font-bold text-white truncate">
                      {course.title}
                    </p>
                    <p className="text-[11px] text-slate-300/90 mt-0.5">
                      {course.isExample ? 'Exemplo · Em andamento' : '(Em andamento)'}
                    </p>
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-black/45 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${theme.bar}`}
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-white tabular-nums shrink-0">
                        {pct}%
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Add New Course Dashed Gold Card */}
            <button
              type="button"
              onClick={onOpenNewCourse}
              className="rounded-2xl border-2 border-dashed border-[#f5c451]/55 bg-[#090d26]/70 hover:bg-[#131842]/80 hover:border-[#fae28c] p-5 flex flex-col items-center justify-center gap-3 min-h-[196px] transition-colors"
            >
              <div className="h-12 w-12 rounded-full bg-[#f5c451] text-[#171104] flex items-center justify-center shadow-[0_0_20px_rgba(245,196,81,0.45)]">
                <Plus className="h-7 w-7 stroke-[2.6]" />
              </div>
              <span className="text-sm font-semibold text-white text-center leading-tight">
                Adicionar
                <br />
                novo curso
              </span>
            </button>

            {/* Helpful Demo Loader Slot when user has fewer than 1 course */}
            {courses.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeed()}
                className="sm:col-span-1 lg:col-span-2 rounded-2xl border border-violet-400/40 bg-gradient-to-br from-[#2b155e]/70 to-[#11153a]/90 hover:border-violet-300 p-5 text-left flex flex-col justify-center gap-2 min-h-[196px] transition-colors disabled:opacity-60"
              >
                <Sparkles className="h-6 w-6 text-[#f5c451]" />
                <p className="font-display text-base font-bold text-white">
                  {seeding ? 'Carregando exemplos...' : 'Carregar dados de exemplo'}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed max-w-sm">
                  Visualize o painel completo com um curso fictício marcado como <strong>[Exemplo]</strong> e os jogos prontos para testar.
                </p>
              </button>
            )}
          </div>
        </section>

        {/* BOTTOM ROW: Jogos de Estudo */}
        <section className="mm-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Jogos de Estudo
              </h2>
              <p className="text-xs text-slate-300 mt-0.5">
                Explore os desafios e aprenda de forma divertida!
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenGameMode('all')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5c451] hover:text-amber-200 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Ver todos</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {GAME_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.type}
                  type="button"
                  onClick={() => onOpenGameMode(tile.type)}
                  className={`rounded-2xl border bg-gradient-to-b ${tile.cardClass} p-4 text-center flex flex-col items-center justify-center gap-2.5 min-h-[138px] transition-all hover:-translate-y-0.5`}
                >
                  <div
                    className={`h-11 w-11 rounded-full flex items-center justify-center ${tile.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-display text-xs sm:text-[13px] font-bold text-white leading-tight">
                      {tile.title}
                    </p>
                    <p className="text-[11px] text-slate-300/85 mt-1 leading-tight">
                      {tile.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {onOpenArenaGame && (
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#fae28c]">
                  Novos Jogos da Arena (7)
                </p>
                <button
                  type="button"
                  onClick={() => onOpenArenaGame(null)}
                  className="text-[11px] font-semibold text-sky-300 hover:text-white"
                >
                  Abrir todos →
                </button>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {ARENA_GAME_REGISTRY.map((meta) => (
                  <button
                    key={meta.id}
                    type="button"
                    onClick={() => onOpenArenaGame(meta.id)}
                    className={`min-h-[36px] px-3 rounded-xl border bg-gradient-to-r ${meta.accentGradient} ${meta.borderClass} text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-all hover:brightness-110`}
                  >
                    {meta.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* RIGHT RAIL: Sua evolução + Socrates Quote */}
      <aside className="xl:col-span-3 flex flex-col gap-5">
        <section className="mm-surface rounded-2xl p-5 flex-1 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-display text-lg font-bold text-white mb-5">
              Sua evolução
            </h2>

            {/* Ascending Gradient Bars + Golden Curve Arrow */}
            <div className="relative h-[165px] pt-6 px-1 flex items-end justify-between gap-2.5 border-b border-violet-400/20">
              <svg
                viewBox="0 0 220 90"
                className="pointer-events-none absolute inset-x-0 top-0 h-[92px] w-full"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="mmArrowGold" x1="0" y1="80" x2="210" y2="10" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#d89b22" />
                    <stop offset="60%" stopColor="#f5c451" />
                    <stop offset="100%" stopColor="#fff1b8" />
                  </linearGradient>
                </defs>
                <path
                  d="M12 72 Q 110 56 196 14"
                  stroke="url(#mmArrowGold)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <path
                  d="M180 12 L201 11 L194 31"
                  stroke="#fff1b8"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              {evolutionBars.map((height, idx) => {
                const fills = [
                  'from-[#4c1d95] to-[#7c3aed]',
                  'from-[#5b21b6] to-[#9333ea]',
                  'from-[#6d28d9] to-[#c4b5fd]',
                  'from-[#b45309] to-[#fbbf24]',
                  'from-[#d97706] to-[#fde68a]',
                ];
                return (
                  <div
                    key={idx}
                    className={`flex-1 rounded-t-md bg-gradient-to-t ${fills[idx]} shadow-[0_0_12px_rgba(168,85,247,0.2)]`}
                    style={{ height: `${height}%` }}
                  />
                );
              })}
            </div>
          </div>

          {/* Crown Tier */}
          <div className="flex items-center gap-3.5 py-2">
            <CrownBadge className="h-11 w-11 shrink-0" />
            <div>
              <p className="text-xs text-slate-300">Você está no</p>
              <p className="font-display text-lg font-extrabold text-[#fae28c] leading-tight">
                {tierLabel}
              </p>
            </div>
          </div>

          {/* Next Achievement Card */}
          <div className="rounded-xl bg-[#0a1029]/90 border border-violet-400/25 p-4 space-y-3">
            <p className="text-xs font-semibold text-white">Próxima conquista:</p>
            <div className="flex items-center gap-3">
              <Star className="h-7 w-7 text-[#f5c451] fill-[#f5c451] shrink-0 drop-shadow-[0_0_8px_rgba(245,196,81,0.5)]" />
              <p className="text-xs text-slate-200 leading-snug">{nextGoal.title}</p>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <div className="flex-1 h-2.5 rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className="h-full rounded-full mm-gold-bar"
                  style={{ width: `${Math.max(4, nextGoal.pct)}%` }}
                />
              </div>
              <span className="text-xs font-bold text-white tabular-nums shrink-0">
                {nextGoal.pct}%
              </span>
            </div>
          </div>
        </section>

        {/* Bottom Socrates Quote Card */}
        <section className="mm-quote-card rounded-2xl p-6 text-center flex flex-col items-center justify-center min-h-[168px]">
          <p className="font-quote italic text-[17px] leading-snug text-white">
            “Conhecer a si mesmo é o início de toda sabedoria.”
          </p>
          <p className="text-xs font-medium text-violet-200/90 mt-3">— Sócrates</p>
        </section>
      </aside>
    </div>
  );
}
