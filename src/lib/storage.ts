import { THREE_DAYS_MS } from '../data/chapter.ts';
import type {
  ChapterId,
  ChapterLessonProgress,
  CreatureColor,
  DrillRecord,
  ErrorTag,
  FlashcardRating,
  LessonProgress,
  QuizAttempt,
  SavedStudyNote,
  ScheduledRetry,
  StepId,
  StorageSchemaV1,
} from '../types/tutor.ts';

export const STORAGE_KEY = 'wait-why:v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createEmptyState(): StorageSchemaV1 {
  return {
    version: 1,
    lesson: {
      startedCount: 0,
      completedCount: 0,
      lastStepId: null,
      lastCompletedAt: null,
    },
    attempts: [],
    retries: [],
    chapterLessons: {},
    drills: [],
    bookmarks: [],
    creatureColor: 'blue',
    flashcardRatings: {},
    savedNotes: [],
  };
}

export function makeRetryDedupeKey(skillId: string, retryQuestionId: string): string {
  return `${skillId}::${retryQuestionId}`;
}

/**
 * Guarantees there can never be duplicate retry records for the same
 * `(skillId, retryQuestionId)` pair while pending (or completed for the same key).
 * Keeps the earliest real `dueAt` and merges `sourceAttemptIds`.
 */
