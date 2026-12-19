export type DisciplineColor = 'cyan' | 'gold' | 'violet' | 'sky';
export type LessonStatus = 'pending' | 'in_progress' | 'mastered';
export type NotebookEntryType = 'note' | 'summary' | 'flashcard' | 'formula';
export type TutorMode = 'professor' | 'examiner';
export type UserRole = 'admin' | 'student';
export type GameType =
  | 'quiz'
  | 'author'
  | 'matching'
  | 'timeline'
  | 'essay'
  | 'challenge';

export type AppSection =
  | 'dashboard'
  | 'courses'
  | 'games'
  | 'ranking'
  | 'reviews'
  | 'library'
  | 'admin'
  | 'profile';

export type ArenaGameType =
  | 'tribunal'
  | 'timeline_pro'
  | 'flashcards_sr'
  | 'connection_map'
  | 'conceptual_intruder'
  | 'quote_detective'
  | 'subtlety_hunter';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  name: string;
  photoUrl: string | null;
  role: UserRole;
  bio: string;
  xp: number;
  level: number;
  goalHoursWeek: number;
  createdAt?: string;
}

export interface CourseItem {
  id: number;
  userId: number;
  title: string;
  description: string;
  category: string;
  color: DisciplineColor;
  isShared: boolean;
  isExample: boolean;
  isOwner: boolean;
  createdAt: string;
}

export interface LessonItem {
  id: number;
  moduleId: number;
  disciplineId: number;
  title: string;
  status: LessonStatus;
  durationMinutes: number;
  masteryScore: number;
  orderIndex: number;
  updatedAt: string;
}

export interface ModuleItem {
  id: number;
  courseId: number | null;
  disciplineId: number;
  title: string;
  orderIndex: number;
  lessons: LessonItem[];
}

export interface DisciplineItem {
  id: number;
  courseId: number | null;
  name: string;
  code: string;
  color: DisciplineColor;
  description: string;
  isExample: boolean;
  createdAt: string;
  modules: ModuleItem[];
}

export interface NotebookEntryItem {
  id: number;
  disciplineId: number | null;
  lessonId: number | null;
  title: string;
  content: string;
  entryType: NotebookEntryType;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MaterialConcept {
  term: string;
  definition: string;
  reference: string;
}

export interface MaterialReviewQuestion {
  question: string;
  expectedPoints: string[];
}

export interface MaterialItem {
  id: number;
  courseId: number | null;
  disciplineId: number | null;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sourceText: string;
  extractedSummary: string;
  extractedTopics: string[];
  extractedConcepts: MaterialConcept[];
  extractedQuestions: MaterialReviewQuestion[];
  fidelityNote: string;
  isShared: boolean;
  isExample: boolean;
  isOwner: boolean;
  createdAt: string;
}

export interface ConceptItem {
  id: number;
  courseId: number | null;
  disciplineId: number | null;
  materialId: number | null;
  title: string;
  definition: string;
  reference: string;
  masteryScore: number;
  attemptsCount: number;
  correctCount: number;
  isExample: boolean;
  updatedAt: string;
}

export interface MatchingPair {
  left: string;
  right: string;
}

export interface TimelineEvent {
  year: string;
  label: string;
}

export interface QuestionItem {
  id: number;
  courseId: number | null;
  disciplineId: number | null;
  conceptId: number | null;
  materialId: number | null;
  gameType: GameType;
  prompt: string;
  options: string[];
  matchingPairs?: MatchingPair[];
  timelineEvents?: TimelineEvent[];
  correctAnswer: string;
  explanation: string;
  points: number;
  difficulty: 'easy' | 'medium' | 'hard';
  isShared: boolean;
  isExample: boolean;
  createdAt: string;
}

export interface AnswerItem {
  id: number;
  questionId: number | null;
  conceptId: number | null;
  gameType: GameType;
  questionPrompt: string;
  userAnswer: string;
  isCorrect: boolean;
  pointsEarned: number;
  feedback: string;
  createdAt: string;
}

export interface ReviewItem {
  id: number;
  conceptId: number | null;
  questionId: number | null;
  conceptTitle: string;
  conceptDefinition: string;
  dueAt: string;
  intervalDays: number;
  repetitions: number;
  lastResult: string | null;
  masteryScore: number;
}

export interface AchievementItem {
  id: number;
  code: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string;
}

export interface TutorEvaluationItem {
  id: number;
  materialId: number | null;
  disciplineId: number | null;
  mode: TutorMode;
  prompt: string;
  studentAnswer: string;
  aiFeedback: string;
  score: number | null;
  strengths: string[];
  gaps: string[];
  nextStep: string;
  createdAt: string;
}

export interface DashboardPayload {
  user: UserProfile;
  courses: CourseItem[];
  disciplines: DisciplineItem[];
  notebookEntries: NotebookEntryItem[];
  materials: MaterialItem[];
  concepts: ConceptItem[];
  questions: QuestionItem[];
  answers: AnswerItem[];
  reviews: ReviewItem[];
  achievements: AchievementItem[];
  evaluations: TutorEvaluationItem[];
}

export interface AdminUserSummary {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  xp: number;
  level: number;
  createdAt: string;
}

export interface AdminOverviewPayload {
  users: AdminUserSummary[];
  coursesCount: number;
  sharedCoursesCount: number;
  disciplinesCount: number;
  materialsCount: number;
  questionsCount: number;
  sharedCourses: CourseItem[];
}

export interface RankingEntry {
  position: number;
  userId: number;
  name: string;
  photoUrl: string | null;
  level: number;
  xp: number;
  correctAnswers: number;
  totalAnswers: number;
  accuracyPct: number;
  achievementsCount: number;
  isCurrentUser: boolean;
  email?: string;
}

export interface RankingGameBreakdown {
  gameType: string;
  attempts: number;
  correct: number;
  accuracyPct: number;
  totalXp: number;
}

export interface RankingPayload {
  entries: RankingEntry[];
  currentUserEntry: RankingEntry | null;
  totalParticipants: number;
  adminSummary?: {
    totalXpPlatform: number;
    avgXpPerUser: number;
    totalAnswers: number;
    overallAccuracyPct: number;
    byGameType: RankingGameBreakdown[];
  };
}
