import { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Pin,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  DisciplineItem,
  NotebookEntryItem,
  NotebookEntryType,
} from '../types';

const TYPE_LABELS: Record<NotebookEntryType, string> = {
  note: 'Anotação',
  summary: 'Resumo',
  flashcard: 'Revisão rápida',
  formula: 'Fórmula / Lei',
};

interface NotebookViewProps {
  entries: NotebookEntryItem[];
  disciplines: DisciplineItem[];
  initialDisciplineId?: number | null;
  onCreateEntry: (input: {
    title: string;
    content: string;
    disciplineId: number | null;
    entryType: NotebookEntryType;
    isPinned: boolean;
  }) => Promise<NotebookEntryItem | null>;
  onUpdateEntry: (
    id: number,
    input: {
      title?: string;
      content?: string;
      disciplineId?: number | null;
      entryType?: NotebookEntryType;
      isPinned?: boolean;
    },
  ) => Promise<void>;
  onDeleteEntry: (id: number) => Promise<void>;
  onPolishWithAI: (title: string, content: string) => Promise<string>;
}

export default function NotebookView({
  entries,
  disciplines,
  initialDisciplineId,
  onCreateEntry,
  onUpdateEntry,
  onDeleteEntry,
  onPolishWithAI,
}: NotebookViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDiscId, setFilterDiscId] = useState<number | 'all'>(
    initialDisciplineId ?? 'all',
  );
  const [filterType, setFilterType] = useState<NotebookEntryType | 'all'>('all');

  const [selectedId, setSelectedId] = useState<number | null>(entries[0]?.id ?? null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftDiscId, setDraftDiscId] = useState<number | null>(null);
  const [draftType, setDraftType] = useState<NotebookEntryType>('note');
  const [draftPinned, setDraftPinned] = useState(false);

  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [polishing, setPolishing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (initialDisciplineId) {
      setFilterDiscId(initialDisciplineId);
    }
  }, [initialDisciplineId]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filterDiscId !== 'all' && entry.disciplineId !== filterDiscId) return false;
      if (filterType !== 'all' && entry.entryType !== filterType) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.content.toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, filterDiscId, filterType]);

  useEffect(() => {
    const current = entries.find((e) => e.id === selectedId);
    if (current) {
      setDraftTitle(current.title);
      setDraftContent(current.content);
      setDraftDiscId(current.disciplineId);
      setDraftType(current.entryType);
      setDraftPinned(current.isPinned);
      setConfirmDelete(false);
    } else if (filtered.length > 0 && selectedId !== -1) {
      setSelectedId(filtered[0].id);
    }
  }, [selectedId, entries]);

  const handleStartNew = () => {
    setSelectedId(-1);
    setDraftTitle('');
    setDraftContent('');
    setDraftDiscId(filterDiscId === 'all' ? (disciplines[0]?.id ?? null) : filterDiscId);
    setDraftType('note');
    setDraftPinned(false);
    setConfirmDelete(false);
    setSavedFlag(false);
  };

  const handleSave = async () => {
    if (!draftTitle.trim()) return;
    setSaving(true);
    setSavedFlag(false);
    try {
      if (selectedId === -1 || selectedId === null) {
        const created = await onCreateEntry({
          title: draftTitle.trim(),
          content: draftContent,
          disciplineId: draftDiscId,
          entryType: draftType,
          isPinned: draftPinned,
        });
        if (created) {
          setSelectedId(created.id);
        }
      } else {
        await onUpdateEntry(selectedId, {
          title: draftTitle.trim(),
          content: draftContent,
          disciplineId: draftDiscId,
          entryType: draftType,
          isPinned: draftPinned,
        });
      }
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const handlePolish = async () => {
    if (!draftContent.trim()) return;
    setPolishing(true);
    try {
      const organized = await onPolishWithAI(
        draftTitle.trim() || 'Anotação',
        draftContent,
      );
      setDraftContent(organized);
    } finally {
      setPolishing(false);
    }
  };

  const handleDelete = async () => {
    if (selectedId === null || selectedId === -1) return;
    await onDeleteEntry(selectedId);
    setSelectedId(null);
    setConfirmDelete(false);
  };

  const discMap = useMemo(
    () => new Map(disciplines.map((d) => [d.id, d.name])),
    [disciplines],
  );

  const isEditingExisting = selectedId !== null && selectedId !== -1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
            Caderno Master
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Suas anotações permanentes, resumos, fórmulas e sínteses salvas do Tutor.
          </p>
        </div>

        <button
          type="button"
          onClick={handleStartNew}
          className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#f5c451] text-[#0b1020] font-display text-sm font-semibold px-5 py-2.5 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Nova anotação</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Rail */}
        <aside className="lg:col-span-4 mm-surface rounded-2xl overflow-hidden flex flex-col max-h-[720px]">
          <div className="p-4 border-b border-slate-800/80 space-y-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar no caderno..."
                className="w-full min-h-[38px] rounded-xl bg-[#070d1c] border border-slate-800 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-[#22d3ee] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={filterDiscId}
                onChange={(e) =>
                  setFilterDiscId(
                    e.target.value === 'all' ? 'all' : Number(e.target.value),
                  )
                }
                aria-label="Filtrar por disciplina"
                className="min-h-[34px] rounded-lg bg-[#070d1c] border border-slate-800 px-2.5 text-xs text-slate-200 focus:border-[#22d3ee] focus:outline-none"
              >
                <option value="all">Todas disciplinas</option>
                {disciplines.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                value={filterType}
                onChange={(e) =>
                  setFilterType(e.target.value as NotebookEntryType | 'all')
                }
                aria-label="Filtrar por tipo"
                className="min-h-[34px] rounded-lg bg-[#070d1c] border border-slate-800 px-2.5 text-xs text-slate-200 focus:border-[#22d3ee] focus:outline-none"
              >
                <option value="all">Todos os tipos</option>
                <option value="note">Anotação</option>
                <option value="summary">Resumo</option>
                <option value="flashcard">Revisão rápida</option>
                <option value="formula">Fórmula / Lei</option>
              </select>
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-800/60 flex-1">
            {filtered.length === 0 ? (
              <div className="p-8 text-center">
                <BookMarked className="h-7 w-7 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400">
                  Nenhuma anotação encontrada.
                </p>
              </div>
            ) : (
              filtered.map((entry) => {
                const active = selectedId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      active ? 'bg-[#142242]' : 'hover:bg-[#101a33]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-white line-clamp-1">
                        {entry.title}
                      </p>
                      {entry.isPinned && (
                        <Pin className="h-3.5 w-3.5 text-[#f5c451] shrink-0 mt-0.5" />
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {entry.content || 'Sem conteúdo.'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-2">
                      {TYPE_LABELS[entry.entryType]}
                      {entry.disciplineId && discMap.has(entry.disciplineId)
                        ? ` · ${discMap.get(entry.disciplineId)}`
                        : ''}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Editor */}
        <section className="lg:col-span-8 mm-surface rounded-2xl p-6 space-y-5">
          {selectedId === null && entries.length > 0 ? (
            <div className="py-20 text-center">
              <p className="text-sm text-slate-400">
                Selecione uma anotação à esquerda ou crie uma nova.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={draftType}
                    onChange={(e) =>
                      setDraftType(e.target.value as NotebookEntryType)
                    }
                    aria-label="Tipo da anotação"
                    className="min-h-[36px] rounded-lg bg-[#070d1c] border border-slate-800 px-3 text-xs text-slate-200 focus:border-[#22d3ee] focus:outline-none"
                  >
                    <option value="note">Anotação</option>
                    <option value="summary">Resumo</option>
                    <option value="flashcard">Revisão rápida</option>
                    <option value="formula">Fórmula / Lei</option>
                  </select>

                  <select
                    value={draftDiscId ?? ''}
                    onChange={(e) =>
                      setDraftDiscId(e.target.value ? Number(e.target.value) : null)
                    }
                    aria-label="Disciplina vinculada"
                    className="min-h-[36px] rounded-lg bg-[#070d1c] border border-slate-800 px-3 text-xs text-slate-200 focus:border-[#22d3ee] focus:outline-none"
                  >
                    <option value="">Geral (sem disciplina)</option>
                    {disciplines.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setDraftPinned((p) => !p)}
                    className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      draftPinned
                        ? 'border-[#f5c451]/50 bg-[#f5c451]/15 text-[#f5c451]'
                        : 'border-slate-800 bg-[#070d1c] text-slate-400 hover:text-white'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span>{draftPinned ? 'Fixada' : 'Fixar'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {isEditingExisting &&
                    (confirmDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={handleDelete}
                          className="min-h-[36px] rounded-lg bg-rose-600 px-3 text-xs font-medium text-white hover:bg-rose-500 transition-colors whitespace-nowrap"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="min-h-[36px] rounded-lg border border-slate-700 px-3 text-xs text-slate-300 whitespace-nowrap"
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        aria-label="Excluir anotação"
                        onClick={() => setConfirmDelete(true)}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-500/40 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ))}
                </div>
              </div>

              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Título da anotação no Caderno Master..."
                className="w-full bg-transparent font-display text-xl lg:text-2xl font-bold text-white placeholder:text-slate-600 focus:outline-none"
              />

              <textarea
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                rows={15}
                placeholder="Escreva seus resumos, conceitos, artigos importantes, fórmulas ou pontos de revisão..."
                className="w-full rounded-xl bg-[#070d1c] border border-slate-800/90 p-4 text-sm leading-relaxed text-slate-100 placeholder:text-slate-600 focus:border-[#22d3ee] focus:outline-none resize-y"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handlePolish}
                  disabled={polishing || !draftContent.trim()}
                  className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#a78bfa]/40 bg-[#a78bfa]/10 px-4 text-xs font-medium text-[#a78bfa] hover:bg-[#a78bfa]/20 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{polishing ? 'Organizando...' : 'Organizar com IA'}</span>
                </button>

                <div className="flex items-center gap-3">
                  {savedFlag && (
                    <span className="text-xs text-[#22d3ee] font-medium">
                      Salvo na nuvem
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || !draftTitle.trim()}
                    className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-[#22d3ee] px-5 text-sm font-semibold text-[#05101e] hover:bg-[#38bdf8] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <Save className="h-4 w-4" />
                    <span>{saving ? 'Salvando...' : 'Salvar anotação'}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
