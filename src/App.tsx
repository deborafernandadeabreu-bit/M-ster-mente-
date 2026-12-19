import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bell,
  BookOpen,
  ChevronDown,
  Crown,
  Gamepad2,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  Settings,
  Shield,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase';
import AuthGate from './components/AuthGate';
import DashboardView from './components/DashboardView';
import CoursesView from './components/CoursesView';
import GamesView, { type QuestionRotationNotice } from './components/GamesView';
import RankingView from './components/RankingView';
import ReviewsView from './components/ReviewsView';
import NotebookView from './components/NotebookView';
import SmartLibraryAndTutor from './components/SmartLibraryAndTutor';
import AdminView from './components/AdminView';
import ProfileView from './components/ProfileView';
import { CrownBadge, getLevelTier, MenteMasterLogo } from './components/BrandMark';
import type {
  AchievementItem,
  AppSection,
  ArenaGameType,
  DashboardPayload,
  DisciplineColor,
  GameType,
  LessonStatus,
  MaterialItem,
  NotebookEntryItem,
  NotebookEntryType,
  TutorEvaluationItem,
} from './types';

const COURSE_COLORS: Array<{ value: DisciplineColor; label: string; dot: string }> = [
  { value: 'violet', label: 'Roxo Real', dot: 'bg-purple-400' },
  { value: 'cyan', label: 'Esmeralda', dot: 'bg-teal-400' },
  { value: 'sky', label: 'Azul Safira', dot: 'bg-sky-400' },
  { value: 'gold', label: 'Dourado', dot: 'bg-[#f5c451]' },
];

