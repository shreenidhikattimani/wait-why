import { useMemo, useState } from 'react';
import { FRACTION_TABLE, LIBRARY_FORMULAS, MENTAL_MATH_CARDS, TRAP_GUIDE } from '../data/library.ts';
import type { FlashcardRating } from '../types/tutor.ts';

type DeckKind = 'all' | 'fractions' | 'formulas' | 'traps' | 'mental';

interface FlashcardItem {
  id: string;
  deck: Exclude<DeckKind, 'all'>;
  kicker: string;
  front: string;
  backPrimary: string;
  backNote: string;
}

interface FlashcardsPanelProps {
  ratings: Record<string, FlashcardRating>;
  onRateCard: (cardId: string, rating: FlashcardRating) => void;
}

export function FlashcardsPanel({ ratings, onRateCard }: FlashcardsPanelProps) {
  const [deck, setDeck] = useState<DeckKind>('all');
  const [onlyLearning, setOnlyLearning] = useState(false);
  const [idx, setIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const allCards = useMemo<FlashcardItem[]>(() => {
    const fracs: FlashcardItem[] = FRACTION_TABLE.map((r) => ({
      id: `fc_${r.id}`,
      deck: 'fractions',
      kicker: 'Fraction ↔ %',
      front: r.fraction,
      backPrimary: `${r.percentLabel} · ${r.decimalLabel}`,
      backNote: r.shortcutNote,
    }));
    const formulas: FlashcardItem[] = LIBRARY_FORMULAS.map((f) => ({
      id: `fc_${f.id}`,
      deck: 'formulas',
      kicker: 'Formula recall',
      front: f.title,
      backPrimary: f.formula,
      backNote: `${f.plainWhy} Guardrail: ${f.guardrail}`,
    }));
    const traps: FlashcardItem[] = TRAP_GUIDE.map((t) => ({
      id: `fc_${t.id}`,
      deck: 'traps',
      kicker: 'Spot the trap',
      front: t.title,
      backPrimary: t.instantFix,
      backNote: `Counter-example: ${t.counterExample}`,
    }));
    const mental: FlashcardItem[] = MENTAL_MATH_CARDS.map((m) => ({
      id: `fc_${m.id}`,
      deck: 'mental',
      kicker: 'Mental math',
      front: `${m.title}: ${m.demoProblem}`,
      backPrimary: m.rule,
      backNote: m.demoSteps.join(' → '),
    }));
    return [...fracs, ...formulas, ...traps, ...mental];
  }, []);

  const deckCards = useMemo(() => {
    const filtered = allCards.filter((c) => {
      if (deck !== 'all' && c.deck !== deck) return false;
      if (onlyLearning && ratings[c.id] === 'known') return false;
      return true;
    });
    // Sort unrated / "learning" ahead of "known" cards.
    return [...filtered].sort((a, b) => {
      const score = (id: string) =>
        ratings[id] === 'learning' ? 0 : ratings[id] === 'known' ? 2 : 1;
      return score(a.id) - score(b.id);
    });
  }, [allCards, deck, onlyLearning, ratings]);

  const knownCount = allCards.filter((c) => ratings[c.id] === 'known').length;
  const learningCount = allCards.filter((c) => ratings[c.id] === 'learning').length;
  const card = deckCards.length > 0 ? deckCards[idx % deckCards.length] : null;

  const advance = () => {
    setRevealed(false);
    setIdx((i) => i + 1);
  };

  return (
    <section className="panel flash-panel" aria-label="Multi-chapter spaced flashcards">
      <div className="panel__head">
        <div>
          <h2>Spaced Flashcards Deck ({allCards.length} cards)</h2>
          <p className="muted-note">
            Self-rate cards to keep tricky formulas &amp; traps cycling first. Saved in this browser.
          </p>
        </div>
        <div className="chapter-card__badges">
          <span className="status-badge status-badge--ok">{knownCount} got it</span>
          <span className="status-badge">{learningCount} learning</span>
        </div>
      </div>

      <div className="filter-pills" style={{ marginBottom: 12 }}>
        {(
          [
            ['all', `All (${allCards.length})`],
            ['fractions', `Fractions (${FRACTION_TABLE.length})`],
            ['formulas', `Formulas (${LIBRARY_FORMULAS.length})`],
            ['traps', `Traps (${TRAP_GUIDE.length})`],
            ['mental', `Mental math (${MENTAL_MATH_CARDS.length})`],
          ] as Array<[DeckKind, string]>
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={`pill-toggle ${deck === k ? 'is-on' : ''}`}
            onClick={() => {
              setDeck(k);
              setIdx(0);
              setRevealed(false);
            }}
          >
            {label}
          </button>
        ))}

        <button
          type="button"
          className={`pill-toggle ${onlyLearning ? 'is-on' : ''}`}
          onClick={() => {
            setOnlyLearning((v) => !v);
            setIdx(0);
            setRevealed(false);
          }}
        >
          Hide mastered
        </button>
      </div>

      {!card ? (
        <p className="panel__empty">You mastered every card in this deck! Turn off “Hide mastered” to review.</p>
      ) : (
        <div className="flashcard">
          <span className="eyebrow">
            {card.kicker} · {(idx % deckCards.length) + 1} of {deckCards.length}
          </span>
          <div className="flashcard__front flashcard__front--text">{card.front}</div>

          {revealed ? (
            <div className="flashcard__back">
              <strong>{card.backPrimary}</strong>
              <p>{card.backNote}</p>
            </div>
          ) : (
            <p className="muted-note">Recall the answer mentally before flipping…</p>
          )}

          <div className="hero__actions">
            {!revealed ? (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setRevealed(true)}
              >
                Flip card
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    onRateCard(card.id, 'learning');
                    advance();
                  }}
                >
                  Review again
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    onRateCard(card.id, 'known');
                    advance();
                  }}
                >
                  Got it ✓
                </button>
              </>
            )}
            <button type="button" className="btn btn--ghost btn--sm" onClick={advance}>
              Skip →
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
