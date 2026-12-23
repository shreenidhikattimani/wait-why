import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_QUESTIONS,
  ERROR_TAGS,
  LESSON_STEP_BY_ID,
  PRACTICE_QUESTIONS,
  RETRY_QUESTIONS,
  THREE_DAYS_MS,
  matchTypedReply,
} from '../src/data/chapter.ts';
import {
  ALL_BANK_PRACTICE_QUESTIONS,
  ALL_BANK_QUESTIONS,
  ALL_BANK_RETRY_QUESTIONS,
  CHAPTERS,
  getChapterById,
  getQuestionAnywhere,
} from '../src/data/chapters/index.ts';
import {
  FRACTION_TABLE,
  LIBRARY_FORMULAS,
  MENTAL_MATH_CARDS,
  TRAP_GUIDE,
  WORKED_EXAMPLES,
} from '../src/data/library.ts';
import {
  advanceToNextStep,
  continueFromInterrupt,
  createInitialBoardState,
  deliverDelayedReply,
  finishCurrentStep,
  interruptWithStep,
  isReplyAudioAllowed,
  jumpToStep,
  recordBlockedStaleAudio,
  requestFollowUp,
  resumeFromPause,
  startLesson,
  tickStepProgress,
} from '../src/lib/boardState.ts';
import {
  continueGenericInterrupt,
  createGenericBoardState,
  deliverGenericDelayedReply,
  finishGenericStep,
  interruptGenericStep,
  isGenericReplyAudioAllowed,
  requestGenericFollowUp,
  startGenericLesson,
  tickGenericProgress,
} from '../src/lib/chapterBoardState.ts';
import { auditQuestion, evaluateOperation, fractionToExactNumber } from '../src/lib/mathCheck.ts';
import { analyzeProblemText } from '../src/lib/problemMatcher.ts';
import {
  addSavedStudyNote,
  computeMistakeStats,
  computeStreakDays,
  createEmptyState,
  deduplicateRetries,
  deleteSavedStudyNote,
  exportProgressJson,
  formatDueWeekday,
  getDueRetries,
  hydrateState,
  importProgressJson,
  loadProgress,
  markChapterLessonCompleted,
  markChapterLessonStarted,
  recordDrill,
  recordQuizAttempt,
  saveProgress,
  scheduleRetry,
  setCreatureColorPref,
  setFlashcardRating,
  toggleBookmark,
  type StorageLike,
} from '../src/lib/storage.ts';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('Lesson math check: ₹100 → +20% → ₹120 → −20% → ₹96', () => {
  const step2 = fractionToExactNumber(
    evaluateOperation({ kind: 'single_pct', start: 100, pct: 20 }),
  );
  const step3 = fractionToExactNumber(
    evaluateOperation({ kind: 'successive_pct', start: 100, pct1: 20, pct2: -20 }),
  );
  assert.equal(step2, 120);
  assert.equal(step3, 96);
  assert.equal(LESSON_STEP_BY_ID.s100.amount, 100);
  assert.equal(LESSON_STEP_BY_ID.s120.amount, 120);
  assert.equal(LESSON_STEP_BY_ID.s96.amount, 96);
});

test('All practice and retry questions pass exact rational arithmetic audit (flagship)', () => {
  assert.equal(PRACTICE_QUESTIONS.length, 2);
  assert.equal(RETRY_QUESTIONS.length, 3);

  const ids = new Set<string>();
  const prompts = new Set<string>();
  const startAmounts = new Set<number>();

  for (const q of ALL_QUESTIONS) {
    assert.equal(ids.has(q.id), false, `Duplicate question id: ${q.id}`);
    ids.add(q.id);
    assert.equal(prompts.has(q.prompt), false, `Duplicate prompt in ${q.id}`);
    prompts.add(q.prompt);

    assert.notEqual(q.startAmount, 100);
    assert.notEqual(q.startAmount, 2400);
    assert.notEqual(q.startAmount, 600);
    startAmounts.add(q.startAmount);

    const audit = auditQuestion(q);
    assert.equal(audit.ok, true, `Audit failed for ${q.id}: ${audit.errors.join('; ')}`);
  }

  assert.equal(startAmounts.size, ALL_QUESTIONS.length, 'Every question uses a distinct starting amount');
});

