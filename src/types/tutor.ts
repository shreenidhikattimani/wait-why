export type StepId = 's100' | 's120' | 's96';

export type ChapterId =
  | 'percentages'
  | 'profit-loss'
  | 'ratio-proportion'
  | 'si-ci'
  | 'mixtures'
  | 'averages'
  | 'tsd'
  | 'time-work';

export type Difficulty = 'foundation' | 'exam' | 'challenge';

export type ExamTag = 'SSC CGL' | 'IBPS / Banking' | 'UPSC CSAT' | 'CAT Quant';

export type CreatureState = 'waiting' | 'teaching' | 'listening';

export type CreatureColor = 'blue' | 'green' | 'yellow';

export type ErrorTag =
  | 'used_original_base'
  | 'combined_rates'
  | 'stopped_early'
  | 'wrong_base_cp_sp_mp'
  | 'ignored_unchanged_part'
  | 'averaged_rates_directly'
  | 'added_days_not_rates'
  | 'si_ci_formula_mixup'
  | 'ratio_parts_mixup'
  | 'missed_weight_count'
  | 'slip'
  | 'guess'
  | 'unclassified';

export interface ErrorTagMeta {
  id: ErrorTag;
  label: string;
  shortLabel: string;
  description: string;
  isConceptual: boolean;
  linkedRetryId?: string;
  trapRefId?: string;
}

export interface LessonReply {
  id: string;
  label: string;
  text: string;
  visualHint?: string;
  /** Optional local audio clip path (e.g. '/audio/s120-default.mp3'). */
  audioSrc?: string;
  keywords: string[];
}

export interface LessonStep {
  id: StepId;
  order: number;
  label: string;
  amount: number;
  shortTag: string;
  /** Equation displayed on the board line in crisp HTML text. */
  equationLabel: string;
  arrowLabel?: string;
  arrowSubLabel?: string;
  caption: string;
  /** Optional local audio clip path (e.g. '/audio/s96.mp3'). */
  audioSrc?: string;
  /** Minimum visual writing duration (ms) when silent or before step ends. */
  writeDurationMs: number;
  /** Fraction (0..1) of sentence duration when the primary board mark appears. */
  markTriggerAt: number;
  defaultReply: LessonReply;
  anotherWayReply: LessonReply;
  extraReplies: LessonReply[];
  fallbackReply: string;
}

export interface GenericLessonStep {
  id: string;
  order: number;
  label: string;
  shortTag: string;
  equationLabel: string;
  arrowLabel?: string;
  arrowSubLabel?: string;
  caption: string;
  audioSrc?: string;
  writeDurationMs: number;
  markTriggerAt: number;
  /** Optional earlier step id to underline with a hand-drawn teal stroke during this step. */
  underlineTargetStepId?: string;
  underlineBadgeText?: string;
  defaultReply: LessonReply;
  anotherWayReply: LessonReply;
  extraReplies: LessonReply[];
  fallbackReply: string;
}

