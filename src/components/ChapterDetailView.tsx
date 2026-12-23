import { useEffect, useState } from 'react';
import { TRAP_GUIDE, WORKED_EXAMPLES } from '../data/library.ts';
import type { SpeechEngine, SpeechSnapshot } from '../lib/speech.ts';
import type {
  ChapterDefinition,
  CreatureColor,
  Difficulty,
  QuizQuestion,
  StorageSchemaV1,
} from '../types/tutor.ts';
import { ChapterTeachView } from './ChapterTeachView.tsx';

export type ChapterTab = 'board' | 'guide' | 'examples' | 'practice' | 'revision';

interface ChapterDetailViewProps {
  chapter: ChapterDefinition;
  initialTab: ChapterTab;
  progress: StorageSchemaV1;
  speech: SpeechEngine;
  speechSnapshot: SpeechSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  creatureColor: CreatureColor;
  onChangeCreatureColor: (color: CreatureColor) => void;
  delayNextReplyMs: number;
  onConsumeDelayAfterUse: () => void;
  onBack: () => void;
  onStartFlagshipTeach: () => void;
  onChapterLessonStarted: () => void;
  onChapterLessonCompleted: (lastStepId: string) => void;
  onLaunchQuestions: (questions: QuizQuestion[], label: string) => void;
  onToggleBookmark: (id: string) => void;
}

