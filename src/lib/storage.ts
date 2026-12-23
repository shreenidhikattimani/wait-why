import { THREE_DAYS_MS } from '../data/chapter.ts';
import type {
  ErrorTag,
  LessonProgress,
  QuizAttempt,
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

    // Prefer a pending record over an old completed one ONLY if the new trigger is newer.
    // If both are pending, merge attempt references and keep the earliest dueAt.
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
      // Keep the active pending record intact unless the completed one is strictly newer.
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
      // Both completed: keep the most recent completion.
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

    return {
      version: 1,
      lesson,
      attempts,
      retries,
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

/**
 * Schedules a fresh retry 3 days later (Day 4). Idempotent per `(skillId, retryQuestionId)`.
 * Never duplicates pending retry rows.
 */
export function scheduleRetry(
  state: StorageSchemaV1,
  params: {
    skillId: string;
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

/**
 * Pure selector for due retries. Passing `previewDayFour = true` evaluates
 * against `nowMs + 3 days` WITHOUT mutating any stored `dueAt` timestamp.
 */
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
