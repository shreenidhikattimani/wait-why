import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_QUESTIONS,
  LESSON_STEP_BY_ID,
  PRACTICE_QUESTIONS,
  RETRY_QUESTIONS,
  THREE_DAYS_MS,
  matchTypedReply,
} from '../src/data/chapter.ts';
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
import { auditQuestion, evaluateOperation, fractionToExactNumber } from '../src/lib/mathCheck.ts';
import {
  createEmptyState,
  deduplicateRetries,
  formatDueWeekday,
  getDueRetries,
  hydrateState,
  loadProgress,
  recordQuizAttempt,
  saveProgress,
  scheduleRetry,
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

test('All practice and retry questions pass exact rational arithmetic audit', () => {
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

    // Ensure none reuse the lesson (100) or the brief's visible examples (2400 locker fee, 600 token).
    assert.notEqual(q.startAmount, 100);
    assert.notEqual(q.startAmount, 2400);
    assert.notEqual(q.startAmount, 600);
    startAmounts.add(q.startAmount);

    const audit = auditQuestion(q);
    assert.equal(audit.ok, true, `Audit failed for ${q.id}: ${audit.errors.join('; ')}`);
  }

  assert.equal(startAmounts.size, ALL_QUESTIONS.length, 'Every question uses a distinct starting amount');
});

test('Section 2 acceptance test: exact interrupt, reply, Another way, Continue once, and delayed stale reply/audio rejection', () => {
  // 1. Start lesson and advance into the ₹96 sentence.
  let s = startLesson(createInitialBoardState());
  assert.equal(s.phase, 'playing');
  assert.equal(s.currentStepId, 's100');

  s = finishCurrentStep(s, s.narrationEpoch, 's100');
  assert.equal(s.currentStepId, 's120');

  s = finishCurrentStep(s, s.narrationEpoch, 's120');
  assert.equal(s.currentStepId, 's96');
  assert.equal(s.stepStartCounts.s96, 1);

  // Mid-way through writing ₹96:
  s = tickStepProgress(s, s.narrationEpoch, 's96', 0.45);
  assert.equal(s.stepProgress, 0.45);
  const frozenEpoch = s.narrationEpoch;

  // 2. Select ₹120 while ₹96 plays.
  const firstInterrupt = interruptWithStep(s, 's120');
  s = firstInterrupt.state;
  assert.equal(s.phase, 'interrupted');
  assert.equal(s.askingStepId, 's120');
  assert.equal(s.pausedAtStepId, 's96');
  assert.equal(s.stepProgress, 0.45, 'Board writing must freeze immediately at 0.45');
  assert.equal(
    s.replies[0]?.text,
    '₹120 is the price when the discount starts. A fifth of ₹120 is ₹24.',
  );

  // Stale ticks from the old ₹96 narration epoch must NOT move the board.
  const afterStaleTick = tickStepProgress(s, frozenEpoch, 's96', 0.9);
  assert.equal(afterStaleTick.stepProgress, 0.45);
  // Plain resumeFromPause must NOT exit interruption — only Continue may resume.
  assert.equal(resumeFromPause(s).phase, 'interrupted');

  // 3. "Another way" stays attached to ₹120 and preserves "Paused at ₹96".
  const anotherWay = requestFollowUp(s, LESSON_STEP_BY_ID.s120.anotherWayReply);
  s = anotherWay.state;
  assert.equal(s.phase, 'interrupted');
  assert.equal(s.askingStepId, 's120');
  assert.equal(s.pausedAtStepId, 's96');
  assert.equal(
    s.replies[s.replies.length - 1]?.text,
    'Imagine five equal parts of ₹24. Four parts remain.',
  );

  // Tap-and-type offline matcher stays anchored to ₹120.
  const typedReply = matchTypedReply('s120', 'why not 20?');
  assert.match(typedReply.text, /₹20 was 20% of ₹100/);

  // 4. Arm a delayed second reply and delayed audio (5s), THEN press Continue BEFORE either arrives.
  const delayedFollowUp = requestFollowUp(s, LESSON_STEP_BY_ID.s120.extraReplies[0], {
    delayMs: 5000,
    nowMs: 1_000,
  });
  s = delayedFollowUp.state;
  const staleToken = delayedFollowUp.token;
  assert.equal(s.replyLoading, true);

  // Press Continue before the 5s timer fires.
  s = continueFromInterrupt(s);
  assert.equal(s.phase, 'playing');
  assert.equal(s.currentStepId, 's96');
  assert.equal(s.stepProgress, 0, 'Continue must restart the WHOLE ₹96 sentence from 0');
  assert.equal(s.askingStepId, null);
  assert.equal(s.pausedAtStepId, null);
  assert.equal(s.replyLoading, false);
  assert.equal(s.stepStartCounts.s96, 2, '₹96 must restart exactly once on Continue');
  assert.equal(s.speakDirective?.text, LESSON_STEP_BY_ID.s96.caption);

  // Board progresses slightly on the resumed ₹96 sentence.
  s = tickStepProgress(s, s.narrationEpoch, 's96', 0.2);

  // 5. Simulate failed cancellation: the 5s delayed reply AND delayed audio still arrive!
  const beforeReplyCount = s.replies.length;
  const lateDelivery = deliverDelayedReply(
    s,
    staleToken,
    's120',
    LESSON_STEP_BY_ID.s120.extraReplies[0],
  );
  assert.equal(lateDelivery.accepted, false);
  s = lateDelivery.state;
  assert.equal(s.phase, 'playing', 'Stale reply must NOT reopen the question panel');
  assert.equal(s.askingStepId, null);
  assert.equal(s.currentStepId, 's96', 'Stale reply must NOT move the board');
  assert.equal(s.stepProgress, 0.2, 'Stale reply must NOT alter board progress');
  assert.equal(s.replies.length, beforeReplyCount);
  assert.equal(s.staleRepliesDiscarded, 1);

  const audioAllowed = isReplyAudioAllowed(s, staleToken);
  assert.equal(audioAllowed, false, 'Stale delayed audio must NOT be allowed to speak');
  s = recordBlockedStaleAudio(s);
  assert.equal(s.staleAudioBlocked, 1);

  // Also test jumping directly to ₹96 starts cleanly.
  const jumped = jumpToStep(createInitialBoardState(), 's96');
  assert.equal(jumped.currentStepId, 's96');
  assert.equal(jumped.stepProgress, 0);
  assert.equal(jumped.stepStartCounts.s96, 1);
});