export type MathOperation =
  | { kind: 'start_only'; start: number }
  | { kind: 'single_pct'; start: number; pct: number }
  | { kind: 'successive_pct'; start: number; pct1: number; pct2: number }
  | { kind: 'both_on_original'; start: number; pct1: number; pct2: number }
  | { kind: 'first_then_wrong_sign_second'; start: number; pct1: number; pct2Wrong: number }
  | { kind: 'cp_markup_discount'; cp: number; markupPct: number; discountPct: number }
  | { kind: 'discount_on_cp_bug'; cp: number; markupPct: number; discountPct: number }
  | { kind: 'net_pct_change'; pct1: number; pct2: number }
  | { kind: 'profit_pct_from_cp'; cp: number; sp: number }
  | { kind: 'profit_pct_on_sp_bug'; cp: number; sp: number }
  | { kind: 'cost_from_sp_profit'; sp: number; profitPct: number }
  | { kind: 'ratio_share'; total: number; part: number; sumParts: number }
  | { kind: 'ratio_diff'; total: number; partA: number; partB: number; sumParts: number }
  | { kind: 'simple_interest'; principal: number; ratePct: number; years: number; addPrincipal?: boolean }
  | { kind: 'compound_interest'; principal: number; ratePct: number; years: number; addPrincipal?: boolean }
  | { kind: 'ci_si_diff_2yr'; principal: number; ratePct: number }
  | { kind: 'mixture_pct'; part: number; total: number }
  | { kind: 'mixture_added_water_total'; initialVol: number; initialMilkPct: number; targetMilkPct: number }
  | { kind: 'alligation_weighted_pct'; qtyA: number; pctA: number; qtyB: number; pctB: number }
  | { kind: 'average_value'; sum: number; count: number }
  | { kind: 'weighted_avg'; groups: Array<{ count: number; avg: number }> }
  | { kind: 'missing_value_for_avg'; newCount: number; newAvg: number; oldCount: number; oldAvg: number }
  | { kind: 'avg_speed_equal_dist'; s1: number; s2: number }
  | { kind: 'avg_speed_total'; totalDist: number; totalTimeNum: number; totalTimeDen?: number }
  | { kind: 'distance_eq'; speed: number; timeNum: number; timeDen?: number }
  | { kind: 'time_eq'; dist: number; speed: number }
  | { kind: 'combined_work_days'; daysA: number; daysB: number }
  | { kind: 'work_days_three'; daysA: number; daysB: number; daysC: number }
  | { kind: 'remaining_work_days'; daysA: number; daysB: number; togetherDays: number; finisherDays: number }
  | { kind: 'ratio_expr'; num: number; den: number }
  | { kind: 'sum_expr'; a: number; b: number }
  | { kind: 'diff_expr'; a: number; b: number }
  | { kind: 'mul_expr'; a: number; b: number };

export interface QuizOption {
  id: string;
  label: string;
  numericValue: number;
  operation: MathOperation;
  isCorrect: boolean;
  explanation: string;
  /** Default tag suggested only when the learner picks this option without contradicting it. */
  defaultMissTag?: ErrorTag;
  /** Optional targeted prompt choices when the learner selects this wrong option. */
  reasoningChoiceIds?: string[];
}

export interface ReasoningChoice {
  id: string;
  text: string;
  proposedTag: ErrorTag;
  rationale: string;
}

export interface QuizQuestion {
  id: string;
  kind: 'practice' | 'retry';
  chapterId?: ChapterId;
  skillId: string;
  difficulty?: Difficulty;
  examTag?: ExamTag;
  title: string;
  contextLabel: string;
  prompt: string;
  startAmount: number;
  pct1: number;
  pct2: number;
  /** Exact mathematical specification of the true answer for automated audit. */
  expectedOperation?: MathOperation;
  /** Shown BEFORE tagging a miss, tailored to the question's actual step. */
  missQuestionPrompt: string;
  /** Exact fraction verification displayed AFTER submission (and after tag step on a miss). */
  stepByStepCheck: string[];
  reverseCheck: string;
  options: QuizOption[];
  reasoningChoices: ReasoningChoice[];
  /** Default neutral retry ID if the learner explicitly requests a fresh check after slip/guess/skip. */
  fallbackRetryId?: string;
}

export interface ConceptGuideSection {
  heading: string;
  body: string;
  highlight?: string;
  bullets?: string[];
}

export interface ChapterDefinition {
  id: ChapterId;
  order: number;
  title: string;
  shortTitle: string;
  skillId: string;
  durationLabel: string;
  summaryEq: string;
  completedBanner: string;
  hookTitle: string;
  hookDesc: string;
  accentFact: string;
  difficultyRange: string;
  examRelevance: ExamTag[];
  /** Uses the flagship original Whiteboard + TeachView when true. */
  isFlagshipLesson?: boolean;
  lessonSteps: GenericLessonStep[];
  conceptGuide: ConceptGuideSection[];
  practiceQuestions: QuizQuestion[];
  retryQuestions: QuizQuestion[];
  revisionKeyLaw: string;
  revisionShortcuts: string[];
  revisionTraps: string[];
  revisionSanityCheck: string;
}

