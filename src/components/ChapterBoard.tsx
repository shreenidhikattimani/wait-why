import { useState } from 'react';
import type { ChapterDefinition, CreatureColor, CreatureState, StepId } from '../types/tutor.ts';
import type { GenericBoardState } from '../lib/chapterBoardState.ts';
import { BoardDiagram } from './BoardDiagram.tsx';
import { Creature } from './Creature.tsx';
import { Scratchpad } from './Scratchpad.tsx';

interface ChapterBoardProps {
  chapter: ChapterDefinition;
  board: GenericBoardState;
  onSelectStep: (stepId: string) => void;
  creatureState: CreatureState;
  creatureLabel: string;
  creatureGlance: StepId;
  creatureColor: CreatureColor;
  onChangeCreatureColor: (color: CreatureColor) => void;
}

export function ChapterBoard({
  chapter,
  board,
  onSelectStep,
  creatureState,
  creatureLabel,
  creatureGlance,
  creatureColor,
  onChangeCreatureColor,
}: ChapterBoardProps) {
  const [showScratchpad, setShowScratchpad] = useState(false);
  const steps = chapter.lessonSteps;
  const currentStep = steps.find((s) => s.id === board.currentStepId) ?? steps[0];
  const isInterrupted = board.phase === 'interrupted';

  const isLineRevealed = (order: number, id: string): boolean => {
    if (board.phase === 'completed') return true;
    return order <= board.highestRevealedOrder || id === board.currentStepId;
  };

  const progressPct = Math.round(board.stepProgress * 100);
  const pausedStep = board.pausedAtStepId
    ? steps.find((s) => s.id === board.pausedAtStepId)
    : null;

  const statusLine = isInterrupted
    ? `Stopped${pausedStep ? ` at ${pausedStep.label}` : ''}`
    : board.phase === 'playing'
      ? `Line ${currentStep.order + 1} of ${steps.length} · ${progressPct}%`
      : board.phase === 'waiting'
        ? `Step ${currentStep.order + 1} ready — tap Next step`
        : board.phase === 'paused'
          ? `Paused at ${currentStep.label}`
          : board.phase === 'completed'
            ? chapter.completedBanner
            : 'Tap Start to begin';

  const activeUnderlineTarget =
    (board.phase === 'playing' || board.phase === 'paused' || board.phase === 'waiting' || isInterrupted || board.phase === 'completed') &&
    (board.stepProgress >= currentStep.markTriggerAt || board.phase === 'completed' || board.pausedAtStepId === currentStep.id)
      ? currentStep.underlineTargetStepId
      : undefined;

  return (
    <section className="board" aria-label={`${chapter.shortTitle} teaching whiteboard`}>
      <div className="board__header">
        <span className="board__summary-eq">{chapter.summaryEq}</span>
        <div className="board__header-right">
          <button
            type="button"
            className={`pill-toggle pill-toggle--sm ${showScratchpad ? 'is-on' : ''}`}
            aria-pressed={showScratchpad}
            onClick={() => setShowScratchpad((v) => !v)}
          >
            {showScratchpad ? 'Hide pad' : 'Draw'}
          </button>
          <span className="board__status" data-testid="chapter-board-status">
            {statusLine}
          </span>
        </div>
      </div>

      <div className="board-lines" role="group" aria-label="Calculation steps — tap any step to ask about it">
        {steps.map((step, idx) => {
          const revealed = isLineRevealed(step.order, step.id);
          const isAsking = board.askingStepId === step.id;
          const isPausedHere = board.pausedAtStepId === step.id;
          const isCurrent = board.currentStepId === step.id && board.phase === 'playing';
          const showCircle =
            (board.currentStepId === step.id &&
              (board.phase === 'playing' || board.phase === 'waiting' || board.phase === 'paused' || isInterrupted) &&
              (board.stepProgress >= step.markTriggerAt || board.phase === 'waiting')) ||
            (idx === steps.length - 1 && board.phase === 'completed');
          const showUnderline = activeUnderlineTarget === step.id;
          const arrowDrawn = idx > 0 && isLineRevealed(step.order, step.id);

          return (
            <div key={step.id} className="board-line-wrap">
              {idx > 0 && (
                <div className={`board-arrow ${arrowDrawn ? 'is-drawn' : ''}`} aria-hidden="true">
                  <svg viewBox="0 0 28 24" className="board-arrow__svg">
                    <path d="M14 2 C12 9, 15 14, 14 20" className="ink-mark" />
                    <path d="M8.5 14.5 C11 17, 13 19.5, 14 21 C15.5 19, 17.5 16.5, 19.5 14" className="ink-mark" />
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
                      <span className="line-marker line-marker--asking">You asked about this</span>
                    )}
                    {isPausedHere && (
                      <span className="line-marker line-marker--paused">Paused here</span>
                    )}
                    {showUnderline && !isAsking && currentStep.underlineBadgeText && (
                      <span className="line-marker line-marker--teach">
                        {currentStep.underlineBadgeText}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  className={`num-chip num-chip--wide ${isAsking ? 'is-asking' : ''} ${isPausedHere ? 'is-paused-here' : ''}`}
                  onClick={() => onSelectStep(step.id)}
                  aria-pressed={isAsking}
                  aria-label={`Ask about ${step.label} (${step.shortTag})`}
                  data-testid={`board-node-${step.id}`}
                >
                  <span className="num-chip__text">{step.label}</span>

                  {showCircle && (
                    <svg viewBox="0 0 112 52" className="num-mark num-mark--circle" aria-hidden="true" preserveAspectRatio="none">
                      <path
                        d="M16 10 C42 2, 92 4, 104 20 C112 32, 96 47, 56 47 C18 48, 4 38, 8 22 C10 14, 18 11, 28 9"
                        className="ink-mark ink-mark--draw"
                      />
                    </svg>
                  )}

                  {showUnderline && (
                    <svg viewBox="0 0 112 16" className="num-mark num-mark--underline" aria-hidden="true" preserveAspectRatio="none">
                      <path d="M6 10 C32 13, 74 7, 106 10" className="ink-mark ink-mark--underline" />
                      <path d="M16 13.5 C44 15, 76 11, 98 13" className="ink-mark ink-mark--underline-soft" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <BoardDiagram chapterId={chapter.id} activeOrder={currentStep.order} />

      {showScratchpad && <Scratchpad title={`${chapter.shortTitle} scratchpad`} />}

      <div className="board__footer">
        <div className="board__progress-wrap">
          <span className="board__corner-hint">Tap any step on the board to ask why</span>
          <div className="board__progress" aria-hidden="true">
            <div
              className={`board__progress-fill ${isInterrupted ? 'is-frozen' : ''}`}
              style={{
                width: `${board.phase === 'completed' || board.phase === 'waiting' ? 100 : progressPct}%`,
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
