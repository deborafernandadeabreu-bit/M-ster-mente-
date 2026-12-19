import type { Express, Request, Response } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  completeArenaSession,
  createArenaChallenge,
  deleteArenaChallenge,
  getArenaCatalogSummary,
  listArenaChallenges,
  listArenaPlayChallenges,
  listMaterialsForArenaAI,
  seedArenaExampleChallenges,
  startArenaSession,
  submitArenaAnswer,
  updateArenaChallenge,
} from '../db/arenaQueries.ts';
import { generateArenaChallengesWithAI } from './arenaAi.ts';
import {
  isArenaDifficulty,
  isArenaGameType,
} from './arenaValidation.ts';

function parseId(raw: string): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export function registerArenaRoutes(
  app: Express,
  resolveUser: (req: AuthRequest) => Promise<{ id: number; role: string }>,
) {
  // Catalog summary & recent sessions for the authenticated student
  app.get('/api/arena/summary', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      const summary = await getArenaCatalogSummary(user.id);
      res.json(summary);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao carregar Arena.' });
    }
  });

  // Start a configurable game session and return matching challenges
  app.post('/api/arena/sessions/start', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      const gameType = req.body?.gameType;
      if (!isArenaGameType(gameType)) {
        res.status(400).json({ error: 'Modalidade de jogo inválida.' });
        return;
      }
      const difficulty = isArenaDifficulty(req.body?.difficulty)
        ? req.body.difficulty
        : 'medium';
      const requestedCount = Number(req.body?.challengeCount ?? 5);
      const challengeCount = Number.isFinite(requestedCount)
        ? Math.min(20, Math.max(1, Math.round(requestedCount)))
        : 5;
      const rawTime = req.body?.timeLimitSeconds;
      const timeLimitSeconds =
        typeof rawTime === 'number' && Number.isFinite(rawTime) && rawTime > 0
          ? Math.min(3600, Math.round(rawTime))
          : null;
      const idempotencyKey =
        typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim()
          ? req.body.idempotencyKey.trim()
          : undefined;

      const challenges = await listArenaPlayChallenges(
        user.id,
        gameType,
        difficulty,
        challengeCount,
      );

      if (challenges.length === 0) {
        res.json({ session: null, challenges: [] });
        return;
      }

      const session = await startArenaSession(user.id, {
        gameType,
        difficulty,
        totalChallenges: challenges.length,
        timeLimitSeconds,
        idempotencyKey,
      });

      res.status(201).json({
        session: {
          id: session.id,
          gameType: session.gameType,
          difficulty: session.difficulty,
          totalChallenges: session.totalChallenges,
          timeLimitSeconds: session.timeLimitSeconds,
          correctCount: session.correctCount,
          wrongCount: session.wrongCount,
          scoreEarned: session.scoreEarned,
          status: session.status,
        },
        challenges,
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao iniciar partida.' });
    }
  });

  // Submit & validate one challenge answer on the server (anti-duplicate + 0 XP on error)
  app.post('/api/arena/sessions/:sessionId/submit', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      const sessionId = parseId(req.params.sessionId);
      const challengeId = Number(req.body?.challengeId);
      if (!sessionId || !Number.isInteger(challengeId) || challengeId <= 0) {
        res.status(400).json({ error: 'Sessão ou desafio inválido.' });
        return;
      }
      const submission =
        req.body?.submission && typeof req.body.submission === 'object'
          ? (req.body.submission as Record<string, unknown>)
          : {};
      const elapsedSeconds = Number(req.body?.elapsedSeconds ?? 0);

      const result = await submitArenaAnswer(user.id, {
        sessionId,
        challengeId,
        submission,
        elapsedSeconds: Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0,
      });
      if (!result) {
        res.status(404).json({ error: 'Sessão ou desafio não encontrado.' });
        return;
      }
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao validar resposta.' });
    }
  });

  // Finish session and persist elapsed time
  app.post('/api/arena/sessions/:sessionId/complete', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      const sessionId = parseId(req.params.sessionId);
      if (!sessionId) {
        res.status(400).json({ error: 'Sessão inválida.' });
        return;
      }
      const elapsedSeconds = Number(req.body?.elapsedSeconds ?? 0);
      const completed = await completeArenaSession(
        user.id,
        sessionId,
        Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0,
      );
      if (!completed) {
        res.status(404).json({ error: 'Sessão não encontrada.' });
        return;
      }
      res.json({ session: completed });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao concluir partida.' });
    }
  });

  // Seed [Exemplo] starter challenges for all 7 games (admin only)
  app.post('/api/arena/admin/seed-examples', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const result = await seedArenaExampleChallenges(user.id);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao criar exemplos.' });
    }
  });

  // Admin: list challenges & materials for AI generation
  app.get('/api/arena/admin/challenges', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const gameType = isArenaGameType(req.query.gameType)
        ? req.query.gameType
        : undefined;
      const difficulty = isArenaDifficulty(req.query.difficulty)
        ? req.query.difficulty
        : undefined;

      const [challenges, availableMaterials] = await Promise.all([
        listArenaChallenges({ gameType, difficulty, includeUnpublished: true, limit: 200 }),
        listMaterialsForArenaAI(user.id, true),
      ]);

      res.json({
        challenges,
        materials: availableMaterials.map((m) => ({
          id: m.id,
          title: m.title,
          isShared: m.isShared,
          isExample: m.isExample,
        })),
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao listar desafios.' });
    }
  });

  // Admin: create manual challenge
  app.post('/api/arena/admin/challenges', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const gameType = req.body?.gameType;
      const difficulty = isArenaDifficulty(req.body?.difficulty)
        ? req.body.difficulty
        : 'medium';
      const title = String(req.body?.title ?? '').trim();
      if (!isArenaGameType(gameType) || !title) {
        res.status(400).json({ error: 'Informe modalidade válida e título.' });
        return;
      }
      const created = await createArenaChallenge(user.id, {
        gameType,
        title,
        difficulty,
        payload: req.body?.payload,
        explanation: String(req.body?.explanation ?? ''),
        points: typeof req.body?.points === 'number' ? req.body.points : undefined,
        materialId: typeof req.body?.materialId === 'number' ? req.body.materialId : null,
        courseId: typeof req.body?.courseId === 'number' ? req.body.courseId : null,
        isPublished: req.body?.isPublished !== false,
      });
      res.status(201).json({ challenge: created });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Erro ao criar desafio.' });
    }
  });

  // Admin: update/publish/unpublish challenge
  app.patch('/api/arena/admin/challenges/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'ID inválido.' });
        return;
      }
      const updated = await updateArenaChallenge(id, {
        title: req.body?.title,
        difficulty: isArenaDifficulty(req.body?.difficulty) ? req.body.difficulty : undefined,
        explanation: req.body?.explanation,
        points: typeof req.body?.points === 'number' ? req.body.points : undefined,
        isPublished: typeof req.body?.isPublished === 'boolean' ? req.body.isPublished : undefined,
        payload: req.body?.payload,
      });
      if (!updated) {
        res.status(404).json({ error: 'Desafio não encontrado.' });
        return;
      }
      res.json({ challenge: updated });
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Erro ao atualizar desafio.' });
    }
  });

  // Admin: delete challenge
  app.delete('/api/arena/admin/challenges/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'ID inválido.' });
        return;
      }
      const deleted = await deleteArenaChallenge(id);
      if (!deleted) {
        res.status(404).json({ error: 'Desafio não encontrado.' });
        return;
      }
      res.json({ deleted: true });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Erro ao excluir desafio.' });
    }
  });

  // Admin: AI generate challenges directly from uploaded material
  app.post('/api/arena/admin/generate', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await resolveUser(req);
      if (user.role !== 'admin') {
        res.status(403).json({ error: 'Acesso restrito a administradores.' });
        return;
      }
      const gameType = req.body?.gameType;
      const difficulty = isArenaDifficulty(req.body?.difficulty)
        ? req.body.difficulty
        : 'medium';
      const materialId = Number(req.body?.materialId);
      const count = Number(req.body?.count ?? 3);
      if (!isArenaGameType(gameType) || !Number.isInteger(materialId) || materialId <= 0) {
        res.status(400).json({ error: 'Selecione uma modalidade e um material válido.' });
        return;
      }

      const mats = await listMaterialsForArenaAI(user.id, true);
      const mat = mats.find((m) => m.id === materialId);
      if (!mat) {
        res.status(404).json({ error: 'Material não encontrado.' });
        return;
      }

      const generated = await generateArenaChallengesWithAI({
        gameType,
        difficulty,
        count,
        material: {
          id: mat.id,
          title: mat.title,
          summary: mat.extractedSummary,
          conceptsText: mat.extractedConcepts,
          sourceText: mat.sourceText ?? '',
        },
      });

      if (generated.length === 0) {
        res.status(502).json({
          error: 'A IA não conseguiu montar desafios válidos a partir deste material. Tente outro trecho ou dificuldade.',
        });
        return;
      }

      const saved = [];
      for (const item of generated) {
        const created = await createArenaChallenge(user.id, {
          gameType: item.gameType,
          title: item.title,
          difficulty: item.difficulty,
          payload: item.payload,
          explanation: item.explanation,
          points: item.points,
          materialId: mat.id,
          courseId: mat.courseId,
          isPublished: true,
          isExample: false,
        });
        saved.push(created);
      }

      res.status(201).json({ count: saved.length, challenges: saved });
    } catch (error) {
      console.error('Arena AI generate failed:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Erro ao gerar desafios com IA.',
      });
    }
  });

  // Unused Request import guard satisfied in Express typing
  app.get('/api/arena/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });
}
