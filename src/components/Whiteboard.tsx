import { useState } from 'react';
import { LESSON_STEP_BY_ID, LESSON_STEPS } from '../data/chapter.ts';
import type { BoardState } from '../lib/boardState.ts';
import type { CreatureColor, CreatureState, StepId } from '../types/tutor.ts';
import { BoardDiagram } from './BoardDiagram.tsx';
import { Creature } from './Creature.tsx';
import { Scratchpad } from './Scratchpad.tsx';

interface WhiteboardProps {
  board: BoardState;
  onSelectStep: (stepId: StepId) => void;
  creatureState: CreatureState;
  creatureLabel: string;
  creatureGlance: StepId;
  creatureColor: CreatureColor;
  onChangeCreatureColor: (color: CreatureColor) => void;
}

/**
 * Wait, Why?'s warm-white teaching board for ₹100 → ₹120 → ₹96.
 * - Real crisp HTML text and `<button>` elements for every maths step (sharp ₹ signs,
 *   touch-friendly, keyboard-selectable).
 * - Hand-drawn inline SVG is reserved ONLY for teal circles, arrows, and underlines.
 * - Synchronized marks:
 *     s100: teal circle draws around ₹100
 *     s120: teal arrow leads to line 2 and circles ₹120
 *     s96:  teal underline draws beneath ₹120 as "the discount uses the new price" plays
 * - Earlier steps always stay visible.
 */