export interface FractionRow {
  id: string;
  fraction: string;
  num: number;
  den: number;
  percentLabel: string;
  decimalLabel: string;
  shortcutNote: string;
  group: 'unit' | 'common' | 'exam-gold';
}

export interface LibraryFormula {
  id: string;
  chapterId: ChapterId;
  title: string;
  formula: string;
  plainWhy: string;
  guardrail: string;
  quickExample: string;
}

export interface TrapGuideItem {
  id: string;
  chapterId: ChapterId;
  title: string;
  wrongBelief: string;
  whyItFoolsYou: string;
  counterExample: string;
  instantFix: string;
  relatedTag?: ErrorTag;
}

export interface WorkedExample {
  id: string;
  chapterId: ChapterId;
  difficulty: Difficulty;
  examTag: ExamTag;
  title: string;
  problem: string;
  givenSummary: string[];
  steps: string[];
  shortcut: string;
  reverseCheck: string;
  finalAnswer: string;
}

export interface MentalMathCard {
  id: string;
  title: string;
  tagline: string;
  rule: string;
  demoProblem: string;
  demoSteps: string[];
  whenToUse: string;
}

export interface LessonProgress {
  startedCount: number;
  completedCount: number;
  lastStepId: StepId | null;
  lastCompletedAt: number | null;
}

export interface ChapterLessonProgress {
  startedCount: number;
  completedCount: number;
  lastStepId: string | null;
  lastCompletedAt: number | null;
}

export interface QuizAttempt {
  id: string;
  questionId: string;
  chapterId?: ChapterId;
  mode: 'practice' | 'due_review' | 'drill';
  selectedOptionId: string;
  isCorrect: boolean;
  answeredAt: number;
  /** Only set on misses after the learner confirms, changes, or skips tagging. */
  reasoningChoiceId: string | null;
  reasoningNote: string;
  proposedTag: ErrorTag | null;
  confirmedTag: ErrorTag | null;
  tagAction: 'confirmed' | 'changed' | 'skipped' | null;
  /** Retry ID scheduled from this attempt, if any. */
  scheduledRetryId: string | null;
}

export interface ScheduledRetry {
  /** Deterministic dedupe key: `${skillId}::${retryQuestionId}`. */
  dedupeKey: string;
  id: string;
  skillId: string;
  chapterId?: ChapterId;
  retryQuestionId: string;
  sourceQuestionId: string;
  reasonTag: ErrorTag;
  sourceAttemptIds: string[];
  createdAt: number;
  lastTriggeredAt: number;
  /** Real scheduled due timestamp (never mutated by Day-4 preview). */
  dueAt: number;
  completedAt: number | null;
  completedAttemptId: string | null;
}

export interface DrillConfig {
  id: string;
  title: string;
  chapterIds: ChapterId[];
  difficulty: Difficulty | 'all';
  questionCount: number;
  timeLimitSec: number; // 0 = untimed
}

export interface DrillRecord {
  id: string;
  title: string;
  chapterIds: ChapterId[];
  questionIds: string[];
  correctCount: number;
  totalCount: number;
  timeLimitSec: number;
  elapsedSec: number;
  completedAt: number;
  perChapter: Record<string, { correct: number; total: number }>;
}

export type FlashcardRating = 'learning' | 'known';

export interface SavedStudyNote {
  id: string;
  text: string;
  detectedChapterId: ChapterId;
  detectedNumbers: string[];
  createdAt: number;
}

export interface StorageSchemaV1 {
  version: 1;
  lesson: LessonProgress;
  attempts: QuizAttempt[];
  retries: ScheduledRetry[];
  /** Extended optional fields for full multi-chapter app (backwards-compatible with v1). */
  chapterLessons?: Partial<Record<ChapterId, ChapterLessonProgress>>;
  drills?: DrillRecord[];
  bookmarks?: string[];
  creatureColor?: CreatureColor;
  flashcardRatings?: Record<string, FlashcardRating>;
  savedNotes?: SavedStudyNote[];
}

export type AppView =
  | 'home'
  | 'chapters'
  | 'chapter'
  | 'teach'
  | 'quiz'
  | 'review'
  | 'library'
  | 'drills'
  | 'progress';
