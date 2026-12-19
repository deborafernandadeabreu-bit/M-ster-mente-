import { and, asc, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  achievements,
  answers,
  concepts,
  courses,
  disciplines,
  lessons,
  materials,
  modules,
  notebookEntries,
  questions,
  reviews,
  tutorEvaluations,
  users,
} from './schema.ts';

function dbError(message: string, error: unknown): Error {
  console.error(message, error);
  return new Error('Falha ao acessar os dados. Tente novamente em instantes.', {
    cause: error,
  });
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const ADMIN_DEFAULT_EMAIL = (process.env.ADMIN_EMAIL || 'deborafernandadeabreu@gmail.com').toLowerCase();

export async function unlockAchievement(
  userId: number,
  code: string,
  title: string,
  description: string,
  icon: string,
) {
  const existing = await db
    .select({ id: achievements.id })
    .from(achievements)
    .where(and(eq(achievements.userId, userId), eq(achievements.code, code)));
  if (existing.length > 0) return null;

  const [created] = await db
    .insert(achievements)
    .values({ userId, code, title, description, icon })
    .returning();
  return created;
}

export async function evaluateUserAchievements(userId: number) {
  try {
    const [userRow] = await db.select().from(users).where(eq(users.id, userId));
    if (!userRow) return [];

    const [courseCountRes, matCountRes, ansRows, conceptRows] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(courses).where(eq(courses.userId, userId)),
      db.select({ c: sql<number>`count(*)::int` }).from(materials).where(eq(materials.userId, userId)),
      db.select({ isCorrect: answers.isCorrect }).from(answers).where(eq(answers.userId, userId)),
      db.select({ masteryScore: concepts.masteryScore }).from(concepts).where(eq(concepts.userId, userId)),
    ]);

    const unlocked = [];
    if ((courseCountRes[0]?.c ?? 0) >= 1) {
      const a = await unlockAchievement(
        userId,
        'FIRST_COURSE',
        'Primeiro Curso',
        'Criou ou estruturou seu primeiro curso no Mente Master.',
        'compass',
      );
      if (a) unlocked.push(a);
    }
    if ((matCountRes[0]?.c ?? 0) >= 1) {
      const a = await unlockAchievement(
        userId,
        'FIRST_MATERIAL',
        'Curador do Saber',
        'Adicionou seu primeiro material na Biblioteca Inteligente.',
        'book',
      );
      if (a) unlocked.push(a);
    }
    if (ansRows.length >= 1) {
      const a = await unlockAchievement(
        userId,
        'FIRST_ANSWER',
        'Primeiro Desafio',
        'Concluiu sua primeira rodada nos jogos de aprendizagem.',
        'zap',
      );
      if (a) unlocked.push(a);
    }
    if (ansRows.filter((x) => x.isCorrect).length >= 5) {
      const a = await unlockAchievement(
        userId,
        'FIVE_CORRECT',
        'Mente Afiada',
        'Acertou pelo menos 5 questões nos jogos educativos.',
        'trophy',
      );
      if (a) unlocked.push(a);
    }
    if (userRow.level >= 2) {
      const a = await unlockAchievement(
        userId,
        'LEVEL_TWO',
        'Estrategista',
        'Alcançou o Nível 2 acumulando 200 XP ou mais.',
        'crown',
      );
      if (a) unlocked.push(a);
    }
    if (conceptRows.some((c) => c.masteryScore >= 80)) {
      const a = await unlockAchievement(
        userId,
        'MASTER_CONCEPT',
        'Domínio Elevado',
        'Atingiu 80% ou mais de domínio em um conceito.',
        'star',
      );
      if (a) unlocked.push(a);
    }
    const correctCount = ansRows.filter((x) => x.isCorrect).length;
    const masteredCount = conceptRows.filter((c) => c.masteryScore >= 80).length;

    if ((matCountRes[0]?.c ?? 0) >= 3) {
      const a = await unlockAchievement(
        userId,
        'THREE_MATERIALS',
        'Arquivista Mestre',
        'Reuniu 3 ou mais materiais na Biblioteca Inteligente.',
        'book',
      );
      if (a) unlocked.push(a);
    }
    if (correctCount >= 10) {
      const a = await unlockAchievement(
        userId,
        'TEN_CORRECT',
        'Foco de Ouro',
        'Acumulou 10 respostas corretas nos desafios.',
        'trophy',
      );
      if (a) unlocked.push(a);
    }
    if (correctCount >= 20) {
      const a = await unlockAchievement(
        userId,
        'TWENTY_CORRECT',
        'Erudito Imparável',
        'Acertou 20 questões baseadas nos seus estudos.',
        'trophy',
      );
      if (a) unlocked.push(a);
    }
    if (correctCount >= 30) {
      const a = await unlockAchievement(
        userId,
        'THIRTY_CORRECT',
        'Lenda do Saber',
        'Atingiu 30 acertos nos desafios gamificados.',
        'crown',
      );
      if (a) unlocked.push(a);
    }
    if (userRow.level >= 3) {
      const a = await unlockAchievement(
        userId,
        'LEVEL_THREE',
        'Mentor em Ascensão',
        'Alcançou o Nível 3 acumulando 400 XP ou mais.',
        'crown',
      );
      if (a) unlocked.push(a);
    }
    if (userRow.level >= 4) {
      const a = await unlockAchievement(
        userId,
        'LEVEL_FOUR',
        'Arquiteto da Mente',
        'Alcançou o Nível 4 acumulando 600 XP ou mais.',
        'crown',
      );
      if (a) unlocked.push(a);
    }
    if (userRow.level >= 5) {
      const a = await unlockAchievement(
        userId,
        'LEVEL_FIVE',
        'Soberano do Conhecimento',
        'Alcançou o Nível 5 acumulando 800 XP ou mais.',
        'crown',
      );
      if (a) unlocked.push(a);
    }
    if (masteredCount >= 3) {
      const a = await unlockAchievement(
        userId,
        'MASTER_THREE_CONCEPTS',
        'Síntese Brilhante',
        'Dominou 3 conceitos ou mais com pelo menos 80% de acerto.',
        'star',
      );
      if (a) unlocked.push(a);
    }
    return unlocked;
  } catch (error) {
    console.error('Achievement evaluation failed:', error);
    return [];
  }
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null,
) {
  try {
    const normalizedEmail = email.toLowerCase();
    const safeName =
      displayName && displayName.trim().length > 0
        ? displayName.trim()
        : email.split('@')[0] || 'Estudante';

    const [existing] = await db.select().from(users).where(eq(users.uid, uid));
    if (existing) {
      const [updated] = await db
        .update(users)
        .set({
          email,
          photoUrl: photoUrl ?? existing.photoUrl,
          role: normalizedEmail === ADMIN_DEFAULT_EMAIL ? 'admin' : existing.role,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated;
    }

    const totalUsers = await db.select({ c: sql<number>`count(*)::int` }).from(users);
    const shouldBeAdmin =
      normalizedEmail === ADMIN_DEFAULT_EMAIL || (totalUsers[0]?.c ?? 0) === 0;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        name: safeName,
        photoUrl: photoUrl ?? null,
        role: shouldBeAdmin ? 'admin' : 'student',
        goalHoursWeek: 12,
        xp: 0,
        level: 1,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return created;
  } catch (error) {
    throw dbError('Database user upsert failed:', error);
  }
}

export async function updateUserProfile(
  userId: number,
  data: { name?: string; bio?: string; goalHoursWeek?: number },
) {
  try {
    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof data.name === 'string' && data.name.trim()) {
      updates.name = data.name.trim().slice(0, 80);
    }
    if (typeof data.bio === 'string') {
      updates.bio = data.bio.trim().slice(0, 280);
    }
    if (typeof data.goalHoursWeek === 'number' && Number.isFinite(data.goalHoursWeek)) {
      updates.goalHoursWeek = Math.min(80, Math.max(1, Math.round(data.goalHoursWeek)));
    }
    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, userId))
      .returning();
    return updated;
  } catch (error) {
    throw dbError('Database profile update failed:', error);
  }
}