export function Whiteboard({
  board,
  onSelectStep,
  creatureState,
  creatureLabel,
  creatureGlance,
  creatureColor,
  onChangeCreatureColor,
}: WhiteboardProps) {
  const [showScratchpad, setShowScratchpad] = useState(false);
  const currentStep = LESSON_STEP_BY_ID[board.currentStepId];
  const isInterrupted = board.phase === 'interrupted';

  const isLineRevealed = (stepId: StepId): boolean => {
    if (board.phase === 'completed') return true;
    const step = LESSON_STEP_BY_ID[stepId];
    return step.order <= board.highestRevealedOrder || step.id === board.currentStepId;
  };

  // Synchronized teaching marks (one clear visual mark per sentence):
  const circle100On =
    board.currentStepId === 's100' &&
    (board.phase === 'playing' || board.phase === 'waiting' || board.phase === 'paused' || isInterrupted) &&
    (board.stepProgress >= LESSON_STEP_BY_ID.s100.markTriggerAt || board.phase === 'waiting');

  const circle120On =
    board.currentStepId === 's120' &&
    (board.phase === 'playing' || board.phase === 'waiting' || board.phase === 'paused' || isInterrupted) &&
    (board.stepProgress >= LESSON_STEP_BY_ID.s120.markTriggerAt || board.phase === 'waiting');

  // Key synchronized moment: while ₹96 plays (or pauses mid-sentence), draw a teal
  // hand-drawn underline beneath ₹120 when "the discount uses the new price" plays.
  const underline120On =
    board.currentStepId === 's96' &&
    (board.stepProgress >= LESSON_STEP_BY_ID.s96.markTriggerAt ||
      board.phase === 'completed' ||
      board.pausedAtStepId === 's96');

  const arrowTo120On = isLineRevealed('s120');
  const arrowTo96On = isLineRevealed('s96');

  const circle96On =
    (board.currentStepId === 's96' &&
      (board.stepProgress >= 0.65 || board.phase === 'completed')) ||
    board.phase === 'completed';

  const progressPct = Math.round(board.stepProgress * 100);
  const statusLine = isInterrupted
    ? `Stopped${board.pausedAtStepId ? ` at ${LESSON_STEP_BY_ID[board.pausedAtStepId].label}` : ''}`
    : board.phase === 'playing'
      ? `Line ${currentStep.order + 1} of 3 · ${progressPct}%`
      : board.phase === 'waiting'
        ? `Step ${currentStep.order + 1} ready — tap Next step`
        : board.phase === 'paused'
          ? `Paused at ${currentStep.label}`
          : board.phase === 'completed'
            ? 'Net change: −₹4 (−4%)'
            : 'Tap Start to begin';

  return (
    <section className="board" aria-label="Teaching whiteboard">
      <div className="board__header">
        <span className="board__summary-eq" aria-label="Overview: ₹100 to ₹120 to ₹96">
          ₹100 <span aria-hidden="true">→</span> ₹120 <span aria-hidden="true">→</span> ₹96
        </span>
        <div className="board__header-right">
          <button
            type="button"
            className={`pill-toggle pill-toggle--sm ${showScratchpad ? 'is-on' : ''}`}
            aria-pressed={showScratchpad}
            onClick={() => setShowScratchpad((v) => !v)}
            data-testid="toggle-scratchpad"
          >
            {showScratchpad ? 'Hide pad' : 'Draw'}
          </button>
          <span className="board__status" data-testid="board-status">
            {statusLine}
          </span>
        </div>
      </div>

      {/* Each calculation on its own line — earlier steps stay visible */}
      <div className="board-lines" role="group" aria-label="Calculation steps — tap any number to ask about it">
        {LESSON_STEPS.map((step, idx) => {
          const revealed = isLineRevealed(step.id);
          const isAsking = board.askingStepId === step.id;
          const isPausedHere = board.pausedAtStepId === step.id;
          const isCurrent = board.currentStepId === step.id && board.phase === 'playing';
          const showCircle =
            (step.id === 's100' && circle100On) ||
            (step.id === 's120' && circle120On) ||
            (step.id === 's96' && circle96On);
          const showUnderline120 = step.id === 's120' && underline120On;

          return (
            <div key={step.id} className="board-line-wrap">
              {/* Hand-drawn teal arrow connecting earlier line to this line */}
              {idx > 0 && (
                <div
                  className={`board-arrow ${
                    (idx === 1 && arrowTo120On) || (idx === 2 && arrowTo96On) ? 'is-drawn' : ''
                  }`}
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 28 24" className="board-arrow__svg">
                    <path
                      d="M14 2 C12 9, 15 14, 14 20"
                      className="ink-mark"
                    />
                    <path
                      d="M8.5 14.5 C11 17, 13 19.5, 14 21 C15.5 19, 17.5 16.5, 19.5 14"
                      className="ink-mark"
                    />
                  </svg>
                  <span className="board-arrow__note">
                    {step.arrowLabel} {step.arrowSubLabel}
                  </span>
                </div>
              )}

              <div
                className={[
                  'board-line',
                  revealed ? 'is-revealed' : 'is-preview',
                  isCurrent ? 'is-active' : '',
                  isAsking ? 'is-asking' : '',
                  isPausedHere ? 'is-paused-here' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="board-line__calc">
                  <span className="board-line__step-num" aria-hidden="true">
                    {idx + 1}
                  </span>
                  <div className="board-line__formula">
                    <span className="board-line__desc">{step.equationLabel}</span>
                    {isAsking && (
                      <span
                        className="line-marker line-marker--asking"
                        data-testid="marker-asking"
                      >
                        You asked about this
                      </span>
                    )}
                    {isPausedHere && (
                      <span
                        className="line-marker line-marker--paused"
                        data-testid="marker-paused"
                      >
                        Paused here
                      </span>
                    )}
                    {showUnderline120 && !isAsking && (
                      <span className="line-marker line-marker--teach">
                        Discount base
                      </span>
                    )}
                  </div>
                </div>

                {/* Crisp real HTML button for the tappable number + hand-drawn SVG marks */}
                <button
                  type="button"
                  className={`num-chip ${isAsking ? 'is-asking' : ''} ${isPausedHere ? 'is-paused-here' : ''}`}
                  onClick={() => onSelectStep(step.id)}
                  aria-pressed={isAsking}
                  aria-label={`Ask about ${step.label} (${step.shortTag})`}
                  data-testid={`board-node-${step.id}`}
                >
                  <span className="num-chip__text">{step.label}</span>

                  {/* Hand-drawn teal circle */}
                  {showCircle && (
                    <svg
                      viewBox="0 0 112 52"
                      className="num-mark num-mark--circle"
                      aria-hidden="true"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M16 10 C42 2, 92 4, 104 20 C112 32, 96 47, 56 47 C18 48, 4 38, 8 22 C10 14, 18 11, 28 9"
                        className="ink-mark ink-mark--draw"
                      />
                    </svg>
                  )}

                  {/* Hand-drawn teal underline beneath ₹120 when ₹96 says "the discount uses the new price" */}
                  {showUnderline120 && (
                    <svg
                      viewBox="0 0 112 16"
                      className="num-mark num-mark--underline"
                      aria-hidden="true"
                      preserveAspectRatio="none"
                      data-testid="underline-s120"
                    >
                      <path
                        d="M6 10 C32 13, 74 7, 106 10"
                        className="ink-mark ink-mark--underline"
                      />
                      <path
                        d="M16 13.5 C44 15, 76 11, 98 13"
                        className="ink-mark ink-mark--underline-soft"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live proportional SVG visual-proof diagram synced to active step */}
      <BoardDiagram chapterId="percentages" activeOrder={currentStep.order} />

      {showScratchpad && <Scratchpad title="Percentages scratchpad" />}

      {/* Board corner footer: progress line + original SVG creature with 3 color choices */}
      <div className="board__footer">
        <div className="board__progress-wrap">
          <span className="board__corner-hint">Tap any number on the board to ask why</span>
          <div className="board__progress" aria-hidden="true">
            <div
              className={`board__progress-fill ${isInterrupted ? 'is-frozen' : ''}`}
              data-testid="board-progress-bar"
              style={{
                width: `${
                  board.phase === 'completed' || board.phase === 'waiting'
                    ? 100
                    : progressPct
                }%`,
              }}
            />
          </div>
        </div>

        <Creature
          state={creatureState}
          glanceTarget={creatureGlance}
          color={creatureColor}
          onChangeColor={onChangeCreatureColor}
          label={creatureLabel}
        />
      </div>
    </section>
  );
}