test('Full 8-chapter bank: every single question (74 total) passes BigInt rational audit', () => {
  assert.equal(CHAPTERS.length, 8);
  assert.ok(ALL_BANK_PRACTICE_QUESTIONS.length >= 50);
  assert.ok(ALL_BANK_RETRY_QUESTIONS.length >= 24);

  const ids = new Set<string>();
  const prompts = new Set<string>();
  const optionIds = new Set<string>();

  for (const q of ALL_BANK_QUESTIONS) {
    assert.equal(ids.has(q.id), false, `Duplicate bank question id: ${q.id}`);
    ids.add(q.id);
    assert.equal(prompts.has(q.prompt), false, `Duplicate prompt in ${q.id}`);
    prompts.add(q.prompt);

    for (const opt of q.options) {
      assert.equal(optionIds.has(opt.id), false, `Duplicate option id: ${opt.id}`);
      optionIds.add(opt.id);
    }

    const audit = auditQuestion(q);
    assert.equal(audit.ok, true, `Bank audit failed for ${q.id}: ${audit.errors.join('; ')}`);

    if (q.fallbackRetryId) {
      assert.ok(
        getQuestionAnywhere(q.fallbackRetryId),
        `Question ${q.id} references missing fallbackRetryId ${q.fallbackRetryId}`,
      );
    }
  }
});

test('Teaching resource library integrity & fraction table verification', () => {
  assert.ok(FRACTION_TABLE.length >= 30);
  assert.ok(LIBRARY_FORMULAS.length >= 32);
  assert.ok(TRAP_GUIDE.length >= 20);
  assert.ok(WORKED_EXAMPLES.length >= 24);
  assert.ok(MENTAL_MATH_CARDS.length >= 8);

  // Every fraction row's percentLabel matches num/den * 100 within rounding tolerance.
  for (const row of FRACTION_TABLE) {
    const exactPct = (row.num / row.den) * 100;
    const shownPct = Number.parseFloat(row.percentLabel.replace('%', ''));
    assert.ok(
      Math.abs(exactPct - shownPct) < 0.02,
      `Fraction ${row.fraction}: expected ~${exactPct.toFixed(2)}%, got ${row.percentLabel}`,
    );
  }

  // Every chapter has concept guide, formulas, traps, worked examples, and revision sheet.
  for (const ch of CHAPTERS) {
    assert.ok(ch.lessonSteps.length >= 3, `${ch.id} needs >= 3 board steps`);
    assert.ok(ch.conceptGuide.length >= 3, `${ch.id} needs >= 3 guide sections`);
    assert.ok(ch.revisionShortcuts.length >= 3, `${ch.id} needs >= 3 revision shortcuts`);
    assert.ok(ch.revisionTraps.length >= 3, `${ch.id} needs >= 3 revision traps`);
    assert.ok(
      LIBRARY_FORMULAS.some((f) => f.chapterId === ch.id),
      `Missing formulas for ${ch.id}`,
    );
    assert.ok(
      TRAP_GUIDE.some((t) => t.chapterId === ch.id),
      `Missing traps for ${ch.id}`,
    );
    assert.ok(
      WORKED_EXAMPLES.filter((w) => w.chapterId === ch.id).length >= 3,
      `Need >= 3 worked examples for ${ch.id}`,
    );
  }

  // Every conceptual error tag links to an existing retry question and existing trap card.
  for (const meta of Object.values(ERROR_TAGS)) {
    if (meta.linkedRetryId) {
      assert.ok(
        getQuestionAnywhere(meta.linkedRetryId),
        `Error tag ${meta.id} links to missing retry ${meta.linkedRetryId}`,
      );
    }
    if (meta.trapRefId) {
      assert.ok(
        TRAP_GUIDE.some((t) => t.id === meta.trapRefId),
        `Error tag ${meta.id} links to missing trap ${meta.trapRefId}`,
      );
    }
  }
});

