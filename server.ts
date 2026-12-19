import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  completeSpacedReview,
  createCourse,
  createDiscipline,
  createLesson,
  createModule,
  createNotebookEntry,
  deleteCourse,
  deleteDiscipline,
  deleteLesson,
  deleteMaterial,
  deleteModule,
  deleteNotebookEntry,
  getAdminOverview,
  getDashboardData,
  getMaterialById,
  getOrCreateUser,
  getQuestionRotationContext,
  getRankingData,
  recordGameAnswer,
  replaceUserQuestionsForAchievement,
  saveGeneratedQuestions,
  saveMaterial,
  saveTutorEvaluation,
  scheduleReviewForTomorrow,
  seedStarterWorkspace,
  updateCourse,
  updateDiscipline,
  updateLesson,
  updateNotebookEntry,
  updateUserProfile,
  updateUserRole,
} from './src/db/queries.ts';
import {
  analyzeMaterialWithAI,
  evaluateWithTutorAI,
  generateGameQuestionsWithAI,
  polishNotebookWithAI,
  rotateQuestionsOnAchievementWithAI,
} from './src/server/ai.ts';
import { registerArenaRoutes } from './src/server/arenaRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function formatAiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('GEMINI_API_KEY') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 500,
      message: 'Chave da API Gemini ausente ou inválida. Verifique em Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Limite de uso atingido temporariamente. Aguarde alguns instantes e tente novamente.',
    };
  }
  return {
    status: 500,
    message: msg || 'Erro ao processar a solicitação com a IA.',
  };
}

function parseId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

