import { ERROR_TAGS, getQuestionById } from '../data/chapter.ts';
import { formatDueDate, getDueRetries, getPendingRetries } from '../lib/storage.ts';
import type { ScheduledRetry, StorageSchemaV1 } from '../types/tutor.ts';

interface HomeViewProps {
  progress: StorageSchemaV1;
  storageAvailable: boolean;
  previewDayFour: boolean;
  onStartTeach: () => void;
  onStartQuiz: () => void;
  onOpenRetry: (retry: ScheduledRetry) => void;
}

/**
 * Wait, Why? Home screen:
 * - First visit: "Successive percentages · 15 min" with "Teach me" and "Quiz me".
 * - Returning with a due retry (or Day-4 preview): the first action becomes
 *   "Try your review question" so one tap gets you studying.
 */
export function HomeView({
  progress,
  storageAvailable,
  previewDayFour,
  onStartTeach,
  onStartQuiz,
  onOpenRetry,
}: HomeViewProps) {
  const now = Date.now();
  const dueRetries = getDueRetries(progress.retries, now, previewDayFour);
  const pendingRetries = getPendingRetries(progress.retries);
  const completedRetries = progress.retries.filter((r) => r.completedAt !== null);

  const practiceAttempts = progress.attempts.filter((a) => a.mode === 'practice');
  const practiceCorrect = practiceAttempts.filter((a) => a.isCorrect).length;
  const hasDue = dueRetries.length > 0;

  return (
    <div className="home-view">
      <header className="home-head">
        <span className="brand-mark">Wait, Why?</span>
        <span
          className={`storage-badge ${storageAvailable ? '' : 'is-warn'}`}
          data-testid="storage-label"
        >
          {storageAvailable ? 'Saved in this browser only' : 'In-memory only'}
        </span>
      </header>

      {previewDayFour && (
        <div className="preview-banner" role="status" data-testid="home-preview-banner">
          <strong>Day-4 preview active (+3 days)</strong> — real due dates in this browser
          remain untouched.
        </div>
      )}

      {/* When a retry is due, the FIRST action becomes "Try your review question" */}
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
          <span className="eyebrow">Successive percentages · 15 min</span>
          <h1 className="hero__title">Why +20% then −20% does not return to ₹100.</h1>
          <p className="hero__desc">
            A calm warm-white board with captions, tap-to-ask doubts, and a fresh retry
            three days later. Works silently with zero paid APIs.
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
          </div>
        </section>
      )}

      {/* Keep Teach me & Quiz me easily reachable below when a review is due */}
      {hasDue && (
        <section className="entry-grid" aria-label="Chapter activities">
          <button
            type="button"
            className="entry-card"
            onClick={onStartTeach}
            data-testid="cta-teach"
          >
            <h2 className="entry-card__title">Teach me</h2>
            <p className="entry-card__desc">
              Replay ₹100 → ₹120 → ₹96 on the board with tap-to-ask doubts.
            </p>
            <span className="entry-card__action">Open board →</span>
          </button>

          <button
            type="button"
            className="entry-card"
            onClick={onStartQuiz}
            data-testid="cta-quiz"
          >
            <h2 className="entry-card__title">Quiz me</h2>
            <p className="entry-card__desc">
              Two original practice questions with hidden answers.
            </p>
            <span className="entry-card__action">Start practice →</span>
          </button>
        </section>
      )}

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
            Nothing scheduled yet. Confirm a mistake tag in <strong>Quiz me</strong> and
            Wait, Why? will bring you a fresh question three days later.
          </p>
        ) : (
          <ul className="retry-list" data-testid="retry-queue">
            {pendingRetries.map((retry) => {
              const isDueNow = dueRetries.some((d) => d.id === retry.id);
              const qMeta = getQuestionById(retry.retryQuestionId);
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
              const qMeta = getQuestionById(retry.retryQuestionId);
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
