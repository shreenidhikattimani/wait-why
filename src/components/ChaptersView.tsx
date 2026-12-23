import { CHAPTERS } from '../data/chapters/index.ts';
import type { ChapterId, StorageSchemaV1 } from '../types/tutor.ts';

interface ChaptersViewProps {
  progress: StorageSchemaV1;
  onOpenChapter: (chapterId: ChapterId, tab?: 'board' | 'guide' | 'examples' | 'practice' | 'revision') => void;
  onOpenLibrary: () => void;
}

export function ChaptersView({ progress, onOpenChapter, onOpenLibrary }: ChaptersViewProps) {
  const totalQuestions = CHAPTERS.reduce(
    (sum, c) => sum + c.practiceQuestions.length + c.retryQuestions.length,
    0,
  );

  const completedLessons = CHAPTERS.filter((c) => {
    if (c.id === 'percentages') return progress.lesson.completedCount > 0;
    return (progress.chapterLessons?.[c.id]?.completedCount ?? 0) > 0;
  }).length;

  return (
    <div className="page-view">
      <section className="page-header">
        <div>
          <span className="eyebrow">8 interactive chapters · {totalQuestions} verified questions</span>
          <h1 className="page-header__title">Quantitative Aptitude Curriculum</h1>
          <p className="page-header__desc">
            Every chapter pairs a calm tap-to-ask whiteboard with deep intuition guides, worked exam examples,
            verified practice questions, and Day-4 spaced retries.
          </p>
        </div>
        <div className="page-header__stat">
          <strong>{completedLessons} / {CHAPTERS.length}</strong>
          <span>Lessons done</span>
        </div>
      </section>

      <div className="chapter-grid" data-testid="chapter-grid">
        {CHAPTERS.map((chapter) => {
          const lessonDone =
            chapter.id === 'percentages'
              ? progress.lesson.completedCount > 0
              : (progress.chapterLessons?.[chapter.id]?.completedCount ?? 0) > 0;
          const questionIds = new Set(chapter.practiceQuestions.map((q) => q.id));
          const chAttempts = progress.attempts.filter(
            (a) => a.chapterId === chapter.id || questionIds.has(a.questionId),
          );
          const chCorrect = chAttempts.filter((a) => a.isCorrect).length;
          const accuracy = chAttempts.length > 0 ? Math.round((chCorrect / chAttempts.length) * 100) : null;
          const pendingRetries = progress.retries.filter(
            (r) =>
              r.completedAt === null &&
              (r.chapterId === chapter.id || r.skillId === chapter.skillId),
          ).length;

          return (
            <article key={chapter.id} className="chapter-card" data-testid={`chapter-card-${chapter.id}`}>
              <div className="chapter-card__top">
                <span className="chapter-card__num">Chapter {chapter.order}</span>
                <div className="chapter-card__badges">
                  {lessonDone && <span className="status-badge status-badge--ok">Lesson done</span>}
                  {pendingRetries > 0 && (
                    <span className="status-badge">{pendingRetries} retry queued</span>
                  )}
                </div>
              </div>

              <h2 className="chapter-card__title">{chapter.title}</h2>
              <p className="chapter-card__hook">{chapter.hookTitle}</p>
              <div className="chapter-card__eq">{chapter.summaryEq}</div>

              <div className="chapter-card__meta">
                <span>{chapter.durationLabel}</span>
                <span>·</span>
                <span>{chapter.practiceQuestions.length} practice + {chapter.retryQuestions.length} retries</span>
                <span>·</span>
                <span>{chapter.difficultyRange}</span>
              </div>

              <div className="mastery-bar" aria-label={`Accuracy ${accuracy ?? 0}%`}>
                <div
                  className="mastery-bar__fill"
                  style={{ width: `${accuracy ?? 0}%` }}
                />
              </div>
              <div className="chapter-card__statline">
                <span>{accuracy === null ? 'Not practiced yet' : `${accuracy}% accuracy (${chCorrect}/${chAttempts.length})`}</span>
                <span className="mono-chip">{chapter.accentFact}</span>
              </div>

              <div className="chapter-card__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => onOpenChapter(chapter.id, 'board')}
                >
                  Open lesson
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => onOpenChapter(chapter.id, 'practice')}
                >
                  Practice
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => onOpenChapter(chapter.id, 'guide')}
                >
                  Guide
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <section className="callout-strip">
        <div>
          <h3>Need formulas, fraction conversions, or trap checklists?</h3>
          <p>Jump straight into the offline Resource Library backing every chapter above.</p>
        </div>
        <button type="button" className="btn btn--secondary" onClick={onOpenLibrary}>
          Open Resource Library →
        </button>
      </section>
    </div>
  );
}