export default function App() {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [section, setSection] = useState<AppSection>('dashboard');
  const [librarySubTab, setLibrarySubTab] = useState<'docs' | 'notebook'>('docs');
  const [focusDisciplineId, setFocusDisciplineId] = useState<number | null>(null);
  const [selectedGameMode, setSelectedGameMode] = useState<GameType | 'all'>('all');
  const [openArenaTab, setOpenArenaTab] = useState(false);
  const [selectedArenaGame, setSelectedArenaGame] = useState<ArenaGameType | null>(null);

  // Shell popovers & mobile drawer
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // New Course Modal
  const [showNewCourseModal, setShowNewCourseModal] = useState(false);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCategory, setCourseCategory] = useState('Geral');
  const [courseColor, setCourseColor] = useState<DisciplineColor>('violet');
  const [courseDesc, setCourseDesc] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);

  // Toast & Achievement / Source Question Rotation
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);
  const [rotationNotice, setRotationNotice] = useState<QuestionRotationNotice | null>(null);
  const [syncingSources, setSyncingSources] = useState(false);
  const [autoSyncSources, setAutoSyncSources] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mm_auto_sync_sources');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const handleToggleAutoSyncSources = useCallback((enabled: boolean) => {
    setAutoSyncSources(enabled);
    try {
      localStorage.setItem('mm_auto_sync_sources', String(enabled));
    } catch {
      // ignore storage errors
    }
  }, []);

  const notify = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3800);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoadingData(true);
    setLoadError(null);
    try {
      const res = await authFetch('/api/dashboard');
      const json = (await res.json()) as DashboardPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || 'Falha ao carregar seus dados.');
      setData(json);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Erro de conexão com o servidor.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        void loadDashboard();
      } else {
        setData(null);
      }
    });
    return () => unsub();
  }, [loadDashboard]);

  const handleNavigate = (next: AppSection, disciplineId?: number) => {
    setSection(next);
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setUserMenuOpen(false);
    if (typeof disciplineId === 'number') setFocusDisciplineId(disciplineId);
  };

  const handleOpenGameMode = (mode: GameType | 'all') => {
    setOpenArenaTab(false);
    setSelectedArenaGame(null);
    setSelectedGameMode(mode);
    handleNavigate('games');
  };

  const handleOpenArenaGame = (mode: ArenaGameType | null) => {
    setOpenArenaTab(true);
    setSelectedArenaGame(mode);
    handleNavigate('games');
  };

  const triggerQuestionRotation = useCallback(
    async (newAchievements?: AchievementItem[]) => {
      if (!newAchievements || newAchievements.length === 0) return;
      const latest = newAchievements[newAchievements.length - 1];
      setRotationNotice({
        active: true,
        achievementTitle: latest.title,
        refreshedCount: null,
        reason: null,
      });
      notify(`Conquista desbloqueada: ${latest.title}! Renovando perguntas...`);
      try {
        const res = await authFetch('/api/ai/rotate-questions', {
          method: 'POST',
          body: JSON.stringify({
            achievementCode: latest.code,
            achievementTitle: latest.title,
          }),
        });
        const json = (await res.json()) as {
          refreshed?: boolean;
          count?: number;
          reason?: string;
          achievementTitle?: string;
          message?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error || 'Não foi possível renovar as perguntas.');
        }
        if (json.refreshed) {
          await loadDashboard();
          setRotationNotice({
            active: false,
            achievementTitle: json.achievementTitle ?? latest.title,
            refreshedCount: json.count ?? 0,
            reason: null,
          });
          notify(
            `Conquista "${latest.title}": ${json.count ?? 0} novas perguntas baseadas no seu material!`,
          );
        } else {
          setRotationNotice({
            active: false,
            achievementTitle: json.achievementTitle ?? latest.title,
            refreshedCount: null,
            reason: json.reason ?? 'no_materials',
          });
          if (json.message) {
            notify(json.message);
          }
        }
      } catch (err) {
        setRotationNotice(null);
        notify(
          err instanceof Error
            ? err.message
            : 'Erro ao renovar perguntas com base no material.',
          'error',
        );
      }
    },
    [loadDashboard, notify],
  );

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;
    setCreatingCourse(true);
    try {
      const res = await authFetch('/api/courses', {
        method: 'POST',
        body: JSON.stringify({
          title: courseTitle.trim(),
          category: courseCategory.trim() || 'Geral',
          color: courseColor,
          description: courseDesc.trim(),
        }),
      });
      const json = (await res.json()) as {
        newAchievements?: AchievementItem[];
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || 'Erro ao criar curso.');
      setCourseTitle('');
      setCourseCategory('Geral');
      setCourseColor('violet');
      setCourseDesc('');
      setShowNewCourseModal(false);
      await loadDashboard();
      notify('Curso criado com sucesso.');
      void triggerQuestionRotation(json.newAchievements);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao criar curso.', 'error');
    } finally {
      setCreatingCourse(false);
    }
  };

  const handleSeedStarter = async () => {
    try {
      const res = await authFetch('/api/seed-starter', { method: 'POST' });
      const json = (await res.json()) as DashboardPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || 'Erro ao carregar exemplos.');
      setData(json);
      notify('Dados de exemplo carregados (identificados como [Exemplo]).');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao carregar exemplos.', 'error');
    }
  };

  const handleDeleteCourse = async (id: number) => {
    const res = await authFetch(`/api/courses/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      notify('Não foi possível excluir este curso.', 'error');
      return;
    }
    await loadDashboard();
    notify('Curso excluído.');
  };

  const handleToggleShareCourse = async (id: number, isShared: boolean) => {
    const res = await authFetch(`/api/courses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isShared }),
    });
    if (!res.ok) {
      notify('Erro ao alterar compartilhamento.', 'error');
      return;
    }
    await loadDashboard();
    notify(isShared ? 'Curso compartilhado com estudantes.' : 'Curso tornado privado.');
  };

  const handleCreateDiscipline = async (input: {
    courseId: number | null;
    name: string;
    code: string;
    color: DisciplineColor;
  }) => {
    const res = await authFetch('/api/disciplines', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      notify('Falha ao criar disciplina.', 'error');
      return;
    }
    await loadDashboard();
    notify('Disciplina adicionada.');
  };

  const handleDeleteDiscipline = async (id: number) => {
    const res = await authFetch(`/api/disciplines/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      notify('Falha ao excluir disciplina.', 'error');
      return;
    }
    await loadDashboard();
    notify('Disciplina excluída.');
  };

  const handleCreateModule = async (disciplineId: number, title: string) => {
    const res = await authFetch('/api/modules', {
      method: 'POST',
      body: JSON.stringify({ disciplineId, title }),
    });
    if (!res.ok) {
      notify('Falha ao criar módulo.', 'error');
      return;
    }
    await loadDashboard();
    notify('Módulo adicionado.');
  };

  const handleDeleteModule = async (moduleId: number) => {
    const res = await authFetch(`/api/modules/${moduleId}`, { method: 'DELETE' });
    if (!res.ok) {
      notify('Falha ao remover módulo.', 'error');
      return;
    }
    await loadDashboard();
  };

  const handleCreateLesson = async (
    moduleId: number,
    title: string,
    durationMinutes: number,
  ) => {
    const res = await authFetch('/api/lessons', {
      method: 'POST',
      body: JSON.stringify({ moduleId, title, durationMinutes }),
    });
    if (!res.ok) {
      notify('Falha ao criar aula.', 'error');
      return;
    }
    await loadDashboard();
    notify('Aula adicionada.');
  };

  const handleUpdateLessonStatus = async (lessonId: number, status: LessonStatus) => {
    const res = await authFetch(`/api/lessons/${lessonId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      notify('Erro ao atualizar aula.', 'error');
      return;
    }
    await loadDashboard();
  };

  const handleDeleteLesson = async (lessonId: number) => {
    const res = await authFetch(`/api/lessons/${lessonId}`, { method: 'DELETE' });
    if (!res.ok) {
      notify('Erro ao excluir aula.', 'error');
      return;
    }
    await loadDashboard();
  };

  const handleCreateNotebookEntry = async (input: {
    title: string;
    content: string;
    disciplineId: number | null;
    entryType: NotebookEntryType;
    isPinned: boolean;
  }): Promise<NotebookEntryItem | null> => {
    const res = await authFetch('/api/notebook', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const json = (await res.json()) as { entry?: NotebookEntryItem; error?: string };
    if (!res.ok || !json.entry) {
      notify(json.error || 'Erro ao salvar anotação.', 'error');
      return null;
    }
    await loadDashboard();
    notify('Salvo no Caderno Master.');
    return json.entry;
  };

  const handleUpdateNotebookEntry = async (
    id: number,
    input: {
      title?: string;
      content?: string;
      disciplineId?: number | null;
      entryType?: NotebookEntryType;
      isPinned?: boolean;
    },
  ) => {
    const res = await authFetch(`/api/notebook/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      notify('Erro ao atualizar anotação.', 'error');
      return;
    }
    await loadDashboard();
  };

  const handleDeleteNotebookEntry = async (id: number) => {
    const res = await authFetch(`/api/notebook/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      notify('Erro ao excluir anotação.', 'error');
      return;
    }
    await loadDashboard();
  };

  const handlePolishWithAI = async (title: string, content: string): Promise<string> => {
    const res = await authFetch('/api/ai/notebook-polish', {
      method: 'POST',
      body: JSON.stringify({ title, content }),
    });
    const json = (await res.json()) as { content?: string; error?: string };
    if (!res.ok || !json.content) {
      notify(json.error || 'Erro ao organizar anotação.', 'error');
      return content;
    }
    notify('Anotação organizada pela IA.');
    return json.content;
  };

  const syncQuestionsFromSources = useCallback(
    async (triggerLabel = 'Atualização das fontes') => {
      setSyncingSources(true);
      setRotationNotice({
        active: true,
        achievementTitle: triggerLabel,
        refreshedCount: null,
        reason: null,
      });
      try {
        const res = await authFetch('/api/ai/rotate-questions', {
          method: 'POST',
          body: JSON.stringify({
            mode: 'source_sync',
            triggerLabel,
          }),
        });
        const json = (await res.json()) as {
          refreshed?: boolean;
          count?: number;
          reason?: string;
          achievementTitle?: string;
          message?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error || 'Não foi possível atualizar as perguntas.');
        }
        await loadDashboard();
        if (json.refreshed) {
          setRotationNotice({
            active: false,
            achievementTitle: json.achievementTitle ?? triggerLabel,
            refreshedCount: json.count ?? 0,
            reason: null,
          });
          notify(
            `Perguntas atualizadas com as fontes atuais (${json.count ?? 0} desafios).`,
          );
        } else {
          setRotationNotice({
            active: false,
            achievementTitle: triggerLabel,
            refreshedCount: null,
            reason: json.reason ?? 'no_materials',
          });
          if (json.message) notify(json.message);
        }
      } catch (err) {
        setRotationNotice(null);
        notify(
          err instanceof Error
            ? err.message
            : 'Erro ao atualizar perguntas com base nas fontes.',
          'error',
        );
      } finally {
        setSyncingSources(false);
      }
    },
    [loadDashboard, notify],
  );

  const handleMaterialCreated = (
    material: MaterialItem,
    newAchievements?: AchievementItem[],
  ) => {
    setData((prev) =>
      prev ? { ...prev, materials: [material, ...prev.materials] } : prev,
    );
    void loadDashboard();
    if (newAchievements && newAchievements.length > 0) {
      void triggerQuestionRotation(newAchievements);
    } else if (autoSyncSources) {
      void syncQuestionsFromSources(`Nova fonte enviada: ${material.title}`);
    }
  };

  const handleMaterialDeleted = async (id: number) => {
    const res = await authFetch(`/api/materials/${id}`, { method: 'DELETE' });
    const json = (await res.json()) as {
      deleted?: boolean;
      title?: string;
      removedConcepts?: number;
      removedQuestions?: number;
      removedAnswers?: number;
      removedEvaluations?: number;
      remainingMaterialsCount?: number;
      error?: string;
    };
    if (!res.ok) {
      notify(json.error || 'Erro ao excluir fonte.', 'error');
      return;
    }

    // Immediately purge derived items from local UI state before refetch completes
    setData((prev) => {
      if (!prev) return prev;
      const removedConceptIds = new Set(
        prev.concepts.filter((c) => c.materialId === id).map((c) => c.id),
      );
      const removedQuestionIds = new Set(
        prev.questions
          .filter(
            (q) =>
              q.materialId === id ||
              (q.conceptId !== null && removedConceptIds.has(q.conceptId)),
          )
          .map((q) => q.id),
      );
      return {
        ...prev,
        materials: prev.materials.filter((m) => m.id !== id),
        concepts: prev.concepts.filter((c) => !removedConceptIds.has(c.id)),
        questions: prev.questions.filter((q) => !removedQuestionIds.has(q.id)),
        reviews: prev.reviews.filter(
          (r) =>
            !(r.conceptId !== null && removedConceptIds.has(r.conceptId)) &&
            !(r.questionId !== null && removedQuestionIds.has(r.questionId)),
        ),
        answers: prev.answers.filter(
          (a) =>
            !(a.conceptId !== null && removedConceptIds.has(a.conceptId)) &&
            !(a.questionId !== null && removedQuestionIds.has(a.questionId)),
        ),
        evaluations: prev.evaluations.filter((e) => e.materialId !== id),
      };
    });

    await loadDashboard();
    const removedTotal =
      (json.removedConcepts ?? 0) +
      (json.removedQuestions ?? 0) +
      (json.removedAnswers ?? 0) +
      (json.removedEvaluations ?? 0);
    notify(
      removedTotal > 0
        ? `Fonte excluída junto com ${json.removedConcepts ?? 0} conceito(s), ${json.removedQuestions ?? 0} pergunta(s), ${json.removedAnswers ?? 0} resposta(s) e ${json.removedEvaluations ?? 0} avaliação(ões).`
        : 'Fonte e todas as informações derivadas foram excluídas.',
    );

    if (autoSyncSources && (json.remainingMaterialsCount ?? 0) > 0) {
      void syncQuestionsFromSources('Fonte excluída — perguntas atualizadas');
    } else if ((json.remainingMaterialsCount ?? 0) === 0) {
      setRotationNotice(null);
    }
  };

  const handleEvaluationCreated = (evaluation: TutorEvaluationItem) => {
    setData((prev) =>
      prev ? { ...prev, evaluations: [evaluation, ...prev.evaluations] } : prev,
    );
  };

  const handleSubmitGameAnswer = async (input: {
    questionId: number;
    userAnswer: string;
    isCorrect: boolean;
    feedback?: string;
  }) => {
    const res = await authFetch('/api/games/submit', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const json = (await res.json()) as {
      newAchievements?: AchievementItem[];
      error?: string;
    };
    if (!res.ok) {
      notify(json.error || 'Erro ao registrar resposta.', 'error');
      return;
    }
    await loadDashboard();
    void triggerQuestionRotation(json.newAchievements);
  };

  const handleCompleteReview = async (
    reviewId: number,
    quality: 'again' | 'good' | 'easy',
  ) => {
    const res = await authFetch(`/api/reviews/${reviewId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ quality }),
    });
    const json = (await res.json()) as {
      newAchievements?: AchievementItem[];
      error?: string;
    };
    if (!res.ok) {
      notify(json.error || 'Erro ao atualizar revisão.', 'error');
      return;
    }
    await loadDashboard();
    notify('Revisão registrada!');
    void triggerQuestionRotation(json.newAchievements);
  };

  const handleScheduleReviewTomorrow = async (questionId: number) => {
    const res = await authFetch('/api/reviews/schedule-tomorrow', {
      method: 'POST',
      body: JSON.stringify({ questionId }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      notify(json.error || 'Erro ao agendar revisão para amanhã.', 'error');
      return;
    }
    await loadDashboard();
    notify('Conteúdo agendado para revisão amanhã!');
  };

  const handleSaveProfile = async (input: {
    name: string;
    bio: string;
    goalHoursWeek: number;
  }) => {
    const res = await authFetch('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      notify('Erro ao salvar perfil.', 'error');
      return;
    }
    await loadDashboard();
    notify('Perfil atualizado.');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <MenteMasterLogo className="h-14 w-14 mx-auto" />
          <p className="font-brand text-sm tracking-widest mm-text-gold">
            MENTE MASTER
          </p>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return <AuthGate errorMessage={loadError} />;
  }

  const firstName = data?.user.name.split(' ')[0] || authUser.displayName?.split(' ')[0] || 'Estudante';
  const tierLabel = getLevelTier(data?.user.level ?? 1);
  const userXp = data?.user.xp ?? 0;
  const xpBarPct = Math.min(100, Math.round(((userXp % 200) / 200) * 100));
  const dueReviewsCount =
    data?.reviews.filter((r) => new Date(r.dueAt).getTime() <= Date.now()).length ?? 0;

  const sidebarItems: Array<{
    id: AppSection;
    label: string;
    icon: typeof Home;
  }> = [
    { id: 'dashboard', label: 'Início', icon: Home },
    { id: 'courses', label: 'Meus Cursos', icon: GraduationCap },
    { id: 'library', label: 'Biblioteca', icon: BookOpen },
    { id: 'games', label: 'Desafios', icon: Gamepad2 },
    { id: 'ranking', label: 'Ranking', icon: Crown },
    { id: 'reviews', label: 'Conquistas', icon: Trophy },
    { id: 'profile', label: 'Perfil', icon: UserIcon },
  ];
  if (data?.user.role === 'admin') {
    sidebarItems.push({ id: 'admin', label: 'Administração', icon: Shield });
  } else {
    sidebarItems.push({ id: 'profile', label: 'Configurações', icon: Settings });
  }

  return (
    <div className="min-h-screen text-[#f5f3ff] p-2.5 sm:p-4 lg:p-5 flex flex-col gap-4 max-w-[1600px] mx-auto">
      {/* TOP HEADER BANNER */}
      <header className="mm-header-shell relative rounded-2xl px-4 sm:px-6 py-3 flex items-center justify-between gap-4 overflow-visible z-30">
        {/* Decorative luminous purple wave inside header */}
        <svg
          viewBox="0 0 600 110"
          preserveAspectRatio="none"
          className="pointer-events-none hidden md:block absolute right-12 top-0 bottom-0 h-full w-[55%] opacity-65"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="mmWave1" x1="0" y1="100" x2="550" y2="10" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7c3aed" stopOpacity="0" />
              <stop offset="50%" stopColor="#a855f7" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#e879f9" stopOpacity="0.15" />
            </linearGradient>
          </defs>
          <path d="M0 105 C140 85, 220 20, 420 55 C500 70, 560 15, 600 5" stroke="url(#mmWave1)" strokeWidth="2.5" fill="none" />
          <path d="M40 110 C190 70, 290 40, 470 28 C530 22, 575 10, 600 0" stroke="url(#mmWave1)" strokeWidth="1.5" fill="none" opacity="0.65" />
        </svg>

        {/* Left: Emblem + Gold Serif Brand */}
        <div className="relative z-10 flex items-center gap-3 min-w-0">
          <button
            type="button"
            aria-label="Abrir menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden h-10 w-10 rounded-xl border border-[#f5c451]/35 bg-[#12163b] flex items-center justify-center text-[#f5c451] shrink-0"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex items-center gap-3 sm:gap-4 text-left min-w-0"
          >
            <MenteMasterLogo className="h-11 w-11 sm:h-14 sm:w-14 shrink-0" />
            <div className="min-w-0">
              <p className="font-brand text-xl sm:text-[28px] lg:text-[32px] font-bold tracking-[0.06em] leading-none mm-text-gold whitespace-nowrap">
                MENTE MASTER
              </p>
              <p className="hidden sm:block text-[12px] lg:text-[13px] font-medium text-[#f5c451]/90 mt-1 tracking-wide whitespace-nowrap">
                Aprenda. Memorize. Domine. Evolua.
              </p>
            </div>
          </button>
        </div>

        {/* Right: Bell + User Avatar + Greeting */}
        <div className="relative z-10 flex items-center gap-3 sm:gap-5 shrink-0">
          {/* Notification Bell */}
          <div className="relative">
            <button
              type="button"
              aria-label="Notificações"
              onClick={() => {
                setNotifOpen((v) => !v);
                setUserMenuOpen(false);
              }}
              className="relative h-10 w-10 rounded-xl flex items-center justify-center text-[#f5c451] hover:bg-white/5 transition-colors"
            >
              <Bell className="h-5 w-5 fill-[#f5c451]/90" />
              {dueReviewsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-fuchsia-400" />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 mm-surface-elevated rounded-2xl p-4 space-y-3 z-50">
                <p className="text-xs font-bold text-[#f5c451]">Notificações</p>
                <div className="space-y-2 text-xs text-slate-200">
                  {dueReviewsCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => handleNavigate('reviews')}
                      className="w-full text-left rounded-xl bg-[#0a0f2b] border border-violet-400/25 p-3 hover:border-[#f5c451]/50"
                    >
                      Você tem <strong>{dueReviewsCount}</strong> conceito(s) aguardando revisão espaçada hoje.
                    </button>
                  ) : (
                    <p className="text-slate-400 py-2">Nenhuma revisão atrasada hoje.</p>
                  )}
                  <p className="text-[11px] text-slate-400 pt-1">
                    Conquistas desbloqueadas: {data?.achievements.length ?? 0}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* User Profile Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setUserMenuOpen((v) => !v);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2.5 sm:gap-3 rounded-xl px-2 py-1 hover:bg-white/5 transition-colors"
            >
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-full overflow-hidden border-2 border-[#f5c451]/70 bg-[#1a1f4a] flex items-center justify-center shrink-0">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={firstName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-display font-bold text-sm text-[#f5c451]">
                    {firstName.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-sm font-bold text-white whitespace-nowrap">
                  Olá, {firstName}!
                </p>
                <p className="text-[11px] text-slate-300 whitespace-nowrap">
                  {data?.user.role === 'admin' ? 'Administrador' : 'Estudante'}
                </p>
              </div>
              <ChevronDown className="hidden sm:block h-4 w-4 text-slate-300" />
            </button>

            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-52 mm-surface-elevated rounded-2xl p-2 space-y-1 z-50">
                <button
                  type="button"
                  onClick={() => handleNavigate('profile')}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/5"
                >
                  <UserIcon className="h-4 w-4 text-[#f5c451]" />
                  <span>Meu Perfil</span>
                </button>
                {data?.user.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() => handleNavigate('admin')}
                    className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-white/5"
                  >
                    <Shield className="h-4 w-4 text-violet-400" />
                    <span>Administração</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void logOut()}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-950/40"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sair da conta</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* BODY: SIDEBAR + MAIN CONTENT */}
      <div className="flex-1 flex gap-4 lg:gap-5 relative">
        {/* Mobile Drawer Backdrop */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/65 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Left Sidebar */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-3 left-3 z-50 flex' : 'hidden lg:flex'
          } w-[224px] shrink-0 mm-sidebar-shell rounded-2xl p-3.5 flex-col justify-between`}
        >
          <nav className="space-y-1.5" aria-label="Menu lateral">
            {sidebarItems.map((item, idx) => {
              const Icon = item.icon;
              const isSettingsDuplicate = item.label === 'Configurações';
              const active = isSettingsDuplicate ? false : section === item.id;
              return (
                <button
                  key={`${item.id}-${idx}`}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-medium transition-all whitespace-nowrap ${
                    active
                      ? 'mm-nav-active text-white font-semibold'
                      : 'text-slate-200 hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-[19px] w-[19px] shrink-0 ${
                      active ? 'text-[#fae28c]' : 'text-[#f5c451]'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom Level Crown Card */}
          <div className="mt-6 rounded-2xl bg-gradient-to-b from-[#171842] to-[#0d0f2b] border border-[#f5c451]/40 p-4 text-center space-y-2 shadow-[0_0_24px_rgba(245,196,81,0.12)]">
            <CrownBadge className="h-11 w-11 mx-auto" />
            <div>
              <p className="font-display text-sm font-bold text-[#fae28c]">
                {tierLabel}
              </p>
              <p className="text-xs font-semibold text-white tabular-nums mt-0.5">
                {userXp.toLocaleString('pt-BR')} pts
              </p>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800/90 overflow-hidden">
              <div
                className="h-full rounded-full mm-gold-bar"
                style={{ width: `${Math.max(8, xpBarPct)}%` }}
              />
            </div>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-w-0">
          {loadError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200 flex items-center justify-between gap-4"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="text-xs font-semibold underline whitespace-nowrap"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {loadingData && !data ? (
            <div className="py-24 text-center text-sm text-slate-300">
              Sincronizando seu espaço Mente Master...
            </div>
          ) : data ? (
            <>
              {section === 'dashboard' && (
                <DashboardView
                  user={data.user}
                  courses={data.courses}
                  disciplines={data.disciplines}
                  concepts={data.concepts}
                  questions={data.questions}
                  answers={data.answers}
                  reviews={data.reviews}
                  achievements={data.achievements}
                  onNavigate={handleNavigate}
                  onOpenGameMode={handleOpenGameMode}
                  onOpenArenaGame={handleOpenArenaGame}
                  onSeedStarter={handleSeedStarter}
                  onOpenNewCourse={() => setShowNewCourseModal(true)}
                />
              )}

              {section === 'courses' && (
                <CoursesView
                  userRole={data.user.role}
                  courses={data.courses}
                  disciplines={data.disciplines}
                  materials={data.materials}
                  initialDisciplineId={focusDisciplineId}
                  onOpenNewCourse={() => setShowNewCourseModal(true)}
                  onDeleteCourse={handleDeleteCourse}
                  onToggleShareCourse={handleToggleShareCourse}
                  onCreateDiscipline={handleCreateDiscipline}
                  onDeleteDiscipline={handleDeleteDiscipline}
                  onCreateModule={handleCreateModule}
                  onDeleteModule={handleDeleteModule}
                  onCreateLesson={handleCreateLesson}
                  onUpdateLessonStatus={handleUpdateLessonStatus}
                  onDeleteLesson={handleDeleteLesson}
                  onOpenLibrary={() => {
                    setLibrarySubTab('docs');
                    handleNavigate('library');
                  }}
                />
              )}

              {section === 'games' && (
                <GamesView
                  userId={data.user.id}
                  questions={data.questions}
                  xp={data.user.xp}
                  level={data.user.level}
                  initialGameType={selectedGameMode}
                  rotationNotice={rotationNotice}
                  onDismissRotationNotice={() => setRotationNotice(null)}
                  onSubmitAnswer={handleSubmitGameAnswer}
                  onScheduleReviewTomorrow={handleScheduleReviewTomorrow}
                  onSeedStarter={handleSeedStarter}
                  onOpenLibrary={() => {
                    setLibrarySubTab('docs');
                    handleNavigate('library');
                  }}
                  isAdmin={data.user.role === 'admin'}
                  initialArenaTab={openArenaTab}
                  initialArenaGame={selectedArenaGame}
                  onXpUpdated={loadDashboard}
                  onOpenRanking={() => handleNavigate('ranking')}
                  onOpenAdmin={() => handleNavigate('admin')}
                  onNotify={notify}
                />
              )}

              {section === 'ranking' && (
                <RankingView
                  isAdmin={data.user.role === 'admin'}
                  refreshTrigger={data.user.xp + data.answers.length}
                />
              )}

              {section === 'reviews' && (
                <ReviewsView
                  reviews={data.reviews}
                  concepts={data.concepts}
                  answers={data.answers}
                  onCompleteReview={handleCompleteReview}
                />
              )}

              {section === 'library' && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
                        Biblioteca, Caderno & Tutor
                      </h1>
                      <p className="text-sm text-slate-300 mt-1">
                        Envie PDFs, documentos, slides ou imagens (até 50 MB) e gere jogos automaticamente.
                      </p>
                    </div>
                    <div className="inline-flex p-1 rounded-xl bg-[#0c102e] border border-violet-400/25 self-start">
                      <button
                        type="button"
                        onClick={() => setLibrarySubTab('docs')}
                        className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap ${
                          librarySubTab === 'docs'
                            ? 'mm-nav-active text-[#fae28c]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Arquivos & Tutor IA
                      </button>
                      <button
                        type="button"
                        onClick={() => setLibrarySubTab('notebook')}
                        className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap ${
                          librarySubTab === 'notebook'
                            ? 'mm-nav-active text-[#fae28c]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Caderno Master ({data.notebookEntries.length})
                      </button>
                    </div>
                  </div>

                  {librarySubTab === 'docs' ? (
                    <SmartLibraryAndTutor
                      courses={data.courses}
                      disciplines={data.disciplines}
                      materials={data.materials}
                      evaluations={data.evaluations}
                      onMaterialCreated={handleMaterialCreated}
                      onMaterialDeleted={handleMaterialDeleted}
                      onQuestionsGenerated={loadDashboard}
                      onSyncQuestionsFromSources={syncQuestionsFromSources}
                      syncingSources={syncingSources}
                      autoSyncSources={autoSyncSources}
                      onToggleAutoSyncSources={handleToggleAutoSyncSources}
                      onEvaluationCreated={handleEvaluationCreated}
                      onSaveToNotebook={async (input) => {
                        await handleCreateNotebookEntry(input);
                      }}
                      onNotify={notify}
                    />
                  ) : (
                    <NotebookView
                      entries={data.notebookEntries}
                      disciplines={data.disciplines}
                      initialDisciplineId={focusDisciplineId}
                      onCreateEntry={handleCreateNotebookEntry}
                      onUpdateEntry={handleUpdateNotebookEntry}
                      onDeleteEntry={handleDeleteNotebookEntry}
                      onPolishWithAI={handlePolishWithAI}
                    />
                  )}
                </div>
              )}

              {section === 'admin' && data.user.role === 'admin' && (
                <AdminView
                  currentUserId={data.user.id}
                  onCourseSharedCreated={loadDashboard}
                  onNotify={notify}
                />
              )}

              {section === 'profile' && (
                <ProfileView
                  user={data.user}
                  achievements={data.achievements}
                  onSaveProfile={handleSaveProfile}
                />
              )}
            </>
          ) : null}
        </main>
      </div>

      {/* New Course Modal */}
      {showNewCourseModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-course-title"
        >
          <form
            onSubmit={handleCreateCourse}
            className="w-full max-w-md mm-surface-elevated rounded-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2
                id="new-course-title"
                className="font-display text-lg font-bold text-[#fae28c]"
              >
                Adicionar novo curso
              </h2>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setShowNewCourseModal(false)}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1.5">
                  Nome do curso
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  placeholder="Ex.: Psicanálise, Teologia, Filosofia..."
                  className="w-full min-h-[42px] rounded-xl bg-[#070b22] border border-violet-400/25 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#f5c451] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1.5">
                  Categoria
                </label>
                <input
                  type="text"
                  value={courseCategory}
                  onChange={(e) => setCourseCategory(e.target.value)}
                  placeholder="Ex.: Humanas, Concursos, Idiomas"
                  className="w-full min-h-[42px] rounded-xl bg-[#070b22] border border-violet-400/25 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#f5c451] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-200 mb-2">
                  Cor do cartão
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {COURSE_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setCourseColor(c.value)}
                      className={`min-h-[38px] inline-flex items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                        courseColor === c.value
                          ? 'border-[#f5c451]/70 bg-[#231d4c] text-white'
                          : 'border-violet-400/20 bg-[#070b22] text-slate-300 hover:text-white'
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${c.dot}`} />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-200 mb-1.5">
                  Descrição (opcional)
                </label>
                <textarea
                  value={courseDesc}
                  onChange={(e) => setCourseDesc(e.target.value)}
                  rows={2}
                  placeholder="Objetivos e ementa do curso..."
                  className="w-full rounded-xl bg-[#070b22] border border-violet-400/25 p-3 text-sm text-white placeholder:text-slate-500 resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewCourseModal(false)}
                className="min-h-[40px] rounded-xl px-4 text-sm text-slate-300 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creatingCourse || !courseTitle.trim()}
                className="min-h-[40px] rounded-xl mm-btn-gold px-5 text-sm font-bold disabled:opacity-50"
              >
                {creatingCourse ? 'Criando...' : 'Criar curso'}
              </button>
            </div>
          </form>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-xs font-semibold border shadow-xl ${
            toast.kind === 'error'
              ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
              : 'bg-[#12163b]/95 border-[#f5c451]/55 text-[#fae28c]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