export async function getDashboardData(userId: number) {
  try {
    const [userRow] = await db.select().from(users).where(eq(users.id, userId));
    const [
      courseRows,
      discRows,
      modRows,
      lessonRows,
      noteRows,
      matRows,
      conceptRows,
      questionRows,
      answerRows,
      reviewRows,
      achRows,
      evalRows,
    ] = await Promise.all([
      db
        .select()
        .from(courses)
        .where(or(eq(courses.userId, userId), eq(courses.isShared, true)))
        .orderBy(desc(courses.createdAt)),
      db
        .select()
        .from(disciplines)
        .where(eq(disciplines.userId, userId))
        .orderBy(asc(disciplines.createdAt)),
      db
        .select()
        .from(modules)
        .where(eq(modules.userId, userId))
        .orderBy(asc(modules.orderIndex), asc(modules.createdAt)),
      db
        .select()
        .from(lessons)
        .where(eq(lessons.userId, userId))
        .orderBy(asc(lessons.orderIndex), asc(lessons.createdAt)),
      db
        .select()
        .from(notebookEntries)
        .where(eq(notebookEntries.userId, userId))
        .orderBy(desc(notebookEntries.isPinned), desc(notebookEntries.updatedAt)),
      db
        .select()
        .from(materials)
        .where(or(eq(materials.userId, userId), eq(materials.isShared, true)))
        .orderBy(desc(materials.createdAt)),
      db
        .select()
        .from(concepts)
        .where(eq(concepts.userId, userId))
        .orderBy(asc(concepts.masteryScore), desc(concepts.updatedAt)),
      db
        .select()
        .from(questions)
        .where(or(eq(questions.userId, userId), eq(questions.isShared, true)))
        .orderBy(desc(questions.createdAt)),
      db
        .select()
        .from(answers)
        .where(eq(answers.userId, userId))
        .orderBy(desc(answers.createdAt))
        .limit(60),
      db
        .select({
          id: reviews.id,
          conceptId: reviews.conceptId,
          questionId: reviews.questionId,
          dueAt: reviews.dueAt,
          intervalDays: reviews.intervalDays,
          repetitions: reviews.repetitions,
          lastResult: reviews.lastResult,
          conceptTitle: concepts.title,
          conceptDefinition: concepts.definition,
          masteryScore: concepts.masteryScore,
          questionPrompt: questions.prompt,
          questionExplanation: questions.explanation,
        })
        .from(reviews)
        .leftJoin(concepts, eq(reviews.conceptId, concepts.id))
        .leftJoin(questions, eq(reviews.questionId, questions.id))
        .where(eq(reviews.userId, userId))
        .orderBy(asc(reviews.dueAt)),
      db
        .select()
        .from(achievements)
        .where(eq(achievements.userId, userId))
        .orderBy(desc(achievements.unlockedAt)),
      db
        .select()
        .from(tutorEvaluations)
        .where(eq(tutorEvaluations.userId, userId))
        .orderBy(desc(tutorEvaluations.createdAt))
        .limit(30),
    ]);

    const lessonsByMod = new Map<number, typeof lessonRows>();
    for (const l of lessonRows) {
      const list = lessonsByMod.get(l.moduleId) ?? [];
      list.push(l);
      lessonsByMod.set(l.moduleId, list);
    }

    const modulesByDisc = new Map<
      number,
      Array<(typeof modRows)[number] & { lessons: typeof lessonRows }>
    >();
    for (const m of modRows) {
      const list = modulesByDisc.get(m.disciplineId) ?? [];
      list.push({ ...m, lessons: lessonsByMod.get(m.id) ?? [] });
      modulesByDisc.set(m.disciplineId, list);
    }

    return {
      user: {
        id: userRow.id,
        uid: userRow.uid,
        email: userRow.email,
        name: userRow.name,
        photoUrl: userRow.photoUrl,
        role: userRow.role,
        bio: userRow.bio,
        xp: userRow.xp,
        level: userRow.level,
        goalHoursWeek: userRow.goalHoursWeek,
        createdAt: userRow.createdAt.toISOString(),
      },
      courses: courseRows.map((c) => ({
        id: c.id,
        userId: c.userId,
        title: c.title,
        description: c.description,
        category: c.category,
        color: c.color,
        isShared: c.isShared,
        isExample: c.isExample,
        isOwner: c.userId === userId,
        createdAt: c.createdAt.toISOString(),
      })),
      disciplines: discRows.map((d) => ({
        id: d.id,
        courseId: d.courseId,
        name: d.name,
        code: d.code ?? '',
        color: d.color,
        description: d.description ?? '',
        isExample: d.isExample,
        createdAt: d.createdAt.toISOString(),
        modules: (modulesByDisc.get(d.id) ?? []).map((m) => ({
          id: m.id,
          courseId: m.courseId,
          disciplineId: m.disciplineId,
          title: m.title,
          orderIndex: m.orderIndex,
          lessons: m.lessons.map((l) => ({
            id: l.id,
            moduleId: l.moduleId,
            disciplineId: l.disciplineId,
            title: l.title,
            status: l.status,
            durationMinutes: l.durationMinutes,
            masteryScore: l.masteryScore,
            orderIndex: l.orderIndex,
            updatedAt: l.updatedAt.toISOString(),
          })),
        })),
      })),
      notebookEntries: noteRows.map((n) => ({
        id: n.id,
        disciplineId: n.disciplineId,
        lessonId: n.lessonId,
        title: n.title,
        content: n.content,
        entryType: n.entryType,
        isPinned: n.isPinned,
        createdAt: n.createdAt.toISOString(),
        updatedAt: n.updatedAt.toISOString(),
      })),
      materials: matRows.map((m) => ({
        id: m.id,
        courseId: m.courseId,
        disciplineId: m.disciplineId,
        title: m.title,
        fileName: m.fileName ?? '',
        mimeType: m.mimeType,
        sizeBytes: m.sizeBytes,
        sourceText: m.sourceText ?? '',
        extractedSummary: m.extractedSummary,
        extractedTopics: safeParseJson<string[]>(m.extractedTopics, []),
        extractedConcepts: safeParseJson<
          Array<{ term: string; definition: string; reference: string }>
        >(m.extractedConcepts, []),
        extractedQuestions: safeParseJson<
          Array<{ question: string; expectedPoints: string[] }>
        >(m.extractedQuestions, []),
        fidelityNote: m.fidelityNote ?? '',
        isShared: m.isShared,
        isExample: m.isExample,
        isOwner: m.userId === userId,
        createdAt: m.createdAt.toISOString(),
      })),
      concepts: conceptRows.map((c) => ({
        id: c.id,
        courseId: c.courseId,
        disciplineId: c.disciplineId,
        materialId: c.materialId,
        title: c.title,
        definition: c.definition,
        reference: c.reference,
        masteryScore: c.masteryScore,
        attemptsCount: c.attemptsCount,
        correctCount: c.correctCount,
        isExample: c.isExample,
        updatedAt: c.updatedAt.toISOString(),
      })),
      questions: questionRows.map((q) => {
        const parsed = safeParseJson<Record<string, unknown> | string[]>(q.optionsJson, []);
        const options = Array.isArray(parsed) ? parsed : [];
        const matchingPairs =
          !Array.isArray(parsed) && Array.isArray(parsed.matchingPairs)
            ? (parsed.matchingPairs as Array<{ left: string; right: string }>)
            : undefined;
        const timelineEvents =
          !Array.isArray(parsed) && Array.isArray(parsed.timelineEvents)
            ? (parsed.timelineEvents as Array<{ year: string; label: string }>)
            : undefined;

        return {
          id: q.id,
          courseId: q.courseId,
          disciplineId: q.disciplineId,
          conceptId: q.conceptId,
          materialId: q.materialId,
          gameType: q.gameType,
          prompt: q.prompt,
          options,
          matchingPairs,
          timelineEvents,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          points: q.points,
          difficulty: q.difficulty,
          isShared: q.isShared,
          isExample: q.isExample,
          createdAt: q.createdAt.toISOString(),
        };
      }),
      answers: answerRows.map((a) => ({
        id: a.id,
        questionId: a.questionId,
        conceptId: a.conceptId,
        gameType: a.gameType,
        questionPrompt: a.questionPrompt,
        userAnswer: a.userAnswer,
        isCorrect: a.isCorrect,
        pointsEarned: a.pointsEarned,
        feedback: a.feedback,
        createdAt: a.createdAt.toISOString(),
      })),
      reviews: reviewRows.map((r) => ({
        id: r.id,
        conceptId: r.conceptId,
        questionId: r.questionId,
        conceptTitle: r.conceptTitle ?? r.questionPrompt ?? 'Conceito para revisão',
        conceptDefinition: r.conceptDefinition ?? r.questionExplanation ?? '',
        dueAt: r.dueAt.toISOString(),
        intervalDays: r.intervalDays,
        repetitions: r.repetitions,
        lastResult: r.lastResult,
        masteryScore: r.masteryScore ?? 0,
      })),
      achievements: achRows.map((a) => ({
        id: a.id,
        code: a.code,
        title: a.title,
        description: a.description,
        icon: a.icon,
        unlockedAt: a.unlockedAt.toISOString(),
      })),
      evaluations: evalRows.map((e) => ({
        id: e.id,
        materialId: e.materialId,
        disciplineId: e.disciplineId,
        mode: e.mode,
        prompt: e.prompt,
        studentAnswer: e.studentAnswer ?? '',
        aiFeedback: e.aiFeedback,
        score: e.score,
        strengths: safeParseJson<string[]>(e.strengths, []),
        gaps: safeParseJson<string[]>(e.gaps, []),
        nextStep: e.nextStep ?? '',
        createdAt: e.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    throw dbError('Database dashboard query failed:', error);
  }
}

// ---- COURSES ----
export async function createCourse(
  userId: number,
  input: {
    title: string;
    description?: string;
    category?: string;
    color?: string;
    isShared?: boolean;
  },
  isAdmin: boolean,
) {
  try {
    const allowedColors = ['cyan', 'gold', 'violet', 'sky'];
    const color = allowedColors.includes(input.color ?? '') ? input.color! : 'gold';
    const [row] = await db
      .insert(courses)
      .values({
        userId,
        title: input.title.trim().slice(0, 140),
        description: (input.description ?? '').trim().slice(0, 400),
        category: (input.category ?? 'Geral').trim().slice(0, 60),
        color,
        isShared: isAdmin ? Boolean(input.isShared) : false,
        isExample: false,
      })
      .returning();
    const newAchievements = await evaluateUserAchievements(userId);
    return { course: row, newAchievements };
  } catch (error) {
    throw dbError('Database create course failed:', error);
  }
}

export async function updateCourse(
  userId: number,
  id: number,
  input: { title?: string; description?: string; category?: string; color?: string; isShared?: boolean },
  isAdmin: boolean,
) {
  try {
    const updates: Partial<typeof courses.$inferInsert> = {};
    if (typeof input.title === 'string' && input.title.trim()) {
      updates.title = input.title.trim().slice(0, 140);
    }
    if (typeof input.description === 'string') {
      updates.description = input.description.trim().slice(0, 400);
    }
    if (typeof input.category === 'string' && input.category.trim()) {
      updates.category = input.category.trim().slice(0, 60);
    }
    if (input.color && ['cyan', 'gold', 'violet', 'sky'].includes(input.color)) {
      updates.color = input.color;
    }
    if (isAdmin && typeof input.isShared === 'boolean') {
      updates.isShared = input.isShared;
    }

    const whereClause = isAdmin
      ? eq(courses.id, id)
      : and(eq(courses.id, id), eq(courses.userId, userId));

    const [row] = await db.update(courses).set(updates).where(whereClause).returning();
    return row ?? null;
  } catch (error) {
    throw dbError('Database update course failed:', error);
  }
}

export async function deleteCourse(userId: number, id: number, isAdmin: boolean) {
  try {
    const whereClause = isAdmin
      ? eq(courses.id, id)
      : and(eq(courses.id, id), eq(courses.userId, userId));
    const [row] = await db.delete(courses).where(whereClause).returning();
    return row ?? null;
  } catch (error) {
    throw dbError('Database delete course failed:', error);
  }
}

// ---- DISCIPLINES ----
export async function createDiscipline(
  userId: number,
  input: {
    courseId?: number | null;
    name: string;
    code?: string;
    color?: string;
    description?: string;
  },
) {
  try {
    let validCourseId: number | null = null;
    if (typeof input.courseId === 'number') {
      const [c] = await db
        .select({ id: courses.id })
        .from(courses)
        .where(and(eq(courses.id, input.courseId), eq(courses.userId, userId)));
      validCourseId = c ? c.id : null;
    }

    const allowedColors = ['cyan', 'gold', 'violet', 'sky'];
    const color = allowedColors.includes(input.color ?? '') ? input.color! : 'cyan';
    const [row] = await db
      .insert(disciplines)
      .values({
        userId,
        courseId: validCourseId,
        name: input.name.trim().slice(0, 120),
        code: (input.code ?? '').trim().slice(0, 24),
        color,
        description: (input.description ?? '').trim().slice(0, 320),
      })
      .returning();
    return row;
  } catch (error) {
    throw dbError('Database create discipline failed:', error);
  }
}

export async function updateDiscipline(
  userId: number,
  id: number,
  input: { name?: string; code?: string; color?: string; description?: string },
) {
  try {
    const updates: Partial<typeof disciplines.$inferInsert> = {};
    if (typeof input.name === 'string' && input.name.trim()) {
      updates.name = input.name.trim().slice(0, 120);
    }
    if (typeof input.code === 'string') {
      updates.code = input.code.trim().slice(0, 24);
    }
    if (typeof input.description === 'string') {
      updates.description = input.description.trim().slice(0, 320);
    }
    if (input.color && ['cyan', 'gold', 'violet', 'sky'].includes(input.color)) {
      updates.color = input.color;
    }
    const [row] = await db
      .update(disciplines)
      .set(updates)
      .where(and(eq(disciplines.id, id), eq(disciplines.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    throw dbError('Database update discipline failed:', error);
  }
}

export async function deleteDiscipline(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(disciplines)
      .where(and(eq(disciplines.id, id), eq(disciplines.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    throw dbError('Database delete discipline failed:', error);
  }
}

export async function createModule(userId: number, disciplineId: number, title: string) {
  try {
    const [disc] = await db
      .select()
      .from(disciplines)
      .where(and(eq(disciplines.id, disciplineId), eq(disciplines.userId, userId)));
    if (!disc) return null;

    const existing = await db
      .select({ id: modules.id })
      .from(modules)
      .where(and(eq(modules.disciplineId, disciplineId), eq(modules.userId, userId)));

    const [row] = await db
      .insert(modules)
      .values({
        userId,
        courseId: disc.courseId,
        disciplineId,
        title: title.trim().slice(0, 140),
        orderIndex: existing.length,
      })
      .returning();
    return row;
  } catch (error) {
    throw dbError('Database create module failed:', error);
  }
}

export async function deleteModule(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(modules)
      .where(and(eq(modules.id, id), eq(modules.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    throw dbError('Database delete module failed:', error);
  }
}

export async function createLesson(
  userId: number,
  input: { moduleId: number; title: string; durationMinutes?: number },
) {
  try {
    const [mod] = await db
      .select()
      .from(modules)
      .where(and(eq(modules.id, input.moduleId), eq(modules.userId, userId)));
    if (!mod) return null;

    const existing = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(and(eq(lessons.moduleId, mod.id), eq(lessons.userId, userId)));

    const duration =
      typeof input.durationMinutes === 'number' && Number.isFinite(input.durationMinutes)
        ? Math.min(480, Math.max(5, Math.round(input.durationMinutes)))
        : 45;

    const [row] = await db
      .insert(lessons)
      .values({
        userId,
        moduleId: mod.id,
        disciplineId: mod.disciplineId,
        title: input.title.trim().slice(0, 160),
        status: 'pending',
        durationMinutes: duration,
        masteryScore: 0,
        orderIndex: existing.length,
      })
      .returning();
    return row;
  } catch (error) {
    throw dbError('Database create lesson failed:', error);
  }
}

export async function updateLesson(
  userId: number,
  id: number,
  input: {
    title?: string;
    status?: string;
    durationMinutes?: number;
    masteryScore?: number;
  },
) {
  try {
    const updates: Partial<typeof lessons.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof input.title === 'string' && input.title.trim()) {
      updates.title = input.title.trim().slice(0, 160);
    }
    if (input.status && ['pending', 'in_progress', 'mastered'].includes(input.status)) {
      updates.status = input.status;
      if (input.status === 'mastered' && input.masteryScore === undefined) {
        updates.masteryScore = 100;
      } else if (input.status === 'pending' && input.masteryScore === undefined) {
        updates.masteryScore = 0;
      }
    }
    if (typeof input.durationMinutes === 'number' && Number.isFinite(input.durationMinutes)) {
      updates.durationMinutes = Math.min(480, Math.max(5, Math.round(input.durationMinutes)));
    }
    if (typeof input.masteryScore === 'number' && Number.isFinite(input.masteryScore)) {
      updates.masteryScore = Math.min(100, Math.max(0, Math.round(input.masteryScore)));
    }

    const [row] = await db
      .update(lessons)
      .set(updates)
      .where(and(eq(lessons.id, id), eq(lessons.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    throw dbError('Database update lesson failed:', error);
  }
}

export async function deleteLesson(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(lessons)
      .where(and(eq(lessons.id, id), eq(lessons.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    throw dbError('Database delete lesson failed:', error);
  }
}

// ---- NOTEBOOK ----
export async function createNotebookEntry(
  userId: number,
  input: {
    disciplineId?: number | null;
    lessonId?: number | null;
    title: string;
    content: string;
    entryType?: string;
    isPinned?: boolean;
  },
) {
  try {
    let validDiscId: number | null = null;
    if (typeof input.disciplineId === 'number') {
      const [d] = await db
        .select({ id: disciplines.id })
        .from(disciplines)
        .where(and(eq(disciplines.id, input.disciplineId), eq(disciplines.userId, userId)));
      validDiscId = d ? d.id : null;
    }

    const allowedTypes = ['note', 'summary', 'flashcard', 'formula'];
    const entryType = allowedTypes.includes(input.entryType ?? '')
      ? input.entryType!
      : 'note';

    const [row] = await db
      .insert(notebookEntries)
      .values({
        userId,
        disciplineId: validDiscId,
        lessonId: null,
        title: input.title.trim().slice(0, 160),
        content: input.content,
        entryType,
        isPinned: Boolean(input.isPinned),
      })
      .returning();
    return row;
  } catch (error) {
    throw dbError('Database create notebook entry failed:', error);
  }
}

export async function updateNotebookEntry(
  userId: number,
  id: number,
  input: {
    disciplineId?: number | null;
    title?: string;
    content?: string;
    entryType?: string;
    isPinned?: boolean;
  },
) {
  try {
    const updates: Partial<typeof notebookEntries.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (typeof input.title === 'string' && input.title.trim()) {
      updates.title = input.title.trim().slice(0, 160);
    }
    if (typeof input.content === 'string') {
      updates.content = input.content;
    }
    if (input.entryType && ['note', 'summary', 'flashcard', 'formula'].includes(input.entryType)) {
      updates.entryType = input.entryType;
    }
    if (typeof input.isPinned === 'boolean') {
      updates.isPinned = input.isPinned;
    }
    if (input.disciplineId === null) {
      updates.disciplineId = null;
    } else if (typeof input.disciplineId === 'number') {
      const [d] = await db
        .select({ id: disciplines.id })
        .from(disciplines)
        .where(and(eq(disciplines.id, input.disciplineId), eq(disciplines.userId, userId)));
      if (d) updates.disciplineId = d.id;
    }

    const [row] = await db
      .update(notebookEntries)
      .set(updates)
      .where(and(eq(notebookEntries.id, id), eq(notebookEntries.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    throw dbError('Database update notebook entry failed:', error);
  }
}

export async function deleteNotebookEntry(userId: number, id: number) {
  try {
    const [row] = await db
      .delete(notebookEntries)
      .where(and(eq(notebookEntries.id, id), eq(notebookEntries.userId, userId)))
      .returning();
    return row ?? null;
  } catch (error) {
    throw dbError('Database delete notebook entry failed:', error);
  }
}

// ---- MATERIALS ----
export async function getMaterialById(userId: number, id: number) {
  try {
    const [row] = await db
      .select()
      .from(materials)
      .where(
        and(
          eq(materials.id, id),
          or(eq(materials.userId, userId), eq(materials.isShared, true)),
        ),
      );
    return row ?? null;
  } catch (error) {
    throw dbError('Database get material failed:', error);
  }
}

export async function saveMaterial(
  userId: number,
  input: {
    courseId?: number | null;
    disciplineId?: number | null;
    title: string;
    fileName?: string;
    mimeType: string;
    sizeBytes: number;
    sourceText: string;
    extractedSummary: string;
    extractedTopics: string[];
    extractedConcepts: Array<{ term: string; definition: string; reference: string }>;
    extractedQuestions: Array<{ question: string; expectedPoints: string[] }>;
    fidelityNote: string;
    isShared?: boolean;
  },
  isAdmin = false,
) {
  try {
    let validDiscId: number | null = null;
    if (typeof input.disciplineId === 'number') {
      const [d] = await db
        .select({ id: disciplines.id })
        .from(disciplines)
        .where(and(eq(disciplines.id, input.disciplineId), eq(disciplines.userId, userId)));
      validDiscId = d ? d.id : null;
    }

    let validCourseId: number | null = null;
    if (typeof input.courseId === 'number') {
      const [c] = await db
        .select({ id: courses.id })
        .from(courses)
        .where(and(eq(courses.id, input.courseId), eq(courses.userId, userId)));
      validCourseId = c ? c.id : null;
    }

    const [row] = await db
      .insert(materials)
      .values({
        userId,
        courseId: validCourseId,
        disciplineId: validDiscId,
        title: input.title.trim().slice(0, 160),
        fileName: (input.fileName ?? '').slice(0, 160),
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        sourceText: input.sourceText.slice(0, 80000),
        extractedSummary: input.extractedSummary,
        extractedTopics: JSON.stringify(input.extractedTopics),
        extractedConcepts: JSON.stringify(input.extractedConcepts),
        extractedQuestions: JSON.stringify(input.extractedQuestions),
        fidelityNote: input.fidelityNote,
        isShared: isAdmin ? Boolean(input.isShared) : false,
        isExample: false,
      })
      .returning();

    // Sync extracted concepts automatically into the user's concepts table for spaced repetition
    if (input.extractedConcepts.length > 0) {
      const conceptValues = input.extractedConcepts.slice(0, 12).map((c) => ({
        userId,
        courseId: validCourseId,
        disciplineId: validDiscId,
        materialId: row.id,
        title: c.term.slice(0, 160),
        definition: c.definition.slice(0, 600),
        reference: c.reference.slice(0, 200),
        masteryScore: 0,
        attemptsCount: 0,
        correctCount: 0,
        isExample: false,
      }));
      const insertedConcepts = await db.insert(concepts).values(conceptValues).returning();
      if (insertedConcepts.length > 0) {
        await db.insert(reviews).values(
          insertedConcepts.map((ic) => ({
            userId,
            conceptId: ic.id,
            dueAt: new Date(),
            intervalDays: 1,
            easeFactor: 250,
            repetitions: 0,
          })),
        );
      }
    }

    const newAchievements = await evaluateUserAchievements(userId);
    return { material: row, newAchievements };
  } catch (error) {
    throw dbError('Database save material failed:', error);
  }
}

export async function deleteMaterial(userId: number, id: number, isAdmin: boolean) {
  try {
    return await db.transaction(async (tx) => {
      const whereClause = isAdmin
        ? eq(materials.id, id)
        : and(eq(materials.id, id), eq(materials.userId, userId));

      const [existing] = await tx.select().from(materials).where(whereClause);
      if (!existing) return null;

      const conceptRows = await tx
        .select({ id: concepts.id })
        .from(concepts)
        .where(eq(concepts.materialId, id));
      const conceptIds = conceptRows.map((c) => c.id);

      const questionWhere =
        conceptIds.length > 0
          ? or(eq(questions.materialId, id), inArray(questions.conceptId, conceptIds))
          : eq(questions.materialId, id);
      const questionRows = await tx
        .select({ id: questions.id })
        .from(questions)
        .where(questionWhere);
      const questionIds = questionRows.map((q) => q.id);

      let removedAnswers = 0;
      if (questionIds.length > 0 || conceptIds.length > 0) {
        const answerConds = [];
        if (questionIds.length > 0) answerConds.push(inArray(answers.questionId, questionIds));
        if (conceptIds.length > 0) answerConds.push(inArray(answers.conceptId, conceptIds));
        const deletedAnswers = await tx
          .delete(answers)
          .where(answerConds.length === 1 ? answerConds[0] : or(...answerConds))
          .returning({ id: answers.id });
        removedAnswers = deletedAnswers.length;

        const reviewConds = [];
        if (questionIds.length > 0) reviewConds.push(inArray(reviews.questionId, questionIds));
        if (conceptIds.length > 0) reviewConds.push(inArray(reviews.conceptId, conceptIds));
        await tx
          .delete(reviews)
          .where(reviewConds.length === 1 ? reviewConds[0] : or(...reviewConds));
      }

      const deletedEvals = await tx
        .delete(tutorEvaluations)
        .where(eq(tutorEvaluations.materialId, id))
        .returning({ id: tutorEvaluations.id });

      if (questionIds.length > 0) {
        await tx.delete(questions).where(inArray(questions.id, questionIds));
      }

      if (conceptIds.length > 0) {
        await tx.delete(concepts).where(inArray(concepts.id, conceptIds));
      }

      await tx.delete(materials).where(whereClause);

      const [remainingRes] = await tx
        .select({ c: sql<number>`count(*)::int` })
        .from(materials)
        .where(
          and(
            or(eq(materials.userId, userId), eq(materials.isShared, true)),
            eq(materials.isExample, false),
          ),
        );

      return {
        deleted: true,
        id: existing.id,
        title: existing.title,
        removedConcepts: conceptIds.length,
        removedQuestions: questionIds.length,
        removedAnswers,
        removedEvaluations: deletedEvals.length,
        remainingMaterialsCount: remainingRes?.c ?? 0,
      };
    });
  } catch (error) {
    throw dbError('Database delete material failed:', error);
  }
}

// ---- GAMES, ANSWERS & SPACED REPETITION ----
export async function saveGeneratedQuestions(
  userId: number,
  materialId: number,
  courseId: number | null,
  disciplineId: number | null,
  items: Array<{
    gameType: 'quiz' | 'author' | 'matching' | 'timeline' | 'essay' | 'challenge';
    prompt: string;
    options?: string[];
    matchingPairs?: Array<{ left: string; right: string }>;
    timelineEvents?: Array<{ year: string; label: string }>;
    correctAnswer: string;
    explanation: string;
    points?: number;
    difficulty?: 'easy' | 'medium' | 'hard';
  }>,
) {
  try {
    const rows = await db
      .insert(questions)
      .values(
        items.map((item) => ({
          userId,
          courseId,
          disciplineId,
          materialId,
          gameType: item.gameType,
          prompt: item.prompt.slice(0, 600),
          optionsJson: item.matchingPairs
            ? JSON.stringify({ matchingPairs: item.matchingPairs })
            : item.timelineEvents
              ? JSON.stringify({ timelineEvents: item.timelineEvents })
              : JSON.stringify(item.options ?? []),
          correctAnswer: item.correctAnswer,
          explanation: item.explanation,
          points: item.points ?? (item.gameType === 'essay' || item.gameType === 'challenge' ? 40 : 25),
          difficulty: item.difficulty ?? 'medium',
          isShared: false,
          isExample: false,
        })),
      )
      .returning();
    return rows;
  } catch (error) {
    throw dbError('Database save generated questions failed:', error);
  }
}

export async function getQuestionRotationContext(
  userId: number,
  achievementCode?: string,
) {
  try {
    const [achRows, matRows, currentQRows, recentAnsRows, conceptRows] =
      await Promise.all([
        db
          .select()
          .from(achievements)
          .where(eq(achievements.userId, userId))
          .orderBy(desc(achievements.unlockedAt)),
        db
          .select()
          .from(materials)
          .where(
            and(
              or(eq(materials.userId, userId), eq(materials.isShared, true)),
              eq(materials.isExample, false),
            ),
          )
          .orderBy(desc(materials.createdAt))
          .limit(3),
        db
          .select({ prompt: questions.prompt })
          .from(questions)
          .where(and(eq(questions.userId, userId), eq(questions.isShared, false))),
        db
          .select({ prompt: answers.questionPrompt })
          .from(answers)
          .where(eq(answers.userId, userId))
          .orderBy(desc(answers.createdAt))
          .limit(40),
        db
          .select({
            id: concepts.id,
            materialId: concepts.materialId,
            title: concepts.title,
          })
          .from(concepts)
          .where(and(eq(concepts.userId, userId), eq(concepts.isExample, false))),
      ]);

    const verifiedAchievement = achievementCode
      ? achRows.find((a) => a.code === achievementCode) ?? achRows[0] ?? null
      : achRows[0] ?? null;

    const usableMaterials = matRows.filter(
      (m) =>
        (m.extractedSummary && m.extractedSummary.trim().length > 10) ||
        (m.sourceText && m.sourceText.trim().length > 20) ||
        (m.extractedConcepts && m.extractedConcepts.trim().length > 4),
    );

    const seen = new Set<string>();
    const previousPrompts: string[] = [];
    for (const row of [...currentQRows, ...recentAnsRows]) {
      const p = (row.prompt ?? '').trim();
      if (p && !seen.has(p.toLowerCase())) {
        seen.add(p.toLowerCase());
        previousPrompts.push(p);
      }
      if (previousPrompts.length >= 25) break;
    }

    return {
      verifiedAchievement,
      achievementCount: achRows.length,
      materials: usableMaterials,
      previousPrompts,
      concepts: conceptRows,
    };
  } catch (error) {
    throw dbError('Database question rotation context failed:', error);
  }
}

export async function replaceUserQuestionsForAchievement(
  userId: number,
  items: Array<{
    materialId: number | null;
    courseId: number | null;
    disciplineId: number | null;
    conceptId: number | null;
    gameType: 'quiz' | 'author' | 'matching' | 'timeline' | 'essay' | 'challenge';
    prompt: string;
    options?: string[];
    matchingPairs?: Array<{ left: string; right: string }>;
    timelineEvents?: Array<{ year: string; label: string }>;
    correctAnswer: string;
    explanation: string;
    points?: number;
    difficulty?: 'easy' | 'medium' | 'hard';
  }>,
) {
  try {
    return await db.transaction(async (tx) => {
      await tx
        .delete(questions)
        .where(and(eq(questions.userId, userId), eq(questions.isShared, false)));

      const inserted = await tx
        .insert(questions)
        .values(
          items.map((item) => ({
            userId,
            courseId: item.courseId,
            disciplineId: item.disciplineId,
            conceptId: item.conceptId,
            materialId: item.materialId,
            gameType: item.gameType,
            prompt: item.prompt.slice(0, 600),
            optionsJson:
              item.gameType === 'matching' && item.matchingPairs?.length
                ? JSON.stringify({ matchingPairs: item.matchingPairs })
                : item.gameType === 'timeline' && item.timelineEvents?.length
                  ? JSON.stringify({ timelineEvents: item.timelineEvents })
                  : JSON.stringify(item.options ?? []),
            correctAnswer: item.correctAnswer,
            explanation: item.explanation,
            points:
              item.points ??
              (item.gameType === 'essay' || item.gameType === 'challenge'
                ? 40
                : item.gameType === 'matching'
                  ? 35
                  : item.gameType === 'author'
                    ? 30
                    : 25),
            difficulty: item.difficulty ?? 'medium',
            isShared: false,
            isExample: false,
          })),
        )
        .returning();

      return inserted;
    });
  } catch (error) {
    throw dbError('Database replace questions failed:', error);
  }
}

export async function recordGameAnswer(
  userId: number,
  input: {
    questionId: number;
    userAnswer: string;
    isCorrect: boolean;
    feedback?: string;
  },
) {
  try {
    const [q] = await db
      .select()
      .from(questions)
      .where(
        and(
          eq(questions.id, input.questionId),
          or(eq(questions.userId, userId), eq(questions.isShared, true)),
        ),
      );
    if (!q) return null;

    if (q.gameType === 'matching') {
      const txResult = await db.transaction(async (tx) => {
        const parsedOptions = safeParseJson<{
          matchingPairs?: Array<{ left: string; right: string }>;
        }>(q.optionsJson, {});
        const pairs = Array.isArray(parsedOptions.matchingPairs)
          ? parsedOptions.matchingPairs
          : [];

        const rawAnswer = input.userAnswer.slice(0, 4000);
        const delimiterIdx = rawAnswer.indexOf('|||');
        let effectiveIsCorrect = input.isCorrect;

        if (delimiterIdx !== -1 && pairs.length > 0) {
          const leftVal = rawAnswer.slice(0, delimiterIdx);
          const rightVal = rawAnswer.slice(delimiterIdx + 3);
          const targetPair = pairs.find((p) => p.left === leftVal);
          effectiveIsCorrect = Boolean(targetPair && targetPair.right === rightVal);
        }

        // Prevent duplicate scoring for an already completed pair
        if (effectiveIsCorrect) {
          const existingCorrect = await tx
            .select()
            .from(answers)
            .where(
              and(
                eq(answers.userId, userId),
                eq(answers.questionId, q.id),
                eq(answers.isCorrect, true),
                eq(answers.userAnswer, rawAnswer),
              ),
            )
            .limit(1);

          if (existingCorrect.length > 0) {
            const [userRow] = await tx.select().from(users).where(eq(users.id, userId));
            return {
              answer: existingCorrect[0],
              newXp: userRow?.xp ?? 0,
              newLevel: userRow?.level ?? 1,
              allPairsMatched: false,
              duplicate: true,
            };
          }
        }

        const pointsEarned = effectiveIsCorrect ? 10 : 0;
        const feedback =
          input.feedback?.trim() ||
          (effectiveIsCorrect
            ? 'Associação correta! +10 pontos.'
            : 'Associação incorreta (0 pontos). Tente novamente.');

        const [answerRow] = await tx
          .insert(answers)
          .values({
            userId,
            questionId: q.id,
            conceptId: q.conceptId,
            gameType: q.gameType,
            questionPrompt: q.prompt,
            userAnswer: rawAnswer,
            isCorrect: effectiveIsCorrect,
            pointsEarned,
            feedback,
          })
          .returning();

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

        if (q.conceptId && effectiveIsCorrect) {
          const [conceptRow] = await tx
            .select()
            .from(concepts)
            .where(and(eq(concepts.id, q.conceptId), eq(concepts.userId, userId)));
          if (conceptRow) {
            const nextAttempts = conceptRow.attemptsCount + 1;
            const nextCorrect = conceptRow.correctCount + 1;
            const nextMastery = Math.min(100, conceptRow.masteryScore + 10);
            await tx
              .update(concepts)
              .set({
                attemptsCount: nextAttempts,
                correctCount: nextCorrect,
                masteryScore: nextMastery,
                updatedAt: new Date(),
              })
              .where(eq(concepts.id, conceptRow.id));
          }
        }

        let allPairsMatched = false;
        if (effectiveIsCorrect && pairs.length > 0) {
          const distinctCorrect = await tx
            .selectDistinct({ userAnswer: answers.userAnswer })
            .from(answers)
            .where(
              and(
                eq(answers.userId, userId),
                eq(answers.questionId, q.id),
                eq(answers.isCorrect, true),
              ),
            );
          const matchedSet = new Set(distinctCorrect.map((r) => r.userAnswer));
          allPairsMatched = pairs.every((p) => matchedSet.has(`${p.left}|||${p.right}`));
        }

        return {
          answer: answerRow,
          newXp,
          newLevel,
          allPairsMatched,
          duplicate: false,
        };
      });

      const newAchievements =
        txResult.allPairsMatched && !txResult.duplicate
          ? await evaluateUserAchievements(userId)
          : [];

      return {
        answer: txResult.answer,
        newXp: txResult.newXp,
        newLevel: txResult.newLevel,
        newAchievements,
        duplicate: txResult.duplicate,
      };
    }

    const pointsEarned = input.isCorrect ? q.points : 0;
    const feedback = input.feedback?.trim() || q.explanation || '';

    const [answerRow] = await db
      .insert(answers)
      .values({
        userId,
        questionId: q.id,
        conceptId: q.conceptId,
        gameType: q.gameType,
        questionPrompt: q.prompt,
        userAnswer: input.userAnswer.slice(0, 4000),
        isCorrect: input.isCorrect,
        pointsEarned,
        feedback,
      })
      .returning();

    // Update User XP & Level only when pointsEarned > 0
    const [userRow] = await db.select().from(users).where(eq(users.id, userId));
    let newXp = userRow?.xp ?? 0;
    let newLevel = userRow?.level ?? 1;
    if (pointsEarned > 0) {
      newXp += pointsEarned;
      newLevel = Math.floor(newXp / 200) + 1;
      await db
        .update(users)
        .set({ xp: newXp, level: newLevel, updatedAt: new Date() })
        .where(eq(users.id, userId));
    }

    // Update Concept mastery + Spaced Repetition schedule (SM-2 inspired)
    if (q.conceptId) {
      const [conceptRow] = await db
        .select()
        .from(concepts)
        .where(and(eq(concepts.id, q.conceptId), eq(concepts.userId, userId)));
      if (conceptRow) {
        const nextAttempts = conceptRow.attemptsCount + 1;
        const nextCorrect = conceptRow.correctCount + (input.isCorrect ? 1 : 0);
        const rawDelta = input.isCorrect ? 22 : -12;
        const nextMastery = Math.min(
          100,
          Math.max(0, conceptRow.masteryScore + rawDelta),
        );
        await db
          .update(concepts)
          .set({
            attemptsCount: nextAttempts,
            correctCount: nextCorrect,
            masteryScore: nextMastery,
            updatedAt: new Date(),
          })
          .where(eq(concepts.id, conceptRow.id));

        const [existingReview] = await db
          .select()
          .from(reviews)
          .where(and(eq(reviews.userId, userId), eq(reviews.conceptId, conceptRow.id)));

        const intervalSchedule = [1, 3, 7, 14, 30];
        if (existingReview) {
          const nextReps = input.isCorrect ? existingReview.repetitions + 1 : 0;
          const nextDays = input.isCorrect
            ? intervalSchedule[Math.min(nextReps, intervalSchedule.length - 1)]
            : 1;
          const dueAt = new Date(Date.now() + nextDays * 24 * 60 * 60 * 1000);
          await db
            .update(reviews)
            .set({
              repetitions: nextReps,
              intervalDays: nextDays,
              lastResult: input.isCorrect ? 'correct' : 'wrong',
              dueAt: input.isCorrect ? dueAt : new Date(),
              updatedAt: new Date(),
            })
            .where(eq(reviews.id, existingReview.id));
        } else {
          const nextDays = input.isCorrect ? 3 : 1;
          await db.insert(reviews).values({
            userId,
            conceptId: conceptRow.id,
            questionId: q.id,
            repetitions: input.isCorrect ? 1 : 0,
            intervalDays: nextDays,
            lastResult: input.isCorrect ? 'correct' : 'wrong',
            dueAt: input.isCorrect
              ? new Date(Date.now() + nextDays * 24 * 60 * 60 * 1000)
              : new Date(),
          });
        }
      }
    }

    const newAchievements = await evaluateUserAchievements(userId);
    return { answer: answerRow, newXp, newLevel, newAchievements };
  } catch (error) {
    throw dbError('Database record answer failed:', error);
  }
}

export async function completeSpacedReview(
  userId: number,
  reviewId: number,
  quality: 'again' | 'good' | 'easy',
) {
  try {
    const [rev] = await db
      .select()
      .from(reviews)
      .where(and(eq(reviews.id, reviewId), eq(reviews.userId, userId)));
    if (!rev) return null;

    const intervalSchedule = [1, 3, 7, 14, 30];
    let nextReps = rev.repetitions;
    let nextDays = 1;
    let masteryDelta = 0;

    if (quality === 'again') {
      nextReps = 0;
      nextDays = 1;
      masteryDelta = -8;
    } else if (quality === 'good') {
      nextReps = rev.repetitions + 1;
      nextDays = intervalSchedule[Math.min(nextReps, intervalSchedule.length - 1)];
      masteryDelta = 12;
    } else {
      nextReps = rev.repetitions + 2;
      nextDays = intervalSchedule[Math.min(nextReps, intervalSchedule.length - 1)];
      masteryDelta = 20;
    }

    const dueAt = new Date(Date.now() + nextDays * 24 * 60 * 60 * 1000);
    const [updated] = await db
      .update(reviews)
      .set({
        repetitions: nextReps,
        intervalDays: nextDays,
        lastResult: quality === 'again' ? 'wrong' : 'correct',
        dueAt,
        updatedAt: new Date(),
      })
      .where(eq(reviews.id, rev.id))
      .returning();

    if (rev.conceptId) {
      const [c] = await db
        .select()
        .from(concepts)
        .where(and(eq(concepts.id, rev.conceptId), eq(concepts.userId, userId)));
      if (c) {
        await db
          .update(concepts)
          .set({
            masteryScore: Math.min(100, Math.max(0, c.masteryScore + masteryDelta)),
            updatedAt: new Date(),
          })
          .where(eq(concepts.id, c.id));
      }
    }

    // XP reward only for recalled reviews (0 XP when 'again')
    const [userRow] = await db.select().from(users).where(eq(users.id, userId));
    const bonusXp = quality === 'again' ? 0 : quality === 'good' ? 15 : 20;
    let newXp = userRow?.xp ?? 0;
    let newLevel = userRow?.level ?? 1;
    if (bonusXp > 0) {
      newXp += bonusXp;
      newLevel = Math.floor(newXp / 200) + 1;
      await db
        .update(users)
        .set({ xp: newXp, level: newLevel, updatedAt: new Date() })
        .where(eq(users.id, userId));
    }

    const newAchievements = await evaluateUserAchievements(userId);
    return { review: updated, newXp, newLevel, newAchievements };
  } catch (error) {
    throw dbError('Database complete review failed:', error);
  }
}

export async function scheduleReviewForTomorrow(userId: number, questionId: number) {
  try {
    const [q] = await db
      .select()
      .from(questions)
      .where(
        and(
          eq(questions.id, questionId),
          or(eq(questions.userId, userId), eq(questions.isShared, true)),
        ),
      );
    if (!q) return null;

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const existingCond = q.conceptId
      ? and(eq(reviews.userId, userId), eq(reviews.conceptId, q.conceptId))
      : and(eq(reviews.userId, userId), eq(reviews.questionId, q.id));

    const [existing] = await db.select().from(reviews).where(existingCond).limit(1);

    if (existing) {
      const [updated] = await db
        .update(reviews)
        .set({
          questionId: q.id,
          dueAt: tomorrow,
          intervalDays: 1,
          lastResult: 'wrong',
          updatedAt: new Date(),
        })
        .where(eq(reviews.id, existing.id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(reviews)
      .values({
        userId,
        conceptId: q.conceptId,
        questionId: q.id,
        dueAt: tomorrow,
        intervalDays: 1,
        easeFactor: 250,
        repetitions: 0,
        lastResult: 'wrong',
      })
      .returning();
    return created;
  } catch (error) {
    throw dbError('Database schedule review tomorrow failed:', error);
  }
}

export async function saveTutorEvaluation(
  userId: number,
  input: {
    materialId?: number | null;
    disciplineId?: number | null;
    mode: 'professor' | 'examiner';
    prompt: string;
    studentAnswer?: string;
    aiFeedback: string;
    score?: number | null;
    strengths: string[];
    gaps: string[];
    nextStep: string;
  },
) {
  try {
    const [row] = await db
      .insert(tutorEvaluations)
      .values({
        userId,
        materialId: input.materialId ?? null,
        disciplineId: input.disciplineId ?? null,
        mode: input.mode,
        prompt: input.prompt.slice(0, 4000),
        studentAnswer: (input.studentAnswer ?? '').slice(0, 10000),
        aiFeedback: input.aiFeedback,
        score:
          typeof input.score === 'number'
            ? Math.min(100, Math.max(0, Math.round(input.score)))
            : null,
        strengths: JSON.stringify(input.strengths),
        gaps: JSON.stringify(input.gaps),
        nextStep: input.nextStep,
      })
      .returning();
    return row;
  } catch (error) {
    throw dbError('Database save evaluation failed:', error);
  }
}

// ---- RANKING (READ-ONLY ON EXISTING TABLES) ----
export async function getRankingData(userId: number, isAdmin: boolean) {
  try {
    const [userRows, answerStatsRows, achStatsRows, gameBreakdownRows] =
      await Promise.all([
        db
          .select({
            id: users.id,
            name: users.name,
            photoUrl: users.photoUrl,
            xp: users.xp,
            level: users.level,
            email: users.email,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.xp), desc(users.level), asc(users.createdAt)),
        db
          .select({
            userId: answers.userId,
            totalAnswers: sql<number>`count(*)::int`,
            correctAnswers: sql<number>`sum(case when ${answers.isCorrect} then 1 else 0 end)::int`,
          })
          .from(answers)
          .groupBy(answers.userId),
        db
          .select({
            userId: achievements.userId,
            achievementsCount: sql<number>`count(*)::int`,
          })
          .from(achievements)
          .groupBy(achievements.userId),
        isAdmin
          ? db
              .select({
                gameType: answers.gameType,
                attempts: sql<number>`count(*)::int`,
                correct: sql<number>`sum(case when ${answers.isCorrect} then 1 else 0 end)::int`,
                totalXp: sql<number>`coalesce(sum(${answers.pointsEarned}), 0)::int`,
              })
              .from(answers)
              .groupBy(answers.gameType)
          : Promise.resolve([]),
      ]);

    const answerMap = new Map<number, { total: number; correct: number }>();
    for (const row of answerStatsRows) {
      answerMap.set(row.userId, {
        total: Number(row.totalAnswers ?? 0),
        correct: Number(row.correctAnswers ?? 0),
      });
    }

    const achMap = new Map<number, number>();
    for (const row of achStatsRows) {
      achMap.set(row.userId, Number(row.achievementsCount ?? 0));
    }

    const entries = userRows.map((u, idx) => {
      const stats = answerMap.get(u.id) ?? { total: 0, correct: 0 };
      const accuracyPct =
        stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
      const base = {
        position: idx + 1,
        userId: u.id,
        name: u.name || 'Estudante',
        photoUrl: u.photoUrl ?? null,
        level: u.level,
        xp: u.xp,
        correctAnswers: stats.correct,
        totalAnswers: stats.total,
        accuracyPct,
        achievementsCount: achMap.get(u.id) ?? 0,
        isCurrentUser: u.id === userId,
      };
      return isAdmin ? { ...base, email: u.email } : base;
    });

    const currentUserEntry = entries.find((e) => e.isCurrentUser) ?? null;

    const result: {
      entries: typeof entries;
      currentUserEntry: typeof currentUserEntry;
      totalParticipants: number;
      adminSummary?: {
        totalXpPlatform: number;
        avgXpPerUser: number;
        totalAnswers: number;
        overallAccuracyPct: number;
        byGameType: Array<{
          gameType: string;
          attempts: number;
          correct: number;
          accuracyPct: number;
          totalXp: number;
        }>;
      };
    } = {
      entries: entries.slice(0, isAdmin ? 200 : 100),
      currentUserEntry,
      totalParticipants: entries.length,
    };

    if (isAdmin) {
      const totalXpPlatform = userRows.reduce((sum, u) => sum + u.xp, 0);
      const avgXpPerUser =
        userRows.length > 0 ? Math.round(totalXpPlatform / userRows.length) : 0;
      const totalAnswers = gameBreakdownRows.reduce(
        (sum, r) => sum + Number(r.attempts ?? 0),
        0,
      );
      const totalCorrect = gameBreakdownRows.reduce(
        (sum, r) => sum + Number(r.correct ?? 0),
        0,
      );
      result.adminSummary = {
        totalXpPlatform,
        avgXpPerUser,
        totalAnswers,
        overallAccuracyPct:
          totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0,
        byGameType: gameBreakdownRows
          .map((r) => {
            const attempts = Number(r.attempts ?? 0);
            const correct = Number(r.correct ?? 0);
            return {
              gameType: r.gameType,
              attempts,
              correct,
              accuracyPct: attempts > 0 ? Math.round((correct / attempts) * 100) : 0,
              totalXp: Number(r.totalXp ?? 0),
            };
          })
          .sort((a, b) => b.attempts - a.attempts),
      };
    }

    return result;
  } catch (error) {
    throw dbError('Database ranking query failed:', error);
  }
}

// ---- ADMIN ----
export async function getAdminOverview() {
  try {
    const [
      userRows,
      courseRows,
      discCount,
      matCount,
      qCount,
    ] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(courses).orderBy(desc(courses.createdAt)),
      db.select({ c: sql<number>`count(*)::int` }).from(disciplines),
      db.select({ c: sql<number>`count(*)::int` }).from(materials),
      db.select({ c: sql<number>`count(*)::int` }).from(questions),
    ]);

    const sharedCourses = courseRows.filter((c) => c.isShared);
    return {
      users: userRows.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        xp: u.xp,
        level: u.level,
        createdAt: u.createdAt.toISOString(),
      })),
      coursesCount: courseRows.length,
      sharedCoursesCount: sharedCourses.length,
      disciplinesCount: discCount[0]?.c ?? 0,
      materialsCount: matCount[0]?.c ?? 0,
      questionsCount: qCount[0]?.c ?? 0,
      sharedCourses: sharedCourses.map((c) => ({
        id: c.id,
        userId: c.userId,
        title: c.title,
        description: c.description,
        category: c.category,
        color: c.color,
        isShared: c.isShared,
        isExample: c.isExample,
        isOwner: true,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    throw dbError('Database admin overview failed:', error);
  }
}

export async function updateUserRole(targetUserId: number, role: 'admin' | 'student') {
  try {
    const [updated] = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, targetUserId))
      .returning();
    return updated ?? null;
  } catch (error) {
    throw dbError('Database update user role failed:', error);
  }
}

// ---- CLEARLY LABELED [EXEMPLO] SEED FOR DEMONSTRATION ----
export async function seedStarterWorkspace(userId: number) {
  try {
    const existingExamples = await db
      .select({ id: courses.id })
      .from(courses)
      .where(and(eq(courses.userId, userId), eq(courses.isExample, true)));
    if (existingExamples.length > 0) {
      return { seeded: false };
    }

    const [course1] = await db
      .insert(courses)
      .values({
        userId,
        title: '[Exemplo] Fundamentos de Direito & Lógica',
        description:
          'Curso fictício de demonstração para ilustrar módulos, progresso, jogos e repetição espaçada.',
        category: 'Demonstração',
        color: 'gold',
        isShared: false,
        isExample: true,
      })
      .returning();

    const [disc1] = await db
      .insert(disciplines)
      .values({
        userId,
        courseId: course1.id,
        name: '[Exemplo] Teoria Constitucional',
        code: 'EX-01',
        color: 'gold',
        description: 'Disciplina de exemplo para testar módulos e flashcards.',
        isExample: true,
      })
      .returning();

    const [disc2] = await db
      .insert(disciplines)
      .values({
        userId,
        courseId: course1.id,
        name: '[Exemplo] História das Ideias',
        code: 'EX-02',
        color: 'violet',
        description: 'Disciplina de exemplo para demonstrar Linha do Tempo e Descubra o Autor.',
        isExample: true,
      })
      .returning();

    const [mod1] = await db
      .insert(modules)
      .values({
        userId,
        courseId: course1.id,
        disciplineId: disc1.id,
        title: 'Estrutura Básica (Exemplo)',
        orderIndex: 0,
      })
      .returning();

    await db.insert(lessons).values([
      {
        userId,
        moduleId: mod1.id,
        disciplineId: disc1.id,
        title: '[Exemplo] Princípios e conceitos essenciais',
        status: 'mastered',
        durationMinutes: 40,
        masteryScore: 90,
        orderIndex: 0,
      },
      {
        userId,
        moduleId: mod1.id,
        disciplineId: disc1.id,
        title: '[Exemplo] Revisão prática de separação de poderes',
        status: 'in_progress',
        durationMinutes: 45,
        masteryScore: 50,
        orderIndex: 1,
      },
    ]);

    // Example concepts
    const insertedConcepts = await db
      .insert(concepts)
      .values([
        {
          userId,
          courseId: course1.id,
          disciplineId: disc1.id,
          title: '[Exemplo] Tripartição de Poderes',
          definition: 'Divisão das funções estatais em Legislativo, Executivo e Judiciário para equilíbrio e controle mútuo.',
          reference: 'Exemplo ilustrativo — Montesquieu',
          masteryScore: 45,
          attemptsCount: 2,
          correctCount: 1,
          isExample: true,
        },
        {
          userId,
          courseId: course1.id,
          disciplineId: disc2.id,
          title: '[Exemplo] Contratualismo Clássico',
          definition: 'Corrente filosófica que explica a origem da sociedade política por meio de um pacto social entre indivíduos.',
          reference: 'Exemplo ilustrativo',
          masteryScore: 30,
          attemptsCount: 1,
          correctCount: 0,
          isExample: true,
        },
        {
          userId,
          courseId: course1.id,
          disciplineId: disc2.id,
          title: '[Exemplo] Iluminismo',
          definition: 'Movimento intelectual do século XVIII que valorizou a razão, a ciência e as liberdades individuais.',
          reference: 'Exemplo ilustrativo',
          masteryScore: 65,
          attemptsCount: 2,
          correctCount: 2,
          isExample: true,
        },
      ])
      .returning();

    // Schedule immediate reviews for example concepts
    await db.insert(reviews).values(
      insertedConcepts.map((c, idx) => ({
        userId,
        conceptId: c.id,
        dueAt: new Date(Date.now() - idx * 1000),
        intervalDays: 1,
        easeFactor: 250,
        repetitions: idx === 2 ? 1 : 0,
        lastResult: idx === 1 ? 'wrong' : null,
      })),
    );

    // Example questions covering ALL 6 GAME MODES
    await db.insert(questions).values([
      {
        userId,
        courseId: course1.id,
        disciplineId: disc1.id,
        conceptId: insertedConcepts[0].id,
        gameType: 'quiz',
        prompt: '[Exemplo] Qual é a função principal do sistema de freios e contrapesos na Tripartição de Poderes?',
        optionsJson: JSON.stringify([
          'Concentrar todas as decisões no Poder Executivo',
          'Permitir que os poderes se controlem mutuamente evitando abusos',
          'Eliminar a necessidade de leis escritas',
          'Substituir o voto popular por decisões técnicas',
        ]),
        correctAnswer: 'Permitir que os poderes se controlem mutuamente evitando abusos',
        explanation: 'O sistema garante independência harmônica e fiscalização recíproca entre Legislativo, Executivo e Judiciário.',
        points: 25,
        difficulty: 'easy',
        isExample: true,
      },
      {
        userId,
        courseId: course1.id,
        disciplineId: disc2.id,
        conceptId: insertedConcepts[0].id,
        gameType: 'author',
        prompt: '[Exemplo] Quem sistematizou a moderna separação de poderes na obra "O Espírito das Leis" (1748)?',
        optionsJson: JSON.stringify([
          'Thomas Hobbes',
          'Barão de Montesquieu',
          'Nicolau Maquiavel',
          'Karl Marx',
        ]),
        correctAnswer: 'Barão de Montesquieu',
        explanation: 'Montesquieu consolidou a teoria tripartite clássica em "O Espírito das Leis".',
        points: 30,
        difficulty: 'easy',
        isExample: true,
      },
      {
        userId,
        courseId: course1.id,
        disciplineId: disc2.id,
        conceptId: insertedConcepts[1].id,
        gameType: 'matching',
        prompt: '[Exemplo] Associe cada pensador ou movimento ao seu conceito central.',
        optionsJson: JSON.stringify({
          matchingPairs: [
            { left: 'Montesquieu', right: 'Freios e contrapesos entre poderes' },
            { left: 'Contratualismo', right: 'Pacto social como origem do Estado' },
            { left: 'Iluminismo', right: 'Uso da razão e defesa de liberdades' },
          ],
        }),
        correctAnswer: 'all_matched',
        explanation: 'Cada associação conecta corretamente o marco teórico à sua definição principal.',
        points: 35,
        difficulty: 'medium',
        isExample: true,
      },
      {
        userId,
        courseId: course1.id,
        disciplineId: disc2.id,
        conceptId: insertedConcepts[2].id,
        gameType: 'timeline',
        prompt: '[Exemplo] Organize os marcos históricos abaixo na ordem cronológica correta (do mais antigo ao mais recente).',
        optionsJson: JSON.stringify({
          timelineEvents: [
            { year: '1651', label: 'Publicação de "O Leviatã" (Hobbes)' },
            { year: '1748', label: 'Publicação de "O Espírito das Leis" (Montesquieu)' },
            { year: '1789', label: 'Declaração dos Direitos do Homem e do Cidadão' },
          ],
        }),
        correctAnswer: '1651|1748|1789',
        explanation: 'A sequência mostra a evolução das ideias políticas do século XVII até a Revolução Francesa.',
        points: 40,
        difficulty: 'medium',
        isExample: true,
      },
      {
        userId,
        courseId: course1.id,
        disciplineId: disc1.id,
        conceptId: insertedConcepts[0].id,
        gameType: 'essay',
        prompt: '[Exemplo] Por que a independência do Judiciário protege os direitos individuais?',
        optionsJson: '[]',
        correctAnswer: 'A independência judicial assegura decisões imparciais, protegendo o cidadão inclusive contra excessos do Estado.',
        explanation: 'Destaque imparcialidade, controle de legalidade e proteção de garantias fundamentais.',
        points: 45,
        difficulty: 'hard',
        isExample: true,
      },
      {
        userId,
        courseId: course1.id,
        disciplineId: disc2.id,
        conceptId: insertedConcepts[2].id,
        gameType: 'challenge',
        prompt: '[Exemplo] Em um conselho, quem cria as regras também julga e pune sozinho. Qual princípio é violado e como corrigir?',
        optionsJson: '[]',
        correctAnswer: 'Viola a separação de poderes. Separe quem cria o estatuto, quem executa e quem julga conflitos.',
        explanation: 'Separar funções evita decisões arbitrárias.',
        points: 50,
        difficulty: 'hard',
        isExample: true,
      },
    ]);

    await evaluateUserAchievements(userId);
    return { seeded: true };
  } catch (error) {
    throw dbError('Database starter seed failed:', error);
  }
}
