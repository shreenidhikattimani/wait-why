export type StepId = 's100' | 's120' | 's96';

export type CreatureState = 'waiting' | 'teaching' | 'listening';

export type ErrorTag =
  | 'used_original_base'
  | 'combined_rates'
  | 'stopped_early'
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

export type MathOperation =
  | { kind: 'start_only'; start: number }
  | { kind: 'single_pct'; start: number; pct: number }
  | { kind: 'successive_pct'; start: number; pct1: number; pct2: number }
  | { kind: 'both_on_original'; start: number; pct1: number; pct2: number }
  | { kind: 'first_then_wrong_sign_second'; start: number; pct1: number; pct2Wrong: number };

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
  skillId: string;
  title: string;
  contextLabel: string;
  prompt: string;
  startAmount: number;
  pct1: number;
  pct2: number;
  /** Shown BEFORE tagging a miss, tailored to the question's actual second percentage. */
  missQuestionPrompt: string;
  /** Exact fraction verification displayed AFTER submission (and after tag step on a miss). */
  stepByStepCheck: string[];
  reverseCheck: string;
  options: QuizOption[];
  reasoningChoices: ReasoningChoice[];
  /** Default neutral retry ID if the learner explicitly requests a fresh check after slip/guess/skip. */
  fallbackRetryId?: string;
}

export interface LessonProgress {
  startedCount: number;
  completedCount: number;
  lastStepId: StepId | null;
  lastCompletedAt: number | null;
}

export interface QuizAttempt {
  id: string;
  questionId: string;
  mode: 'practice' | 'due_review';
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

export interface StorageSchemaV1 {
  version: 1;
  lesson: LessonProgress;
  attempts: QuizAttempt[];
  retries: ScheduledRetry[];
}

export type AppView = 'home' | 'teach' | 'quiz' | 'review';
