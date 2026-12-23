import { useEffect, useState } from 'react';
import {
  ERROR_TAG_ORDER,
  ERROR_TAGS,
  getRetryIdForTag,
} from '../data/chapter.ts';
import { getQuestionAnywhere } from '../data/chapters/index.ts';
import { formatDueDate, formatDueWeekday } from '../lib/storage.ts';
import type {
  ErrorTag,
  QuizAttempt,
  QuizOption,
  QuizQuestion,
  ScheduledRetry,
} from '../types/tutor.ts';

interface QuizViewProps {
  mode: 'practice' | 'review';
  questions: QuizQuestion[];
  activeRetry?: ScheduledRetry | null;
  isPreviewDayFour: boolean;
  onGoHome: () => void;
  onGoToTeach: () => void;
  onRecordPracticeAttempt: (params: {
    attempt: QuizAttempt;
    scheduleRetryId: string | null;
  }) => { scheduledRetry: ScheduledRetry | null; createdNew: boolean };
  onCompleteRealRetry: (params: { retryId: string; attempt: QuizAttempt }) => void;
  onRequestOptionalRetry: (params: {
    question: QuizQuestion;
    attemptId: string;
    retryId: string;
    tag: ErrorTag;
  }) => { scheduledRetry: ScheduledRetry; createdNew: boolean };
}

type QuestionStage = 'answering' | 'reason' | 'feedback';

/**
 * Renders practice questions (Quiz me) or a scheduled fresh retry (Due review).
 * Strictly hides answers, correctness styling, and explanations until submission
 * (and for misses, until the learner confirms, changes, or skips the error tag).
 */