export function deduplicateRetries(retries: ScheduledRetry[]): ScheduledRetry[] {
  const byKey = new Map<string, ScheduledRetry>();

  for (const raw of retries) {
    const dedupeKey = makeRetryDedupeKey(raw.skillId, raw.retryQuestionId);
    const existing = byKey.get(dedupeKey);
    if (!existing) {
      byKey.set(dedupeKey, {
        ...raw,
        dedupeKey,
        sourceAttemptIds: Array.from(new Set(raw.sourceAttemptIds)),
      });
      continue;
    }

    if (existing.completedAt === null && raw.completedAt === null) {
      byKey.set(dedupeKey, {
        ...existing,
        dueAt: Math.min(existing.dueAt, raw.dueAt),
        createdAt: Math.min(existing.createdAt, raw.createdAt),
        lastTriggeredAt: Math.max(existing.lastTriggeredAt, raw.lastTriggeredAt),
        sourceAttemptIds: Array.from(
          new Set([...existing.sourceAttemptIds, ...raw.sourceAttemptIds]),
        ),
      });
    } else if (existing.completedAt !== null && raw.completedAt === null) {
      byKey.set(dedupeKey, {
        ...raw,
        dedupeKey,
        sourceAttemptIds: Array.from(
          new Set([...existing.sourceAttemptIds, ...raw.sourceAttemptIds]),
        ),
      });
    } else if (existing.completedAt === null && raw.completedAt !== null) {
      if (raw.completedAt > existing.lastTriggeredAt) {
        byKey.set(dedupeKey, {
          ...raw,
          dedupeKey,
          sourceAttemptIds: Array.from(
            new Set([...existing.sourceAttemptIds, ...raw.sourceAttemptIds]),
          ),
        });
      }
    } else {
      const keep = (raw.completedAt ?? 0) >= (existing.completedAt ?? 0) ? raw : existing;
      byKey.set(dedupeKey, {
        ...keep,
        dedupeKey,
        sourceAttemptIds: Array.from(
          new Set([...existing.sourceAttemptIds, ...raw.sourceAttemptIds]),
        ),
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => a.dueAt - b.dueAt);
}

function isValidLesson(value: unknown): value is LessonProgress {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.startedCount === 'number' && typeof v.completedCount === 'number';
}

export function hydrateState(rawJson: string | null): StorageSchemaV1 {
  if (!rawJson) return createEmptyState();
  try {
    const parsed = JSON.parse(rawJson) as Partial<StorageSchemaV1>;
    if (!parsed || parsed.version !== 1) return createEmptyState();
    const lesson: LessonProgress = isValidLesson(parsed.lesson)
      ? {
          startedCount: parsed.lesson.startedCount,
          completedCount: parsed.lesson.completedCount,
          lastStepId: (parsed.lesson.lastStepId as StepId | null) ?? null,
          lastCompletedAt:
            typeof parsed.lesson.lastCompletedAt === 'number'
              ? parsed.lesson.lastCompletedAt
              : null,
        }
      : createEmptyState().lesson;

    const attempts = Array.isArray(parsed.attempts)
      ? parsed.attempts.filter(
          (a): a is QuizAttempt =>
            Boolean(a) && typeof a.id === 'string' && typeof a.questionId === 'string',
        )
      : [];

    const retries = Array.isArray(parsed.retries)
      ? deduplicateRetries(
          parsed.retries.filter(
            (r): r is ScheduledRetry =>
              Boolean(r) &&
              typeof r.retryQuestionId === 'string' &&
              typeof r.skillId === 'string' &&
              typeof r.dueAt === 'number',
          ),
        )
      : [];

    const chapterLessons: Partial<Record<ChapterId, ChapterLessonProgress>> =
      parsed.chapterLessons && typeof parsed.chapterLessons === 'object'
        ? parsed.chapterLessons
        : {};

    const drills = Array.isArray(parsed.drills)
      ? parsed.drills.filter(
          (d): d is DrillRecord =>
            Boolean(d) && typeof d.id === 'string' && typeof d.completedAt === 'number',
        )
      : [];

    const bookmarks = Array.isArray(parsed.bookmarks)
      ? Array.from(new Set(parsed.bookmarks.filter((b): b is string => typeof b === 'string')))
      : [];

    const creatureColor: CreatureColor =
      parsed.creatureColor === 'green' ||
      parsed.creatureColor === 'yellow' ||
      parsed.creatureColor === 'blue'
        ? parsed.creatureColor
        : 'blue';

    const flashcardRatings: Record<string, FlashcardRating> = {};
    if (parsed.flashcardRatings && typeof parsed.flashcardRatings === 'object') {
      for (const [k, v] of Object.entries(parsed.flashcardRatings)) {
        if (v === 'learning' || v === 'known') flashcardRatings[k] = v;
      }
    }

    const savedNotes = Array.isArray(parsed.savedNotes)
      ? parsed.savedNotes.filter(
          (n): n is SavedStudyNote =>
            Boolean(n) && typeof n.id === 'string' && typeof n.text === 'string',
        )
      : [];

    return {
      version: 1,
      lesson,
      attempts,
      retries,
      chapterLessons,
      drills,
      bookmarks,
      creatureColor,
      flashcardRatings,
      savedNotes,
    };
  } catch {
    return createEmptyState();
  }
}

export function loadProgress(storage?: StorageLike | null): {
  state: StorageSchemaV1;
  storageAvailable: boolean;
} {
  const target =
    storage ?? (typeof window !== 'undefined' ? safeLocalStorage() : null);
  if (!target) {
    return { state: createEmptyState(), storageAvailable: false };
  }
  try {
    const raw = target.getItem(STORAGE_KEY);
    return { state: hydrateState(raw), storageAvailable: true };
  } catch {
    return { state: createEmptyState(), storageAvailable: false };
  }
}

export function saveProgress(
  state: StorageSchemaV1,
  storage?: StorageLike | null,
): boolean {
  const target =
    storage ?? (typeof window !== 'undefined' ? safeLocalStorage() : null);
  if (!target) return false;
  try {
    const normalized: StorageSchemaV1 = {
      ...state,
      version: 1,
      retries: deduplicateRetries(state.retries),
      chapterLessons: state.chapterLessons ?? {},
      drills: state.drills ?? [],
      bookmarks: state.bookmarks ?? [],
    };
    target.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function clearProgress(storage?: StorageLike | null): StorageSchemaV1 {
  const target =
    storage ?? (typeof window !== 'undefined' ? safeLocalStorage() : null);
  if (target) {
    try {
      target.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors on clear.
    }
  }
  return createEmptyState();
}

function safeLocalStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = '__wait_why_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function markChapterLessonStarted(
  state: StorageSchemaV1,
  chapterId: ChapterId,
): StorageSchemaV1 {
  const prev = state.chapterLessons?.[chapterId] ?? {
    startedCount: 0,
    completedCount: 0,
    lastStepId: null,
    lastCompletedAt: null,
  };
  return {
    ...state,
    chapterLessons: {
      ...(state.chapterLessons ?? {}),
      [chapterId]: {
        ...prev,
        startedCount: prev.startedCount + 1,
      },
    },
  };
}

export function markChapterLessonCompleted(
  state: StorageSchemaV1,
  chapterId: ChapterId,
  lastStepId: string,
  nowMs = Date.now(),
): StorageSchemaV1 {
  const prev = state.chapterLessons?.[chapterId] ?? {
    startedCount: 0,
    completedCount: 0,
    lastStepId: null,
    lastCompletedAt: null,
  };
  return {
    ...state,
    chapterLessons: {
      ...(state.chapterLessons ?? {}),
      [chapterId]: {
        ...prev,
        completedCount: prev.completedCount + 1,
        lastStepId,
        lastCompletedAt: nowMs,
      },
    },
  };
}

export function recordDrill(state: StorageSchemaV1, drill: DrillRecord): StorageSchemaV1 {
  const prev = state.drills ?? [];
  return {
    ...state,
    drills: [drill, ...prev].slice(0, 50),
  };
}

export function toggleBookmark(state: StorageSchemaV1, itemId: string): StorageSchemaV1 {
  const prev = new Set(state.bookmarks ?? []);
  if (prev.has(itemId)) {
    prev.delete(itemId);
  } else {
    prev.add(itemId);
  }
  return {
    ...state,
    bookmarks: Array.from(prev),
  };
}

export function setCreatureColorPref(
  state: StorageSchemaV1,
  creatureColor: CreatureColor,
): StorageSchemaV1 {
  return {
    ...state,
    creatureColor,
  };
}

export function setFlashcardRating(
  state: StorageSchemaV1,
  cardId: string,
  rating: FlashcardRating,
): StorageSchemaV1 {
  return {
    ...state,
    flashcardRatings: {
      ...(state.flashcardRatings ?? {}),
      [cardId]: rating,
    },
  };
}

export function addSavedStudyNote(
  state: StorageSchemaV1,
  note: SavedStudyNote,
): StorageSchemaV1 {
  return {
    ...state,
    savedNotes: [note, ...(state.savedNotes ?? [])].slice(0, 40),
  };
}

export function deleteSavedStudyNote(
  state: StorageSchemaV1,
  noteId: string,
): StorageSchemaV1 {
  return {
    ...state,
    savedNotes: (state.savedNotes ?? []).filter((n) => n.id !== noteId),
  };
}

export function scheduleRetry(
  state: StorageSchemaV1,
  params: {
    skillId: string;
    chapterId?: ChapterId;
    retryQuestionId: string;
    sourceQuestionId: string;
    sourceAttemptId: string;
    reasonTag: ErrorTag;
    nowMs?: number;
  },
): { state: StorageSchemaV1; retry: ScheduledRetry; createdNew: boolean } {
  const now = params.nowMs ?? Date.now();
  const dedupeKey = makeRetryDedupeKey(params.skillId, params.retryQuestionId);
  const existingPending = state.retries.find(
    (r) => r.dedupeKey === dedupeKey && r.completedAt === null,
  );

  if (existingPending) {
    const updated: ScheduledRetry = {
      ...existingPending,
      chapterId: params.chapterId ?? existingPending.chapterId,
      lastTriggeredAt: now,
      reasonTag: params.reasonTag,
      sourceQuestionId: params.sourceQuestionId,
      sourceAttemptIds: Array.from(
        new Set([...existingPending.sourceAttemptIds, params.sourceAttemptId]),
      ),
    };
    const nextRetries = deduplicateRetries(
      state.retries.map((r) => (r.dedupeKey === dedupeKey ? updated : r)),
    );
    return {
      state: { ...state, retries: nextRetries },
      retry: updated,
      createdNew: false,
    };
  }

  const created: ScheduledRetry = {
    dedupeKey,
    id: `retry_${params.retryQuestionId}_${now}`,
    skillId: params.skillId,
    chapterId: params.chapterId,
    retryQuestionId: params.retryQuestionId,
    sourceQuestionId: params.sourceQuestionId,
    reasonTag: params.reasonTag,
    sourceAttemptIds: [params.sourceAttemptId],
    createdAt: now,
    lastTriggeredAt: now,
    dueAt: now + THREE_DAYS_MS,
    completedAt: null,
    completedAttemptId: null,
  };

  return {
    state: {
      ...state,
      retries: deduplicateRetries([...state.retries, created]),
    },
    retry: created,
    createdNew: true,
  };
}

export function recordQuizAttempt(
  state: StorageSchemaV1,
  attempt: QuizAttempt,
): StorageSchemaV1 {
  return {
    ...state,
    attempts: [...state.attempts, attempt],
  };
}

export function completeRetry(
  state: StorageSchemaV1,
  retryId: string,
  completedAttemptId: string,
  nowMs = Date.now(),
): StorageSchemaV1 {
  return {
    ...state,
    retries: state.retries.map((r) =>
      r.id === retryId
        ? { ...r, completedAt: nowMs, completedAttemptId }
        : r,
    ),
  };
}

export function getDueRetries(
  retries: ScheduledRetry[],
  nowMs = Date.now(),
  previewDayFour = false,
): ScheduledRetry[] {
  const effectiveNow = previewDayFour ? nowMs + THREE_DAYS_MS : nowMs;
  return deduplicateRetries(retries).filter(
    (r) => r.completedAt === null && effectiveNow >= r.dueAt,
  );
}

export function getPendingRetries(retries: ScheduledRetry[]): ScheduledRetry[] {
  return deduplicateRetries(retries).filter((r) => r.completedAt === null);
}

export function exportProgressJson(state: StorageSchemaV1): string {
  return JSON.stringify(
    {
      ...state,
      version: 1,
      retries: deduplicateRetries(state.retries),
      chapterLessons: state.chapterLessons ?? {},
      drills: state.drills ?? [],
      bookmarks: state.bookmarks ?? [],
    },
    null,
    2,
  );
}

export function importProgressJson(raw: string): { ok: true; state: StorageSchemaV1 } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<StorageSchemaV1>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.attempts) || !Array.isArray(parsed.retries)) {
      return { ok: false, error: 'Invalid Wait, Why? backup file (expected version 1).' };
    }
    return { ok: true, state: hydrateState(raw) };
  } catch {
    return { ok: false, error: 'Could not parse JSON backup file.' };
  }
}

function localDayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function computeStreakDays(state: StorageSchemaV1, nowMs = Date.now()): number {
  const days = new Set<string>();
  for (const a of state.attempts) days.add(localDayKey(a.answeredAt));
  for (const d of state.drills ?? []) days.add(localDayKey(d.completedAt));
  if (state.lesson.lastCompletedAt) days.add(localDayKey(state.lesson.lastCompletedAt));
  for (const cl of Object.values(state.chapterLessons ?? {})) {
    if (cl?.lastCompletedAt) days.add(localDayKey(cl.lastCompletedAt));
  }
  if (days.size === 0) return 0;

  let streak = 0;
  let cursor = nowMs;
  if (!days.has(localDayKey(cursor))) {
    cursor = nowMs - 24 * 60 * 60 * 1000;
    if (!days.has(localDayKey(cursor))) return 0;
  }
  while (days.has(localDayKey(cursor))) {
    streak += 1;
    cursor -= 24 * 60 * 60 * 1000;
  }
  return streak;
}

export interface MistakeStat {
  tag: ErrorTag;
  count: number;
}

export function computeMistakeStats(attempts: QuizAttempt[]): MistakeStat[] {
  const counts = new Map<ErrorTag, number>();
  for (const a of attempts) {
    if (!a.isCorrect && a.confirmedTag) {
      counts.set(a.confirmedTag, (counts.get(a.confirmedTag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count);
}

export function formatDueWeekday(dueAt: number): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(new Date(dueAt));
}

export function formatDueDate(dueAt: number, nowMs = Date.now()): string {
  const dateLabel = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(dueAt));

  const diffMs = dueAt - nowMs;
  if (diffMs <= 0) {
    return `Due now (${dateLabel})`;
  }
  const diffDays = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  if (diffDays <= 1) {
    return `Due tomorrow · ${dateLabel}`;
  }
  return `Due in ${diffDays} days · ${dateLabel}`;
}
