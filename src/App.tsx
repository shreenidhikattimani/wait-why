import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DevToolsPanel } from './components/DevToolsPanel.tsx';
import { HomeView } from './components/HomeView.tsx';
import { QuizView } from './components/QuizView.tsx';
import { TeachView, type TeachTelemetry } from './components/TeachView.tsx';
import { PRACTICE_QUESTIONS, getQuestionById } from './data/chapter.ts';
import { SpeechEngine, type SpeechSnapshot } from './lib/speech.ts';
import {
  clearProgress,
  completeRetry,
  loadProgress,
  recordQuizAttempt,
  saveProgress,
  scheduleRetry,
} from './lib/storage.ts';
import type {
  AppView,
  ErrorTag,
  QuizAttempt,
  QuizQuestion,
  ScheduledRetry,
  StorageSchemaV1,
} from './types/tutor.ts';

export function App() {
  const initialLoaded = useMemo(() => loadProgress(), []);
  const [progress, setProgress] = useState<StorageSchemaV1>(initialLoaded.state);
  const progressRef = useRef<StorageSchemaV1>(initialLoaded.state);
  progressRef.current = progress;
  const [storageAvailable, setStorageAvailable] = useState(initialLoaded.storageAvailable);
  const [view, setView] = useState<AppView>('home');
  const [activeRetryId, setActiveRetryId] = useState<string | null>(null);

  // Developer-only flags (purely in memory; NEVER persisted to alter real due dates).
  const [previewDayFour, setPreviewDayFour] = useState(false);
  const [delayNextReplyMs, setDelayNextReplyMs] = useState(0);
  const [telemetry, setTelemetry] = useState<TeachTelemetry | null>(null);

  const defaultDevOpen = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('dev') === '1';
  }, []);

  // Single shared SpeechEngine instance.
  const speechRef = useRef<SpeechEngine | null>(null);
  if (!speechRef.current) {
    speechRef.current = new SpeechEngine(false);
  }
  const speech = speechRef.current;

  const [muted, setMuted] = useState(false);
  const [speechSnapshot, setSpeechSnapshot] = useState<SpeechSnapshot>(() =>
    speech.getSnapshot(),
  );

  useEffect(() => {
    speech.setListener(setSpeechSnapshot);
    return () => {
      speech.setListener(null);
      speech.cancel('app unmount');
    };
  }, [speech]);

  const persist = useCallback((updater: (prev: StorageSchemaV1) => StorageSchemaV1) => {
    const next = updater(progressRef.current);
    progressRef.current = next;
    const ok = saveProgress(next);
    setStorageAvailable(ok);
    setProgress(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      speech.setMuted(next);
      return next;
    });
  }, [speech]);

  const handleLessonStarted = useCallback(() => {
    persist((prev) => ({
      ...prev,
      lesson: {
        ...prev.lesson,
        startedCount: prev.lesson.startedCount + 1,
      },
    }));
  }, [persist]);

  const handleLessonCompleted = useCallback(() => {
    persist((prev) => ({
      ...prev,
      lesson: {
        ...prev.lesson,
        completedCount: prev.lesson.completedCount + 1,
        lastStepId: 's96',
        lastCompletedAt: Date.now(),
      },
    }));
  }, [persist]);

  const handleRecordPracticeAttempt = useCallback(
    (params: { attempt: QuizAttempt; scheduleRetryId: string | null }) => {
      let scheduledRetry: ScheduledRetry | null = null;
      let createdNew = false;

      let next = recordQuizAttempt(progressRef.current, params.attempt);
      const q = getQuestionById(params.attempt.questionId);
      if (params.scheduleRetryId && q && params.attempt.confirmedTag) {
        const scheduled = scheduleRetry(next, {
          skillId: q.skillId,
          retryQuestionId: params.scheduleRetryId,
          sourceQuestionId: q.id,
          sourceAttemptId: params.attempt.id,
          reasonTag: params.attempt.confirmedTag,
        });
        next = scheduled.state;
        scheduledRetry = scheduled.retry;
        createdNew = scheduled.createdNew;
      }

      progressRef.current = next;
      const ok = saveProgress(next);
      setStorageAvailable(ok);
      setProgress(next);

      return { scheduledRetry, createdNew };
    },
    [],
  );

  const handleRequestOptionalRetry = useCallback(
    (params: {
      question: QuizQuestion;
      attemptId: string;
      retryId: string;
      tag: ErrorTag;
    }) => {
      const scheduled = scheduleRetry(progressRef.current, {
        skillId: params.question.skillId,
        retryQuestionId: params.retryId,
        sourceQuestionId: params.question.id,
        sourceAttemptId: params.attemptId,
        reasonTag: params.tag,
      });

      progressRef.current = scheduled.state;
      const ok = saveProgress(scheduled.state);
      setStorageAvailable(ok);
      setProgress(scheduled.state);

      return { scheduledRetry: scheduled.retry, createdNew: scheduled.createdNew };
    },
    [],
  );

  const handleCompleteRealRetry = useCallback(
    (params: { retryId: string; attempt: QuizAttempt }) => {
      persist((prev) => {
        const withAttempt = recordQuizAttempt(prev, params.attempt);
        return completeRetry(withAttempt, params.retryId, params.attempt.id);
      });
    },
    [persist],
  );

  const handleOpenRetry = useCallback((retry: ScheduledRetry) => {
    setActiveRetryId(retry.id);
    setView('review');
  }, []);

  const handleResetProgress = useCallback(() => {
    speech.cancel('reset');
    const empty = clearProgress();
    progressRef.current = empty;
    setProgress(empty);
    setActiveRetryId(null);
    setPreviewDayFour(false);
    setView('home');
  }, [speech]);

  const activeRetry = useMemo(
    () => progress.retries.find((r) => r.id === activeRetryId) ?? null,
    [progress.retries, activeRetryId],
  );

  const activeReviewQuestions = useMemo(() => {
    if (!activeRetry) return [];
    const q = getQuestionById(activeRetry.retryQuestionId);
    return q ? [q] : [];
  }, [activeRetry]);

  return (
    <div className="app-shell">
      <main className="app-main">
        {view === 'home' && (
          <HomeView
            progress={progress}
            storageAvailable={storageAvailable}
            previewDayFour={previewDayFour}
            onStartTeach={() => setView('teach')}
            onStartQuiz={() => setView('quiz')}
            onOpenRetry={handleOpenRetry}
          />
        )}

        {view === 'teach' && (
          <TeachView
            speech={speech}
            speechSnapshot={speechSnapshot}
            muted={muted}
            onToggleMute={handleToggleMute}
            delayNextReplyMs={delayNextReplyMs}
            onConsumeDelayAfterUse={() => setDelayNextReplyMs(0)}
            onLessonStarted={handleLessonStarted}
            onLessonCompleted={handleLessonCompleted}
            onGoToQuiz={() => setView('quiz')}
            onGoHome={() => setView('home')}
            onTelemetryChange={setTelemetry}
          />
        )}

        {view === 'quiz' && (
          <QuizView
            mode="practice"
            questions={PRACTICE_QUESTIONS}
            isPreviewDayFour={false}
            onGoHome={() => setView('home')}
            onGoToTeach={() => setView('teach')}
            onRecordPracticeAttempt={handleRecordPracticeAttempt}
            onCompleteRealRetry={handleCompleteRealRetry}
            onRequestOptionalRetry={handleRequestOptionalRetry}
          />
        )}

        {view === 'review' && (
          <QuizView
            mode="review"
            questions={activeReviewQuestions}
            activeRetry={activeRetry}
            isPreviewDayFour={previewDayFour}
            onGoHome={() => setView('home')}
            onGoToTeach={() => setView('teach')}
            onRecordPracticeAttempt={handleRecordPracticeAttempt}
            onCompleteRealRetry={handleCompleteRealRetry}
            onRequestOptionalRetry={handleRequestOptionalRetry}
          />
        )}
      </main>

      <DevToolsPanel
        defaultOpen={defaultDevOpen}
        previewDayFour={previewDayFour}
        onTogglePreviewDayFour={() => setPreviewDayFour((v) => !v)}
        delayNextReplyMs={delayNextReplyMs}
        onToggleDelayNextReply={() => setDelayNextReplyMs((v) => (v > 0 ? 0 : 5000))}
        telemetry={telemetry}
        retryCount={progress.retries.length}
        onResetProgress={handleResetProgress}
      />
    </div>
  );
}