export function ChapterDetailView({
  chapter,
  initialTab,
  progress,
  speech,
  speechSnapshot,
  muted,
  onToggleMute,
  creatureColor,
  onChangeCreatureColor,
  delayNextReplyMs,
  onConsumeDelayAfterUse,
  onBack,
  onStartFlagshipTeach,
  onChapterLessonStarted,
  onChapterLessonCompleted,
  onLaunchQuestions,
  onToggleBookmark,
}: ChapterDetailViewProps) {
  const [tab, setTab] = useState<ChapterTab>(initialTab);
  const [diffFilter, setDiffFilter] = useState<Difficulty | 'all'>('all');
  const [openExampleIds, setOpenExampleIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setTab(initialTab);
    setDiffFilter('all');
  }, [chapter.id, initialTab]);

  const examples = WORKED_EXAMPLES.filter((w) => w.chapterId === chapter.id);
  const traps = TRAP_GUIDE.filter((t) => t.chapterId === chapter.id);
  const filteredQuestions =
    diffFilter === 'all'
      ? chapter.practiceQuestions
      : chapter.practiceQuestions.filter((q) => (q.difficulty ?? 'exam') === diffFilter);

  const bookmarks = new Set(progress.bookmarks ?? []);

  const toggleExample = (id: string) => {
    setOpenExampleIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="page-view">
      <div className="subbar">
        <button type="button" className="btn-link" onClick={onBack}>
          ← All Chapters
        </button>
        <div className="subbar__actions">
          <span className="status-badge">Chapter {chapter.order} of 8</span>
          <span className="status-badge">{chapter.durationLabel}</span>
        </div>
      </div>

      <section className="chapter-hero">
        <span className="eyebrow">{chapter.examRelevance.join(' · ')}</span>
        <h1 className="chapter-hero__title">{chapter.title}</h1>
        <p className="chapter-hero__desc">{chapter.hookDesc}</p>
        <div className="chapter-hero__formula">{chapter.accentFact}</div>
      </section>

      <div className="tab-strip" role="tablist" aria-label="Chapter sections">
        {(
          [
            ['board', 'Interactive Board'],
            ['guide', 'Concept Guide'],
            ['examples', `Worked Examples (${examples.length})`],
            ['practice', `Practice (${chapter.practiceQuestions.length})`],
            ['revision', 'Revision Sheet'],
          ] as Array<[ChapterTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tab-btn ${tab === id ? 'is-active' : ''}`}
            onClick={() => setTab(id)}
            data-testid={`chapter-tab-${id}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'board' && (
        chapter.isFlagshipLesson ? (
          <div className="flagship-launcher">
            <div className="panel">
              <h2>Original Flagship Board: ₹100 → ₹120 → ₹96</h2>
              <p>
                Open the full distraction-free interactive lesson scene with synchronized teal
                underline on <strong>₹120</strong>, tap-to-ask doubts, and offline reply audio guards.
              </p>
              <div className="hero__actions">
                <button type="button" className="btn btn--primary" onClick={onStartFlagshipTeach}>
                  Open interactive board →
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => onLaunchQuestions(chapter.practiceQuestions.slice(0, 2), 'Core practice')}
                >
                  Core 2-question check
                </button>
              </div>
            </div>
          </div>
        ) : (
          <ChapterTeachView
            chapter={chapter}
            speech={speech}
            speechSnapshot={speechSnapshot}
            muted={muted}
            onToggleMute={onToggleMute}
            creatureColor={creatureColor}
            onChangeCreatureColor={onChangeCreatureColor}
            delayNextReplyMs={delayNextReplyMs}
            onConsumeDelayAfterUse={onConsumeDelayAfterUse}
            onLessonStarted={onChapterLessonStarted}
            onLessonCompleted={onChapterLessonCompleted}
            onGoToPractice={() => setTab('practice')}
          />
        )
      )}

      {tab === 'guide' && (
        <div className="guide-stack">
          {chapter.conceptGuide.map((sec) => (
            <article key={sec.heading} className="guide-card">
              <h2>{sec.heading}</h2>
              <p>{sec.body}</p>
              {sec.highlight && <div className="guide-card__highlight">{sec.highlight}</div>}
              {sec.bullets && (
                <ul className="guide-list">
                  {sec.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
            </article>
          ))}

          {traps.length > 0 && (
            <section className="panel">
              <div className="panel__head">
                <h2>Classic traps in {chapter.shortTitle}</h2>
                <span className="panel__meta">{traps.length} traps</span>
              </div>
              <div className="trap-grid">
                {traps.map((trap) => (
                  <article key={trap.id} className="trap-card">
                    <h3>{trap.title}</h3>
                    <p className="trap-card__counter">
                      <strong>Counter-example:</strong> {trap.counterExample}
                    </p>
                    <p className="trap-card__fix">
                      <strong>Fix:</strong> {trap.instantFix}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'examples' && (
        <div className="example-stack">
          <p className="muted-note">
            Try solving each problem mentally first, then click <strong>Reveal solution</strong> to
            compare with the shortcut and reverse check.
          </p>
          {examples.map((ex) => {
            const isOpen = openExampleIds.has(ex.id);
            const saved = bookmarks.has(ex.id);
            return (
              <article key={ex.id} className="example-card">
                <div className="example-card__head">
                  <div className="example-card__tags">
                    <span className={`diff-badge diff-badge--${ex.difficulty}`}>{ex.difficulty}</span>
                    <span className="status-badge">{ex.examTag}</span>
                  </div>
                  <button
                    type="button"
                    className={`bookmark-btn ${saved ? 'is-saved' : ''}`}
                    onClick={() => onToggleBookmark(ex.id)}
                    aria-pressed={saved}
                  >
                    {saved ? '★ Saved' : '☆ Save'}
                  </button>
                </div>
                <h3>{ex.title}</h3>
                <p className="example-card__problem">{ex.problem}</p>
                <div className="example-card__given">
                  {ex.givenSummary.map((g) => (
                    <span key={g} className="mono-chip">{g}</span>
                  ))}
                </div>

                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => toggleExample(ex.id)}
                >
                  {isOpen ? 'Hide solution' : 'Reveal solution'}
                </button>

                {isOpen && (
                  <div className="example-card__solution">
                    <ol>
                      {ex.steps.map((st) => (
                        <li key={st}>{st}</li>
                      ))}
                    </ol>
                    <p><strong>Shortcut:</strong> {ex.shortcut}</p>
                    <p><strong>Reverse check:</strong> {ex.reverseCheck}</p>
                    <div className="example-card__answer">Answer: {ex.finalAnswer}</div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {tab === 'practice' && (
        <div className="practice-hub">
          <div className="panel">
            <div className="panel__head">
              <h2>Verified Question Bank ({filteredQuestions.length})</h2>
              <div className="filter-pills">
                {(['all', 'foundation', 'exam', 'challenge'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`pill-toggle ${diffFilter === d ? 'is-on' : ''}`}
                    onClick={() => setDiffFilter(d)}
                  >
                    {d === 'all' ? 'All' : d}
                  </button>
                ))}
              </div>
            </div>

            <div className="hero__actions" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn--primary"
                disabled={filteredQuestions.length === 0}
                onClick={() =>
                  onLaunchQuestions(
                    filteredQuestions,
                    `${chapter.shortTitle} (${diffFilter})`,
                  )
                }
              >
                Start set ({filteredQuestions.length} questions) →
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() =>
                  onLaunchQuestions(chapter.practiceQuestions.slice(0, 2), `${chapter.shortTitle} quick check`)
                }
              >
                Quick 2-question check
              </button>
            </div>

            <ul className="q-preview-list">
              {filteredQuestions.map((q) => {
                const attempts = progress.attempts.filter((a) => a.questionId === q.id);
                const latest = attempts[attempts.length - 1];
                return (
                  <li key={q.id} className="q-preview-item">
                    <div>
                      <div className="q-preview-item__title">
                        {q.contextLabel}{' '}
                        {q.difficulty && (
                          <span className={`diff-badge diff-badge--${q.difficulty}`}>{q.difficulty}</span>
                        )}
                        {q.examTag && <span className="status-badge">{q.examTag}</span>}
                      </div>
                      <p className="q-preview-item__sub">{q.title}</p>
                    </div>
                    <div className="q-preview-item__right">
                      {latest ? (
                        <span className={`status-badge ${latest.isCorrect ? 'status-badge--ok' : ''}`}>
                          {latest.isCorrect ? 'Solved' : 'Revisit'}
                        </span>
                      ) : (
                        <span className="status-badge">New</span>
                      )}
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => onLaunchQuestions([q], q.contextLabel)}
                      >
                        Try
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {tab === 'revision' && (
        <article className="revision-sheet">
          <div className="revision-sheet__head">
            <div>
              <span className="eyebrow">Printable cheat sheet · Chapter {chapter.order}</span>
              <h2>{chapter.title}</h2>
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--sm no-print"
              onClick={() => window.print()}
            >
              Print sheet
            </button>
          </div>

          <div className="revision-law">
            <strong>Core Law:</strong> {chapter.revisionKeyLaw}
          </div>

          <div className="revision-cols">
            <div>
              <h3>Fastest Shortcuts</h3>
              <ul>
                {chapter.revisionShortcuts.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Deadly Traps to Avoid</h3>
              <ul>
                {chapter.revisionTraps.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="revision-sanity">
            <strong>3-Second Sanity Check:</strong> {chapter.revisionSanityCheck}
          </div>
        </article>
      )}
    </div>
  );
}
