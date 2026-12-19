import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  FileText,
  FolderPlus,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import type {
  CourseItem,
  DisciplineColor,
  DisciplineItem,
  LessonStatus,
  MaterialItem,
  UserRole,
} from '../types';

const COLOR_STYLES: Record<DisciplineColor, { bar: string; text: string; ring: string }> = {
  gold: { bar: 'bg-[#f5c451]', text: 'text-[#f5c451]', ring: 'border-[#f5c451]/45' },
  violet: { bar: 'bg-[#a78bfa]', text: 'text-[#a78bfa]', ring: 'border-[#a78bfa]/45' },
  cyan: { bar: 'bg-[#22d3ee]', text: 'text-[#22d3ee]', ring: 'border-[#22d3ee]/45' },
  sky: { bar: 'bg-[#38bdf8]', text: 'text-[#38bdf8]', ring: 'border-[#38bdf8]/45' },
};

const STATUS_OPTIONS: Array<{ value: LessonStatus; label: string }> = [
  { value: 'pending', label: 'Pendente' },
  { value: 'in_progress', label: 'Em andamento' },
  { value: 'mastered', label: 'Dominada' },
];

interface CoursesViewProps {
  userRole: UserRole;
  courses: CourseItem[];
  disciplines: DisciplineItem[];
  materials: MaterialItem[];
  initialDisciplineId?: number | null;
  onOpenNewCourse: () => void;
  onDeleteCourse: (id: number) => Promise<void>;
  onToggleShareCourse: (id: number, isShared: boolean) => Promise<void>;
  onCreateDiscipline: (input: {
    courseId: number | null;
    name: string;
    code: string;
    color: DisciplineColor;
  }) => Promise<void>;
  onDeleteDiscipline: (id: number) => Promise<void>;
  onCreateModule: (disciplineId: number, title: string) => Promise<void>;
  onDeleteModule: (moduleId: number) => Promise<void>;
  onCreateLesson: (
    moduleId: number,
    title: string,
    durationMinutes: number,
  ) => Promise<void>;
  onUpdateLessonStatus: (lessonId: number, status: LessonStatus) => Promise<void>;
  onDeleteLesson: (lessonId: number) => Promise<void>;
  onOpenLibrary: () => void;
}

