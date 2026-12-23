import { ERROR_TAGS } from '../data/chapter.ts';
import { CHAPTERS, getQuestionAnywhere } from '../data/chapters/index.ts';
import { FRACTION_TABLE, LIBRARY_FORMULAS, TRAP_GUIDE, WORKED_EXAMPLES } from '../data/library.ts';
import { formatDueDate, getDueRetries, getPendingRetries } from '../lib/storage.ts';
import type { ChapterId, SavedStudyNote, ScheduledRetry, StorageSchemaV1 } from '../types/tutor.ts';
import { PasteProblemCard } from './PasteProblemCard.tsx';

interface HomeViewProps {
  progress: StorageSchemaV1;
  storageAvailable: boolean;
  previewDayFour: boolean;
  onStartTeach: () => void;
  onStartQuiz: () => void;
  onOpenRetry: (retry: ScheduledRetry) => void;
  onOpenChapters: () => void;
  onOpenChapter: (chapterId: ChapterId, tab?: 'board' | 'guide' | 'examples' | 'practice' | 'revision') => void;
  onOpenLibrary: () => void;
  onOpenDrills: () => void;
  onOpenProgress: () => void;
  onSaveNote: (note: SavedStudyNote) => void;
  onDeleteNote: (noteId: string) => void;
}

