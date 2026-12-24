import { BoardPractice } from './BoardPractice.tsx';
import { LiveTutorControls } from './LiveTutorControls.tsx';
import { useLiveTutor } from '../lib/useLiveTutor.ts';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { LESSON_STEP_BY_ID, matchTypedReply } from '../data/chapter.ts';
import {
  advanceToNextStep,
  continueFromInterrupt,
  createInitialBoardState,
  deliverDelayedReply,
  finishCurrentStep,
  interruptWithStep,
  isReplyAudioAllowed,
  jumpToStep,
  pauseLesson,
  recordBlockedStaleAudio,
  requestFollowUp,
  resumeFromPause,
  startLesson,
  tickStepProgress,
  type BoardState,
} from '../lib/boardState.ts';
import type { SpeechEngine, SpeechSnapshot } from '../lib/speech.ts';
import { isVoiceInputSupported, startVoiceInput, type VoiceSession } from '../lib/voiceInput.ts';
import type { CreatureColor, CreatureState, LessonReply, StepId } from '../types/tutor.ts';
import { Whiteboard } from './Whiteboard.tsx';

export interface TeachTelemetry {
  phase: BoardState['phase'];
  currentStepId: StepId;
  interruptToken: number;
  narrationEpoch: number;
  pendingDelayed: boolean;
  staleRepliesDiscarded: number;
  staleAudioBlocked: number;
  s96StartCount: number;
  speech: SpeechSnapshot;
}

interface TeachViewProps {
  speech: SpeechEngine;
  speechSnapshot: SpeechSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  creatureColor: CreatureColor;
  onChangeCreatureColor: (color: CreatureColor) => void;
  delayNextReplyMs: number;
  onConsumeDelayAfterUse: () => void;
  onLessonStarted: () => void;
  onLessonCompleted: () => void;
  onGoToQuiz: () => void;
  onGoHome: () => void;
  onTelemetryChange: (telemetry: TeachTelemetry) => void;
}

/**
 * Wait, Why?'s board-first lesson scene (₹100 → ₹120 → ₹96):
 * - Warm white board stays visible during interruptions.
 * - On desktop (>760px): doubt panel opens alongside the board.
 * - On iPhone (≤760px): short bottom panel slides up keeping ₹120 and ₹96 visible above.
 * - Learner controls when the next step appears ("Next step →"), with optional Auto-advance.
 * - Exact Section 2 interruption, reply, "Another way", Continue once, and stale-reply guard.
 */
