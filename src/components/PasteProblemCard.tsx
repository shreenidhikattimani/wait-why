import { useState } from 'react';
import { getChapterById } from '../data/chapters/index.ts';
import { LIBRARY_FORMULAS, TRAP_GUIDE } from '../data/library.ts';
import { analyzeProblemText, type ProblemAnalysis } from '../lib/problemMatcher.ts';
import type { ChapterId, SavedStudyNote } from '../types/tutor.ts';

interface PasteProblemCardProps {
  savedNotes: SavedStudyNote[];
  onSaveNote: (note: SavedStudyNote) => void;
  onDeleteNote: (noteId: string) => void;
  onOpenChapter: (chapterId: ChapterId, tab?: 'board' | 'guide' | 'examples' | 'practice' | 'revision') => void;
}

export function PasteProblemCard({
  savedNotes,
  onSaveNote,
  onDeleteNote,
  onOpenChapter,
}: PasteProblemCardProps) {
  const [text, setText] = useState('');
  const [analysis, setAnalysis] = useState<ProblemAnalysis | null>(null);

  const handleAnalyze = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setAnalysis(analyzeProblemText(trimmed));
  };

  const handleSave = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const res = analysis ?? analyzeProblemText(trimmed);
    setAnalysis(res);
    onSaveNote({
      id: `note_${Date.now()}`,
      text: trimmed,
      detectedChapterId: res.chapterId,
      detectedNumbers: res.extractedNumbers,
      createdAt: Date.now(),
    });
    setText('');
  };

  const matchedChapter = analysis ? getChapterById(analysis.chapterId) : null;
  const matchedFormula = analysis
    ? LIBRARY_FORMULAS.find((f) => f.chapterId === analysis.chapterId)
    : null;
  const matchedTrap = analysis
    ? TRAP_GUIDE.find((t) => t.chapterId === analysis.chapterId)
    : null;

  return (
    <section className="panel paste-panel" aria-label="Paste a problem or study note">
      <div className="panel__head">
        <div>
          <h2>Paste a problem or study note</h2>
          <p className="muted-note">
            Offline topic matcher — detects the chapter, pulls key formulas &amp; traps, and saves notes locally.
          </p>
        </div>
        <span className="status-badge">Offline · No API</span>
      </div>

      <textarea
        className="paste-textarea"
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste any quant question or class note (e.g. 'A trader marks a shirt up by 30% and gives a 20% discount…')"
        data-testid="paste-problem-input"
      />

      <div className="hero__actions">
        <button
          type="button"
          className="btn btn--primary btn--sm"
          disabled={!text.trim()}
          onClick={handleAnalyze}
          data-testid="paste-analyze-btn"
        >
          Match chapter &amp; checklist
        </button>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={!text.trim()}
          onClick={handleSave}
          data-testid="paste-save-btn"
        >
          Save to study notes
        </button>
      </div>

      {analysis && matchedChapter && (
        <div className="analysis-card" data-testid="paste-analysis-result">
          <div className="analysis-card__head">
            <div>
              <span className="eyebrow">
                Best match ({analysis.confidence} confidence)
              </span>
              <h3>{matchedChapter.title}</h3>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => onOpenChapter(analysis.chapterId, 'board')}
              >
                Open board →
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => onOpenChapter(analysis.chapterId, 'practice')}
              >
                Practice
              </button>
            </div>
          </div>

          {analysis.extractedNumbers.length > 0 && (
            <div className="example-card__given">
              <span className="muted-note">Numbers spotted:</span>
              {analysis.extractedNumbers.map((n) => (
                <span key={n} className="mono-chip">{n}</span>
              ))}
            </div>
          )}

          <ul className="compact-list">
            {analysis.suggestedChecklist.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>

          {matchedFormula && (
            <div className="guide-card__highlight">
              <strong>{matchedFormula.title}:</strong> {matchedFormula.formula}
            </div>
          )}

          {matchedTrap && (
            <p className="muted-note">
              <strong>Watch trap:</strong> {matchedTrap.title} — {matchedTrap.instantFix}
            </p>
          )}
        </div>
      )}

      {savedNotes.length > 0 && (
        <div className="saved-notes">
          <h3>Saved study notes ({savedNotes.length})</h3>
          <ul className="retry-list">
            {savedNotes.slice(0, 6).map((note) => {
              const ch = getChapterById(note.detectedChapterId);
              return (
                <li key={note.id} className="retry-item">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="retry-item__title">{ch.shortTitle}</div>
                    <div className="retry-item__sub" style={{ wordBreak: 'break-word' }}>
                      {note.text.slice(0, 120)}
                      {note.text.length > 120 ? '…' : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => onOpenChapter(note.detectedChapterId, 'board')}
                    >
                      Board
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => onDeleteNote(note.id)}
                      aria-label="Delete saved note"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
