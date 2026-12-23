import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_BANK_PRACTICE_QUESTIONS,
  CHAPTERS,
  getChapterById,
} from '../data/chapters/index.ts';
import type {
  ChapterId,
  Difficulty,
  DrillRecord,
  QuizQuestion,
  StorageSchemaV1,
} from '../types/tutor.ts';

interface DrillsViewProps {
  progress: StorageSchemaV1;
  onCompleteDrill: (record: DrillRecord) => void;
  onScheduleMissedRetry: (question: QuizQuestion) => void;
}

type DrillStage = 'lobby' | 'running' | 'results';

function shuffleQuestions(list: QuizQuestion[]): QuizQuestion[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatTimer(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DrillsView({
  progress,
  onCompleteDrill,
  onScheduleMissedRetry,
}: DrillsViewProps) {
  const [stage, setStage] = useState<DrillStage>('lobby');

  // Builder configuration
  const [selectedChapters, setSelectedChapters] = useState<ChapterId[]>(() =>
    CHAPTERS.map((c) => c.id),
  );
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [count, setCount] = useState(10);
  const [timeLimitSec, setTimeLimitSec] = useState(600);

  // Active drill state
  const [drillTitle, setDrillTitle] = useState('');
  const [drillQuestions, setDrillQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Set<string>>(() => new Set());
  const [currentIdx, setCurrentIdx] = useState(0);
  const [activeLimitSec, setActiveLimitSec] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [hideTimer, setHideTimer] = useState(false);
  const [scheduledIds, setScheduledIds] = useState<Set<string>>(() => new Set());
  const [lastRecord, setLastRecord] = useState<DrillRecord | null>(null);
  const finishRef = useRef<() => void>(() => {});

  const poolCount = useMemo(
    () =>
      ALL_BANK_PRACTICE_QUESTIONS.filter(
        (q) =>
          q.chapterId &&
          selectedChapters.includes(q.chapterId) &&
          (difficulty === 'all' || (q.difficulty ?? 'exam') === difficulty),
      ).length,
    [selectedChapters, difficulty],
  );

  const startDrill = (params: {
    title: string;
    chapterIds: ChapterId[];
    diff: Difficulty | 'all';
    qCount: number;
    limitSec: number;
  }) => {
    const pool = ALL_BANK_PRACTICE_QUESTIONS.filter(
      (q) =>
        q.chapterId &&
        params.chapterIds.includes(q.chapterId) &&
        (params.diff === 'all' || (q.difficulty ?? 'exam') === params.diff),
    );
    if (pool.length === 0) return;
    const picked = shuffleQuestions(pool).slice(0, Math.min(params.qCount, pool.length));
    setDrillTitle(params.title);
    setDrillQuestions(picked);
    setAnswers({});
    setFlagged(new Set());
    setScheduledIds(new Set());
    setCurrentIdx(0);
    setActiveLimitSec(params.limitSec);
    setElapsedSec(0);
    setHideTimer(false);
    setLastRecord(null);
    setStage('running');
  };

  const finishDrill = () => {
    const perChapter: Record<string, { correct: number; total: number }> = {};
    let correct = 0;
    for (const q of drillQuestions) {
      const ch = q.chapterId ?? 'percentages';
      if (!perChapter[ch]) perChapter[ch] = { correct: 0, total: 0 };
      perChapter[ch].total += 1;
      const chosenId = answers[q.id];
      const ok = q.options.some((o) => o.id === chosenId && o.isCorrect);
      if (ok) {
        correct += 1;
        perChapter[ch].correct += 1;
      }
    }
    const record: DrillRecord = {
      id: `drill_${Date.now()}`,
      title: drillTitle,
      chapterIds: Array.from(new Set(drillQuestions.map((q) => q.chapterId ?? 'percentages'))),
      questionIds: drillQuestions.map((q) => q.id),
      correctCount: correct,
      totalCount: drillQuestions.length,
      timeLimitSec: activeLimitSec,
      elapsedSec,
      completedAt: Date.now(),
      perChapter,
    };
    setLastRecord(record);
    onCompleteDrill(record);
    setStage('results');
  };

  finishRef.current = finishDrill;

  useEffect(() => {
    if (stage !== 'running') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (activeLimitSec > 0 && next >= activeLimitSec) {
          window.clearInterval(id);
          window.setTimeout(() => finishRef.current(), 0);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, activeLimitSec]);

  const toggleChapter = (id: ChapterId) => {
    setSelectedChapters((prev) => {
      if (prev.includes(id)) {
        return prev.length === 1 ? prev : prev.filter((c) => c !== id);
      }
      return [...prev, id];
    });
  };

  if (stage === 'running') {
    const q = drillQuestions[currentIdx];
    const remaining = activeLimitSec > 0 ? activeLimitSec - elapsedSec : null;
    const answeredCount = Object.keys(answers).length;
    const isFlagged = flagged.has(q.id);

    return (
      <div className="drill-runner">
        <div className="subbar">
          <button
            type="button"
            className="btn-link"
            onClick={() => setStage('lobby')}
          >
            ← Exit drill
          </button>
          <div className="subbar__actions">
            {!hideTimer && (
              <span
                className={`status-badge ${remaining !== null && remaining <= 60 ? 'status-badge--warn' : ''}`}
                data-testid="drill-timer"
              >
                {remaining !== null ? `${formatTimer(remaining)} left` : formatTimer(elapsedSec)}
              </span>
            )}
            <button
              type="button"
              className="pill-toggle"
              onClick={() => setHideTimer((v) => !v)}
            >
              {hideTimer ? 'Show timer' : 'Hide timer'}
            </button>
          </div>
        </div>

        <div className="drill-palette" aria-label="Question navigator">
          {drillQuestions.map((dq, idx) => {
            const isAns = Boolean(answers[dq.id]);
            const isFlg = flagged.has(dq.id);
            return (
              <button
                key={dq.id}
                type="button"
                className={[
                  'palette-dot',
                  idx === currentIdx ? 'is-current' : '',
                  isAns ? 'is-answered' : '',
                  isFlg ? 'is-flagged' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setCurrentIdx(idx)}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        <article className="question-card">
          <div className="question-card__meta">
            <span className="eyebrow">
              Q{currentIdx + 1} of {drillQuestions.length} ·{' '}
              {q.chapterId ? getChapterById(q.chapterId).shortTitle : 'Quant'}
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {q.difficulty && <span className={`diff-badge diff-badge--${q.difficulty}`}>{q.difficulty}</span>}
              {q.examTag && <span className="status-badge">{q.examTag}</span>}
            </div>
          </div>

          <h1 className="question-card__prompt">{q.prompt}</h1>

          <div className="option-list" role="radiogroup" aria-label="Choose one answer">
            {q.options.map((opt) => {
              const selected = answers[q.id] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`option-btn ${selected ? 'is-selected' : ''}`}
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                >
                  <span className="option-btn__dot" aria-hidden="true" />
                  <span className="option-btn__label">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="drill-actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() =>
                setFlagged((prev) => {
                  const next = new Set(prev);
                  if (next.has(q.id)) next.delete(q.id);
                  else next.add(q.id);
                  return next;
                })
              }
            >
              {isFlagged ? '★ Flagged' : '☆ Flag for review'}
            </button>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn--secondary"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                ← Prev
              </button>
              {currentIdx + 1 < drillQuestions.length ? (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => setCurrentIdx((i) => i + 1)}
                >
                  Next →
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={finishDrill}
                  data-testid="submit-drill"
                >
                  Submit drill ({answeredCount}/{drillQuestions.length})
                </button>
              )}
            </div>
          </div>
        </article>
      </div>
    );
  }

  if (stage === 'results' && lastRecord) {
    const pct = lastRecord.totalCount > 0
      ? Math.round((lastRecord.correctCount / lastRecord.totalCount) * 100)
      : 0;
    const avgSec = lastRecord.totalCount > 0
      ? Math.round(lastRecord.elapsedSec / lastRecord.totalCount)
      : 0;

    return (
      <div className="page-view">
        <section className="complete-card" data-testid="drill-results">
          <span className="eyebrow">{lastRecord.title} · Complete</span>
          <h1>
            {lastRecord.correctCount} / {lastRecord.totalCount} ({pct}%)
          </h1>
          <p>
            Time taken: <strong>{formatTimer(lastRecord.elapsedSec)}</strong> (~{avgSec}s per question).
            Saved to your Progress dashboard.
          </p>

          <div className="kpi-grid">
            {Object.entries(lastRecord.perChapter).map(([chId, stat]) => {
              const ch = getChapterById(chId as ChapterId);
              const chPct = Math.round((stat.correct / stat.total) * 100);
              return (
                <div key={chId} className="kpi-card">
                  <span>{ch.shortTitle}</span>
                  <strong>{stat.correct}/{stat.total} ({chPct}%)</strong>
                </div>
              );
            })}
          </div>

          <div className="complete-card__actions">
            <button type="button" className="btn btn--primary" onClick={() => setStage('lobby')}>
              New drill
            </button>
          </div>
        </section>

        <section className="panel" style={{ marginTop: 20 }}>
          <h2>Answer &amp; Explanation Review</h2>
          <div className="stack-gap">
            {drillQuestions.map((q, idx) => {
              const chosenId = answers[q.id];
              const chosen = q.options.find((o) => o.id === chosenId);
              const correct = q.options.find((o) => o.isCorrect);
              const ok = Boolean(chosen?.isCorrect);
              const retryAdded = scheduledIds.has(q.id);
              return (
                <article key={q.id} className={`review-item ${ok ? 'is-ok' : 'is-miss'}`}>
                  <div className="review-item__head">
                    <strong>Q{idx + 1}: {q.contextLabel}</strong>
                    <span className={`status-badge ${ok ? 'status-badge--ok' : ''}`}>
                      {ok ? 'Correct' : chosen ? `Picked ${chosen.label}` : 'Unanswered'}
                    </span>
                  </div>
                  <p>{q.prompt}</p>
                  {!ok && chosen && (
                    <p className="muted-note"><strong>Why {chosen.label} traps you:</strong> {chosen.explanation}</p>
                  )}
                  <p><strong>Answer:</strong> {correct?.label}</p>
                  <ul className="compact-list">
                    {q.stepByStepCheck.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                  {!ok && q.fallbackRetryId && (
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      disabled={retryAdded}
                      onClick={() => {
                        onScheduleMissedRetry(q);
                        setScheduledIds((prev) => new Set(prev).add(q.id));
                      }}
                    >
                      {retryAdded ? 'Scheduled for Day 4 ✓' : 'Schedule fresh Day-4 retry'}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page-view">
      <section className="page-header">
        <div>
          <span className="eyebrow">Exam simulation · {ALL_BANK_PRACTICE_QUESTIONS.length} practice questions</span>
          <h1 className="page-header__title">Timed Mock Drills</h1>
          <p className="page-header__desc">
            Practice under real SSC / Banking / CSAT / CAT pacing. Answers stay strictly hidden until
            submission, with a hide-timer toggle if you prefer calm speed checks.
          </p>
        </div>
        <div className="page-header__stat">
          <strong>{(progress.drills ?? []).length}</strong>
          <span>Drills logged</span>
        </div>
      </section>

      <div className="preset-grid">
        <article className="chapter-card">
          <span className="eyebrow">5 questions · 5 min</span>
          <h3>Quick Warm-up</h3>
          <p>Mixed Foundation questions across all 8 chapters to sharpen base discipline.</p>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() =>
              startDrill({
                title: 'Quick Warm-up',
                chapterIds: CHAPTERS.map((c) => c.id),
                diff: 'foundation',
                qCount: 5,
                limitSec: 300,
              })
            }
          >
            Start warm-up →
          </button>
        </article>

        <article className="chapter-card">
          <span className="eyebrow">12 questions · 15 min</span>
          <h3>Exam Section Mock</h3>
          <p>Balanced SSC CGL / IBPS PO / CSAT mix across percentages, profit, ratio, SI/CI, and work.</p>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() =>
              startDrill({
                title: 'Exam Section Mock',
                chapterIds: CHAPTERS.map((c) => c.id),
                diff: 'all',
                qCount: 12,
                limitSec: 900,
              })
            }
          >
            Start mock →
          </button>
        </article>

        <article className="chapter-card">
          <span className="eyebrow">8 questions · 14 min</span>
          <h3>CAT / CSAT Challenge</h3>
          <p>All hard challenge-tier traps across every chapter in one high-focus sprint.</p>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() =>
              startDrill({
                title: 'CAT / CSAT Challenge',
                chapterIds: CHAPTERS.map((c) => c.id),
                diff: 'challenge',
                qCount: 8,
                limitSec: 840,
              })
            }
          >
            Start challenge →
          </button>
        </article>
      </div>

      <section className="panel" style={{ marginTop: 20 }}>
        <h2>Custom Drill Builder</h2>
        <div className="builder-block">
          <span className="builder-label">1. Choose chapters</span>
          <div className="filter-pills">
            {CHAPTERS.map((c) => {
              const active = selectedChapters.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`pill-toggle ${active ? 'is-on' : ''}`}
                  onClick={() => toggleChapter(c.id)}
                >
                  {c.shortTitle}
                </button>
              );
            })}
          </div>
        </div>

        <div className="builder-row">
          <label className="builder-field">
            <span className="builder-label">2. Difficulty</span>
            <select
              className="select-input"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty | 'all')}
            >
              <option value="all">All tiers</option>
              <option value="foundation">Foundation</option>
              <option value="exam">Exam</option>
              <option value="challenge">Challenge</option>
            </select>
          </label>

          <label className="builder-field">
            <span className="builder-label">3. Questions</span>
            <select
              className="select-input"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={15}>15</option>
              <option value={20}>20</option>
            </select>
          </label>

          <label className="builder-field">
            <span className="builder-label">4. Timer</span>
            <select
              className="select-input"
              value={timeLimitSec}
              onChange={(e) => setTimeLimitSec(Number(e.target.value))}
            >
              <option value={0}>Untimed (calm)</option>
              <option value={300}>5 minutes</option>
              <option value={600}>10 minutes</option>
              <option value={900}>15 minutes</option>
              <option value={1200}>20 minutes</option>
            </select>
          </label>
        </div>

        <div className="hero__actions" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="btn btn--primary"
            disabled={poolCount === 0}
            onClick={() =>
              startDrill({
                title: `Custom Drill (${Math.min(count, poolCount)} Qs)`,
                chapterIds: selectedChapters,
                diff: difficulty,
                qCount: count,
                limitSec: timeLimitSec,
              })
            }
          >
            Launch custom drill ({Math.min(count, poolCount)} available) →
          </button>
        </div>
      </section>

      {(progress.drills ?? []).length > 0 && (
        <section className="panel" style={{ marginTop: 20 }}>
          <h2>Recent Drill History</h2>
          <ul className="retry-list">
            {(progress.drills ?? []).slice(0, 8).map((d) => (
              <li key={d.id} className="retry-item">
                <div>
                  <div className="retry-item__title">{d.title}</div>
                  <div className="retry-item__sub">
                    {new Date(d.completedAt).toLocaleDateString()} · {formatTimer(d.elapsedSec)}
                  </div>
                </div>
                <span className="status-badge status-badge--ok">
                  {d.correctCount}/{d.totalCount} ({Math.round((d.correctCount / d.totalCount) * 100)}%)
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
