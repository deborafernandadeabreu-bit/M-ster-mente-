import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull().default('Estudante'),
  photoUrl: text('photo_url'),
  role: text('role').notNull().default('student'), // 'admin' | 'student'
  bio: text('bio').notNull().default(''),
  xp: integer('xp').notNull().default(0),
  level: integer('level').notNull().default(1),
  goalHoursWeek: integer('goal_hours_week').notNull().default(12),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const courses = pgTable('courses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull().default('Geral'),
  color: text('color').notNull().default('gold'), // 'gold' | 'violet' | 'cyan' | 'sky'
  isShared: boolean('is_shared').notNull().default(false),
  isExample: boolean('is_example').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const disciplines = pgTable('disciplines', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  courseId: integer('course_id').references(() => courses.id, {
    onDelete: 'cascade',
  }),
  name: text('name').notNull(),
  code: text('code').default(''),
  color: text('color').notNull().default('cyan'),
  description: text('description').default(''),
  isExample: boolean('is_example').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const modules = pgTable('modules', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  courseId: integer('course_id').references(() => courses.id, {
    onDelete: 'cascade',
  }),
  disciplineId: integer('discipline_id')
    .references(() => disciplines.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  orderIndex: integer('order_index').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const lessons = pgTable('lessons', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  moduleId: integer('module_id')
    .references(() => modules.id, { onDelete: 'cascade' })
    .notNull(),
  disciplineId: integer('discipline_id')
    .references(() => disciplines.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'in_progress' | 'mastered'
  durationMinutes: integer('duration_minutes').notNull().default(45),
  masteryScore: integer('mastery_score').notNull().default(0),
  orderIndex: integer('order_index').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notebookEntries = pgTable('notebook_entries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  disciplineId: integer('discipline_id').references(() => disciplines.id, {
    onDelete: 'set null',
  }),
  lessonId: integer('lesson_id').references(() => lessons.id, {
    onDelete: 'set null',
  }),
  title: text('title').notNull(),
  content: text('content').notNull(),
  entryType: text('entry_type').notNull().default('note'),
  isPinned: boolean('is_pinned').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const materials = pgTable('materials', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  courseId: integer('course_id').references(() => courses.id, {
    onDelete: 'set null',
  }),
  disciplineId: integer('discipline_id').references(() => disciplines.id, {
    onDelete: 'set null',
  }),
  title: text('title').notNull(),
  fileName: text('file_name').default(''),
  mimeType: text('mime_type').notNull().default('text/plain'),
  sizeBytes: integer('size_bytes').notNull().default(0),
  sourceText: text('source_text').default(''),
  extractedSummary: text('extracted_summary').notNull().default(''),
  extractedTopics: text('extracted_topics').notNull().default('[]'),
  extractedConcepts: text('extracted_concepts').notNull().default('[]'),
  extractedQuestions: text('extracted_questions').notNull().default('[]'),
  fidelityNote: text('fidelity_note').default(''),
  isShared: boolean('is_shared').notNull().default(false),
  isExample: boolean('is_example').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const concepts = pgTable('concepts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  courseId: integer('course_id').references(() => courses.id, {
    onDelete: 'set null',
  }),
  disciplineId: integer('discipline_id').references(() => disciplines.id, {
    onDelete: 'set null',
  }),
  materialId: integer('material_id').references(() => materials.id, {
    onDelete: 'set null',
  }),
  title: text('title').notNull(),
  definition: text('definition').notNull().default(''),
  reference: text('reference').notNull().default(''),
  masteryScore: integer('mastery_score').notNull().default(0),
  attemptsCount: integer('attempts_count').notNull().default(0),
  correctCount: integer('correct_count').notNull().default(0),
  isExample: boolean('is_example').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const questions = pgTable('questions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  courseId: integer('course_id').references(() => courses.id, {
    onDelete: 'set null',
  }),
  disciplineId: integer('discipline_id').references(() => disciplines.id, {
    onDelete: 'set null',
  }),
  conceptId: integer('concept_id').references(() => concepts.id, {
    onDelete: 'set null',
  }),
  materialId: integer('material_id').references(() => materials.id, {
    onDelete: 'set null',
  }),
  gameType: text('game_type').notNull().default('quiz'), // 'quiz' | 'author' | 'matching' | 'timeline' | 'essay' | 'challenge'
  prompt: text('prompt').notNull(),
  optionsJson: text('options_json').notNull().default('[]'),
  correctAnswer: text('correct_answer').notNull().default(''),
  explanation: text('explanation').notNull().default(''),
  points: integer('points').notNull().default(25),
  difficulty: text('difficulty').notNull().default('medium'), // 'easy' | 'medium' | 'hard'
  isShared: boolean('is_shared').notNull().default(false),
  isExample: boolean('is_example').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const answers = pgTable('answers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  questionId: integer('question_id').references(() => questions.id, {
    onDelete: 'set null',
  }),
  conceptId: integer('concept_id').references(() => concepts.id, {
    onDelete: 'set null',
  }),
  gameType: text('game_type').notNull().default('quiz'),
  questionPrompt: text('question_prompt').notNull().default(''),
  userAnswer: text('user_answer').notNull().default(''),
  isCorrect: boolean('is_correct').notNull().default(false),
  pointsEarned: integer('points_earned').notNull().default(0),
  feedback: text('feedback').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  conceptId: integer('concept_id').references(() => concepts.id, {
    onDelete: 'cascade',
  }),
  questionId: integer('question_id').references(() => questions.id, {
    onDelete: 'set null',
  }),
  dueAt: timestamp('due_at').defaultNow().notNull(),
  intervalDays: integer('interval_days').notNull().default(1),
  easeFactor: integer('ease_factor').notNull().default(250), // 2.50x
  repetitions: integer('repetitions').notNull().default(0),
  lastResult: text('last_result'), // 'correct' | 'wrong' | null
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const achievements = pgTable('achievements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  code: text('code').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  icon: text('icon').notNull().default('trophy'),
  unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
});

export const tutorEvaluations = pgTable('tutor_evaluations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  materialId: integer('material_id').references(() => materials.id, {
    onDelete: 'set null',
  }),
  disciplineId: integer('discipline_id').references(() => disciplines.id, {
    onDelete: 'set null',
  }),
  mode: text('mode').notNull().default('professor'),
  prompt: text('prompt').notNull(),
  studentAnswer: text('student_answer').default(''),
  aiFeedback: text('ai_feedback').notNull(),
  score: integer('score'),
  strengths: text('strengths').notNull().default('[]'),
  gaps: text('gaps').notNull().default('[]'),
  nextStep: text('next_step').default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ---- ARENA MODULAR (7 NOVOS JOGOS INDEPENDENTES) ----
export const arenaChallenges = pgTable('arena_challenges', {
  id: serial('id').primaryKey(),
  gameType: text('game_type').notNull(), // 'tribunal' | 'timeline_pro' | 'flashcards_sr' | 'connection_map' | 'conceptual_intruder' | 'quote_detective' | 'subtlety_hunter'
  title: text('title').notNull(),
  difficulty: text('difficulty').notNull().default('medium'), // 'easy' | 'medium' | 'hard'
  payloadJson: text('payload_json').notNull(),
  explanation: text('explanation').notNull().default(''),
  points: integer('points').notNull().default(20),
  materialId: integer('material_id').references(() => materials.id, {
    onDelete: 'cascade',
  }),
  courseId: integer('course_id').references(() => courses.id, {
    onDelete: 'set null',
  }),
  createdByUserId: integer('created_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  isPublished: boolean('is_published').notNull().default(true),
  isExample: boolean('is_example').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const arenaSessions = pgTable('arena_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  gameType: text('game_type').notNull(),
  difficulty: text('difficulty').notNull().default('medium'),
  totalChallenges: integer('total_challenges').notNull().default(1),
  timeLimitSeconds: integer('time_limit_seconds'),
  correctCount: integer('correct_count').notNull().default(0),
  wrongCount: integer('wrong_count').notNull().default(0),
  scoreEarned: integer('score_earned').notNull().default(0),
  elapsedSeconds: integer('elapsed_seconds').notNull().default(0),
  status: text('status').notNull().default('in_progress'), // 'in_progress' | 'completed'
  answeredIdsJson: text('answered_ids_json').notNull().default('[]'),
  idempotencyKey: text('idempotency_key').unique(),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

export const arenaFlashcardProgress = pgTable('arena_flashcard_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  challengeId: integer('challenge_id')
    .references(() => arenaChallenges.id, { onDelete: 'cascade' })
    .notNull(),
  dueAt: timestamp('due_at').defaultNow().notNull(),
  intervalDays: integer('interval_days').notNull().default(1),
  easeFactor: integer('ease_factor').notNull().default(250),
  repetitions: integer('repetitions').notNull().default(0),
  lastQuality: text('last_quality'), // 'again' | 'hard' | 'good' | 'easy' | null
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  courses: many(courses),
  disciplines: many(disciplines),
  notebookEntries: many(notebookEntries),
  materials: many(materials),
  concepts: many(concepts),
  questions: many(questions),
  answers: many(answers),
  reviews: many(reviews),
  achievements: many(achievements),
  tutorEvaluations: many(tutorEvaluations),
}));

export const coursesRelations = relations(courses, ({ one, many }) => ({
  owner: one(users, { fields: [courses.userId], references: [users.id] }),
  disciplines: many(disciplines),
  materials: many(materials),
  concepts: many(concepts),
  questions: many(questions),
}));

export const disciplinesRelations = relations(disciplines, ({ one, many }) => ({
  owner: one(users, { fields: [disciplines.userId], references: [users.id] }),
  course: one(courses, { fields: [disciplines.courseId], references: [courses.id] }),
  modules: many(modules),
  lessons: many(lessons),
  notebookEntries: many(notebookEntries),
  materials: many(materials),
  concepts: many(concepts),
}));

export const modulesRelations = relations(modules, ({ one, many }) => ({
  discipline: one(disciplines, {
    fields: [modules.disciplineId],
    references: [disciplines.id],
  }),
  lessons: many(lessons),
}));

export const lessonsRelations = relations(lessons, ({ one }) => ({
  module: one(modules, { fields: [lessons.moduleId], references: [modules.id] }),
  discipline: one(disciplines, {
    fields: [lessons.disciplineId],
    references: [disciplines.id],
  }),
}));