test('Section 2 acceptance test: exact interrupt, reply, Another way, Continue once, and delayed stale reply/audio rejection', () => {
  let s = startLesson(createInitialBoardState());
  assert.equal(s.phase, 'playing');
  assert.equal(s.currentStepId, 's100');

  s = finishCurrentStep(s, s.narrationEpoch, 's100');
  assert.equal(s.currentStepId, 's120');

  s = finishCurrentStep(s, s.narrationEpoch, 's120');
  assert.equal(s.currentStepId, 's96');
  assert.equal(s.stepStartCounts.s96, 1);

  s = tickStepProgress(s, s.narrationEpoch, 's96', 0.45);
  assert.equal(s.stepProgress, 0.45);
  const frozenEpoch = s.narrationEpoch;

  const firstInterrupt = interruptWithStep(s, 's120');
  s = firstInterrupt.state;
  assert.equal(s.phase, 'interrupted');
  assert.equal(s.askingStepId, 's120');
  assert.equal(s.pausedAtStepId, 's96');
  assert.equal(s.stepProgress, 0.45);
  assert.equal(
    s.replies[0]?.text,
    '₹120 is the price when the discount starts. A fifth of ₹120 is ₹24.',
  );

  assert.equal(tickStepProgress(s, frozenEpoch, 's96', 0.9).stepProgress, 0.45);
  assert.equal(resumeFromPause(s).phase, 'interrupted');

  const anotherWay = requestFollowUp(s, LESSON_STEP_BY_ID.s120.anotherWayReply);
  s = anotherWay.state;
  assert.equal(s.phase, 'interrupted');
  assert.equal(s.askingStepId, 's120');
  assert.equal(s.pausedAtStepId, 's96');
  assert.equal(
    s.replies[s.replies.length - 1]?.text,
    'Imagine five equal parts of ₹24. Four parts remain.',
  );

  const typedReply = matchTypedReply('s120', 'why not 20?');
  assert.match(typedReply.text, /₹20 was 20% of ₹100/);

  const delayedFollowUp = requestFollowUp(s, LESSON_STEP_BY_ID.s120.extraReplies[0], {
    delayMs: 5000,
    nowMs: 1_000,
  });
  s = delayedFollowUp.state;
  const staleToken = delayedFollowUp.token;
  assert.equal(s.replyLoading, true);

  s = continueFromInterrupt(s);
  assert.equal(s.phase, 'playing');
  assert.equal(s.currentStepId, 's96');
  assert.equal(s.stepProgress, 0);
  assert.equal(s.askingStepId, null);
  assert.equal(s.pausedAtStepId, null);
  assert.equal(s.replyLoading, false);
  assert.equal(s.stepStartCounts.s96, 2);
  assert.equal(s.speakDirective?.text, LESSON_STEP_BY_ID.s96.caption);

  s = tickStepProgress(s, s.narrationEpoch, 's96', 0.2);

  const beforeReplyCount = s.replies.length;
  const lateDelivery = deliverDelayedReply(
    s,
    staleToken,
    's120',
    LESSON_STEP_BY_ID.s120.extraReplies[0],
  );
  assert.equal(lateDelivery.accepted, false);
  s = lateDelivery.state;
  assert.equal(s.phase, 'playing');
  assert.equal(s.currentStepId, 's96');
  assert.equal(s.stepProgress, 0.2);
  assert.equal(s.replies.length, beforeReplyCount);
  assert.equal(s.staleRepliesDiscarded, 1);

  assert.equal(isReplyAudioAllowed(s, staleToken), false);
  s = recordBlockedStaleAudio(s);
  assert.equal(s.staleAudioBlocked, 1);

  const jumped = jumpToStep(createInitialBoardState(), 's96');
  assert.equal(jumped.currentStepId, 's96');
  assert.equal(jumped.stepProgress, 0);
  assert.equal(jumped.stepStartCounts.s96, 1);
});

test('Generic chapter board engine supports Profit & Loss interrupt and stale-reply guard', () => {
  const pl = getChapterById('profit-loss');
  const steps = pl.lessonSteps;
  let s = startGenericLesson(createGenericBoardState(steps), steps);
  s = finishGenericStep(s, steps, s.narrationEpoch, steps[0].id);
  s = finishGenericStep(s, steps, s.narrationEpoch, steps[1].id);
  assert.equal(s.currentStepId, 'pl_sp');

  s = tickGenericProgress(s, s.narrationEpoch, 'pl_sp', 0.5);
  const intr = interruptGenericStep(s, steps, 'pl_mp');
  s = intr.state;
  assert.equal(s.phase, 'interrupted');
  assert.equal(s.askingStepId, 'pl_mp');
  assert.equal(s.pausedAtStepId, 'pl_sp');

  const delayed = requestGenericFollowUp(s, steps[1].anotherWayReply, { delayMs: 5000, nowMs: 500 });
  s = delayed.state;
  s = continueGenericInterrupt(s, steps);
  assert.equal(s.phase, 'playing');
  assert.equal(s.currentStepId, 'pl_sp');
  assert.equal(s.stepProgress, 0);
  assert.equal(s.stepStartCounts.pl_sp, 2);

  const late = deliverGenericDelayedReply(s, delayed.token, 'pl_mp', steps[1].anotherWayReply);
  assert.equal(late.accepted, false);
  assert.equal(late.state.staleRepliesDiscarded, 1);
  assert.equal(isGenericReplyAudioAllowed(late.state, delayed.token), false);
});