export function TeachView({
  speech,
  speechSnapshot,
  muted,
  onToggleMute,
  creatureColor,
  onChangeCreatureColor,
  delayNextReplyMs,
  onConsumeDelayAfterUse,
  onLessonStarted,
  onLessonCompleted,
  onGoToQuiz,
  onGoHome,
  onTelemetryChange,
}: TeachViewProps) {
  const [board, setBoard] = useState<BoardState>(() => createInitialBoardState());
  const boardRef = useRef<BoardState>(board);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const autoAdvanceRef = useRef(autoAdvance);
  autoAdvanceRef.current = autoAdvance;

  const live = useLiveTutor('percentages', boardRef);
  const [typedQuestion, setTypedQuestion] = useState('');
  const [voiceListening, setVoiceListening] = useState(false);
  const voiceRef = useRef<VoiceSession | null>(null);
  const voiceSupported = isVoiceInputSupported();
  const [delaySecondsLeft, setDelaySecondsLeft] = useState<number | null>(null);
  const lastProcessedSpeakIdRef = useRef<number>(0);
  const lastCompletedEpochRef = useRef<number>(-1);
  const rafRef = useRef<number | null>(null);
  const speechDoneForDirectiveRef = useRef<number | null>(null);
  const visualDoneForDirectiveRef = useRef<number | null>(null);

  boardRef.current = board;

  const commitBoard = useCallback((next: BoardState) => {
    boardRef.current = next;
    setBoard(next);
  }, []);

  useEffect(() => {
    onTelemetryChange({
      phase: board.phase,
      currentStepId: board.currentStepId,
      interruptToken: board.interruptToken,
      narrationEpoch: board.narrationEpoch,
      pendingDelayed: board.replyLoading,
      staleRepliesDiscarded: board.staleRepliesDiscarded,
      staleAudioBlocked: board.staleAudioBlocked,
      s96StartCount: board.stepStartCounts.s96,
      speech: speechSnapshot,
    });
  }, [board, speechSnapshot, onTelemetryChange]);

  useEffect(() => {
    if (!board.pendingReply) {
      setDelaySecondsLeft(null);
      return;
    }
    const update = () => {
      const target = boardRef.current.pendingReply;
      if (!target) {
        setDelaySecondsLeft(null);
        return;
      }
      setDelaySecondsLeft(Math.max(0, Math.ceil((target.deliverAtMs - Date.now()) / 1000)));
    };
    update();
    const id = window.setInterval(update, 200);
    return () => window.clearInterval(id);
  }, [board.pendingReply]);

  useEffect(() => {
    return () => {
      voiceRef.current?.stop();
      voiceRef.current = null;
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      speech.cancel('left lesson board');
    };
  }, [speech]);

  useEffect(() => {
    if (board.phase === 'completed' && lastCompletedEpochRef.current !== board.narrationEpoch) {
      lastCompletedEpochRef.current = board.narrationEpoch;
      onLessonCompleted();
    }
  }, [board.phase, board.narrationEpoch, onLessonCompleted]);

  // Execute each single-shot SpeakDirective exactly once.
  useEffect(() => {
    const directive = board.speakDirective;
    if (!directive) return;
    if (directive.id <= lastProcessedSpeakIdRef.current) return;
    lastProcessedSpeakIdRef.current = directive.id;

    const capturedEpoch = directive.epoch;
    const capturedStepId = directive.stepId;
    const capturedDirectiveId = directive.id;

    if (directive.kind === 'lesson') {
      speechDoneForDirectiveRef.current = null;
      const started = speech.speak(
        directive.text,
        {
          onEnd: () => {
            speechDoneForDirectiveRef.current = capturedDirectiveId;
            if (visualDoneForDirectiveRef.current === capturedDirectiveId) {
              commitBoard(
                finishCurrentStep(
                  boardRef.current,
                  capturedEpoch,
                  capturedStepId,
                  autoAdvanceRef.current,
                ),
              );
            }
          },
          onError: () => {
            speechDoneForDirectiveRef.current = capturedDirectiveId;
            if (visualDoneForDirectiveRef.current === capturedDirectiveId) {
              commitBoard(
                finishCurrentStep(
                  boardRef.current,
                  capturedEpoch,
                  capturedStepId,
                  autoAdvanceRef.current,
                ),
              );
            }
          },
        },
        directive.audioSrc,
      );

      if (!started) {
        speechDoneForDirectiveRef.current = capturedDirectiveId;
      }
    } else if (directive.kind === 'reply') {
      if (
        directive.interruptToken !== null &&
        !isReplyAudioAllowed(boardRef.current, directive.interruptToken)
      ) {
        commitBoard(recordBlockedStaleAudio(boardRef.current));
        return;
      }
      speech.speak(directive.text, {}, directive.audioSrc);
    }
  }, [board.speakDirective, speech, commitBoard]);

  // Progressive synchronized board mark loop.
  useEffect(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (
      board.phase !== 'playing' ||
      !board.speakDirective ||
      board.speakDirective.kind !== 'lesson'
    ) {
      return;
    }

    const epoch = board.narrationEpoch;
    const stepId = board.currentStepId;
    const directiveId = board.speakDirective.id;
    const durationMs = LESSON_STEP_BY_ID[stepId].writeDurationMs;
    const startedAt = performance.now();
    const initialProgress = boardRef.current.stepProgress;
    visualDoneForDirectiveRef.current = null;

    const frame = (now: number) => {
      const live = boardRef.current;
      if (
        live.phase !== 'playing' ||
        live.narrationEpoch !== epoch ||
        live.currentStepId !== stepId
      ) {
        return;
      }

      const elapsed = now - startedAt;
      const nextProgress = Math.min(1, initialProgress + elapsed / durationMs);
      if (nextProgress > live.stepProgress) {
        commitBoard(tickStepProgress(live, epoch, stepId, nextProgress));
      }

      if (nextProgress >= 1) {
        visualDoneForDirectiveRef.current = directiveId;
        if (speechDoneForDirectiveRef.current === directiveId) {
          commitBoard(
            finishCurrentStep(
              boardRef.current,
              epoch,
              stepId,
              autoAdvanceRef.current,
            ),
          );
          return;
        }
        if (elapsed >= durationMs + 6500) {
          speech.cancel('speech end timeout');
          commitBoard(
            finishCurrentStep(
              boardRef.current,
              epoch,
              stepId,
              autoAdvanceRef.current,
            ),
          );
          return;
        }
      }

      rafRef.current = window.requestAnimationFrame(frame);
    };

    rafRef.current = window.requestAnimationFrame(frame);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    board.phase,
    board.narrationEpoch,
    board.currentStepId,
    board.speakDirective,
    commitBoard,
    speech,
  ]);

  const scheduleSimulatedDelayedReply = useCallback(
    (
      capturedToken: number,
      askingStepId: StepId,
      reply: LessonReply,
      delayMs: number,
      userQuestion?: string,
    ) => {
      window.setTimeout(() => {
        // Deliberately un-cancellable to verify token guard even when cancel fails.
        const delivery = deliverDelayedReply(
          boardRef.current,
          capturedToken,
          askingStepId,
          reply,
          userQuestion,
        );
        commitBoard(delivery.state);

        if (!isReplyAudioAllowed(boardRef.current, capturedToken)) {
          commitBoard(recordBlockedStaleAudio(boardRef.current));
        }
      }, delayMs);
    },
    [commitBoard],
  );

  const handleStart = () => {
    speech.cancel('start');
    onLessonStarted();
    commitBoard(startLesson(boardRef.current));
  };

  const handleNextStep = () => {
    speech.cancel('next step');
    commitBoard(advanceToNextStep(boardRef.current));
  };

  const handlePauseToggle = () => {
    if (boardRef.current.phase === 'playing') {
      speech.cancel('paused');
      commitBoard(pauseLesson(boardRef.current));
    } else if (boardRef.current.phase === 'paused') {
      commitBoard(resumeFromPause(boardRef.current));
    }
  };

  const handleSelectBoardStep = (stepId: StepId) => {
    // Stop speech and board drawing IMMEDIATELY.
    live.cancel();
    speech.cancel('interrupted by board tap');
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const activeDelay = delayNextReplyMs;
    const { state: next, token, reply, delayed } = interruptWithStep(boardRef.current, stepId, {
      delayMs: activeDelay,
    });
    commitBoard(next);

    if (delayed) {
      onConsumeDelayAfterUse();
      scheduleSimulatedDelayedReply(token, stepId, reply, activeDelay);
    }
  };

  const handleFollowUp = (reply: LessonReply, userQuestion?: string) => {
    if (boardRef.current.phase !== 'interrupted' || !boardRef.current.askingStepId) return;
    speech.cancel('follow-up requested');

    const askingStepId = boardRef.current.askingStepId;
    const activeDelay = delayNextReplyMs;
    const { state: next, token, delayed } = requestFollowUp(boardRef.current, reply, {
      delayMs: activeDelay,
      userQuestion,
    });
    commitBoard(next);

    if (delayed) {
      onConsumeDelayAfterUse();
      scheduleSimulatedDelayedReply(token, askingStepId, reply, activeDelay, userQuestion);
    }
  };

  const handleTypedSubmit = (event: FormEvent) => {
    event.preventDefault();
    askBoard(typedQuestion);
  };

  const askBoard = (input: string) => {
    const question = input.trim().slice(0, 700);
    const id = boardRef.current.askingStepId;
    if (!id || !question || boardRef.current.phase !== 'interrupted') return;
    const fallback = matchTypedReply(id, question);
    speech.cancel('learner question');
    setTypedQuestion('');
    void live.ask(question, fallback, handleFollowUp);
  };

  const handleContinue = () => {
    voiceRef.current?.stop();
    setVoiceListening(false);
    live.cancel();
    speech.cancel('continue');
    commitBoard(continueFromInterrupt(boardRef.current));
  };

  const handleToggleVoice = () => {
    if (voiceListening) {
      voiceRef.current?.stop();
      setVoiceListening(false);
      return;
    }
    if (!boardRef.current.askingStepId) return;
    speech.cancel('voice question');
    setVoiceListening(true);
    const voiceToken = boardRef.current.interruptToken;
    voiceRef.current = startVoiceInput({
      onTranscript: (text) => {
        if (boardRef.current.interruptToken === voiceToken && voiceRef.current) askBoard(text);
      },
      onEnd: () => {
        setVoiceListening(false);
        voiceRef.current = null;
      },
      onError: () => {
        setVoiceListening(false);
        voiceRef.current = null;
      },
    });
  };

  const handleJumpToStep = (stepId: StepId) => {
    speech.cancel('jump');
    commitBoard(jumpToStep(boardRef.current, stepId));
  };

  const currentStep = LESSON_STEP_BY_ID[board.currentStepId];
  const askingStep = board.askingStepId ? LESSON_STEP_BY_ID[board.askingStepId] : null;
  const pausedAtStep = board.pausedAtStepId ? LESSON_STEP_BY_ID[board.pausedAtStepId] : null;
  const isInterrupted = board.phase === 'interrupted' && askingStep !== null;

  const creatureState: CreatureState =
    board.phase === 'interrupted'
      ? board.replyLoading
        ? 'listening'
        : speechSnapshot.speaking
          ? 'teaching'
          : 'listening'
      : board.phase === 'playing'
        ? 'teaching'
        : 'waiting';

  const creatureLabel =
    creatureState === 'teaching'
      ? muted
        ? 'Speaking (muted)'
        : 'Speaking'
      : creatureState === 'listening'
        ? 'Listening'
        : 'Waiting';

  const glanceTarget: StepId = isInterrupted ? askingStep.id : board.currentStepId;

  const hasMoreSteps = currentStep.order < 2;

  const lastReply = board.replies.at(-1);
  const boardNote = lastReply?.id.startsWith('live-tutor-') ? lastReply.visualHint : null;

  return (
    <div className={`teach-view ${isInterrupted ? 'has-doubt-open' : ''}`}>
      {/* Compact top bar: Back, title, Mute */}
      <div className="subbar">
        <button type="button" className="btn-link" onClick={onGoHome}>
          ← Wait, Why?
        </button>
        <div className="subbar__actions">
          <button
            type="button"
            className={`pill-toggle ${autoAdvance ? 'is-on' : ''}`}
            onClick={() => setAutoAdvance((v) => !v)}
            aria-pressed={autoAdvance}
            data-testid="auto-advance-toggle"
          >
            {autoAdvance ? 'Auto-advance: On' : 'Manual step'}
          </button>
          <button
            type="button"
            className={`pill-toggle ${muted ? 'is-muted' : ''}`}
            onClick={onToggleMute}
            aria-pressed={muted}
            data-testid="mute-toggle"
          >
            {muted ? '🔇 Muted' : '🔊 Sound on'}
          </button>
        </div>
      </div>

      {/* Main split workspace: side-by-side on desktop, board-above-sheet on iPhone */}
      <div className={`lesson-stage ${isInterrupted ? 'is-split' : ''}`}>
        <div className="lesson-stage__board">
          {/* Interactive white board with original SVG creature in its corner */}
          <Whiteboard
            board={board}
            onSelectStep={handleSelectBoardStep}
            creatureState={creatureState}
            creatureLabel={creatureLabel}
            creatureGlance={glanceTarget}
            creatureColor={creatureColor}
            onChangeCreatureColor={onChangeCreatureColor}
          />

          {/* Compact synchronized caption strip */}
          {askingStep && boardNote && (
            <aside className="tutor-board-note" aria-label="Live board note">
              <strong>About {askingStep.label}</strong>
              <span>{boardNote}</span>
            </aside>
          )}
          <section className="caption-strip" aria-label="Tutor caption">
            <div className="caption-strip__body">
              <div className="caption-strip__meta">
                <span className="eyebrow">
                  {isInterrupted ? `Paused on ${pausedAtStep?.label ?? currentStep.label}` : currentStep.label}
                </span>
                {muted && <span className="caption-strip__hint">Silent captions</span>}
              </div>
              <p className="caption-strip__text" data-testid="live-caption">
                {currentStep.caption}
              </p>
            </div>
          </section>

          {/* Learner-paced controls directly under the board */}
          <div className="control-row">
            {board.phase === 'idle' && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleStart}
                data-testid="start-lesson"
              >
                Start
              </button>
            )}

            {board.phase === 'waiting' && (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleNextStep}
                  data-testid="next-step"
                >
                  Next step →
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => handleJumpToStep(currentStep.id)}
                >
                  Replay line
                </button>
              </>
            )}

            {(board.phase === 'playing' || board.phase === 'paused') && (
              <>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={handlePauseToggle}
                  data-testid="pause-lesson"
                >
                  {board.phase === 'playing' ? 'Pause' : 'Resume'}
                </button>
                {hasMoreSteps && (
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={handleNextStep}
                    data-testid="next-step"
                  >
                    Next step →
                  </button>
                )}
              </>
            )}

            {board.phase === 'completed' && (
              <>
                <button type="button" className="btn btn--primary" onClick={onGoToQuiz}>
                  Quiz me
                </button>
                <button type="button" className="btn btn--secondary" onClick={handleStart}>
                  Replay board
                </button>
              </>
            )}

            {!isInterrupted && (
              <div className="step-jumps" aria-label="Jump to line">
                {(['s100', 's120', 's96'] as StepId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={`step-chip ${board.currentStepId === id && board.phase === 'playing' ? 'is-active' : ''}`}
                    onClick={() => handleJumpToStep(id)}
                    data-testid={`jump-${id}`}
                  >
                    {LESSON_STEP_BY_ID[id].label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {board.phase === 'completed' && (
            <p className="lesson-tip" data-testid="lesson-complete">
              Tip: tap <strong>₹120</strong> or <strong>₹96</strong> above anytime to ask why,
              or start <strong>Quiz me</strong> for two original questions.
            </p>
          )}
        </div>

        {/* Doubt panel: sits alongside board on desktop, short bottom sheet on iPhone */}
        {isInterrupted && askingStep && (
          <aside
            className="doubt-sheet"
            aria-label={`Explanation for ${askingStep.label}`}
            data-testid="ask-panel"
          >
            <div className="doubt-sheet__grip" aria-hidden="true" />
            <div className="doubt-sheet__badges">
              <span className="line-marker line-marker--asking" data-testid="badge-asking">
                Asking about {askingStep.label}
              </span>
              {pausedAtStep && (
                <span className="line-marker line-marker--paused" data-testid="badge-paused">
                  Paused at {pausedAtStep.label}
                </span>
              )}
            </div>

            <div className="doubt-sheet__scroll">
              {board.replies.map((entry) => (
                <article key={entry.id} className="reply-bubble" data-testid="reply-bubble">
                  {entry.userQuestion && (
                    <p className="reply-bubble__user">You asked: “{entry.userQuestion}”</p>
                  )}
                  <p className="reply-bubble__text">{entry.text}</p>
                  {entry.visualHint && (entry !== lastReply || !boardNote) && (
                    <div className="reply-bubble__visual">{entry.visualHint}</div>
                  )}
                </article>
              ))}

              {board.replyLoading && (
                <div className="reply-loading" data-testid="reply-loading">
                  Waiting for reply &amp; audio…
                  {delaySecondsLeft !== null && ` (${delaySecondsLeft}s left)`}
                </div>
              )}

              <div className="ask-chips" role="group" aria-label={`More about ${askingStep.label}`}>
                {askingStep.extraReplies.map((extra) => (
                  <button
                    key={extra.id}
                    type="button"
                    className="btn btn--chip"
                    onClick={() => { live.cancel(); handleFollowUp(extra); }}
                  >
                    {extra.label}
                  </button>
                ))}
              </div>

              <BoardPractice key={askingStep.id} chapterId={"percentages"} />
              <LiveTutorControls enabled={live.enabled} status={live.status} toggle={live.toggle} ask={askBoard} />
              <form className="ask-form" onSubmit={handleTypedSubmit}>
                <label htmlFor="ask-input" className="sr-only">
                  Ask about {askingStep.label}
                </label>
                <input
                  id="ask-input"
                  type="text"
                  className="ask-form__input"
                  maxLength={700}
                  value={typedQuestion}
                  onChange={(e) => setTypedQuestion(e.target.value)}
                  placeholder={`Ask about ${askingStep.label}…`}
                />
                {voiceSupported && (
                  <button
                    type="button"
                    className={`btn btn--secondary btn--sm ${voiceListening ? 'is-listening' : ''}`}
                    onClick={handleToggleVoice}
                    aria-pressed={voiceListening}
                    aria-label={voiceListening ? 'Stop voice input' : 'Ask by voice'}
                    title={voiceListening ? 'Listening… tap to stop' : 'Speak your question'}
                  >
                    {voiceListening ? '■ Stop' : 'Mic'}
                  </button>
                )}
                <button
                  type="submit"
                  className="btn btn--secondary btn--sm"
                  disabled={!typedQuestion.trim()}
                >
                  Ask
                </button>
              </form>
            </div>

            {/* Thumb-reach footer: Another way + Continue lesson always visible */}
            <div className="doubt-sheet__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => { live.cancel(); handleFollowUp(askingStep.anotherWayReply); }}
                data-testid="btn-another-way"
              >
                Another way
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleContinue}
                data-testid="ask-panel-continue"
              >
                Continue lesson
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
