import { and, asc, desc, eq, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  answers,
  arenaChallenges,
  arenaFlashcardProgress,
  arenaSessions,
  materials,
  users,
} from './schema.ts';
import { evaluateUserAchievements } from './queries.ts';
import {
  getDefaultPointsForArenaGame,
  isArenaDifficulty,
  isArenaGameType,
  sanitizeArenaChallengePayload,
  validateArenaSubmission,
} from '../server/arenaValidation.ts';
import type { ArenaGameType } from '../types.ts';
import type { ArenaDifficulty } from '../games/types.ts';

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapChallengeRow(row: typeof arenaChallenges.$inferSelect) {
  return {
    id: row.id,
    gameType: row.gameType as ArenaGameType,
    title: row.title,
    difficulty: (isArenaDifficulty(row.difficulty) ? row.difficulty : 'medium') as ArenaDifficulty,
    payload: safeJson(row.payloadJson, {}),
    explanation: row.explanation,
    points: row.points,
    materialId: row.materialId,
    courseId: row.courseId,
    isPublished: row.isPublished,
    isExample: row.isExample,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getArenaCatalogSummary(userId: number) {
  const [countsRows, sessionRows, dueFlashcardsRows] = await Promise.all([
    db
      .select({
        gameType: arenaChallenges.gameType,
        count: sql<number>`count(*)::int`,
      })
      .from(arenaChallenges)
      .where(eq(arenaChallenges.isPublished, true))
      .groupBy(arenaChallenges.gameType),
    db
      .select()
      .from(arenaSessions)
      .where(eq(arenaSessions.userId, userId))
      .orderBy(desc(arenaSessions.startedAt))
      .limit(20),
    db
      .select({
        challengeId: arenaChallenges.id,
        dueAt: arenaFlashcardProgress.dueAt,
      })
      .from(arenaChallenges)
      .leftJoin(
        arenaFlashcardProgress,
        and(
          eq(arenaFlashcardProgress.challengeId, arenaChallenges.id),
          eq(arenaFlashcardProgress.userId, userId),
        ),
      )
      .where(
        and(
          eq(arenaChallenges.gameType, 'flashcards_sr'),
          eq(arenaChallenges.isPublished, true),
        ),
      ),
  ]);

  const countsByGame: Record<string, number> = {};
  for (const r of countsRows) {
    countsByGame[r.gameType] = Number(r.count ?? 0);
  }

  const now = Date.now();
  const dueFlashcards = dueFlashcardsRows.filter(
    (r) => !r.dueAt || r.dueAt.getTime() <= now,
  ).length;

  return {
    countsByGame,
    dueFlashcards,
    recentSessions: sessionRows.map((s) => ({
      id: s.id,
      gameType: s.gameType as ArenaGameType,
      difficulty: s.difficulty as ArenaDifficulty,
      totalChallenges: s.totalChallenges,
      correctCount: s.correctCount,
      wrongCount: s.wrongCount,
      scoreEarned: s.scoreEarned,
      elapsedSeconds: s.elapsedSeconds,
      status: s.status,
      startedAt: s.startedAt.toISOString(),
      completedAt: s.completedAt ? s.completedAt.toISOString() : null,
    })),
  };
}

export async function listArenaChallenges(options: {
  gameType?: ArenaGameType;
  difficulty?: ArenaDifficulty;
  includeUnpublished?: boolean;
  limit?: number;
}) {
  const conds = [];
  if (options.gameType) conds.push(eq(arenaChallenges.gameType, options.gameType));
  if (options.difficulty) conds.push(eq(arenaChallenges.difficulty, options.difficulty));
  if (!options.includeUnpublished) conds.push(eq(arenaChallenges.isPublished, true));

  const query = db
    .select()
    .from(arenaChallenges)
    .where(conds.length > 0 ? and(...conds) : undefined)
    .orderBy(desc(arenaChallenges.createdAt))
    .limit(options.limit ?? 100);

  const rows = await query;
  return rows.map(mapChallengeRow);
}

export async function listArenaPlayChallenges(
  userId: number,
  gameType: ArenaGameType,
  difficulty: ArenaDifficulty | 'all',
  limit: number,
) {
  const safeLimit = Math.min(30, Math.max(1, Math.round(limit)));
  const conds = [
    eq(arenaChallenges.gameType, gameType),
    eq(arenaChallenges.isPublished, true),
  ];
  if (difficulty !== 'all') {
    conds.push(eq(arenaChallenges.difficulty, difficulty));
  }

  let rows = await db
    .select()
    .from(arenaChallenges)
    .where(and(...conds))
    .orderBy(asc(arenaChallenges.createdAt));

  // If fewer challenges exist at the requested difficulty, gracefully include other difficulties
  if (rows.length === 0 && difficulty !== 'all') {
    rows = await db
      .select()
      .from(arenaChallenges)
      .where(
        and(
          eq(arenaChallenges.gameType, gameType),
          eq(arenaChallenges.isPublished, true),
        ),
      )
      .orderBy(asc(arenaChallenges.createdAt));
  }

  if (gameType === 'flashcards_sr') {
    const progRows = await db
      .select()
      .from(arenaFlashcardProgress)
      .where(eq(arenaFlashcardProgress.userId, userId));
    const progMap = new Map(progRows.map((p) => [p.challengeId, p]));

    rows.sort((a, b) => {
      const pa = progMap.get(a.id);
      const pb = progMap.get(b.id);
      const da = pa ? pa.dueAt.getTime() : 0;
      const dbTime = pb ? pb.dueAt.getTime() : 0;
      return da - dbTime;
    });

    return rows.slice(0, safeLimit).map((r) => {
      const p = progMap.get(r.id);
      return {
        ...mapChallengeRow(r),
        progress: p
          ? {
              dueAt: p.dueAt.toISOString(),
              intervalDays: p.intervalDays,
              repetitions: p.repetitions,
              lastQuality: p.lastQuality,
            }
          : null,
      };
    });
  }

  return rows.slice(0, safeLimit).map(mapChallengeRow);
}

export async function createArenaChallenge(
  adminUserId: number,
  input: {
    gameType: ArenaGameType;
    title: string;
    difficulty: ArenaDifficulty;
    payload: unknown;
    explanation: string;
    points?: number;
    materialId?: number | null;
    courseId?: number | null;
    isPublished?: boolean;
    isExample?: boolean;
  },
) {
  const cleanPayload = sanitizeArenaChallengePayload(input.gameType, input.payload);
  if (!cleanPayload) {
    throw new Error('Estrutura do desafio inválida para esta modalidade.');
  }

  const pts =
    typeof input.points === 'number' && Number.isFinite(input.points) && input.points > 0
      ? Math.min(200, Math.round(input.points))
      : getDefaultPointsForArenaGame(input.gameType, input.difficulty);

  const [row] = await db
    .insert(arenaChallenges)
    .values({
      gameType: input.gameType,
      title: input.title.trim().slice(0, 140),
      difficulty: input.difficulty,
      payloadJson: JSON.stringify(cleanPayload),
      explanation: input.explanation.trim().slice(0, 1000),
      points: pts,
      materialId: input.materialId ?? null,
      courseId: input.courseId ?? null,
      createdByUserId: adminUserId,
      isPublished: input.isPublished !== false,
      isExample: Boolean(input.isExample),
    })
    .returning();

  return mapChallengeRow(row);
}

export async function updateArenaChallenge(
  id: number,
  input: {
    title?: string;
    difficulty?: ArenaDifficulty;
    explanation?: string;
    points?: number;
    isPublished?: boolean;
    payload?: unknown;
  },
) {
  const [existing] = await db
    .select()
    .from(arenaChallenges)
    .where(eq(arenaChallenges.id, id));
  if (!existing) return null;

  const updates: Partial<typeof arenaChallenges.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (typeof input.title === 'string' && input.title.trim()) {
    updates.title = input.title.trim().slice(0, 140);
  }
  if (input.difficulty && isArenaDifficulty(input.difficulty)) {
    updates.difficulty = input.difficulty;
  }
  if (typeof input.explanation === 'string') {
    updates.explanation = input.explanation.trim().slice(0, 1000);
  }
  if (typeof input.points === 'number' && Number.isFinite(input.points) && input.points > 0) {
    updates.points = Math.min(200, Math.round(input.points));
  }
  if (typeof input.isPublished === 'boolean') {
    updates.isPublished = input.isPublished;
  }
  if (input.payload !== undefined && isArenaGameType(existing.gameType)) {
    const clean = sanitizeArenaChallengePayload(existing.gameType, input.payload);
    if (!clean) {
      throw new Error('Estrutura do desafio inválida.');
    }
    updates.payloadJson = JSON.stringify(clean);
  }

  const [updated] = await db
    .update(arenaChallenges)
    .set(updates)
    .where(eq(arenaChallenges.id, id))
    .returning();

  return updated ? mapChallengeRow(updated) : null;
}

export async function deleteArenaChallenge(id: number) {
  const [deleted] = await db
    .delete(arenaChallenges)
    .where(eq(arenaChallenges.id, id))
    .returning({ id: arenaChallenges.id });
  return deleted ?? null;
}

export async function startArenaSession(
  userId: number,
  input: {
    gameType: ArenaGameType;
    difficulty: ArenaDifficulty;
    totalChallenges: number;
    timeLimitSeconds: number | null;
    idempotencyKey?: string;
  },
) {
  if (input.idempotencyKey) {
    const [existing] = await db
      .select()
      .from(arenaSessions)
      .where(
        and(
          eq(arenaSessions.userId, userId),
          eq(arenaSessions.idempotencyKey, input.idempotencyKey),
        ),
      );
    if (existing) {
      return existing;
    }
  }

  const [created] = await db
    .insert(arenaSessions)
    .values({
      userId,
      gameType: input.gameType,
      difficulty: input.difficulty,
      totalChallenges: Math.min(30, Math.max(1, Math.round(input.totalChallenges))),
      timeLimitSeconds:
        typeof input.timeLimitSeconds === 'number' && input.timeLimitSeconds > 0
          ? Math.min(3600, Math.round(input.timeLimitSeconds))
          : null,
      status: 'in_progress',
      answeredIdsJson: '[]',
      idempotencyKey: input.idempotencyKey?.slice(0, 120) || null,
    })
    .returning();

  return created;
}

export async function submitArenaAnswer(
  userId: number,
  input: {
    sessionId: number;
    challengeId: number;
    submission: Record<string, unknown>;
    elapsedSeconds?: number;
  },
) {
  const txResult = await db.transaction(async (tx) => {
    const [session] = await tx
      .select()
      .from(arenaSessions)
      .where(
        and(
          eq(arenaSessions.id, input.sessionId),
          eq(arenaSessions.userId, userId),
        ),
      );
    if (!session) {
      return { notFound: 'session' as const };
    }

    const [challenge] = await tx
      .select()
      .from(arenaChallenges)
      .where(eq(arenaChallenges.id, input.challengeId));
    if (!challenge || !isArenaGameType(challenge.gameType)) {
      return { notFound: 'challenge' as const };
    }

    const answeredIds = safeJson<number[]>(session.answeredIdsJson, []);
    const payload = safeJson<Record<string, unknown>>(challenge.payloadJson, {});
    const validation = validateArenaSubmission(
      challenge.gameType,
      payload,
      input.submission,
      challenge.explanation,
    );

    // Strictly prevent duplicate scoring for the same challenge within a session
    if (answeredIds.includes(challenge.id)) {
      const [userRow] = await tx.select().from(users).where(eq(users.id, userId));
      return {
        duplicate: true,
        isCorrect: validation.isCorrect,
        pointsEarned: 0,
        summary: validation.summary,
        newXp: userRow?.xp ?? 0,
        newLevel: userRow?.level ?? 1,
        session: {
          correctCount: session.correctCount,
          wrongCount: session.wrongCount,
          scoreEarned: session.scoreEarned,
        },
        nextReviewDays: null as number | null,
      };
    }

    const pointsEarned = validation.isCorrect ? challenge.points : 0;
    const nextAnswered = [...answeredIds, challenge.id];
    const nextCorrect = session.correctCount + (validation.isCorrect ? 1 : 0);
    const nextWrong = session.wrongCount + (validation.isCorrect ? 0 : 1);
    const nextScore = session.scoreEarned + pointsEarned;
    const nextElapsed =
      typeof input.elapsedSeconds === 'number' && input.elapsedSeconds >= 0
        ? Math.max(session.elapsedSeconds, Math.round(input.elapsedSeconds))
        : session.elapsedSeconds;

    await tx
      .update(arenaSessions)
      .set({
        answeredIdsJson: JSON.stringify(nextAnswered),
        correctCount: nextCorrect,
        wrongCount: nextWrong,
        scoreEarned: nextScore,
        elapsedSeconds: nextElapsed,
      })
      .where(eq(arenaSessions.id, session.id));

    await tx.insert(answers).values({
      userId,
      questionId: null,
      conceptId: null,
      gameType: challenge.gameType,
      questionPrompt: challenge.title,
      userAnswer: JSON.stringify(input.submission).slice(0, 3800),
      isCorrect: validation.isCorrect,
      pointsEarned,
      feedback: validation.summary.slice(0, 1000),
    });

    // Update user XP/level ONLY when pointsEarned > 0
    const [userRow] = await tx.select().from(users).where(eq(users.id, userId));
    let newXp = userRow?.xp ?? 0;
    let newLevel = userRow?.level ?? 1;
    if (pointsEarned > 0) {
      newXp += pointsEarned;
      newLevel = Math.floor(newXp / 200) + 1;
      await tx
        .update(users)
        .set({ xp: newXp, level: newLevel, updatedAt: new Date() })
        .where(eq(users.id, userId));
    }

    // Spaced Repetition scheduling for Flashcards Espaçados
    let nextReviewDays: number | null = null;
    if (challenge.gameType === 'flashcards_sr' && validation.flashcardQuality) {
      const q = validation.flashcardQuality;
      const [existingProg] = await tx
        .select()
        .from(arenaFlashcardProgress)
        .where(
          and(
            eq(arenaFlashcardProgress.userId, userId),
            eq(arenaFlashcardProgress.challengeId, challenge.id),
          ),
        );

      const prevReps = existingProg?.repetitions ?? 0;
      const prevEase = existingProg?.easeFactor ?? 250;
      let nextReps = prevReps;
      let nextEase = prevEase;
      let days = 1;

      if (q === 'again') {
        nextReps = 0;
        nextEase = Math.max(130, prevEase - 20);
        days = 1;
      } else if (q === 'hard') {
        nextReps = prevReps + 1;
        nextEase = Math.max(130, prevEase - 10);
        days = 1;
      } else if (q === 'good') {
        nextReps = prevReps + 1;
        const schedule = [1, 3, 7, 14, 30];
        days = schedule[Math.min(nextReps, schedule.length - 1)];
      } else {
        nextReps = prevReps + 2;
        nextEase = Math.min(320, prevEase + 15);
        const schedule = [4, 10, 21, 45];
        days = schedule[Math.min(prevReps, schedule.length - 1)];
      }

      nextReviewDays = days;
      const dueAt = new Date(
        Date.now() + (q === 'again' ? 10 * 60 * 1000 : days * 24 * 60 * 60 * 1000),
      );

      if (existingProg) {
        await tx
          .update(arenaFlashcardProgress)
          .set({
            dueAt,
            intervalDays: days,
            easeFactor: nextEase,
            repetitions: nextReps,
            lastQuality: q,
            updatedAt: new Date(),
          })
          .where(eq(arenaFlashcardProgress.id, existingProg.id));
      } else {
        await tx.insert(arenaFlashcardProgress).values({
          userId,
          challengeId: challenge.id,
          dueAt,
          intervalDays: days,
          easeFactor: nextEase,
          repetitions: nextReps,
          lastQuality: q,
        });
      }
    }

    return {
      duplicate: false,
      isCorrect: validation.isCorrect,
      pointsEarned,
      summary: validation.summary,
      newXp,
      newLevel,
      session: {
        correctCount: nextCorrect,
        wrongCount: nextWrong,
        scoreEarned: nextScore,
      },
      nextReviewDays,
    };
  });

  if ('notFound' in txResult) return null;

  const newAchievements =
    !txResult.duplicate && txResult.pointsEarned > 0
      ? await evaluateUserAchievements(userId)
      : [];

  return { ...txResult, newAchievements };
}

export async function completeArenaSession(
  userId: number,
  sessionId: number,
  elapsedSeconds: number,
) {
  const [updated] = await db
    .update(arenaSessions)
    .set({
      status: 'completed',
      elapsedSeconds: Math.max(0, Math.round(elapsedSeconds)),
      completedAt: new Date(),
    })
    .where(
      and(
        eq(arenaSessions.id, sessionId),
        eq(arenaSessions.userId, userId),
      ),
    )
    .returning();
  return updated ?? null;
}

export async function listMaterialsForArenaAI(userId: number, isAdmin: boolean) {
  const rows = await db
    .select({
      id: materials.id,
      title: materials.title,
      isShared: materials.isShared,
      isExample: materials.isExample,
      extractedSummary: materials.extractedSummary,
      extractedConcepts: materials.extractedConcepts,
      sourceText: materials.sourceText,
      courseId: materials.courseId,
    })
    .from(materials)
    .where(
      isAdmin
        ? undefined
        : or(eq(materials.userId, userId), eq(materials.isShared, true)),
    )
    .orderBy(desc(materials.createdAt))
    .limit(50);

  return rows;
}

// ---- IDEMPOTENT [EXEMPLO] SEED COVERING ALL 7 NEW GAMES ----
export async function seedArenaExampleChallenges(adminUserId: number) {
  const existing = await db
    .select({ gameType: arenaChallenges.gameType })
    .from(arenaChallenges)
    .where(eq(arenaChallenges.isExample, true));
  const existingTypes = new Set(existing.map((e) => e.gameType));

  const starterItems: Array<{
    gameType: ArenaGameType;
    title: string;
    difficulty: ArenaDifficulty;
    payload: unknown;
    explanation: string;
  }> = [
    {
      gameType: 'tribunal',
      title: '[Exemplo] Separação dos Poderes',
      difficulty: 'easy',
      explanation: 'No sistema tripartite, o Legislativo cria as leis e o Judiciário julga conflitos com independência.',
      payload: {
        statement: 'Na teoria clássica de Montesquieu, cabe ao Poder Judiciário elaborar e sancionar as leis ordinárias para acelerar o governo.',
        context: 'Teoria Constitucional — exemplo ilustrativo',
        errorOptions: [
          'Atribuir ao Judiciário a função típica de elaborar e sancionar leis',
          'Citar Montesquieu como teórico da separação de poderes',
          'Mencionar a existência de leis ordinárias',
          'Falar sobre a organização do governo',
        ],
        correctErrorIndex: 0,
        correctionOptions: [
          'Quem elabora as leis é o Legislativo; ao Judiciário cabe julgar conforme a lei.',
          'O Executivo deve substituir tanto o Legislativo quanto o Judiciário.',
          'As leis devem ser criadas por votação exclusiva de juízes.',
          'Montesquieu defendia a concentração de poderes em uma só pessoa.',
        ],
        correctCorrectionIndex: 0,
        correctedStatement: 'Na teoria clássica de Montesquieu, cabe ao Poder Legislativo elaborar as leis e ao Poder Judiciário julgar conflitos com base nelas.',
      },
    },
    {
      gameType: 'tribunal',
      title: '[Exemplo] Memória e Aprendizagem',
      difficulty: 'medium',
      explanation: 'A repetição espaçada fortalece a consolidação da memória de longo prazo, ao contrário da releitura concentrada.',
      payload: {
        statement: 'Estudar tudo na véspera por seis horas seguidas gera retenção mais duradoura do que revisar o mesmo conteúdo em sessões espaçadas.',
        context: 'Ciências da Aprendizagem — exemplo ilustrativo',
        errorOptions: [
          'Afirmar que o estudo concentrado supera a repetição espaçada na retenção duradoura',
          'Sugerir que revisar conteúdos ajuda na aprendizagem',
          'Relacionar tempo de estudo à memorização',
          'Mencionar sessões de revisão',
        ],
        correctErrorIndex: 0,
        correctionOptions: [
          'Revisões espaçadas fortalecem a consolidação e produzem retenção superior.',
          'Apenas reler o texto uma vez garante memória permanente.',
          'Dormir após estudar reduz totalmente a memória.',
          'Não existe diferença entre estudar em 1 dia ou em 1 semana.',
        ],
        correctCorrectionIndex: 0,
        correctedStatement: 'Revisar o conteúdo em sessões espaçadas gera retenção mais duradoura do que estudar tudo concentrado na véspera.',
      },
    },
    {
      gameType: 'timeline_pro',
      title: '[Exemplo] Marcos do Pensamento Político',
      difficulty: 'easy',
      explanation: 'A sequência acompanha a consolidação das ideias contratualistas e iluministas entre os séculos XVII e XVIII.',
      payload: {
        orderingKind: 'chronological',
        events: [
          { id: 'e1', marker: '1651', label: 'Publicação de "O Leviatã" (Hobbes)' },
          { id: 'e2', marker: '1748', label: 'Publicação de "O Espírito das Leis" (Montesquieu)' },
          { id: 'e3', marker: '1789', label: 'Declaração dos Direitos do Homem e do Cidadão' },
        ],
        correctOrderIds: ['e1', 'e2', 'e3'],
      },
    },
    {
      gameType: 'timeline_pro',
      title: '[Exemplo] Etapas do Método Científico',
      difficulty: 'medium',
      explanation: 'A investigação científica parte da observação, formula hipóteses, testa empiricamente e analisa os resultados.',
      payload: {
        orderingKind: 'logical',
        events: [
          { id: 's1', marker: 'Etapa 1', label: 'Observação do fenômeno e problema' },
          { id: 's2', marker: 'Etapa 2', label: 'Formulação de hipótese testável' },
          { id: 's3', marker: 'Etapa 3', label: 'Experimento ou coleta de evidências' },
          { id: 's4', marker: 'Etapa 4', label: 'Análise dos dados e conclusão' },
        ],
        correctOrderIds: ['s1', 's2', 's3', 's4'],
      },
    },
    {
      gameType: 'flashcards_sr',
      title: '[Exemplo] Recuperação Ativa',
      difficulty: 'easy',
      explanation: 'Testar-se ativamente cria trilhas de memória muito mais fortes do que apenas reler.',
      payload: {
        front: 'O que é recuperação ativa (active recall)?',
        back: 'Estratégia de estudo em que você tenta lembrar a informação sem olhar a resposta, fortalecendo a memória de longo prazo.',
        hint: 'Envolve testar a si mesmo antes de consultar as notas.',
        tag: 'Metodologia de Estudo',
      },
    },
    {
      gameType: 'flashcards_sr',
      title: '[Exemplo] Contratualismo',
      difficulty: 'medium',
      explanation: 'Hobbes, Locke e Rousseau usaram a ideia de pacto social para explicar a legitimidade do Estado.',
      payload: {
        front: 'O que explica o conceito de contrato social?',
        back: 'A origem da sociedade política e da autoridade estatal a partir de um pacto entre indivíduos que renunciam parte de sua liberdade por segurança e ordem.',
        hint: 'Pense no acordo entre cidadãos e Estado.',
        tag: 'Filosofia Política',
      },
    },
    {
      gameType: 'connection_map',
      title: '[Exemplo] Correntes e Foco Central',
      difficulty: 'medium',
      explanation: 'Cada movimento filosófico responde a uma pergunta distinta sobre razão, experiência e organização política.',
      payload: {
        concepts: [
          { id: 'c1', label: 'Racionalismo' },
          { id: 'c2', label: 'Empirismo' },
          { id: 'c3', label: 'Iluminismo' },
        ],
        targets: [
          { id: 't1', label: 'Razão como fonte principal do conhecimento' },
          { id: 't2', label: 'Experiência sensorial como base do saber' },
          { id: 't3', label: 'Crítica ao absolutismo e valorização da ciência' },
        ],
        validPairs: [
          { conceptId: 'c1', targetId: 't1' },
          { conceptId: 'c2', targetId: 't2' },
          { conceptId: 'c3', targetId: 't3' },
        ],
        justificationPrompt: 'Qual justificativa lógica sintetiza essas três conexões?',
        justificationOptions: [
          'Cada corrente define um critério próprio para validar o conhecimento ou organizar a sociedade.',
          'As três correntes defendiam a abolição total do uso da razão.',
          'Empirismo e racionalismo são exatamente o mesmo conceito.',
          'Nenhuma dessas correntes influenciou o pensamento moderno.',
        ],
        correctJustificationIndex: 0,
      },
    },
    {
      gameType: 'conceptual_intruder',
      title: '[Exemplo] Poderes do Estado',
      difficulty: 'easy',
      explanation: 'Legislativo, Executivo e Judiciário compõem os três poderes clássicos; Oligarquia é uma forma de governo.',
      payload: {
        groupTheme: 'Poderes clássicos na Tripartição do Estado',
        items: [
          { id: 'i1', label: 'Poder Legislativo', detail: 'Elabora as leis' },
          { id: 'i2', label: 'Poder Executivo', detail: 'Administra e executa' },
          { id: 'i3', label: 'Poder Judiciário', detail: 'Julga conflitos' },
          { id: 'i4', label: 'Oligarquia', detail: 'Governo de poucos' },
        ],
        intruderId: 'i4',
        reasonOptions: [
          'Oligarquia descreve uma forma de governo, não um poder da tripartição estatal.',
          'Poder Legislativo não pertence à teoria moderna.',
          'O Judiciário não possui função institucional.',
          'Os três poderes são sinônimos de oligarquia.',
        ],
        correctReasonIndex: 0,
      },
    },
    {
      gameType: 'quote_detective',
      title: '[Exemplo] Crítica à Concentração de Poder',
      difficulty: 'medium',
      explanation: 'Montesquieu formulou esse princípio clássico em "O Espírito das Leis" (1748).',
      payload: {
        excerpt: 'Para que não se possa abusar do poder, é preciso que, pela disposição das coisas, o poder contenha o poder.',
        clues: [
          'Obra publicada em 1748 na França.',
          'Defendeu a separação entre Legislativo, Executivo e Judiciário.',
          'Base direta do sistema de freios e contrapesos.',
        ],
        targetKind: 'author',
        options: [
          'Barão de Montesquieu',
          'Thomas Hobbes',
          'Nicolau Maquiavel',
          'Santo Agostinho',
        ],
        correctOptionIndex: 0,
      },
    },
    {
      gameType: 'subtlety_hunter',
      title: '[Exemplo] Legalidade vs. Legitimidade',
      difficulty: 'hard',
      explanation: 'Legalidade diz respeito à conformidade formal com a norma; legitimidade envolve reconhecimento ético e social.',
      payload: {
        conceptA: 'Legalidade',
        conceptB: 'Legitimidade',
        question: 'Qual opção descreve com maior precisão a diferença entre legalidade e legitimidade?',
        options: [
          'Legalidade é conformidade formal com a lei; legitimidade é aceitação ética e social da autoridade.',
          'Legalidade e legitimidade são sinônimos exatos em qualquer contexto.',
          'Legitimidade refere-se apenas ao número de páginas de um código.',
          'Algo legal é obrigatoriamente justo e aceito por toda a população.',
        ],
        correctOptionIndex: 0,
        keyDifference: 'Uma norma pode ser formalmente legal, mas carecer de legitimidade social ou ética.',
      },
    },
  ];

  let insertedCount = 0;
  for (const item of starterItems) {
    if (existingTypes.has(item.gameType)) continue;
    await createArenaChallenge(adminUserId, {
      ...item,
      isPublished: true,
      isExample: true,
    });
    insertedCount++;
  }
  return { insertedCount };
}