test('Storage persistence, legacy v1 migration, drills, bookmarks, streak, mistake stats, export/import', () => {
  const storage = makeMemoryStorage();
  const t0 = Date.UTC(2026, 11, 23, 6, 30, 0);

  let state = createEmptyState();
  state = recordQuizAttempt(state, {
    id: 'att_1',
    questionId: 'q1',
    chapterId: 'percentages',
    mode: 'practice',
    selectedOptionId: 'q1_c',
    isCorrect: false,
    answeredAt: t0,
    reasoningChoiceId: 'q1_r_orig_base',
    reasoningNote: 'Took 10% of 1500',
    proposedTag: 'used_original_base',
    confirmedTag: 'used_original_base',
    tagAction: 'confirmed',
    scheduledRetryId: 'r_base',
  });

  const firstSchedule = scheduleRetry(state, {
    skillId: 'successive-percentages-base-shift',
    chapterId: 'percentages',
    retryQuestionId: 'r_base',
    sourceQuestionId: 'q1',
    sourceAttemptId: 'att_1',
    reasonTag: 'used_original_base',
    nowMs: t0,
  });
  assert.equal(firstSchedule.createdNew, true);
  state = firstSchedule.state;
  const originalDueAt = firstSchedule.retry.dueAt;
  assert.equal(originalDueAt, t0 + THREE_DAYS_MS);

  const dupSchedule = scheduleRetry(state, {
    skillId: 'successive-percentages-base-shift',
    retryQuestionId: 'r_base',
    sourceQuestionId: 'q2',
    sourceAttemptId: 'att_2',
    reasonTag: 'used_original_base',
    nowMs: t0 + 60_000,
  });
  assert.equal(dupSchedule.createdNew, false);
  state = dupSchedule.state;
  assert.equal(state.retries.length, 1);
  assert.equal(state.retries[0].dueAt, originalDueAt);
  assert.deepEqual(state.retries[0].sourceAttemptIds, ['att_1', 'att_2']);

  state = markChapterLessonStarted(state, 'profit-loss');
  state = markChapterLessonCompleted(state, 'profit-loss', 'pl_prof', t0);
  state = toggleBookmark(state, 'fm_pct_1');
  assert.deepEqual(state.bookmarks, ['fm_pct_1']);

  state = recordDrill(state, {
    id: 'drill_1',
    title: 'Quick Warm-up',
    chapterIds: ['percentages', 'profit-loss'],
    questionIds: ['q1', 'pl_p1'],
    correctCount: 1,
    totalCount: 2,
    timeLimitSec: 300,
    elapsedSec: 120,
    completedAt: t0,
    perChapter: { percentages: { correct: 0, total: 1 }, 'profit-loss': { correct: 1, total: 1 } },
  });

  assert.equal(saveProgress(state, storage), true);
  const reloaded = loadProgress(storage);
  assert.equal(reloaded.storageAvailable, true);
  assert.equal(reloaded.state.chapterLessons?.['profit-loss']?.completedCount, 1);
  assert.equal(reloaded.state.drills?.length, 1);
  assert.deepEqual(reloaded.state.bookmarks, ['fm_pct_1']);

  // Export/import round-trip.
  const exported = exportProgressJson(reloaded.state);
  const imported = importProgressJson(exported);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.state.attempts.length, 1);
    assert.equal(imported.state.drills?.length, 1);
  }

  // Invalid backup fails safely.
  assert.equal(importProgressJson('{"bad":true}').ok, false);

  // Streak & mistake stats.
  assert.equal(computeStreakDays(reloaded.state, t0), 1);
  const stats = computeMistakeStats(reloaded.state.attempts);
  assert.equal(stats[0]?.tag, 'used_original_base');
  assert.equal(stats[0]?.count, 1);

  // Legacy v1 payload missing new optional fields hydrates cleanly.
  const legacy = JSON.stringify({
    version: 1,
    lesson: { startedCount: 1, completedCount: 1, lastStepId: 's96', lastCompletedAt: t0 },
    attempts: [],
    retries: [],
  });
  const migrated = hydrateState(legacy);
  assert.deepEqual(migrated.chapterLessons, {});
  assert.deepEqual(migrated.drills, []);
  assert.deepEqual(migrated.bookmarks, []);
  assert.equal(migrated.creatureColor, 'blue');

  // Creature color preference persists all 3 choices and rejects invalid values.
  for (const c of ['blue', 'green', 'yellow'] as const) {
    const withColor = setCreatureColorPref(migrated, c);
    assert.equal(hydrateState(JSON.stringify(withColor)).creatureColor, c);
  }
  assert.equal(
    hydrateState(JSON.stringify({ ...migrated, creatureColor: 'purple' })).creatureColor,
    'blue',
  );

  // Day-4 checks remain pure.
  assert.equal(getDueRetries(reloaded.state.retries, t0, false).length, 0);
  assert.equal(getDueRetries(reloaded.state.retries, t0, true).length, 1);
  assert.equal(formatDueWeekday(t0 + THREE_DAYS_MS), 'Saturday');
  assert.equal(deduplicateRetries([...reloaded.state.retries, ...reloaded.state.retries]).length, 1);
});