async function resolveUser(req: AuthRequest) {
  const decoded = req.user!;
  return getOrCreateUser(
    decoded.uid,
    decoded.email ?? '',
    decoded.name ?? null,
    decoded.picture ?? null,
  );
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '75mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      const data = await getDashboardData(user.id);
      res.json(data);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro interno.' });
    }
  });

  app.get('/api/ranking', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      const ranking = await getRankingData(user.id, user.role === 'admin');
      res.json(ranking);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao carregar ranking.' });
    }
  });

  app.post('/api/seed-starter', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      await seedStarterWorkspace(user.id);
      const data = await getDashboardData(user.id);
      res.json(data);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao criar dados de exemplo.' });
    }
  });

  app.patch('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      const updated = await updateUserProfile(user.id, {
        name: req.body?.name,
        bio: req.body?.bio,
        goalHoursWeek: req.body?.goalHoursWeek,
      });
      res.json({ user: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao atualizar perfil.' });
    }
  });

  // Courses
  app.post('/api/courses', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const title = String(req.body?.title ?? '').trim();
      if (!title) {
        res.status(400).json({ error: 'Informe o título do curso.' });
        return;
      }
      const user = await resolveUser(req);
      const result = await createCourse(
        user.id,
        {
          title,
          description: req.body?.description,
          category: req.body?.category,
          color: req.body?.color,
          isShared: req.body?.isShared,
        },
        user.role === 'admin',
      );
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao criar curso.' });
    }
  });

  app.patch('/api/courses/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const updated = await updateCourse(
        user.id,
        id,
        {
          title: req.body?.title,
          description: req.body?.description,
          category: req.body?.category,
          color: req.body?.color,
          isShared: req.body?.isShared,
        },
        user.role === 'admin',
      );
      if (!updated) {
        res.status(404).json({ error: 'Curso não encontrado ou sem permissão.' });
        return;
      }
      res.json({ course: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao atualizar curso.' });
    }
  });

  app.delete('/api/courses/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const removed = await deleteCourse(user.id, id, user.role === 'admin');
      if (!removed) {
        res.status(404).json({ error: 'Curso não encontrado ou sem permissão.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao excluir curso.' });
    }
  });

  // Disciplines
  app.post('/api/disciplines', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const name = String(req.body?.name ?? '').trim();
      if (!name) {
        res.status(400).json({ error: 'Informe o nome da disciplina.' });
        return;
      }
      const user = await resolveUser(req);
      const created = await createDiscipline(user.id, {
        courseId: typeof req.body?.courseId === 'number' ? req.body.courseId : null,
        name,
        code: req.body?.code,
        color: req.body?.color,
        description: req.body?.description,
      });
      res.status(201).json({ discipline: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao criar disciplina.' });
    }
  });

  app.patch('/api/disciplines/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const updated = await updateDiscipline(user.id, id, {
        name: req.body?.name,
        code: req.body?.code,
        color: req.body?.color,
        description: req.body?.description,
      });
      if (!updated) {
        res.status(404).json({ error: 'Disciplina não encontrada.' });
        return;
      }
      res.json({ discipline: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao atualizar disciplina.' });
    }
  });

  app.delete('/api/disciplines/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const removed = await deleteDiscipline(user.id, id);
      if (!removed) {
        res.status(404).json({ error: 'Disciplina não encontrada.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao excluir disciplina.' });
    }
  });

  // Modules
  app.post('/api/modules', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const disciplineId = Number(req.body?.disciplineId);
      const title = String(req.body?.title ?? '').trim();
      if (!Number.isInteger(disciplineId) || disciplineId <= 0 || !title) {
        res.status(400).json({ error: 'Informe disciplina e título do módulo.' });
        return;
      }
      const user = await resolveUser(req);
      const created = await createModule(user.id, disciplineId, title);
      if (!created) {
        res.status(404).json({ error: 'Disciplina não encontrada.' });
        return;
      }
      res.status(201).json({ module: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao criar módulo.' });
    }
  });

  app.delete('/api/modules/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const removed = await deleteModule(user.id, id);
      if (!removed) {
        res.status(404).json({ error: 'Módulo não encontrado.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao excluir módulo.' });
    }
  });

  // Lessons
  app.post('/api/lessons', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const moduleId = Number(req.body?.moduleId);
      const title = String(req.body?.title ?? '').trim();
      if (!Number.isInteger(moduleId) || moduleId <= 0 || !title) {
        res.status(400).json({ error: 'Informe módulo e título da aula.' });
        return;
      }
      const user = await resolveUser(req);
      const created = await createLesson(user.id, {
        moduleId,
        title,
        durationMinutes: req.body?.durationMinutes,
      });
      if (!created) {
        res.status(404).json({ error: 'Módulo não encontrado.' });
        return;
      }
      res.status(201).json({ lesson: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao criar aula.' });
    }
  });

  app.patch('/api/lessons/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const updated = await updateLesson(user.id, id, {
        title: req.body?.title,
        status: req.body?.status,
        durationMinutes: req.body?.durationMinutes,
        masteryScore: req.body?.masteryScore,
      });
      if (!updated) {
        res.status(404).json({ error: 'Aula não encontrada.' });
        return;
      }
      res.json({ lesson: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao atualizar aula.' });
    }
  });

  app.delete('/api/lessons/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const removed = await deleteLesson(user.id, id);
      if (!removed) {
        res.status(404).json({ error: 'Aula não encontrada.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao excluir aula.' });
    }
  });

  // Notebook
  app.post('/api/notebook', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const title = String(req.body?.title ?? '').trim();
      const content = String(req.body?.content ?? '');
      if (!title) {
        res.status(400).json({ error: 'Informe um título para a anotação.' });
        return;
      }
      const user = await resolveUser(req);
      const created = await createNotebookEntry(user.id, {
        disciplineId: typeof req.body?.disciplineId === 'number' ? req.body.disciplineId : null,
        title,
        content,
        entryType: req.body?.entryType,
        isPinned: Boolean(req.body?.isPinned),
      });
      res.status(201).json({ entry: created });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao criar anotação.' });
    }
  });

  app.patch('/api/notebook/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const updated = await updateNotebookEntry(user.id, id, {
        disciplineId: req.body?.disciplineId,
        title: req.body?.title,
        content: req.body?.content,
        entryType: req.body?.entryType,
        isPinned: req.body?.isPinned,
      });
      if (!updated) {
        res.status(404).json({ error: 'Anotação não encontrada.' });
        return;
      }
      res.json({ entry: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao salvar anotação.' });
    }
  });

  app.delete('/api/notebook/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const removed = await deleteNotebookEntry(user.id, id);
      if (!removed) {
        res.status(404).json({ error: 'Anotação não encontrada.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao excluir anotação.' });
    }
  });

  // Materials
  app.delete('/api/materials/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Identificador inválido.' });
        return;
      }
      const user = await resolveUser(req);
      const removed = await deleteMaterial(user.id, id, user.role === 'admin');
      if (!removed) {
        res.status(404).json({ error: 'Material não encontrado ou sem permissão.' });
        return;
      }
      res.json(removed);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao excluir material.' });
    }
  });

  // Games & Spaced Repetition
  app.post('/api/games/submit', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const questionId = Number(req.body?.questionId);
      const userAnswer = String(req.body?.userAnswer ?? '');
      const isCorrect = Boolean(req.body?.isCorrect);
      const feedback = typeof req.body?.feedback === 'string' ? req.body.feedback : undefined;

      if (!Number.isInteger(questionId) || questionId <= 0) {
        res.status(400).json({ error: 'Questão inválida.' });
        return;
      }
      const user = await resolveUser(req);
      const result = await recordGameAnswer(user.id, {
        questionId,
        userAnswer,
        isCorrect,
        feedback,
      });
      if (!result) {
        res.status(404).json({ error: 'Questão não encontrada.' });
        return;
      }
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao registrar resposta.' });
    }
  });

  app.post('/api/reviews/schedule-tomorrow', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const questionId = Number(req.body?.questionId);
      if (!Number.isInteger(questionId) || questionId <= 0) {
        res.status(400).json({ error: 'Questão inválida.' });
        return;
      }
      const user = await resolveUser(req);
      const review = await scheduleReviewForTomorrow(user.id, questionId);
      if (!review) {
        res.status(404).json({ error: 'Questão não encontrada.' });
        return;
      }
      res.status(201).json({ review });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao agendar revisão.' });
    }
  });

  app.post('/api/reviews/:id/complete', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = parseId(req.params.id);
      const quality =
        req.body?.quality === 'again' || req.body?.quality === 'easy'
          ? req.body.quality
          : 'good';
      if (!id) {
        res.status(400).json({ error: 'Revisão inválida.' });
        return;
      }
      const user = await resolveUser(req);
      const result = await completeSpacedReview(user.id, id, quality);
      if (!result) {
        res.status(404).json({ error: 'Revisão não encontrada.' });
        return;
      }
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao registrar revisão.' });
    }
  });

  // AI Route 1: Extração fiel de material (PDF, documentos, imagens, apresentações, texto)
  app.post('/api/ai/analyze-material', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const title = String(req.body?.title ?? '').trim();
      const mimeType = String(req.body?.mimeType ?? 'text/plain').trim();
      const fileName = String(req.body?.fileName ?? '').trim();
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : undefined;
      const textContent = typeof req.body?.textContent === 'string' ? req.body.textContent : '';
      const sizeBytes = Number(req.body?.sizeBytes ?? textContent.length) || 0;
      const courseId = typeof req.body?.courseId === 'number' ? req.body.courseId : null;
      const disciplineId =
        typeof req.body?.disciplineId === 'number' ? req.body.disciplineId : null;
      const isShared = Boolean(req.body?.isShared);

      if (!title) {
        res.status(400).json({ error: 'Informe um título para o material.' });
        return;
      }
      if (!base64Data && !textContent.trim()) {
        res.status(400).json({ error: 'Envie um arquivo ou cole um texto para análise.' });
        return;
      }

      const user = await resolveUser(req);
      const analysis = await analyzeMaterialWithAI({
        title,
        mimeType,
        base64Data,
        textContent,
      });

      const { material: stored, newAchievements } = await saveMaterial(
        user.id,
        {
          courseId,
          disciplineId,
          title,
          fileName,
          mimeType,
          sizeBytes,
          sourceText: textContent,
          extractedSummary: analysis.summary,
          extractedTopics: analysis.keyTopics,
          extractedConcepts: analysis.concepts,
          extractedQuestions: analysis.reviewQuestions,
          fidelityNote: analysis.fidelityNote,
          isShared,
        },
        user.role === 'admin',
      );

      res.status(201).json({
        material: {
          id: stored.id,
          courseId: stored.courseId,
          disciplineId: stored.disciplineId,
          title: stored.title,
          fileName: stored.fileName ?? '',
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          sourceText: stored.sourceText ?? '',
          extractedSummary: stored.extractedSummary,
          extractedTopics: analysis.keyTopics,
          extractedConcepts: analysis.concepts,
          extractedQuestions: analysis.reviewQuestions,
          fidelityNote: analysis.fidelityNote,
          isShared: stored.isShared,
          isExample: stored.isExample,
          isOwner: true,
          createdAt: stored.createdAt.toISOString(),
        },
        newAchievements,
      });
    } catch (error) {
      console.error('AI analyze-material failed:', error);
      const formatted = formatAiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // AI Route 2: Gerar perguntas gamificadas a partir de um material salvo
  app.post('/api/ai/generate-questions', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const materialId = Number(req.body?.materialId);
      if (!Number.isInteger(materialId) || materialId <= 0) {
        res.status(400).json({ error: 'Selecione um material válido.' });
        return;
      }
      const user = await resolveUser(req);
      const mat = await getMaterialById(user.id, materialId);
      if (!mat) {
        res.status(404).json({ error: 'Material não encontrado.' });
        return;
      }

      const generated = await generateGameQuestionsWithAI({
        title: mat.title,
        summary: mat.extractedSummary,
        conceptsText: mat.extractedConcepts,
        sourceText: mat.sourceText ?? '',
      });

      const saved = await saveGeneratedQuestions(
        user.id,
        mat.id,
        mat.courseId,
        mat.disciplineId,
        generated,
      );

      res.status(201).json({ count: saved.length });
    } catch (error) {
      console.error('AI generate-questions failed:', error);
      const formatted = formatAiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // AI Route 2b: Renovar perguntas automaticamente a cada conquista ou atualização de fontes
  app.post('/api/ai/rotate-questions', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const mode: 'achievement' | 'source_sync' =
        req.body?.mode === 'source_sync' ? 'source_sync' : 'achievement';
      const triggerLabel =
        typeof req.body?.triggerLabel === 'string' && req.body.triggerLabel.trim()
          ? req.body.triggerLabel.trim().slice(0, 120)
          : undefined;
      const achievementCode =
        typeof req.body?.achievementCode === 'string'
          ? req.body.achievementCode.trim()
          : undefined;
      const user = await resolveUser(req);
      const ctx = await getQuestionRotationContext(user.id, achievementCode);

      if (mode === 'achievement' && !ctx.verifiedAchievement) {
        res.json({
          refreshed: false,
          reason: 'no_achievement',
          message: 'Desbloqueie uma conquista para renovar as perguntas automaticamente.',
        });
        return;
      }

      if (ctx.materials.length === 0) {
        res.json({
          refreshed: false,
          reason: 'no_materials',
          achievementTitle: ctx.verifiedAchievement?.title ?? triggerLabel ?? null,
          message:
            mode === 'source_sync'
              ? 'Nenhuma fonte restante na Biblioteca. Envie uma nova fonte para gerar perguntas atualizadas.'
              : 'Envie um material na Biblioteca para que as perguntas sejam renovadas automaticamente a cada conquista.',
        });
        return;
      }

      const effectiveLabel =
        mode === 'source_sync'
          ? triggerLabel || 'Atualização das fontes da Biblioteca'
          : ctx.verifiedAchievement!.title;

      const generated = await rotateQuestionsOnAchievementWithAI({
        achievementTitle: effectiveLabel,
        achievementCount: Math.max(1, ctx.achievementCount),
        materials: ctx.materials.map((m) => ({
          id: m.id,
          title: m.title,
          summary: m.extractedSummary,
          conceptsText: m.extractedConcepts,
          sourceText: m.sourceText ?? '',
        })),
        previousPrompts: mode === 'source_sync' ? [] : ctx.previousPrompts,
      });

      if (generated.length === 0) {
        res.status(502).json({
          error: 'Não foi possível gerar novas perguntas válidas a partir do material enviado.',
        });
        return;
      }

      const matMap = new Map(ctx.materials.map((m) => [m.id, m]));
      const fallbackMat = ctx.materials[0];
      const conceptsByMaterial = new Map<number, Array<{ id: number; title: string }>>();
      for (const c of ctx.concepts) {
        if (!c.materialId) continue;
        const list = conceptsByMaterial.get(c.materialId) ?? [];
        list.push({ id: c.id, title: c.title });
        conceptsByMaterial.set(c.materialId, list);
      }

      const mappedItems = generated.map((item) => {
        const sourceMat =
          (item.materialId ? matMap.get(item.materialId) : undefined) ?? fallbackMat;
        const matConcepts = conceptsByMaterial.get(sourceMat.id) ?? [];
        const lowerPrompt = `${item.prompt} ${item.explanation}`.toLowerCase();
        const matchedConcept =
          matConcepts.find((c) => lowerPrompt.includes(c.title.toLowerCase())) ??
          matConcepts[0] ??
          null;

        return {
          materialId: sourceMat.id,
          courseId: sourceMat.courseId,
          disciplineId: sourceMat.disciplineId,
          conceptId: matchedConcept ? matchedConcept.id : null,
          gameType: item.gameType,
          prompt: item.prompt,
          options: item.options,
          matchingPairs: item.matchingPairs,
          correctAnswer: item.correctAnswer,
          explanation: item.explanation,
          difficulty: item.difficulty,
        };
      });

      const saved = await replaceUserQuestionsForAchievement(user.id, mappedItems);

      res.json({
        refreshed: true,
        count: saved.length,
        mode,
        achievementTitle: effectiveLabel,
        materialsUsed: ctx.materials.map((m) => m.title),
      });
    } catch (error) {
      console.error('AI rotate-questions failed:', error);
      const formatted = formatAiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // AI Route 3: Modos Professor e Examinador
  app.post('/api/ai/evaluate', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const mode: 'professor' | 'examiner' =
        req.body?.mode === 'examiner' ? 'examiner' : 'professor';
      const prompt = String(req.body?.prompt ?? '').trim();
      const studentAnswer = String(req.body?.studentAnswer ?? '').trim();
      const materialId =
        typeof req.body?.materialId === 'number' ? req.body.materialId : null;
      const disciplineId =
        typeof req.body?.disciplineId === 'number' ? req.body.disciplineId : null;

      if (!prompt) {
        res.status(400).json({ error: 'Escreva sua dúvida ou o enunciado da questão.' });
        return;
      }
      if (mode === 'examiner' && !studentAnswer) {
        res.status(400).json({ error: 'No Modo Examinador, escreva sua resposta para avaliação.' });
        return;
      }

      const user = await resolveUser(req);
      let materialContext: {
        title: string;
        summary: string;
        concepts: string;
        sourceExcerpt: string;
      } | null = null;
      let resolvedDisciplineId = disciplineId;

      if (materialId) {
        const mat = await getMaterialById(user.id, materialId);
        if (mat) {
          resolvedDisciplineId = resolvedDisciplineId ?? mat.disciplineId;
          materialContext = {
            title: mat.title,
            summary: mat.extractedSummary,
            concepts: mat.extractedConcepts,
            sourceExcerpt: mat.sourceText ?? '',
          };
        }
      }

      const result = await evaluateWithTutorAI({
        mode,
        prompt,
        studentAnswer,
        materialContext,
      });

      const saved = await saveTutorEvaluation(user.id, {
        materialId: materialContext ? materialId : null,
        disciplineId: resolvedDisciplineId,
        mode,
        prompt,
        studentAnswer,
        aiFeedback: result.feedback,
        score: mode === 'examiner' ? result.score : null,
        strengths: result.strengths,
        gaps: result.gaps,
        nextStep: result.nextStep,
      });

      res.status(201).json({
        evaluation: {
          id: saved.id,
          materialId: saved.materialId,
          disciplineId: saved.disciplineId,
          mode: saved.mode,
          prompt: saved.prompt,
          studentAnswer: saved.studentAnswer ?? '',
          aiFeedback: saved.aiFeedback,
          score: saved.score,
          strengths: result.strengths,
          gaps: result.gaps,
          nextStep: saved.nextStep ?? '',
          createdAt: saved.createdAt.toISOString(),
        },
      });
    } catch (error) {
      console.error('AI evaluate failed:', error);
      const formatted = formatAiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // AI Route 4: Organizar nota no Caderno Master
  app.post('/api/ai/notebook-polish', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const title = String(req.body?.title ?? '').trim() || 'Anotação';
      const content = String(req.body?.content ?? '').trim();
      if (!content) {
        res.status(400).json({ error: 'Adicione conteúdo à anotação antes de sintetizar.' });
        return;
      }
      const polished = await polishNotebookWithAI({ title, content });
      res.json({ content: polished });
    } catch (error) {
      console.error('AI notebook-polish failed:', error);
      const formatted = formatAiError(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Admin Routes (Strictly Admin Only)
  app.get('/api/admin/overview', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const overview = await getAdminOverview();
      res.json(overview);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro interno.' });
    }
  });

  app.patch('/api/admin/users/:id/role', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const targetId = parseId(req.params.id);
      const role = req.body?.role === 'admin' ? 'admin' : 'student';
      if (!targetId) {
        res.status(400).json({ error: 'Usuário inválido.' });
        return;
      }
      const updated = await updateUserRole(targetId, role);
      if (!updated) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }
      res.json({ user: updated });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao atualizar papel.' });
    }
  });

  // 7 Independent Arena Games + Admin CRUD + AI Generation
  registerArenaRoutes(app, resolveUser);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Mente Master server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
