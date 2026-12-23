import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ERROR_TAGS } from '../data/chapter.ts';
import { CHAPTERS, getQuestionAnywhere } from '../data/chapters/index.ts';
import { TRAP_GUIDE } from '../data/library.ts';
import {
  computeMistakeStats,
  computeStreakDays,
  exportProgressJson,
  formatDueDate,
  getDueRetries,
  importProgressJson,
} from '../lib/storage.ts';
import type { ChapterId, ScheduledRetry, StorageSchemaV1 } from '../types/tutor.ts';

interface ProgressViewProps {
  progress: StorageSchemaV1;
  previewDayFour: boolean;
  onOpenChapter: (chapterId: ChapterId, tab?: 'board' | 'guide' | 'examples' | 'practice' | 'revision') => void;
  onOpenRetry: (retry: ScheduledRetry) => void;
  onOpenTrapLibrary: () => void;
  onImportProgress: (next: StorageSchemaV1) => void;
}

export function ProgressView({
  progress,
  previewDayFour,
  onOpenChapter,
  onOpenRetry,
  onOpenTrapLibrary,
  onImportProgress,
}: ProgressViewProps) {
  const [logFilter, setLogFilter] = useState<'all' | 'missed' | 'correct'>('all');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const now = Date.now();
  const dueRetries = getDueRetries(progress.retries, now, previewDayFour);
  const streak = computeStreakDays(progress, now);
  const mistakeStats = useMemo(() => computeMistakeStats(progress.attempts), [progress.attempts]);
  const maxMistake = mistakeStats[0]?.count ?? 1;

  const totalAttempts = progress.attempts.length;
  const totalCorrect = progress.attempts.filter((a) => a.isCorrect).length;
  const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  const lessonsDone = CHAPTERS.filter((c) => {
    if (c.id === 'percentages') return progress.lesson.completedCount > 0;
    return (progress.chapterLessons?.[c.id]?.completedCount ?? 0) > 0;
  }).length;

  const filteredLog = [...progress.attempts]
    .reverse()
    .filter((a) => {
      if (logFilter === 'missed') return !a.isCorrect;
      if (logFilter === 'correct') return a.isCorrect;
      return true;
    })
    .slice(0, 40);

  const handleExport = () => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wait-why-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importProgressJson(String(reader.result ?? ''));
      if (result.ok) {
        onImportProgress(result.state);
        setImportMsg('Backup imported successfully.');
      } else {
        setImportMsg(result.error);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  return (
    <div className="page-view">
      <section className="page-header">
        <div>
          <span className="eyebrow">Local browser analytics · Zero accounts</span>
          <h1 className="page-header__title">Progress &amp; Mistake Log</h1>
          <p className="page-header__desc">
            Track mastery across all 8 chapters, spot recurring conceptual traps, and clear your Day-4 spaced reviews.
          </p>
        </div>
        <div className="hero__actions">
          <button type="button" className="btn btn--secondary btn--sm" onClick={handleExport}>
            Export JSON
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => fileRef.current?.click()}
          >
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
        </div>
      </section>

      {importMsg && (
        <div className="preview-banner" role="status">
          {importMsg}
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Lessons done</span>
          <strong>{lessonsDone} / {CHAPTERS.length}</strong>
        </div>
        <div className="kpi-card">
          <span>Questions solved</span>
          <strong>{totalAttempts}</strong>
        </div>
        <div className="kpi-card">
          <span>Unaided accuracy</span>
          <strong>{totalAttempts > 0 ? `${accuracy}%` : '—'}</strong>
        </div>
        <div className="kpi-card">
          <span>Study streak</span>
          <strong>{streak} {streak === 1 ? 'day' : 'days'}</strong>
        </div>
        <div className="kpi-card">
          <span>Due reviews</span>
          <strong>{dueRetries.length}</strong>
        </div>
        <div className="kpi-card">
          <span>Mock drills</span>
          <strong>{(progress.drills ?? []).length}</strong>
        </div>
      </div>

      {dueRetries.length > 0 && (
        <section className="panel" style={{ marginTop: 20 }}>
          <div className="panel__head">
            <h2>Ready for Review</h2>
            <span className="panel__meta">{dueRetries.length} due</span>
          </div>
          <ul className="retry-list">
            {dueRetries.map((r) => {
              const q = getQuestionAnywhere(r.retryQuestionId);
              return (
                <li key={r.id} className="retry-item">
                  <div>
                    <div className="retry-item__title">
                      {q?.contextLabel ?? 'Fresh retry'} · {ERROR_TAGS[r.reasonTag].shortLabel}
                    </div>
                    <div className="retry-item__sub">{formatDueDate(r.dueAt, now)}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => onOpenRetry(r)}
                  >
                    Try now
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="split-panels">
        <section className="panel">
          <div className="panel__head">
            <h2>Mastery by Chapter</h2>
            <span className="panel__meta">8 chapters</span>
          </div>
          <div className="mastery-list">
            {CHAPTERS.map((ch) => {
              const qIds = new Set(ch.practiceQuestions.map((q) => q.id));
              const att = progress.attempts.filter(
                (a) => a.chapterId === ch.id || qIds.has(a.questionId),
              );
              const ok = att.filter((a) => a.isCorrect).length;
              const pct = att.length > 0 ? Math.round((ok / att.length) * 100) : 0;
              return (
                <div key={ch.id} className="mastery-row">
                  <div className="mastery-row__head">
                    <button
                      type="button"
                      className="btn-link"
                      style={{ padding: 0, minHeight: 28 }}
                      onClick={() => onOpenChapter(ch.id, 'practice')}
                    >
                      {ch.shortTitle}
                    </button>
                    <span className="muted-note">
                      {att.length > 0 ? `${pct}% (${ok}/${att.length})` : 'Not started'}
                    </span>
                  </div>
                  <div className="mastery-bar">
                    <div className="mastery-bar__fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <div className="panel__head">
            <h2>Mistake-Pattern Breakdown</h2>
            <button type="button" className="btn-link" style={{ padding: 0, minHeight: 28 }} onClick={onOpenTrapLibrary}>
              Trap Guide →
            </button>
          </div>
          {mistakeStats.length === 0 ? (
            <p className="panel__empty">
              No misses tagged yet. When you miss a practice question and confirm a tag, your pattern chart builds here.
            </p>
          ) : (
            <div className="mistake-list">
              {mistakeStats.map((m) => {
                const meta = ERROR_TAGS[m.tag];
                const width = Math.max(8, Math.round((m.count / maxMistake) * 100));
                return (
                  <div key={m.tag} className="mistake-row">
                    <div className="mistake-row__head">
                      <strong>{meta.shortLabel}</strong>
                      <span>{m.count}</span>
                    </div>
                    <div className="mastery-bar">
                      <div className="mastery-bar__fill mastery-bar__fill--ink" style={{ width: `${width}%` }} />
                    </div>
                    <p className="muted-note" style={{ fontSize: '0.82rem', margin: '4px 0 0' }}>
                      {meta.description}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="panel" style={{ marginTop: 20 }} aria-label="Personal Mistake Notebook">
        <div className="panel__head">
          <h2>Mistake Notebook</h2>
          <span className="panel__meta">
            {progress.attempts.filter((a) => !a.isCorrect).length} logged misses
          </span>
        </div>
        {progress.attempts.filter((a) => !a.isCorrect).length === 0 ? (
          <p className="panel__empty">
            Clean sheet so far! Any missed question will appear here with your note, the trap counter-example, and a direct link back to its board.
          </p>
        ) : (
          <div className="stack-gap">
            {progress.attempts
              .filter((a) => !a.isCorrect)
              .slice()
              .reverse()
              .slice(0, 12)
              .map((a) => {
                const q = getQuestionAnywhere(a.questionId);
                const meta = a.confirmedTag ? ERROR_TAGS[a.confirmedTag] : null;
                const trap = meta?.trapRefId ? TRAP_GUIDE.find((t) => t.id === meta.trapRefId) : null;
                const chId: ChapterId = a.chapterId ?? q?.chapterId ?? 'percentages';
                return (
                  <article key={`nb_${a.id}`} className="review-item is-miss">
                    <div className="review-item__head">
                      <strong>{q?.contextLabel ?? a.questionId}</strong>
                      {meta && <span className="status-badge">{meta.shortLabel}</span>}
                    </div>
                    {a.reasoningNote && (
                      <p className="muted-note">Your note: “{a.reasoningNote}”</p>
                    )}
                    {trap && (
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>
                        <strong>Fix:</strong> {trap.instantFix}
                      </p>
                    )}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() => onOpenChapter(chId, 'board')}
                      >
                        Revisit board
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onOpenChapter(chId, 'practice')}
                      >
                        Practice chapter
                      </button>
                    </div>
                  </article>
                );
              })}
          </div>
        )}
      </section>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel__head">
          <h2>Attempt Log</h2>
          <div className="filter-pills">
            {(['all', 'missed', 'correct'] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={`pill-toggle ${logFilter === f ? 'is-on' : ''}`}
                onClick={() => setLogFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {filteredLog.length === 0 ? (
          <p className="panel__empty">No attempts logged under this filter yet.</p>
        ) : (
          <ul className="retry-list">
            {filteredLog.map((a) => {
              const q = getQuestionAnywhere(a.questionId);
              return (
                <li key={a.id} className="retry-item">
                  <div>
                    <div className="retry-item__title">
                      {q?.contextLabel ?? a.questionId} · {a.mode.replace('_', ' ')}
                    </div>
                    <div className="retry-item__sub">
                      {new Date(a.answeredAt).toLocaleString()}
                      {a.confirmedTag ? ` · Tag: ${ERROR_TAGS[a.confirmedTag].shortLabel}` : ''}
                      {a.reasoningNote ? ` · “${a.reasoningNote}”` : ''}
                    </div>
                  </div>
                  <span className={`status-badge ${a.isCorrect ? 'status-badge--ok' : ''}`}>
                    {a.isCorrect ? 'Correct' : 'Missed'}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