test('Storage persistence, reload hydration, Day-4 preview purity, and retry deduplication', () => {
  const storage = makeMemoryStorage();
  const t0 = Date.UTC(2026, 11, 23, 6, 30, 0); // 2026-12-23

  let state = createEmptyState();
  state = recordQuizAttempt(state, {
    id: 'att_1',
    questionId: 'q1',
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

  // Trigger the SAME retry again from another attempt — must NOT duplicate!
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
  assert.equal(state.retries.length, 1, 'Pending retries must never duplicate');
  assert.equal(state.retries[0].dueAt, originalDueAt, 'Original real dueAt must stay intact');
  assert.deepEqual(state.retries[0].sourceAttemptIds, ['att_1', 'att_2']);

  // Save and reload (simulated browser refresh).
  assert.equal(saveProgress(state, storage), true);
  const reloaded = loadProgress(storage);
  assert.equal(reloaded.storageAvailable, true);
  assert.equal(reloaded.state.attempts.length, 1);
  assert.equal(reloaded.state.retries.length, 1);

  // Day 1: NOT due yet.
  assert.equal(getDueRetries(reloaded.state.retries, t0, false).length, 0);
  // Day-4 preview: appears due in memory, while real dueAt remains untouched!
  const previewDue = getDueRetries(reloaded.state.retries, t0, true);
  assert.equal(previewDue.length, 1);
  assert.equal(previewDue[0].dueAt, originalDueAt);
  assert.equal(reloaded.state.retries[0].dueAt, originalDueAt);
  assert.equal(reloaded.state.retries[0].completedAt, null);

  // Day 4 real clock: appears due on reopen.
  assert.equal(getDueRetries(reloaded.state.retries, t0 + THREE_DAYS_MS, false).length, 1);
  assert.equal(formatDueWeekday(t0 + THREE_DAYS_MS), 'Saturday');

  // Dirty storage with duplicate rows is deduplicated on hydration.
  const dirty = JSON.stringify({
    ...reloaded.state,
    retries: [
      reloaded.state.retries[0],
      { ...reloaded.state.retries[0], id: 'dup_id', dueAt: originalDueAt + 99_999 },
    ],
  });
  const cleaned = hydrateState(dirty);
  assert.equal(cleaned.retries.length, 1);
  assert.equal(cleaned.retries[0].dueAt, originalDueAt);
  assert.equal(deduplicateRetries([...cleaned.retries, ...cleaned.retries]).length, 1);
});

test('Manual step-by-step pacing enters waiting state and keeps ₹96 underline trigger aligned', () => {
  let s = startLesson(createInitialBoardState());
  assert.equal(s.phase, 'playing');
  s = finishCurrentStep(s, s.narrationEpoch, 's100', false);
  assert.equal(s.phase, 'waiting', 'Manual mode waits for learner before moving to ₹120');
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
