import { useMemo, useState } from 'react';
import { CHAPTERS } from '../data/chapters/index.ts';
import {
  FRACTION_TABLE,
  LIBRARY_FORMULAS,
  MENTAL_MATH_CARDS,
  TRAP_GUIDE,
  WORKED_EXAMPLES,
} from '../data/library.ts';
import type { ChapterId, FlashcardRating, StorageSchemaV1 } from '../types/tutor.ts';
import { FlashcardsPanel } from './FlashcardsPanel.tsx';

export type LibraryTab =
  | 'fractions'
  | 'flashcards'
  | 'formulas'
  | 'traps'
  | 'examples'
  | 'mental'
  | 'sheets';

interface LibraryViewProps {
  initialTab?: LibraryTab;
  initialChapterFilter?: ChapterId | 'all';
  progress: StorageSchemaV1;
  onToggleBookmark: (id: string) => void;
  onRateFlashcard: (cardId: string, rating: FlashcardRating) => void;
  onOpenChapter: (chapterId: ChapterId, tab?: 'board' | 'guide' | 'examples' | 'practice' | 'revision') => void;
}

export function LibraryView({
  initialTab = 'fractions',
  initialChapterFilter = 'all',
  progress,
  onToggleBookmark,
  onRateFlashcard,
  onOpenChapter,
}: LibraryViewProps) {
  const [tab, setTab] = useState<LibraryTab>(initialTab);
  const [query, setQuery] = useState('');
  const [chapterFilter, setChapterFilter] = useState<ChapterId | 'all'>(initialChapterFilter);
  const [onlySaved, setOnlySaved] = useState(false);
  const [openExampleIds, setOpenExampleIds] = useState<Set<string>>(() => new Set());

  // Built-in Fraction ↔ % flashcard drill state
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashRevealed, setFlashRevealed] = useState(false);
  const [flashActive, setFlashActive] = useState(false);

  const bookmarks = useMemo(() => new Set(progress.bookmarks ?? []), [progress.bookmarks]);
  const qLower = query.trim().toLowerCase();

  const filteredFractions = useMemo(
    () =>
      FRACTION_TABLE.filter((row) => {
        if (!qLower) return true;
        return (
          row.fraction.includes(qLower) ||
          row.percentLabel.toLowerCase().includes(qLower) ||
          row.decimalLabel.includes(qLower) ||
          row.shortcutNote.toLowerCase().includes(qLower)
        );
      }),
    [qLower],
  );

  const filteredFormulas = useMemo(
    () =>
      LIBRARY_FORMULAS.filter((f) => {
        if (chapterFilter !== 'all' && f.chapterId !== chapterFilter) return false;
        if (onlySaved && !bookmarks.has(f.id)) return false;
        if (!qLower) return true;
        return (
          f.title.toLowerCase().includes(qLower) ||
          f.formula.toLowerCase().includes(qLower) ||
          f.plainWhy.toLowerCase().includes(qLower) ||
          f.guardrail.toLowerCase().includes(qLower)
        );
      }),
    [chapterFilter, onlySaved, bookmarks, qLower],
  );

  const filteredTraps = useMemo(
    () =>
      TRAP_GUIDE.filter((t) => {
        if (chapterFilter !== 'all' && t.chapterId !== chapterFilter) return false;
        if (onlySaved && !bookmarks.has(t.id)) return false;
        if (!qLower) return true;
        return (
          t.title.toLowerCase().includes(qLower) ||
          t.counterExample.toLowerCase().includes(qLower) ||
          t.instantFix.toLowerCase().includes(qLower)
        );
      }),
    [chapterFilter, onlySaved, bookmarks, qLower],
  );

  const filteredExamples = useMemo(
    () =>
      WORKED_EXAMPLES.filter((w) => {
        if (chapterFilter !== 'all' && w.chapterId !== chapterFilter) return false;
        if (onlySaved && !bookmarks.has(w.id)) return false;
        if (!qLower) return true;
        return (
          w.title.toLowerCase().includes(qLower) ||
          w.problem.toLowerCase().includes(qLower) ||
          w.shortcut.toLowerCase().includes(qLower)
        );
      }),
    [chapterFilter, onlySaved, bookmarks, qLower],
  );

  const filteredMental = useMemo(
    () =>
      MENTAL_MATH_CARDS.filter((m) => {
        if (!qLower) return true;
        return (
          m.title.toLowerCase().includes(qLower) ||
          m.rule.toLowerCase().includes(qLower) ||
          m.whenToUse.toLowerCase().includes(qLower)
        );
      }),
    [qLower],
  );

  const chapterTitleMap = useMemo(() => {
    const map = new Map<ChapterId, string>();
    for (const c of CHAPTERS) map.set(c.id, c.shortTitle);
    return map;
  }, []);

  const flashCard = FRACTION_TABLE[flashIdx % FRACTION_TABLE.length];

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
      <section className="page-header">
        <div>
          <span className="eyebrow">Offline reference encyclopedia</span>
          <h1 className="page-header__title">Teaching Resource Library</h1>
          <p className="page-header__desc">
            {FRACTION_TABLE.length} fraction conversions · {LIBRARY_FORMULAS.length} formulas &amp; shortcuts ·{' '}
            {TRAP_GUIDE.length} examiner traps · {WORKED_EXAMPLES.length} worked examples ·{' '}
            {MENTAL_MATH_CARDS.length} mental-math habits · {CHAPTERS.length} printable cheat sheets.
          </p>
        </div>
        <div className="page-header__stat">
          <strong>{bookmarks.size}</strong>
          <span>Saved items</span>
        </div>
      </section>

      <div className="tab-strip" role="tablist" aria-label="Library sections">
        {(
          [
            ['fractions', `Fractions ↔ % (${FRACTION_TABLE.length})`],
            ['flashcards', 'Flashcards (90)'],
            ['formulas', `Formulas (${LIBRARY_FORMULAS.length})`],
            ['traps', `Trap Guide (${TRAP_GUIDE.length})`],
            ['examples', `Worked Examples (${WORKED_EXAMPLES.length})`],
            ['mental', `Mental Math (${MENTAL_MATH_CARDS.length})`],
            ['sheets', `Revision Sheets (${CHAPTERS.length})`],
          ] as Array<[LibraryTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tab-btn ${tab === id ? 'is-active' : ''}`}
            onClick={() => setTab(id)}
            data-testid={`library-tab-${id}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Filter & search toolbar */}
      {tab !== 'sheets' && tab !== 'flashcards' && (
        <div className="library-toolbar">
          <input
            type="search"
            className="search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search formulas, traps, shortcuts, fractions…"
            aria-label="Search library"
            data-testid="library-search"
          />

          {(tab === 'formulas' || tab === 'traps' || tab === 'examples') && (
            <>
              <select
                className="select-input"
                value={chapterFilter}
                onChange={(e) => setChapterFilter(e.target.value as ChapterId | 'all')}
                aria-label="Filter by chapter"
              >
                <option value="all">All chapters</option>
                {CHAPTERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortTitle}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className={`pill-toggle ${onlySaved ? 'is-on' : ''}`}
                onClick={() => setOnlySaved((v) => !v)}
                aria-pressed={onlySaved}
              >
                ★ Saved only
              </button>
            </>
          )}
        </div>
      )}

      {tab === 'flashcards' && (
        <FlashcardsPanel
          ratings={progress.flashcardRatings ?? {}}
          onRateCard={onRateFlashcard}
        />
      )}

      {tab === 'fractions' && (
        <div className="stack-gap">
          <section className="panel flash-panel">
            <div className="panel__head">
              <div>
                <h2>Fraction ↔ Percentage Flash Drill</h2>
                <p className="muted-note">Instant mental recall beats long division in SSC, Banking, and CAT.</p>
              </div>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => {
                  setFlashActive((v) => !v);
                  setFlashRevealed(false);
                }}
              >
                {flashActive ? 'Close flashcard' : 'Start flash drill'}
              </button>
            </div>

            {flashActive && (
              <div className="flashcard">
                <span className="eyebrow">
                  Card {(flashIdx % FRACTION_TABLE.length) + 1} of {FRACTION_TABLE.length}
                </span>
                <div className="flashcard__front">{flashCard.fraction}</div>
                {flashRevealed ? (
                  <div className="flashcard__back">
                    <strong>{flashCard.percentLabel}</strong> · <span>{flashCard.decimalLabel}</span>
                    <p>{flashCard.shortcutNote}</p>
                  </div>
                ) : (
                  <p className="muted-note">Say the percentage and decimal mentally first…</p>
                )}
                <div className="hero__actions">
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => setFlashRevealed((v) => !v)}
                  >
                    {flashRevealed ? 'Hide' : 'Reveal answer'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => {
                      setFlashIdx((i) => (i + 1) % FRACTION_TABLE.length);
                      setFlashRevealed(false);
                    }}
                  >
                    Next card →
                  </button>
                </div>
              </div>
            )}
          </section>

          <div className="table-wrap">
            <table className="ref-table">
              <thead>
                <tr>
                  <th>Fraction</th>
                  <th>Percentage</th>
                  <th>Decimal</th>
                  <th>Exam Shortcut</th>
                </tr>
              </thead>
              <tbody>
                {filteredFractions.map((row) => (
                  <tr key={row.id}>
                    <td><strong>{row.fraction}</strong></td>
                    <td className="teal-cell">{row.percentLabel}</td>
                    <td className="mono-cell">{row.decimalLabel}</td>
                    <td>{row.shortcutNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'formulas' && (
        <div className="resource-grid">
          {filteredFormulas.map((f) => {
            const saved = bookmarks.has(f.id);
            return (
              <article key={f.id} className="resource-card">
                <div className="resource-card__head">
                  <span className="status-badge">{chapterTitleMap.get(f.chapterId)}</span>
                  <button
                    type="button"
                    className={`bookmark-btn ${saved ? 'is-saved' : ''}`}
                    onClick={() => onToggleBookmark(f.id)}
                  >
                    {saved ? '★' : '☆'}
                  </button>
                </div>
                <h3>{f.title}</h3>
                <div className="guide-card__highlight">{f.formula}</div>
                <p><strong>Why:</strong> {f.plainWhy}</p>
                <p className="muted-note"><strong>Guardrail:</strong> {f.guardrail}</p>
                <p className="resource-card__ex"><strong>Example:</strong> {f.quickExample}</p>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onOpenChapter(f.chapterId, 'board')}
                >
                  Open {chapterTitleMap.get(f.chapterId)} board →
                </button>
              </article>
            );
          })}
          {filteredFormulas.length === 0 && (
            <p className="panel__empty">No formulas match your filter.</p>
          )}
        </div>
      )}

      {tab === 'traps' && (
        <div className="trap-grid">
          {filteredTraps.map((t) => {
            const saved = bookmarks.has(t.id);
            return (
              <article key={t.id} className="trap-card">
                <div className="resource-card__head">
                  <span className="status-badge">{chapterTitleMap.get(t.chapterId)}</span>
                  <button
                    type="button"
                    className={`bookmark-btn ${saved ? 'is-saved' : ''}`}
                    onClick={() => onToggleBookmark(t.id)}
                  >
                    {saved ? '★' : '☆'}
                  </button>
                </div>
                <h3>{t.title}</h3>
                <p><strong>Why it fools you:</strong> {t.whyItFoolsYou}</p>
                <p className="trap-card__counter"><strong>Counter-example:</strong> {t.counterExample}</p>
                <p className="trap-card__fix"><strong>Instant fix:</strong> {t.instantFix}</p>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onOpenChapter(t.chapterId, 'practice')}
                >
                  Practice {chapterTitleMap.get(t.chapterId)} →
                </button>
              </article>
            );
          })}
          {filteredTraps.length === 0 && (
            <p className="panel__empty">No traps match your filter.</p>
          )}
        </div>
      )}

      {tab === 'examples' && (
        <div className="example-stack">
          {filteredExamples.map((ex) => {
            const isOpen = openExampleIds.has(ex.id);
            const saved = bookmarks.has(ex.id);
            return (
              <article key={ex.id} className="example-card">
                <div className="example-card__head">
                  <div className="example-card__tags">
                    <span className="status-badge">{chapterTitleMap.get(ex.chapterId)}</span>
                    <span className={`diff-badge diff-badge--${ex.difficulty}`}>{ex.difficulty}</span>
                    <span className="status-badge">{ex.examTag}</span>
                  </div>
                  <button
                    type="button"
                    className={`bookmark-btn ${saved ? 'is-saved' : ''}`}
                    onClick={() => onToggleBookmark(ex.id)}
                  >
                    {saved ? '★ Saved' : '☆ Save'}
                  </button>
                </div>
                <h3>{ex.title}</h3>
                <p className="example-card__problem">{ex.problem}</p>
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
                      {ex.steps.map((s) => (
                        <li key={s}>{s}</li>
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
          {filteredExamples.length === 0 && (
            <p className="panel__empty">No worked examples match your filter.</p>
          )}
        </div>
      )}

      {tab === 'mental' && (
        <div className="resource-grid">
          {filteredMental.map((card) => (
            <article key={card.id} className="resource-card">
              <span className="eyebrow">{card.tagline}</span>
              <h3>{card.title}</h3>
              <p>{card.rule}</p>
              <div className="guide-card__highlight">
                <div><strong>Try:</strong> {card.demoProblem}</div>
                <ul className="compact-list">
                  {card.demoSteps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <p className="muted-note"><strong>Best for:</strong> {card.whenToUse}</p>
            </article>
          ))}
        </div>
      )}

      {tab === 'sheets' && (
        <div className="stack-gap">
          <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => window.print()}>
              Print all revision sheets
            </button>
          </div>
          {CHAPTERS.map((ch) => (
            <article key={ch.id} className="revision-sheet">
              <div className="revision-sheet__head">
                <div>
                  <span className="eyebrow">Chapter {ch.order} · {ch.summaryEq}</span>
                  <h2>{ch.title}</h2>
                </div>
                <button
                  type="button"
                  className="btn-link no-print"
                  onClick={() => onOpenChapter(ch.id, 'board')}
                >
                  Open board →
                </button>
              </div>
              <div className="revision-law"><strong>Core Law:</strong> {ch.revisionKeyLaw}</div>
              <div className="revision-cols">
                <div>
                  <h3>Shortcuts</h3>
                  <ul>{ch.revisionShortcuts.map((s) => <li key={s}>{s}</li>)}</ul>
                </div>
                <div>
                  <h3>Traps</h3>
                  <ul>{ch.revisionTraps.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              </div>
              <div className="revision-sanity"><strong>3-Second Check:</strong> {ch.revisionSanityCheck}</div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