export function HomeView({
  progress,
  storageAvailable,
  previewDayFour,
  onStartTeach,
  onStartQuiz,
  onOpenRetry,
  onOpenChapters,
  onOpenChapter,
  onOpenLibrary,
  onOpenDrills,
  onOpenProgress,
  onSaveNote,
  onDeleteNote,
}: HomeViewProps) {
  const now = Date.now();
  const dueRetries = getDueRetries(progress.retries, now, previewDayFour);
  const pendingRetries = getPendingRetries(progress.retries);
  const completedRetries = progress.retries.filter((r) => r.completedAt !== null);

  const practiceAttempts = progress.attempts.filter((a) => a.mode === 'practice');
  const practiceCorrect = practiceAttempts.filter((a) => a.isCorrect).length;
  const hasDue = dueRetries.length > 0;
  const totalQuestions = CHAPTERS.reduce(
    (sum, c) => sum + c.practiceQuestions.length + c.retryQuestions.length,
    0,
  );

  return (
    <div className="home-view">
      <div className="home-meta-row">
        <span
          className={`storage-badge ${storageAvailable ? '' : 'is-warn'}`}
          data-testid="storage-label"
        >
          {storageAvailable ? 'Saved in this browser only' : 'In-memory only'}
        </span>
        <span className="home-meta-row__stats">
          {CHAPTERS.length} chapters · {totalQuestions} verified questions · Offline
        </span>
      </div>

      {previewDayFour && (
        <div className="preview-banner" role="status" data-testid="home-preview-banner">
          <strong>Day-4 preview active (+3 days)</strong> — real due dates in this browser
          remain untouched.
        </div>
      )}

      {hasDue ? (
        <section className="due-primary" aria-label="Due review" data-testid="due-review-banner">
          <span className="eyebrow">
            {previewDayFour ? 'Day-4 preview' : 'Welcome back · Review due'}
          </span>
          <h1 className="hero__title">
            {dueRetries.length === 1
              ? 'One fresh review question is ready.'
              : `${dueRetries.length} fresh review questions are ready.`}
          </h1>
          <p className="hero__desc">
            Try it unaided first. The answer stays hidden until you submit.
          </p>
          <div className="due-primary__actions">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={() => onOpenRetry(dueRetries[0])}
              data-testid="start-due-review"
            >
              Try your review question
            </button>
          </div>
        </section>
      ) : (
        <section className="hero">
          <span className="eyebrow">Successive percentages · 15 min · Flagship chapter</span>
          <h1 className="hero__title">Why +20% then −20% does not return to ₹100.</h1>
          <p className="hero__desc">
            Complete quantitative aptitude tutor for SSC, Banking, CSAT, and CAT — built on
            calm warm-white boards, tap-to-ask doubts, Day-4 spaced retries, and a deep
            offline teaching library. Zero paid APIs.
          </p>
          <div className="hero__actions">
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={onStartTeach}
              data-testid="cta-teach"
            >
              Teach me
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--lg"
              onClick={onStartQuiz}
              data-testid="cta-quiz"
            >
              Quiz me
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--lg"
              onClick={onOpenChapters}
            >
              Browse all 8 chapters →
            </button>
          </div>
        </section>
      )}

      {/* Quick hub cards for the full tutor */}
      <section className="hub-grid" aria-label="Wait, Why? sections">
        <button type="button" className="entry-card" onClick={onOpenChapters}>
          <span className="eyebrow">8 interactive chapters</span>
          <h2 className="entry-card__title">Full Quant Curriculum</h2>
          <p className="entry-card__desc">
            Percentages, Profit &amp; Loss, Ratio, SI/CI, Mixtures, Averages, TSD, and Time &amp; Work.
          </p>
          <span className="entry-card__action">Explore chapters →</span>
        </button>

        <button type="button" className="entry-card" onClick={onOpenLibrary}>
          <span className="eyebrow">Reference encyclopedia</span>
          <h2 className="entry-card__title">Resource Library</h2>
          <p className="entry-card__desc">
            {FRACTION_TABLE.length} fractions, {LIBRARY_FORMULAS.length} formulas, {TRAP_GUIDE.length} traps, and {WORKED_EXAMPLES.length} worked examples.
          </p>
          <span className="entry-card__action">Open library →</span>
        </button>

        <button type="button" className="entry-card" onClick={onOpenDrills}>
          <span className="eyebrow">Exam pacing</span>
          <h2 className="entry-card__title">Timed Mock Drills</h2>
          <p className="entry-card__desc">
            Quick warm-ups, custom topic sprints, and SSC / Banking / CSAT / CAT mock sets.
          </p>
          <span className="entry-card__action">Start a drill →</span>
        </button>

        <button type="button" className="entry-card" onClick={onOpenProgress}>
          <span className="eyebrow">Analytics &amp; backup</span>
          <h2 className="entry-card__title">Progress &amp; Mistakes</h2>
          <p className="entry-card__desc">
            Chapter mastery bars, mistake-pattern log, drill history, and JSON export/import.
          </p>
          <span className="entry-card__action">View dashboard →</span>
        </button>
      </section>

      {/* Compact chapter jump strip */}
      <section className="panel" aria-label="Jump to any chapter">
        <div className="panel__head">
          <h2>Jump into any chapter board</h2>
          <button type="button" className="btn-link" style={{ padding: 0, minHeight: 28 }} onClick={onOpenChapters}>
            All details →
          </button>
        </div>
        <div className="chapter-pills">
          {CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              className="btn btn--chip"
              onClick={() => onOpenChapter(ch.id, 'board')}
            >
              {ch.order}. {ch.shortTitle}
            </button>
          ))}
        </div>
      </section>

      {/* Paste a problem / study note (offline topic matcher) */}
      <PasteProblemCard
        savedNotes={progress.savedNotes ?? []}
        onSaveNote={onSaveNote}
        onDeleteNote={onDeleteNote}
        onOpenChapter={onOpenChapter}
      />

      {/* Scheduled reviews & compact browser progress */}
      <section className="panel" aria-label="Saved progress and scheduled reviews">
        <div className="panel__head">
          <h2>Your review queue</h2>
          <span className="panel__meta">
            Lessons: {progress.lesson.completedCount} · Practice: {practiceCorrect}/
            {practiceAttempts.length}
          </span>
        </div>

        {pendingRetries.length === 0 && completedRetries.length === 0 ? (
          <p className="panel__empty">
            Nothing scheduled yet. Confirm a mistake tag in <strong>Quiz me</strong> or any
            chapter practice set and Wait, Why? will bring you a fresh question three days later.
          </p>
        ) : (
          <ul className="retry-list" data-testid="retry-queue">
            {pendingRetries.map((retry) => {
              const isDueNow = dueRetries.some((d) => d.id === retry.id);
              const qMeta = getQuestionAnywhere(retry.retryQuestionId);
              return (
                <li
                  key={retry.id}
                  className="retry-item"
                  data-testid={`retry-item-${retry.retryQuestionId}`}
                >
                  <div className="retry-item__info">
                    <div className="retry-item__title">
                      {qMeta?.contextLabel ?? 'Fresh variant'} · {ERROR_TAGS[retry.reasonTag].shortLabel}
                    </div>
                    <div className="retry-item__sub">
                      {formatDueDate(retry.dueAt, now)}
                      {previewDayFour && isDueNow ? ' · Previewing as due' : ''}
                    </div>
                  </div>
                  <div className="retry-item__right">
                    {isDueNow ? (
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() => onOpenRetry(retry)}
                      >
                        {previewDayFour ? 'Preview' : 'Try now'}
                      </button>
                    ) : (
                      <span className="status-badge">Scheduled</span>
                    )}
                  </div>
                </li>
              );
            })}

            {completedRetries.map((retry) => {
              const qMeta = getQuestionAnywhere(retry.retryQuestionId);
              return (
                <li key={retry.id} className="retry-item is-done">
                  <div className="retry-item__info">
                    <div className="retry-item__title">
                      {qMeta?.contextLabel ?? 'Fresh variant'}
                    </div>
                    <div className="retry-item__sub">Completed</div>
                  </div>
                  <span className="status-badge status-badge--ok">Done</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
