import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BookMarked,
  FileText,
  Gamepad2,
  GraduationCap,
  Library,
  RefreshCw,
  Scale,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import type {
  AchievementItem,
  CourseItem,
  DisciplineItem,
  MaterialItem,
  NotebookEntryType,
  TutorEvaluationItem,
  TutorMode,
} from '../types';

interface SmartLibraryAndTutorProps {
  courses: CourseItem[];
  disciplines: DisciplineItem[];
  materials: MaterialItem[];
  evaluations: TutorEvaluationItem[];
  onMaterialCreated: (
    material: MaterialItem,
    newAchievements?: AchievementItem[],
  ) => void;
  onMaterialDeleted: (id: number) => Promise<void>;
  onQuestionsGenerated: () => Promise<void>;
  onSyncQuestionsFromSources: (triggerLabel?: string) => Promise<void>;
  syncingSources: boolean;
  autoSyncSources: boolean;
  onToggleAutoSyncSources: (enabled: boolean) => void;
  onEvaluationCreated: (evaluation: TutorEvaluationItem) => void;
  onSaveToNotebook: (input: {
    title: string;
    content: string;
    disciplineId: number | null;
    entryType: NotebookEntryType;
    isPinned: boolean;
  }) => Promise<void>;
  onNotify: (message: string, kind?: 'success' | 'error') => void;
}

const MAX_FILE_BYTES = 50 * 1024 * 1024;