export function QuizView({
  mode,
  questions,
  activeRetry,
  isPreviewDayFour,
  onGoHome,
  onGoToTeach,
  onRecordPracticeAttempt,
  onCompleteRealRetry,
  onRequestOptionalRetry,
}: QuizViewProps) {
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<QuestionStage>('answering');
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [selectedReasonId, setSelectedReasonId] = useState<string | null>(null);
  const [reasoningNote, setReasoningNote] = useState('');
  const [proposedTag, setProposedTag] = useState<ErrorTag | null>(null);
  const [changingTag, setChangingTag] = useState(false);
  const [overrideTag, setOverrideTag] = useState<ErrorTag | null>(null);
  const [savedAttempt, setSavedAttempt] = useState<QuizAttempt | null>(null);
  const [scheduledInfo, setScheduledInfo] = useState<{
    retry: ScheduledRetry | null;
    createdNew: boolean;
  } | null>(null);
  const [sessionDone, setSessionDone] = useState(false);
  const [sessionResults, setSessionResults] = useState<
    Array<{ questionId: string; isCorrect: boolean; tag: ErrorTag | null }>
  >([]);

  const question = questions[index];

  // Reset per-question state cleanly when question or mode changes.
  useEffect(() => {
    setStage('answering');
    setSelectedOptionId(null);
    setSelectedReasonId(null);
    setReasoningNote('');
    setProposedTag(null);
    setChangingTag(false);
    setOverrideTag(null);
    setSavedAttempt(null);
    setScheduledInfo(null);
  }, [index, question?.id, mode]);

  if (!question) {
    return (
      <div className="quiz-view">
        <div className="subbar">
          <button type="button" className="btn-link" onClick={onGoHome}>
            ← Wait, Why?
          </button>
        </div>
        <div className="empty-card">
          <h2>No question available</h2>
          <p>Return to chapter home to pick a lesson or practice check.</p>
          <button type="button" className="btn btn--primary" onClick={onGoHome}>
            Back to home
          </button>
        </div>
      </div>
    );
  }

  const chosenOption: QuizOption | undefined = question.options.find(
    (o) => o.id === selectedOptionId,
  );
  const correctOption: QuizOption | undefined = question.options.find((o) => o.isCorrect);

  const visibleReasonChoices = chosenOption?.reasoningChoiceIds
    ? [
        ...chosenOption.reasoningChoiceIds
          .map((id) => question.reasoningChoices.find((c) => c.id === id))
          .filter((c): c is NonNullable<typeof c> => Boolean(c)),
      ]
    : question.reasoningChoices;

  const isPreviewReview = mode === 'review' && isPreviewDayFour;

  const handleSubmitAnswer = () => {
    if (!chosenOption) return;

    if (chosenOption.isCorrect) {
      const attempt: QuizAttempt = {
        id: `att_${question.id}_${Date.now()}`,
        questionId: question.id,
        chapterId: question.chapterId ?? 'percentages',
        mode: mode === 'review' ? 'due_review' : 'practice',
        selectedOptionId: chosenOption.id,
        isCorrect: true,
        answeredAt: Date.now(),
        reasoningChoiceId: null,
        reasoningNote: '',
        proposedTag: null,
        confirmedTag: null,
        tagAction: null,
        scheduledRetryId: null,
      };

      if (mode === 'review') {
        if (!isPreviewReview && activeRetry) {
          onCompleteRealRetry({ retryId: activeRetry.id, attempt });
        }
      } else {
        onRecordPracticeAttempt({ attempt, scheduleRetryId: null });
      }

      setSavedAttempt(attempt);
      setScheduledInfo({ retry: null, createdNew: false });
      setSessionResults((prev) => [
        ...prev,
        { questionId: question.id, isCorrect: true, tag: null },
      ]);
      setStage('feedback');
      return;
    }

    // Wrong answer: DO NOT reveal answer or auto-tag yet.
    // Ask why the learner chose this option first.
    setProposedTag(chosenOption.defaultMissTag ?? null);
    setSelectedReasonId(null);
    setChangingTag(false);
    setOverrideTag(chosenOption.defaultMissTag ?? null);
    setStage('reason');
  };

  const handleChooseReason = (reasonId: string) => {
    setSelectedReasonId(reasonId);
    const choice = question.reasoningChoices.find((c) => c.id === reasonId);
    if (choice) {
      setProposedTag(choice.proposedTag);
      setOverrideTag(choice.proposedTag);
    }
  };

  const finalizeMiss = (
    finalTag: ErrorTag,
    action: 'confirmed' | 'changed' | 'skipped',
  ) => {
    if (!chosenOption) return;
    const isConceptual = ERROR_TAGS[finalTag].isConceptual;
    const retryToSchedule =
      mode === 'practice' && isConceptual
        ? getRetryIdForTag(finalTag, question.fallbackRetryId)
        : null;

    const attempt: QuizAttempt = {
      id: `att_${question.id}_${Date.now()}`,
      questionId: question.id,
      chapterId: question.chapterId ?? 'percentages',
      mode: mode === 'review' ? 'due_review' : 'practice',
      selectedOptionId: chosenOption.id,
      isCorrect: false,
      answeredAt: Date.now(),
      reasoningChoiceId: selectedReasonId,
      reasoningNote: reasoningNote.trim(),
      proposedTag,
      confirmedTag: finalTag,
      tagAction: action,
      scheduledRetryId: retryToSchedule,
    };

    if (mode === 'review') {
      if (!isPreviewReview && activeRetry) {
        onCompleteRealRetry({ retryId: activeRetry.id, attempt });
      }
      setScheduledInfo({ retry: null, createdNew: false });
    } else {
      const result = onRecordPracticeAttempt({
        attempt,
        scheduleRetryId: retryToSchedule,
      });
      setScheduledInfo({ retry: result.scheduledRetry, createdNew: result.createdNew });
    }

    setSavedAttempt(attempt);
    setSessionResults((prev) => [
      ...prev,
      { questionId: question.id, isCorrect: false, tag: finalTag },
    ]);
    setStage('feedback');
  };

  const handleScheduleOptionalCheck = () => {
    if (!savedAttempt || !question.fallbackRetryId) return;
    const tag = savedAttempt.confirmedTag ?? 'unclassified';
    const result = onRequestOptionalRetry({
      question,
      attemptId: savedAttempt.id,
      retryId: question.fallbackRetryId,
      tag,
    });
    setScheduledInfo({ retry: result.scheduledRetry, createdNew: result.createdNew });
  };

  const handleNext = () => {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
    } else {
      setSessionDone(true);
    }
  };

  if (sessionDone) {
    const correctCount = sessionResults.filter((r) => r.isCorrect).length;
    return (
      <div className="quiz-view">
        <div className="subbar">
          <button type="button" className="btn-link" onClick={onGoHome}>
            ← Wait, Why?
          </button>
        </div>

        <section className="complete-card" data-testid="quiz-summary">
          <span className="eyebrow">
            {isPreviewReview ? 'Day-4 preview finished' : mode === 'review' ? 'Due review finished' : 'Practice finished'}
          </span>
          <h1>
            {correctCount} of {questions.length} unaided
          </h1>

          {isPreviewReview && activeRetry ? (
            <p className="preview-note">
              Preview only — your real scheduled retry was <strong>not</strong> marked completed
              and its real due date (<strong>{formatDueDate(activeRetry.dueAt)}</strong>) is
              untouched.
            </p>
          ) : mode === 'review' ? (
            <p>
              This due review is saved in this browser. Come back anytime to replay the worked
              example or review your log.
            </p>
          ) : (
            <p>
              Attempts and any confirmed mistake tags are saved in this browser. Any scheduled
              fresh retry will appear at the top when it is due in 3 days.
            </p>
          )}

          <div className="complete-card__actions">
            <button type="button" className="btn btn--primary" onClick={onGoHome}>
              Back to chapter home
            </button>
            <button type="button" className="btn btn--secondary" onClick={onGoToTeach}>
              Replay ₹100 → ₹120 → ₹96
            </button>
          </div>
        </section>
      </div>
    );
  }

  const effectiveCandidateTag = changingTag
    ? overrideTag ?? proposedTag ?? 'unclassified'
    : proposedTag ?? 'unclassified';

  return (
    <div className="quiz-view">
      <div className="subbar">
        <button type="button" className="btn-link" onClick={onGoHome}>
          ← Wait, Why?
        </button>
        <span className="quiz-progress">
          {mode === 'review'
            ? isPreviewReview
              ? 'Day-4 preview retry'
              : 'Scheduled due review'
            : `${index + 1} of ${questions.length}`}
        </span>
      </div>

      {isPreviewReview && activeRetry && (
        <div className="preview-banner" role="status" data-testid="preview-banner">
          <strong>Day-4 preview active</strong> — real due date untouched (
          {formatDueDate(activeRetry.dueAt)}). Submitting here will not complete or modify your
          saved retry.
        </div>
      )}

      <article className="question-card" data-testid="question-card">
        <div className="question-card__meta">
          <span className="eyebrow">{question.title}</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {question.difficulty && (
              <span className={`diff-badge diff-badge--${question.difficulty}`}>{question.difficulty}</span>
            )}
            {question.examTag && <span className="status-badge">{question.examTag}</span>}
            <span className="question-card__context">{question.contextLabel}</span>
          </div>
        </div>

        <h1 className="question-card__prompt">{question.prompt}</h1>

        {/* Options — NEVER expose correctness classes or data attributes before feedback stage! */}
        <div
          className="option-list"
          role="radiogroup"
          aria-label="Choose one answer"
        >
          {question.options.map((opt) => {
            const isSelected = selectedOptionId === opt.id;
            const revealState =
              stage === 'feedback'
                ? opt.isCorrect
                  ? 'is-correct'
                  : isSelected
                    ? 'is-wrong-selected'
                    : 'is-muted'
                : isSelected
                  ? 'is-selected'
                  : '';

            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={stage !== 'answering'}
                className={`option-btn ${revealState}`}
                onClick={() => setSelectedOptionId(opt.id)}
                data-testid={`option-${opt.id}`}
              >
                <span className="option-btn__dot" aria-hidden="true" />
                <span className="option-btn__label">{opt.label}</span>
                {stage === 'feedback' && opt.isCorrect && (
                  <span className="option-btn__tag option-btn__tag--ok">Correct</span>
                )}
                {stage === 'feedback' && isSelected && !opt.isCorrect && (
                  <span className="option-btn__tag option-btn__tag--miss">Your pick</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Stage 1: Submit answer (answer remains hidden) */}
        {stage === 'answering' && (
          <div className="question-card__actions">
            <span className="hidden-answer-note">Answers stay hidden until you submit.</span>
            <button
              type="button"
              className="btn btn--primary"
              disabled={!selectedOptionId}
              onClick={handleSubmitAnswer}
              data-testid="submit-answer"
            >
              Check answer
            </button>
          </div>
        )}

        {/* Stage 2 (Miss only): Ask why BEFORE revealing answer or tagging */}
        {stage === 'reason' && chosenOption && (
          <section className="reason-panel" data-testid="reason-panel">
            <div className="reason-panel__header">
              <span className="status-badge status-badge--paused">
                Hold on — not quite
              </span>
              <span className="reason-panel__picked">You chose {chosenOption.label}</span>
            </div>

            <h2 className="reason-panel__prompt">What was your first step?</h2>
            <p className="reason-panel__sub">{question.missQuestionPrompt}</p>

            <div className="reason-list" role="radiogroup" aria-label="Why you picked this answer">
              {visibleReasonChoices.map((choice) => {
                const active = selectedReasonId === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`reason-btn ${active ? 'is-selected' : ''}`}
                    onClick={() => handleChooseReason(choice.id)}
                    data-testid={`reason-${choice.id}`}
                  >
                    <span className="reason-btn__text">{choice.text}</span>
                    <span className="reason-btn__meta">
                      Suggests: {ERROR_TAGS[choice.proposedTag].shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <label className="reason-note-field">
              <span className="reason-note-field__label">Optional note in your own words</span>
              <input
                type="text"
                value={reasoningNote}
                onChange={(e) => setReasoningNote(e.target.value)}
                placeholder="e.g. I subtracted ₹150 from ₹1,650"
              />
            </label>

            {/* Proposed tag confirmation + Change / Skip */}
            <div className="tag-confirm-box">
              <div className="tag-confirm-box__head">
                <span className="tag-confirm-box__kicker">Proposed tag</span>
                <strong data-testid="proposed-tag-label">
                  {ERROR_TAGS[effectiveCandidateTag].label}
                </strong>
              </div>
              <p className="tag-confirm-box__desc">
                {ERROR_TAGS[effectiveCandidateTag].description}
              </p>

              {changingTag && (
                <div className="tag-picker" role="radiogroup" aria-label="Choose a different tag">
                  {ERROR_TAG_ORDER.map((tagId) => {
                    const meta = ERROR_TAGS[tagId];
                    const selected = effectiveCandidateTag === tagId;
                    return (
                      <button
                        key={tagId}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        className={`tag-pill ${selected ? 'is-selected' : ''}`}
                        onClick={() => setOverrideTag(tagId)}
                        data-testid={`tag-option-${tagId}`}
                      >
                        {meta.shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="tag-confirm-box__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() =>
                    finalizeMiss(
                      effectiveCandidateTag,
                      changingTag && effectiveCandidateTag !== proposedTag
                        ? 'changed'
                        : 'confirmed',
                    )
                  }
                  data-testid="confirm-tag"
                >
                  {changingTag ? 'Save changed tag' : 'Confirm tag'}
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    setChangingTag((prev) => !prev);
                    if (!overrideTag) {
                      setOverrideTag(proposedTag ?? 'unclassified');
                    }
                  }}
                  data-testid="change-tag-toggle"
                >
                  {changingTag ? 'Keep suggested' : 'Change tag'}
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => finalizeMiss('unclassified', 'skipped')}
                  data-testid="skip-tag"
                >
                  Skip tagging
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Stage 3: Full feedback & arithmetic check revealed ONLY now */}
        {stage === 'feedback' && chosenOption && correctOption && (
          <section
            className={`feedback-panel ${chosenOption.isCorrect ? 'is-ok' : 'is-miss'}`}
            data-testid="feedback-panel"
          >
            <div className="feedback-panel__head">
              <h2>
                {chosenOption.isCorrect
                  ? `Correct — ${correctOption.label}`
                  : `Answer: ${correctOption.label}`}
              </h2>
              {savedAttempt?.confirmedTag && (
                <span className="status-badge" data-testid="saved-tag-badge">
                  {savedAttempt.tagAction === 'skipped'
                    ? 'Tag skipped (unclassified)'
                    : `Tagged: ${ERROR_TAGS[savedAttempt.confirmedTag].shortLabel}`}
                </span>
              )}
            </div>

            {!chosenOption.isCorrect && (
              <p className="feedback-panel__why">
                <strong>What {chosenOption.label} does:</strong> {chosenOption.explanation}
              </p>
            )}

            <ul className="feedback-steps">
              {question.stepByStepCheck.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <p className="feedback-panel__reverse">{question.reverseCheck}</p>

            {/* Scheduled retry confirmation (practice mode only) */}
            {mode === 'practice' && !chosenOption.isCorrect && (
              <div className="retry-schedule-box" data-testid="retry-schedule-box">
                {scheduledInfo?.retry ? (
                  <>
                    <strong>
                      {scheduledInfo.createdNew
                        ? `I’ll bring you a fresh one on ${formatDueWeekday(scheduledInfo.retry.dueAt)}.`
                        : `Still bringing you a fresh one on ${formatDueWeekday(scheduledInfo.retry.dueAt)} (no duplicate created).`}
                    </strong>
                    <p>
                      {getQuestionAnywhere(scheduledInfo.retry.retryQuestionId)?.contextLabel ??
                        'Fresh variant'}{' '}
                      · Real due date: <strong>{formatDueDate(scheduledInfo.retry.dueAt)}</strong>.
                      The question and answer stay hidden until you open it.
                    </p>
                  </>
                ) : (
                  <div className="retry-schedule-box__optional">
                    <p>
                      No conceptual mistake tag was logged, so nothing was auto-scheduled.
                    </p>
                    {question.fallbackRetryId && (
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={handleScheduleOptionalCheck}
                      >
                        Schedule a fresh check in 3 days anyway
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {isPreviewReview && activeRetry && (
              <p className="preview-note">
                Preview mode: real due date remains{' '}
                <strong>{formatDueDate(activeRetry.dueAt)}</strong>.
              </p>
            )}

            <div className="question-card__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleNext}
                data-testid="quiz-next"
              >
                {index + 1 < questions.length
                  ? 'Next question'
                  : mode === 'review'
                    ? 'Finish review'
                    : 'See summary'}
              </button>
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