export default function CoursesView({
  userRole,
  courses,
  disciplines,
  materials,
  initialDisciplineId,
  onOpenNewCourse,
  onDeleteCourse,
  onToggleShareCourse,
  onCreateDiscipline,
  onDeleteDiscipline,
  onCreateModule,
  onDeleteModule,
  onCreateLesson,
  onUpdateLessonStatus,
  onDeleteLesson,
  onOpenLibrary,
}: CoursesViewProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<number | 'all'>(
    courses[0]?.id ?? 'all',
  );
  const [selectedDiscId, setSelectedDiscId] = useState<number | null>(
    initialDisciplineId ?? disciplines[0]?.id ?? null,
  );

  const [newDiscName, setNewDiscName] = useState('');
  const [newDiscCode, setNewDiscCode] = useState('');
  const [creatingDisc, setCreatingDisc] = useState(false);

  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [creatingModule, setCreatingModule] = useState(false);

  const [addingLessonModId, setAddingLessonModId] = useState<number | null>(null);
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonDuration, setNewLessonDuration] = useState('45');
  const [confirmDeleteCourseId, setConfirmDeleteCourseId] = useState<number | null>(null);

  const visibleDisciplines =
    selectedCourseId === 'all'
      ? disciplines
      : disciplines.filter((d) => d.courseId === selectedCourseId);

  useEffect(() => {
    if (initialDisciplineId && disciplines.some((d) => d.id === initialDisciplineId)) {
      const target = disciplines.find((d) => d.id === initialDisciplineId);
      setSelectedDiscId(initialDisciplineId);
      if (target?.courseId) setSelectedCourseId(target.courseId);
      return;
    }
    if (
      selectedDiscId === null ||
      !visibleDisciplines.some((d) => d.id === selectedDiscId)
    ) {
      setSelectedDiscId(visibleDisciplines[0]?.id ?? null);
    }
  }, [disciplines, initialDisciplineId, selectedCourseId]);

  const activeCourse =
    selectedCourseId === 'all'
      ? null
      : courses.find((c) => c.id === selectedCourseId) ?? null;
  const activeDisc = visibleDisciplines.find((d) => d.id === selectedDiscId) ?? null;
  const activeDiscMaterials = activeDisc
    ? materials.filter((m) => m.disciplineId === activeDisc.id)
    : activeCourse
      ? materials.filter((m) => m.courseId === activeCourse.id)
      : [];

  const handleAddDiscipline = async (e: FormEvent) => {
    e.preventDefault();
    if (!newDiscName.trim()) return;
    setCreatingDisc(true);
    try {
      await onCreateDiscipline({
        courseId: selectedCourseId === 'all' ? null : selectedCourseId,
        name: newDiscName.trim(),
        code: newDiscCode.trim(),
        color: activeCourse?.color ?? 'violet',
      });
      setNewDiscName('');
      setNewDiscCode('');
    } finally {
      setCreatingDisc(false);
    }
  };

  const handleAddModule = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeDisc || !newModuleTitle.trim()) return;
    setCreatingModule(true);
    try {
      await onCreateModule(activeDisc.id, newModuleTitle.trim());
      setNewModuleTitle('');
    } finally {
      setCreatingModule(false);
    }
  };

  const handleAddLesson = async (e: FormEvent, moduleId: number) => {
    e.preventDefault();
    if (!newLessonTitle.trim()) return;
    const mins = Math.max(5, Math.min(480, Number(newLessonDuration) || 45));
    await onCreateLesson(moduleId, newLessonTitle.trim(), mins);
    setNewLessonTitle('');
    setNewLessonDuration('45');
    setAddingLessonModId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
            Cursos, Disciplinas e Módulos
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Crie cursos ilimitados, organize módulos e vincule materiais da biblioteca.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewCourse}
          className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#f5c451] text-[#090e1c] font-display text-sm font-semibold px-5 py-2.5 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Adicionar curso</span>
        </button>
      </div>

      {/* Course Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedCourseId('all')}
          className={`min-h-[38px] px-4 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
            selectedCourseId === 'all'
              ? 'bg-[#172546] border-[#22d3ee]/45 text-[#22d3ee]'
              : 'bg-[#0b1326] border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          Todos ({disciplines.length})
        </button>

        {courses.map((course) => {
          const isActive = selectedCourseId === course.id;
          return (
            <button
              key={course.id}
              type="button"
              onClick={() => {
                setSelectedCourseId(course.id);
                setConfirmDeleteCourseId(null);
              }}
              className={`min-h-[38px] px-4 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#1c1b3b] border-[#f5c451]/55 text-[#f5c451]'
                  : 'bg-[#0b1326] border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {course.title}
              {course.isShared ? ' · Compartilhado' : ''}
            </button>
          );
        })}
      </div>

      {/* Selected Course Header */}
      {activeCourse && (
        <section className="mm-surface rounded-2xl p-6 flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#f5c451] font-medium mb-1">
              {activeCourse.category}
              {activeCourse.isShared ? ' · Compartilhado com estudantes' : ' · Privado'}
              {activeCourse.isExample ? ' · Dados de exemplo' : ''}
            </p>
            <h2 className="font-display text-xl font-bold text-white">
              {activeCourse.title}
            </h2>
            {activeCourse.description && (
              <p className="text-sm text-slate-400 mt-1.5 max-w-2xl leading-relaxed">
                {activeCourse.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={() => onToggleShareCourse(activeCourse.id, !activeCourse.isShared)}
                className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeCourse.isShared
                    ? 'border-[#a78bfa]/50 bg-[#a78bfa]/15 text-[#c4b5fd]'
                    : 'border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{activeCourse.isShared ? 'Compartilhado' : 'Compartilhar'}</span>
              </button>
            )}

            {(activeCourse.isOwner || userRole === 'admin') &&
              (confirmDeleteCourseId === activeCourse.id ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteCourse(activeCourse.id);
                      setConfirmDeleteCourseId(null);
                      setSelectedCourseId('all');
                    }}
                    className="min-h-[36px] rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-500 whitespace-nowrap"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteCourseId(null)}
                    className="min-h-[36px] rounded-lg border border-slate-700 px-3 text-xs text-slate-300 whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label="Excluir curso"
                  onClick={() => setConfirmDeleteCourseId(activeCourse.id)}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ))}
          </div>
        </section>
      )}

      {/* Disciplines & Modules Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 space-y-4">
          <form onSubmit={handleAddDiscipline} className="mm-surface rounded-2xl p-4 space-y-3">
            <p className="text-xs font-semibold text-white">
              Nova disciplina {activeCourse ? 'neste curso' : ''}
            </p>
            <input
              type="text"
              value={newDiscName}
              onChange={(e) => setNewDiscName(e.target.value)}
              placeholder="Nome da disciplina"
              className="w-full min-h-[38px] rounded-lg bg-[#070d1c] border border-slate-800 px-3 text-sm text-white placeholder:text-slate-500 focus:border-[#a78bfa] focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newDiscCode}
                onChange={(e) => setNewDiscCode(e.target.value)}
                placeholder="Sigla"
                className="w-24 min-h-[38px] rounded-lg bg-[#070d1c] border border-slate-800 px-3 text-xs text-white placeholder:text-slate-500 focus:border-[#a78bfa] focus:outline-none"
              />
              <button
                type="submit"
                disabled={creatingDisc || !newDiscName.trim()}
                className="flex-1 min-h-[38px] rounded-lg bg-[#a78bfa]/20 border border-[#a78bfa]/40 text-xs font-semibold text-[#c4b5fd] hover:bg-[#a78bfa]/30 disabled:opacity-50 whitespace-nowrap"
              >
                {creatingDisc ? 'Criando...' : '+ Disciplina'}
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {visibleDisciplines.length === 0 ? (
              <div className="mm-surface rounded-2xl p-6 text-center text-xs text-slate-500">
                Nenhuma disciplina vinculada ainda.
              </div>
            ) : (
              visibleDisciplines.map((d) => {
                const palette = COLOR_STYLES[d.color] ?? COLOR_STYLES.cyan;
                const dLessons = d.modules.flatMap((m) => m.lessons);
                const dDone = dLessons.filter((l) => l.status === 'mastered').length;
                const pct = dLessons.length > 0 ? Math.round((dDone / dLessons.length) * 100) : 0;
                const isActive = d.id === activeDisc?.id;

                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedDiscId(d.id)}
                    className={`w-full text-left rounded-xl p-4 border transition-colors ${
                      isActive
                        ? `bg-[#141f3f] ${palette.ring}`
                        : 'bg-[#0d162b] border-slate-800/80 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{d.name}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {d.code ? `${d.code} · ` : ''}
                          {d.modules.length} mód. · {dDone}/{dLessons.length} aulas
                        </p>
                      </div>
                      <span className={`font-mono text-xs font-semibold tabular-nums ${palette.text}`}>
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${palette.bar}`} style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Discipline Details */}
        <section className="lg:col-span-8 space-y-5">
          {!activeDisc ? (
            <div className="mm-surface rounded-2xl p-10 text-center text-sm text-slate-400">
              Selecione ou crie uma disciplina ao lado para gerenciar módulos, aulas e arquivos.
            </div>
          ) : (
            <>
              <div className="mm-surface rounded-2xl p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-400 mb-1">
                      {activeDisc.code || 'Disciplina'}
                      {activeDisc.isExample ? ' · Exemplo' : ''}
                    </p>
                    <h3 className="font-display text-xl font-bold text-white">
                      {activeDisc.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Excluir disciplina"
                    onClick={() => onDeleteDiscipline(activeDisc.id)}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleAddModule} className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-800/80">
                  <input
                    type="text"
                    value={newModuleTitle}
                    onChange={(e) => setNewModuleTitle(e.target.value)}
                    placeholder="Novo módulo (ex.: Módulo 1 — Conceitos Básicos)"
                    className="flex-1 min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-800 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#22d3ee] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={creatingModule || !newModuleTitle.trim()}
                    className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#22d3ee]/40 bg-[#22d3ee]/10 px-4 text-xs font-semibold text-[#22d3ee] hover:bg-[#22d3ee]/20 disabled:opacity-50 whitespace-nowrap"
                  >
                    <FolderPlus className="h-4 w-4" />
                    <span>{creatingModule ? 'Adicionando...' : 'Adicionar módulo'}</span>
                  </button>
                </form>
              </div>

              {activeDisc.modules.map((mod, idx) => (
                <div key={mod.id} className="mm-surface rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 bg-[#0a1122] border-b border-slate-800/80 flex items-center justify-between gap-4">
                    <h4 className="font-display text-sm font-semibold text-white">
                      {String(idx + 1).padStart(2, '0')}. {mod.title}
                    </h4>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setAddingLessonModId(addingLessonModId === mod.id ? null : mod.id)
                        }
                        className="min-h-[32px] rounded-lg bg-[#152344] px-3 text-xs font-medium text-[#22d3ee] hover:bg-[#1c2f59] whitespace-nowrap"
                      >
                        + Aula
                      </button>
                      <button
                        type="button"
                        aria-label="Excluir módulo"
                        onClick={() => onDeleteModule(mod.id)}
                        className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {addingLessonModId === mod.id && (
                    <form
                      onSubmit={(e) => handleAddLesson(e, mod.id)}
                      className="p-4 bg-[#070e1d] border-b border-slate-800/80 flex flex-col sm:flex-row gap-2.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={newLessonTitle}
                        onChange={(e) => setNewLessonTitle(e.target.value)}
                        placeholder="Título da aula"
                        className="flex-1 min-h-[38px] rounded-lg bg-[#0d162b] border border-slate-700 px-3 text-sm text-white"
                      />
                      <input
                        type="number"
                        min={5}
                        max={480}
                        value={newLessonDuration}
                        onChange={(e) => setNewLessonDuration(e.target.value)}
                        className="w-24 min-h-[38px] rounded-lg bg-[#0d162b] border border-slate-700 px-3 text-sm text-white tabular-nums"
                      />
                      <button
                        type="submit"
                        className="min-h-[38px] rounded-lg bg-[#22d3ee] px-4 text-xs font-semibold text-[#05101e] whitespace-nowrap"
                      >
                        Salvar
                      </button>
                    </form>
                  )}

                  <div className="divide-y divide-slate-800/60">
                    {mod.lessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="px-6 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateLessonStatus(
                                lesson.id,
                                lesson.status === 'mastered' ? 'pending' : 'mastered',
                              )
                            }
                            className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                              lesson.status === 'mastered'
                                ? 'bg-[#f5c451] border-[#f5c451] text-[#070d1c]'
                                : 'border-slate-600'
                            }`}
                          >
                            {lesson.status === 'mastered' && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                          </button>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-100">{lesson.title}</p>
                            <p className="inline-flex items-center gap-1 text-xs text-slate-500 mt-0.5 tabular-nums">
                              <Clock className="h-3 w-3" /> {lesson.durationMinutes} min
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pl-8 md:pl-0">
                          <div className="flex items-center p-0.5 rounded-lg bg-[#080f1f] border border-slate-800">
                            {STATUS_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => onUpdateLessonStatus(lesson.id, opt.value)}
                                className={`px-2 py-1 text-[11px] font-medium rounded-md whitespace-nowrap ${
                                  lesson.status === opt.value
                                    ? 'bg-[#172647] text-[#f5c451]'
                                    : 'text-slate-500 hover:text-slate-300'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteLesson(lesson.id)}
                            className="h-7 w-7 inline-flex items-center justify-center text-slate-500 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* Linked Materials */}
              <div className="mm-surface rounded-2xl p-6">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h4 className="font-display text-sm font-semibold text-white">
                    Arquivos vinculados ({activeDiscMaterials.length})
                  </h4>
                  <button
                    type="button"
                    onClick={onOpenLibrary}
                    className="text-xs font-medium text-[#22d3ee] hover:text-[#38bdf8] whitespace-nowrap"
                  >
                    + Enviar na Biblioteca
                  </button>
                </div>

                {activeDiscMaterials.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Nenhum PDF, documento, imagem ou apresentação vinculado a esta disciplina ainda.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-800/70">
                    {activeDiscMaterials.map((m) => (
                      <div key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="h-4 w-4 text-[#a78bfa] shrink-0" />
                          <span className="text-sm text-slate-200 truncate">{m.title}</span>
                        </div>
                        <span className="text-xs text-slate-500 shrink-0">
                          {m.fileName || 'Texto'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