export default function SmartLibraryAndTutor({
  courses,
  disciplines,
  materials,
  evaluations,
  onMaterialCreated,
  onMaterialDeleted,
  onQuestionsGenerated,
  onSyncQuestionsFromSources,
  syncingSources,
  autoSyncSources,
  onToggleAutoSyncSources,
  onEvaluationCreated,
  onSaveToNotebook,
  onNotify,
}: SmartLibraryAndTutorProps) {
  const [activeTab, setActiveTab] = useState<'library' | 'tutor'>('library');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Library state
  const [inputMode, setInputMode] = useState<'file' | 'text'>('file');
  const [matTitle, setMatTitle] = useState('');
  const [matCourseId, setMatCourseId] = useState<number | null>(null);
  const [matDiscId, setMatDiscId] = useState<number | null>(null);
  const [rawText, setRawText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [generatingGamesId, setGeneratingGamesId] = useState<number | null>(null);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [activeMaterialId, setActiveMaterialId] = useState<number | null>(
    materials[0]?.id ?? null,
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Tutor state
  const [tutorMode, setTutorMode] = useState<TutorMode>('professor');
  const [tutorMaterialId, setTutorMaterialId] = useState<number | null>(
    materials[0]?.id ?? null,
  );
  const [tutorPrompt, setTutorPrompt] = useState('');
  const [studentAnswer, setStudentAnswer] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [latestEval, setLatestEval] = useState<TutorEvaluationItem | null>(
    evaluations[0] ?? null,
  );

  const activeMaterial = useMemo(
    () => materials.find((m) => m.id === activeMaterialId) ?? materials[0] ?? null,
    [materials, activeMaterialId],
  );

  // Immediately clear selections or cached Tutor output if a source is deleted
  useEffect(() => {
    if (activeMaterialId !== null && !materials.some((m) => m.id === activeMaterialId)) {
      setActiveMaterialId(materials[0]?.id ?? null);
    }
    if (tutorMaterialId !== null && !materials.some((m) => m.id === tutorMaterialId)) {
      setTutorMaterialId(materials[0]?.id ?? null);
    }
  }, [materials, activeMaterialId, tutorMaterialId]);

  useEffect(() => {
    if (latestEval && !evaluations.some((e) => e.id === latestEval.id)) {
      setLatestEval(evaluations[0] ?? null);
    } else if (!latestEval && evaluations[0]) {
      setLatestEval(evaluations[0]);
    }
  }, [evaluations, latestEval]);

  const handleDeleteSource = async (id: number) => {
    setDeletingId(id);
    try {
      await onMaterialDeleted(id);
    } finally {
      setDeletingId((prev) => (prev === id ? null : prev));
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setLibraryError('O arquivo excede o limite de 50 MB.');
      return;
    }
    setLibraryError(null);
    setSelectedFile(file);
    if (!matTitle.trim()) {
      setMatTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? '');
        const comma = result.indexOf(',');
        resolve(comma >= 0 ? result.slice(comma + 1) : result);
      };
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'));
      reader.readAsDataURL(file);
    });

  const handleAnalyzeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLibraryError(null);
    const title = matTitle.trim();
    if (!title) {
      setLibraryError('Informe um título para identificar este material.');
      return;
    }

    let payload: Record<string, unknown> = {
      title,
      courseId: matCourseId,
      disciplineId: matDiscId,
    };

    try {
      setAnalyzing(true);

      if (inputMode === 'file') {
        if (!selectedFile) {
          setLibraryError('Selecione um arquivo PDF, documento, imagem ou apresentação.');
          setAnalyzing(false);
          return;
        }
        const mime = selectedFile.type || 'text/plain';
        const lowerName = selectedFile.name.toLowerCase();
        if (
          mime === 'text/plain' ||
          mime === 'text/markdown' ||
          lowerName.endsWith('.txt') ||
          lowerName.endsWith('.md') ||
          lowerName.endsWith('.csv')
        ) {
          const text = await selectedFile.text();
          payload = {
            ...payload,
            fileName: selectedFile.name,
            mimeType: 'text/plain',
            sizeBytes: selectedFile.size,
            textContent: text,
          };
        } else if (mime === 'application/pdf' || mime.startsWith('image/')) {
          const base64Data = await fileToBase64(selectedFile);
          payload = {
            ...payload,
            fileName: selectedFile.name,
            mimeType: mime,
            sizeBytes: selectedFile.size,
            base64Data,
          };
        } else if (
          lowerName.endsWith('.doc') ||
          lowerName.endsWith('.docx') ||
          lowerName.endsWith('.ppt') ||
          lowerName.endsWith('.pptx')
        ) {
          payload = {
            ...payload,
            fileName: selectedFile.name,
            mimeType: mime,
            sizeBytes: selectedFile.size,
            textContent: `Arquivo anexado: ${selectedFile.name} (${Math.max(1, Math.round(selectedFile.size / 1024))} KB). Para extração textual integral imediata de DOC/DOCX/PPTX, exporte em PDF ou cole o conteúdo na aba "Colar texto".`,
          };
        } else {
          setLibraryError('Formato não suportado. Use PDF, DOC, DOCX, PPT, PPTX, PNG, JPG, WEBP ou TXT.');
          setAnalyzing(false);
          return;
        }
      } else {
        if (!rawText.trim()) {
          setLibraryError('Cole o texto do material que deseja analisar.');
          setAnalyzing(false);
          return;
        }
        payload = {
          ...payload,
          fileName: '',
          mimeType: 'text/plain',
          sizeBytes: rawText.length,
          textContent: rawText.trim(),
        };
      }

      const res = await authFetch('/api/ai/analyze-material', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        material?: MaterialItem;
        newAchievements?: AchievementItem[];
        error?: string;
      };
      if (!res.ok || !json.material) {
        throw new Error(json.error || 'Falha na extração fiel do material.');
      }

      onMaterialCreated(json.material, json.newAchievements);
      setActiveMaterialId(json.material.id);
      setTutorMaterialId(json.material.id);
      setMatTitle('');
      setRawText('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onNotify('Material analisado e conceitos enviados para Revisão.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao analisar material.';
      setLibraryError(msg);
      onNotify(msg, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateGames = async (materialId: number) => {
    setGeneratingGamesId(materialId);
    try {
      const res = await authFetch('/api/ai/generate-questions', {
        method: 'POST',
        body: JSON.stringify({ materialId }),
      });
      const json = (await res.json()) as { count?: number; error?: string };
      if (!res.ok) throw new Error(json.error || 'Erro ao gerar jogos.');
      await onQuestionsGenerated();
      onNotify(`${json.count ?? 4} novas atividades enviadas para a Arena de Jogos!`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Falha ao gerar jogos.', 'error');
    } finally {
      setGeneratingGamesId(null);
    }
  };

  const handleTutorSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTutorError(null);
    if (!tutorPrompt.trim()) {
      setTutorError('Escreva sua pergunta ou o enunciado da questão.');
      return;
    }
    if (tutorMode === 'examiner' && !studentAnswer.trim()) {
      setTutorError('Escreva sua resposta para que o Examinador possa corrigi-la.');
      return;
    }

    setEvaluating(true);
    try {
      const res = await authFetch('/api/ai/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          mode: tutorMode,
          materialId: tutorMaterialId,
          prompt: tutorPrompt.trim(),
          studentAnswer: tutorMode === 'examiner' ? studentAnswer.trim() : '',
        }),
      });
      const json = (await res.json()) as {
        evaluation?: TutorEvaluationItem;
        error?: string;
      };
      if (!res.ok || !json.evaluation) {
        throw new Error(json.error || 'Não foi possível concluir a avaliação.');
      }

      onEvaluationCreated(json.evaluation);
      setLatestEval(json.evaluation);
      onNotify(
        tutorMode === 'examiner'
          ? `Correção concluída · Nota ${json.evaluation.score ?? 0}/100`
          : 'Explicação do Professor pronta.',
        'success',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao consultar o Tutor.';
      setTutorError(msg);
      onNotify(msg, 'error');
    } finally {
      setEvaluating(false);
    }
  };

  const sendMaterialToNotebook = async (mat: MaterialItem) => {
    const conceptsText = mat.extractedConcepts
      .map((c) => `• ${c.term}: ${c.definition} (${c.reference})`)
      .join('\n');
    const topicsText = mat.extractedTopics.map((t) => `- ${t}`).join('\n');
    const content = `${mat.extractedSummary}\n\nTópicos Centrais:\n${topicsText}\n\nConceitos-Chave:\n${conceptsText}`;
    await onSaveToNotebook({
      title: `Síntese: ${mat.title}`,
      content,
      disciplineId: mat.disciplineId,
      entryType: 'summary',
      isPinned: false,
    });
  };

  const sendEvalToNotebook = async (ev: TutorEvaluationItem) => {
    const modeLabel = ev.mode === 'examiner' ? 'Correção Examinador' : 'Explicação Professor';
    const scoreLine = ev.score !== null ? `Nota: ${ev.score}/100\n\n` : '';
    const content = `${scoreLine}Tema/Pergunta:\n${ev.prompt}\n\n${ev.aiFeedback}\n\nPróximo passo:\n${ev.nextStep}`;
    await onSaveToNotebook({
      title: `${modeLabel}: ${ev.prompt.slice(0, 60)}`,
      content,
      disciplineId: ev.disciplineId,
      entryType: ev.mode === 'examiner' ? 'flashcard' : 'note',
      isPinned: false,
    });
  };

  const jumpToTutorWithMaterial = (
    mat: MaterialItem,
    mode: TutorMode,
    prefillPrompt?: string,
  ) => {
    setTutorMaterialId(mat.id);
    setTutorMode(mode);
    if (prefillPrompt) setTutorPrompt(prefillPrompt);
    setActiveTab('tutor');
  };

  const discMap = useMemo(
    () => new Map(disciplines.map((d) => [d.id, d.name])),
    [disciplines],
  );
  const courseMap = useMemo(
    () => new Map(courses.map((c) => [c.id, c.title])),
    [courses],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-xl bg-[#0a1224] border border-slate-800/80 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`min-h-[38px] inline-flex items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'library'
                ? 'bg-[#17284b] text-[#22d3ee]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Library className="h-4 w-4" />
            <span>Documentos ({materials.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tutor')}
            className={`min-h-[38px] inline-flex items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'tutor'
                ? 'bg-[#201944] text-[#a78bfa]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GraduationCap className="h-4 w-4" />
            <span>Tutor de IA</span>
          </button>
        </div>
      </div>

      {activeTab === 'library' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleAnalyzeSubmit}
              className="mm-surface rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-white">
                  Enviar material de estudo
                </h2>
                <div className="inline-flex p-0.5 rounded-lg bg-[#070d1c] border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setInputMode('file')}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                      inputMode === 'file'
                        ? 'bg-[#152344] text-[#22d3ee]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Arquivo
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('text')}
                    className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                      inputMode === 'text'
                        ? 'bg-[#152344] text-[#22d3ee]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Colar texto
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={matTitle}
                onChange={(e) => setMatTitle(e.target.value)}
                placeholder="Título do material"
                className="w-full min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-800 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#22d3ee] focus:outline-none"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={matCourseId ?? ''}
                  onChange={(e) =>
                    setMatCourseId(e.target.value ? Number(e.target.value) : null)
                  }
                  aria-label="Curso do material"
                  className="min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-800 px-3 text-xs text-slate-200 focus:border-[#22d3ee] focus:outline-none"
                >
                  <option value="">Sem curso</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={matDiscId ?? ''}
                  onChange={(e) =>
                    setMatDiscId(e.target.value ? Number(e.target.value) : null)
                  }
                  aria-label="Disciplina do material"
                  className="min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-800 px-3 text-xs text-slate-200 focus:border-[#22d3ee] focus:outline-none"
                >
                  <option value="">Sem disciplina</option>
                  {disciplines.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {inputMode === 'file' ? (
                <label className="block rounded-xl border border-dashed border-slate-700 hover:border-[#22d3ee]/60 bg-[#070d1c] p-6 text-center cursor-pointer transition-colors">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt,.md,.csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <Upload className="h-6 w-6 text-[#22d3ee] mx-auto mb-2" />
                  <p className="text-sm font-medium text-slate-200">
                    {selectedFile ? selectedFile.name : 'PDF, documento, imagem ou slide'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {selectedFile
                      ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB selecionado`
                      : 'PDF, DOC, DOCX, PPT, PPTX, PNG, JPG, TXT (até 50 MB)'}
                  </p>
                </label>
              ) : (
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={6}
                  placeholder="Cole aqui o texto do seu material para análise fiel..."
                  className="w-full rounded-xl bg-[#070d1c] border border-slate-800 p-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#22d3ee] focus:outline-none resize-y"
                />
              )}

              {libraryError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-200"
                >
                  {libraryError}
                </div>
              )}

              <label className="flex items-start gap-2.5 rounded-xl bg-[#070d1c] border border-violet-400/20 px-3 py-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoSyncSources}
                  onChange={(e) => onToggleAutoSyncSources(e.target.checked)}
                  className="mt-0.5 accent-[#f5c451]"
                />
                <span className="text-[11px] text-slate-300 leading-snug">
                  Atualizar perguntas automaticamente a cada envio ou exclusão de fonte
                </span>
              </label>

              <button
                type="submit"
                disabled={analyzing}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#f5c451] text-[#090e1c] font-display text-sm font-semibold px-4 hover:bg-amber-300 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {analyzing ? 'Analisando material...' : 'Analisar e salvar na Biblioteca'}
                </span>
              </button>
            </form>

            <div className="mm-surface rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-white">
                  Fontes salvas ({materials.length})
                </h3>
                <button
                  type="button"
                  disabled={syncingSources || materials.filter((m) => !m.isExample).length === 0}
                  onClick={() =>
                    void onSyncQuestionsFromSources('Atualização manual das fontes')
                  }
                  className="min-h-[30px] inline-flex items-center gap-1.5 rounded-lg border border-[#f5c451]/40 bg-[#f5c451]/10 px-2.5 text-[11px] font-semibold text-[#fae28c] hover:bg-[#f5c451]/20 disabled:opacity-45 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3 w-3 ${syncingSources ? 'animate-spin' : ''}`} />
                  <span>{syncingSources ? 'Atualizando...' : 'Atualizar perguntas'}</span>
                </button>
              </div>
              <p className="px-5 py-2 border-b border-slate-800/50 text-[11px] text-slate-400">
                Ao excluir uma fonte, todos os conceitos, revisões, perguntas, respostas e avaliações dela são removidos imediatamente.
              </p>

              {materials.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Nenhuma fonte enviada ainda.
                </div>
              ) : (
                <div className="divide-y divide-slate-800/60 max-h-[340px] overflow-y-auto">
                  {materials.map((mat) => {
                    const isActive = activeMaterial?.id === mat.id;
                    const isDeleting = deletingId === mat.id;
                    return (
                      <div
                        key={mat.id}
                        className={`p-4 flex items-center justify-between gap-3 transition-colors ${
                          isActive ? 'bg-[#13203e]' : 'hover:bg-[#0f1930]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveMaterialId(mat.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-sm font-medium text-white truncate">
                            {mat.title}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5 truncate">
                            {mat.courseId && courseMap.has(mat.courseId)
                              ? `${courseMap.get(mat.courseId)} · `
                              : ''}
                            {mat.disciplineId && discMap.has(mat.disciplineId)
                              ? `${discMap.get(mat.disciplineId)} · `
                              : ''}
                            {mat.extractedConcepts.length} conceitos
                          </p>
                        </button>
                        {mat.isOwner && (
                          <button
                            type="button"
                            disabled={isDeleting}
                            aria-label="Excluir fonte e dados derivados"
                            title="Excluir fonte e tudo que veio dela"
                            onClick={() => void handleDeleteSource(mat.id)}
                            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 disabled:opacity-40 shrink-0"
                          >
                            <Trash2 className={`h-3.5 w-3.5 ${isDeleting ? 'animate-pulse text-rose-400' : ''}`} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <section className="lg:col-span-7 mm-surface rounded-2xl p-6 lg:p-7">
            {!activeMaterial ? (
              <div className="py-20 text-center">
                <FileText className="h-9 w-9 text-slate-600 mx-auto mb-3" />
                <h3 className="font-display text-lg font-semibold text-white mb-1">
                  Nenhum material selecionado
                </h3>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Envie seus documentos para extração fiel de conceitos, revisão espaçada automática e geração de jogos com IA.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-800/80">
                  <div>
                    <p className="text-xs text-[#22d3ee] font-medium mb-1">
                      Extração Fiel
                      {activeMaterial.fileName ? ` · ${activeMaterial.fileName}` : ''}
                    </p>
                    <h2 className="font-display text-xl lg:text-2xl font-bold text-white">
                      {activeMaterial.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={generatingGamesId === activeMaterial.id}
                      onClick={() => void handleGenerateGames(activeMaterial.id)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#a78bfa] px-3 text-xs font-semibold text-[#090e1c] hover:bg-violet-300 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Gamepad2 className="h-3.5 w-3.5" />
                      <span>
                        {generatingGamesId === activeMaterial.id
                          ? 'Gerando...'
                          : 'Gerar jogos com IA'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendMaterialToNotebook(activeMaterial)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-[#f5c451]/40 bg-[#f5c451]/10 px-3 text-xs font-medium text-[#f5c451] hover:bg-[#f5c451]/20 whitespace-nowrap"
                    >
                      <BookMarked className="h-3.5 w-3.5" />
                      <span>Caderno</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        jumpToTutorWithMaterial(
                          activeMaterial,
                          'professor',
                          `Explique passo a passo os principais pontos de "${activeMaterial.title}".`,
                        )
                      }
                      className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-[#22d3ee]/40 bg-[#22d3ee]/10 px-3 text-xs font-medium text-[#22d3ee] hover:bg-[#22d3ee]/20 whitespace-nowrap"
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      <span>Tutor</span>
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-sm font-semibold text-white mb-2">
                    Resumo fiel
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                    {activeMaterial.extractedSummary}
                  </p>
                </div>

                {activeMaterial.extractedConcepts.length > 0 && (
                  <div className="pt-4 border-t border-slate-800/70">
                    <h3 className="font-display text-sm font-semibold text-white mb-3">
                      Conceitos extraídos (sincronizados com Revisão)
                    </h3>
                    <div className="divide-y divide-slate-800/70 rounded-xl bg-[#070d1c] border border-slate-800/80">
                      {activeMaterial.extractedConcepts.map((c, i) => (
                        <div key={i} className="p-4">
                          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                            <p className="text-sm font-semibold text-[#f5c451]">
                              {c.term}
                            </p>
                            <p className="text-[11px] text-slate-500">{c.reference}</p>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {c.definition}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeMaterial.extractedQuestions.length > 0 && (
                  <div className="pt-4 border-t border-slate-800/70">
                    <h3 className="font-display text-sm font-semibold text-white mb-3">
                      Perguntas para treinar no Modo Examinador
                    </h3>
                    <div className="space-y-2.5">
                      {activeMaterial.extractedQuestions.map((q, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() =>
                            jumpToTutorWithMaterial(activeMaterial, 'examiner', q.question)
                          }
                          className="w-full text-left rounded-xl p-3.5 bg-[#070d1c] border border-slate-800/80 hover:border-[#f5c451]/50 transition-colors"
                        >
                          <p className="text-sm text-slate-100 leading-snug">{q.question}</p>
                          <p className="text-[11px] text-[#f5c451] mt-1.5 font-medium">
                            Responder no Modo Examinador
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeMaterial.fidelityNote && (
                  <p className="pt-3 border-t border-slate-800/70 text-xs text-slate-500">
                    Nota de fidelidade: {activeMaterial.fidelityNote}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'tutor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleTutorSubmit}
            className="lg:col-span-6 mm-surface rounded-2xl p-6 space-y-5"
          >
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#070d1c] border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setTutorMode('professor');
                  setTutorError(null);
                }}
                className={`min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                  tutorMode === 'professor'
                    ? 'bg-[#a78bfa]/20 text-[#a78bfa]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                <span>Modo Professor</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTutorMode('examiner');
                  setTutorError(null);
                }}
                className={`min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                  tutorMode === 'examiner'
                    ? 'bg-[#f5c451]/18 text-[#f5c451]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Scale className="h-4 w-4" />
                <span>Modo Examinador</span>
              </button>
            </div>

            <select
              value={tutorMaterialId ?? ''}
              onChange={(e) =>
                setTutorMaterialId(e.target.value ? Number(e.target.value) : null)
              }
              aria-label="Material de referência"
              className="w-full min-h-[40px] rounded-xl bg-[#070d1c] border border-slate-800 px-3.5 text-sm text-slate-200 focus:border-[#22d3ee] focus:outline-none"
            >
              <option value="">Conhecimento geral</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>

            <textarea
              value={tutorPrompt}
              onChange={(e) => setTutorPrompt(e.target.value)}
              rows={4}
              placeholder={
                tutorMode === 'professor'
                  ? 'Qual conceito ou dúvida você quer dominar?'
                  : 'Cole aqui a pergunta avaliada...'
              }
              className="w-full rounded-xl bg-[#070d1c] border border-slate-800 p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#22d3ee] focus:outline-none"
            />

            {tutorMode === 'examiner' && (
              <textarea
                value={studentAnswer}
                onChange={(e) => setStudentAnswer(e.target.value)}
                rows={5}
                placeholder="Escreva sua resposta completa para receber correção com nota..."
                className="w-full rounded-xl bg-[#070d1c] border border-slate-800 p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#f5c451] focus:outline-none"
              />
            )}

            {tutorError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-200"
              >
                {tutorError}
              </div>
            )}

            <button
              type="submit"
              disabled={evaluating}
              className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl font-display text-sm font-semibold px-5 transition-colors disabled:opacity-60 whitespace-nowrap ${
                tutorMode === 'examiner'
                  ? 'bg-[#f5c451] text-[#090e1c] hover:bg-amber-300'
                  : 'bg-[#a78bfa] text-[#090e1c] hover:bg-violet-300'
              }`}
            >
              <Send className="h-4 w-4" />
              <span>
                {evaluating
                  ? 'Processando...'
                  : tutorMode === 'examiner'
                    ? 'Corrigir no Modo Examinador'
                    : 'Perguntar ao Professor'}
              </span>
            </button>
          </form>

          <section className="lg:col-span-6 mm-surface rounded-2xl p-6 space-y-4">
            {!latestEval ? (
              <div className="py-16 text-center text-xs text-slate-500">
                Envie uma dúvida ou resposta ao lado para receber orientação do Tutor.
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-800/80">
                  <div>
                    <p
                      className={`text-xs font-medium ${
                        latestEval.mode === 'examiner' ? 'text-[#f5c451]' : 'text-[#a78bfa]'
                      }`}
                    >
                      {latestEval.mode === 'examiner' ? 'Examinador' : 'Professor'}
                    </p>
                    <h3 className="font-display text-base font-semibold text-white mt-0.5">
                      {latestEval.prompt}
                    </h3>
                  </div>
                  {latestEval.mode === 'examiner' && latestEval.score !== null && (
                    <span className="font-mono text-xl font-bold text-[#f5c451] tabular-nums shrink-0">
                      {latestEval.score}/100
                    </span>
                  )}
                </div>

                <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                  {latestEval.aiFeedback}
                </p>

                {latestEval.nextStep && (
                  <p className="text-xs text-slate-300 bg-[#070d1c] rounded-xl p-3 border border-slate-800">
                    Próximo passo: {latestEval.nextStep}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void sendEvalToNotebook(latestEval)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-[#f5c451]/40 bg-[#f5c451]/10 px-3 text-xs font-medium text-[#f5c451]"
                  >
                    <BookMarked className="h-3.5 w-3.5" />
                    <span>Salvar no Caderno</span>
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
