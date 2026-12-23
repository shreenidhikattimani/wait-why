import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChapterDetailView, type ChapterTab } from './components/ChapterDetailView.tsx';
import { ChaptersView } from './components/ChaptersView.tsx';
import { DevToolsPanel } from './components/DevToolsPanel.tsx';
import { DrillsView } from './components/DrillsView.tsx';
import { HomeView } from './components/HomeView.tsx';
import { LibraryView, type LibraryTab } from './components/LibraryView.tsx';
import { NavBar } from './components/NavBar.tsx';
import { ProgressView } from './components/ProgressView.tsx';
import { QuizView } from './components/QuizView.tsx';
import { TeachView, type TeachTelemetry } from './components/TeachView.tsx';
import { PRACTICE_QUESTIONS } from './data/chapter.ts';
import { getChapterById, getQuestionAnywhere } from './data/chapters/index.ts';
import { SpeechEngine, type SpeechSnapshot } from './lib/speech.ts';
import {
  addSavedStudyNote,
  clearProgress,
  completeRetry,
  deleteSavedStudyNote,
  getDueRetries,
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
} from './lib/storage.ts';
import type {
  AppView,
  ChapterId,
  CreatureColor,
  DrillRecord,
  ErrorTag,
  FlashcardRating,
  QuizAttempt,
  QuizQuestion,
  SavedStudyNote,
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
  const [selectedChapterId, setSelectedChapterId] = useState<ChapterId>('percentages');
  const [selectedChapterTab, setSelectedChapterTab] = useState<ChapterTab>('board');
  const [libraryInitialTab, setLibraryInitialTab] = useState<LibraryTab>('fractions');
  const [customQuizQuestions, setCustomQuizQuestions] = useState<QuizQuestion[] | null>(null);
  const [quizBackView, setQuizBackView] = useState<AppView>('home');
  const [activeRetryId, setActiveRetryId] = useState<string | null>(null);

  // Developer-only flags (purely in memory; NEVER persisted to alter real due dates).
  const [previewDayFour, setPreviewDayFour] = useState(false);
  const [delayNextReplyMs, setDelayNextReplyMs] = useState(0);
  const [telemetry, setTelemetry] = useState<TeachTelemetry | null>(null);

  const defaultDevOpen = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('dev') === '1';
  }, []);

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
      const q = getQuestionAnywhere(params.attempt.questionId);
      if (params.scheduleRetryId && q && params.attempt.confirmedTag) {
        const scheduled = scheduleRetry(next, {
          skillId: q.skillId,
          chapterId: q.chapterId ?? 'percentages',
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
        chapterId: params.question.chapterId ?? 'percentages',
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

  const handleOpenChapter = useCallback((chapterId: ChapterId, tab: ChapterTab = 'board') => {
    setSelectedChapterId(chapterId);
    setSelectedChapterTab(tab);
    setView('chapter');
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

  const handleCompleteDrill = useCallback(
    (record: DrillRecord) => {
      persist((prev) => recordDrill(prev, record));
    },
    [persist],
  );

  const handleScheduleDrillMiss = useCallback(
    (question: QuizQuestion) => {
      if (!question.fallbackRetryId) return;
      persist((prev) => {
        const res = scheduleRetry(prev, {
          skillId: question.skillId,
          chapterId: question.chapterId ?? 'percentages',
          retryQuestionId: question.fallbackRetryId!,
          sourceQuestionId: question.id,
          sourceAttemptId: `drill_${Date.now()}`,
          reasonTag: 'unclassified',
        });
        return res.state;
      });
    },
    [persist],
  );

  const handleImportProgress = useCallback((next: StorageSchemaV1) => {
    progressRef.current = next;
    const ok = saveProgress(next);
    setStorageAvailable(ok);
    setProgress(next);
  }, []);

  const handleChangeCreatureColor = useCallback(
    (color: CreatureColor) => {
      persist((prev) => setCreatureColorPref(prev, color));
    },
    [persist],
  );

  const handleRateFlashcard = useCallback(
    (cardId: string, rating: FlashcardRating) => {
      persist((prev) => setFlashcardRating(prev, cardId, rating));
    },
    [persist],
  );

  const handleSaveNote = useCallback(
    (note: SavedStudyNote) => {
      persist((prev) => addSavedStudyNote(prev, note));
    },
    [persist],
  );

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      persist((prev) => deleteSavedStudyNote(prev, noteId));
    },
    [persist],
  );

  const creatureColor: CreatureColor = progress.creatureColor ?? 'blue';

  const activeRetry = useMemo(
    () => progress.retries.find((r) => r.id === activeRetryId) ?? null,
    [progress.retries, activeRetryId],
  );

  const activeReviewQuestions = useMemo(() => {
    if (!activeRetry) return [];
    const q = getQuestionAnywhere(activeRetry.retryQuestionId);
    return q ? [q] : [];
  }, [activeRetry]);

  const dueCount = getDueRetries(progress.retries, Date.now(), previewDayFour).length;
  const activeChapter = getChapterById(selectedChapterId);
  const showTopNav = view !== 'teach' && view !== 'quiz' && view !== 'review';

  return (
    <div className="app-shell">
      {showTopNav && (
        <NavBar
          activeView={view}
          dueCount={dueCount}
          onNavigate={(target) => {
            if (target === 'library') setLibraryInitialTab('fractions');
            setView(target);
          }}
        />
      )}

      <main className="app-main">
        {view === 'home' && (
          <HomeView
            progress={progress}
            storageAvailable={storageAvailable}
            previewDayFour={previewDayFour}
            onStartTeach={() => setView('teach')}
            onStartQuiz={() => {
              setCustomQuizQuestions(null);
              setQuizBackView('home');
              setView('quiz');
            }}
            onOpenRetry={handleOpenRetry}
            onOpenChapters={() => setView('chapters')}
            onOpenChapter={handleOpenChapter}
            onOpenLibrary={() => {
              setLibraryInitialTab('fractions');
              setView('library');
            }}
            onOpenDrills={() => setView('drills')}
            onOpenProgress={() => setView('progress')}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
          />
        )}

        {view === 'chapters' && (
          <ChaptersView
            progress={progress}
            onOpenChapter={handleOpenChapter}
            onOpenLibrary={() => {
              setLibraryInitialTab('formulas');
              setView('library');
            }}
          />
        )}

        {view === 'chapter' && (
          <ChapterDetailView
            chapter={activeChapter}
            initialTab={selectedChapterTab}
            progress={progress}
            speech={speech}
            speechSnapshot={speechSnapshot}
            muted={muted}
            onToggleMute={handleToggleMute}
            creatureColor={creatureColor}
            onChangeCreatureColor={handleChangeCreatureColor}
            delayNextReplyMs={delayNextReplyMs}
            onConsumeDelayAfterUse={() => setDelayNextReplyMs(0)}
            onBack={() => setView('chapters')}
            onStartFlagshipTeach={() => setView('teach')}
            onChapterLessonStarted={() =>
              persist((prev) => markChapterLessonStarted(prev, activeChapter.id))
            }
            onChapterLessonCompleted={(lastStepId) =>
              persist((prev) => markChapterLessonCompleted(prev, activeChapter.id, lastStepId))
            }
            onLaunchQuestions={(questions) => {
              setCustomQuizQuestions(questions);
              setQuizBackView('chapter');
              setView('quiz');
            }}
            onToggleBookmark={(id) => persist((prev) => toggleBookmark(prev, id))}
          />
        )}

        {view === 'teach' && (
          <TeachView
            speech={speech}
            speechSnapshot={speechSnapshot}
            muted={muted}
            onToggleMute={handleToggleMute}
            creatureColor={creatureColor}
            onChangeCreatureColor={handleChangeCreatureColor}
            delayNextReplyMs={delayNextReplyMs}
            onConsumeDelayAfterUse={() => setDelayNextReplyMs(0)}
            onLessonStarted={handleLessonStarted}
            onLessonCompleted={handleLessonCompleted}
            onGoToQuiz={() => {
              setCustomQuizQuestions(null);
              setQuizBackView('home');
              setView('quiz');
            }}
            onGoHome={() => setView('home')}
            onTelemetryChange={setTelemetry}
          />
        )}

        {view === 'quiz' && (
          <QuizView
            mode="practice"
            questions={customQuizQuestions ?? PRACTICE_QUESTIONS}
            isPreviewDayFour={false}
            onGoHome={() => setView(quizBackView)}
            onGoToTeach={() => {
              if (quizBackView === 'chapter' && activeChapter.id !== 'percentages') {
                setSelectedChapterTab('board');
                setView('chapter');
              } else {
                setView('teach');
              }
            }}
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

        {view === 'library' && (
          <LibraryView
            initialTab={libraryInitialTab}
            progress={progress}
            onToggleBookmark={(id) => persist((prev) => toggleBookmark(prev, id))}
            onRateFlashcard={handleRateFlashcard}
            onOpenChapter={handleOpenChapter}
          />
        )}

        {view === 'drills' && (
          <DrillsView
            progress={progress}
            onCompleteDrill={handleCompleteDrill}
            onScheduleMissedRetry={handleScheduleDrillMiss}
          />
        )}

        {view === 'progress' && (
          <ProgressView
            progress={progress}
            previewDayFour={previewDayFour}
            onOpenChapter={handleOpenChapter}
            onOpenRetry={handleOpenRetry}
            onOpenTrapLibrary={() => {
              setLibraryInitialTab('traps');
              setView('library');
            }}
            onImportProgress={handleImportProgress}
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