test('Manual step-by-step pacing enters waiting state and keeps ₹96 underline trigger aligned', () => {
  let s = startLesson(createInitialBoardState());
  assert.equal(s.phase, 'playing');
  s = finishCurrentStep(s, s.narrationEpoch, 's100', false);
  assert.equal(s.phase, 'waiting');
  assert.equal(s.currentStepId, 's100');

  s = advanceToNextStep(s);
  assert.equal(s.phase, 'playing');
  assert.equal(s.currentStepId, 's120');

  s = finishCurrentStep(s, s.narrationEpoch, 's120', false);
  assert.equal(s.phase, 'waiting');
  s = advanceToNextStep(s);
  assert.equal(s.currentStepId, 's96');
  assert.match(LESSON_STEP_BY_ID.s96.caption, /the discount uses the new price/i);
  assert.ok(LESSON_STEP_BY_ID.s96.markTriggerAt > 0 && LESSON_STEP_BY_ID.s96.markTriggerAt < 0.5);
});

test('Offline problem matcher, spaced flashcards ratings, and saved study notes', () => {
  const pl = analyzeProblemText('A shopkeeper marks up a shirt by 40% above cost price and gives 20% discount.');
  assert.equal(pl.chapterId, 'profit-loss');
  assert.ok(pl.extractedNumbers.includes('40%'));
  assert.ok(pl.extractedNumbers.includes('20%'));

  const tsd = analyzeProblemText('A train running at 72 km/h crosses a 250 m platform.');
  assert.equal(tsd.chapterId, 'tsd');

  const tw = analyzeProblemText('An inlet pipe fills a tank in 6 hours and a leak empties it in 12 hours.');
  assert.equal(tw.chapterId, 'time-work');

  const mix = analyzeProblemText('A 40L milk and water mixture has 10L water added.');
  assert.equal(mix.chapterId, 'mixtures');

  let state = createEmptyState();
  state = setFlashcardRating(state, 'fc_f_1_8', 'learning');
  state = setFlashcardRating(state, 'fc_fm_pct_1', 'known');
  state = addSavedStudyNote(state, {
    id: 'n1',
    text: 'Check CP/MP ratio',
    detectedChapterId: 'profit-loss',
    detectedNumbers: ['40%'],
    createdAt: 1000,
  });

  const hydrated = hydrateState(JSON.stringify(state));
  assert.equal(hydrated.flashcardRatings?.fc_f_1_8, 'learning');
  assert.equal(hydrated.flashcardRatings?.fc_fm_pct_1, 'known');
  assert.equal(hydrated.savedNotes?.length, 1);

  const deleted = deleteSavedStudyNote(hydrated, 'n1');
  assert.equal(deleted.savedNotes?.length, 0);
});
