import { BoardPractice } from './BoardPractice.tsx';
import { LiveTutorControls } from './LiveTutorControls.tsx';
import { useLiveTutor } from '../lib/useLiveTutor.ts';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  advanceGenericStep,
  continueGenericInterrupt,
  createGenericBoardState,
  deliverGenericDelayedReply,
  finishGenericStep,
  interruptGenericStep,
  isGenericReplyAudioAllowed,
  jumpGenericStep,
  matchStepTypedReply,
  pauseGenericLesson,
  recordGenericBlockedAudio,
  requestGenericFollowUp,
  resumeGenericPause,
  startGenericLesson,
  tickGenericProgress,
  type GenericBoardState,
} from '../lib/chapterBoardState.ts';
import type { SpeechEngine, SpeechSnapshot } from '../lib/speech.ts';
import { isVoiceInputSupported, startVoiceInput, type VoiceSession } from '../lib/voiceInput.ts';
import type { ChapterDefinition, CreatureColor, CreatureState, LessonReply, StepId } from '../types/tutor.ts';
import { ChapterBoard } from './ChapterBoard.tsx';

interface ChapterTeachViewProps {
  chapter: ChapterDefinition;
  speech: SpeechEngine;
  speechSnapshot: SpeechSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  creatureColor: CreatureColor;
  onChangeCreatureColor: (color: CreatureColor) => void;
  delayNextReplyMs: number;
  onConsumeDelayAfterUse: () => void;
  onLessonStarted: () => void;
  onLessonCompleted: (lastStepId: string) => void;
  onGoToPractice: () => void;
}

export function ChapterTeachView({
  chapter,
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
  onGoToPractice,
}: ChapterTeachViewProps) {
  const steps = chapter.lessonSteps;
  const [board, setBoard] = useState<GenericBoardState>(() => createGenericBoardState(steps));
  const boardRef = useRef<GenericBoardState>(board);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const autoAdvanceRef = useRef(autoAdvance);
  autoAdvanceRef.current = autoAdvance;

  const live = useLiveTutor(chapter.id, boardRef);
  const [typedQuestion, setTypedQuestion] = useState('');
  const [voiceListening, setVoiceListening] = useState(false);
  const voiceRef = useRef<VoiceSession | null>(null);
  const voiceSupported = isVoiceInputSupported();
  const [delaySecondsLeft, setDelaySecondsLeft] = useState<number | null>(null);
  const lastSpeakIdRef = useRef<number>(0);
  const lastCompletedEpochRef = useRef<number>(-1);
  const rafRef = useRef<number | null>(null);
  const speechDoneRef = useRef<number | null>(null);
  const visualDoneRef = useRef<number | null>(null);

  boardRef.current = board;

  const commitBoard = useCallback((next: GenericBoardState) => {
    boardRef.current = next;
    setBoard(next);
  }, []);

  // Reset board if chapter changes.
  useEffect(() => {
    speech.cancel('chapter changed');
    lastSpeakIdRef.current = 0;
    lastCompletedEpochRef.current = -1;
    const fresh = createGenericBoardState(chapter.lessonSteps);
    commitBoard(fresh);
  }, [chapter.id, chapter.lessonSteps, speech, commitBoard]);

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
      speech.cancel('left chapter board');
    };
  }, [speech]);

  useEffect(() => {
    if (board.phase === 'completed' && lastCompletedEpochRef.current !== board.narrationEpoch) {
      lastCompletedEpochRef.current = board.narrationEpoch;
      onLessonCompleted(steps[steps.length - 1]?.id ?? '');
    }
  }, [board.phase, board.narrationEpoch, onLessonCompleted, steps]);

  useEffect(() => {
    const directive = board.speakDirective;
    if (!directive || directive.id <= lastSpeakIdRef.current) return;
    lastSpeakIdRef.current = directive.id;
    const capturedEpoch = directive.epoch;
    const capturedStepId = directive.stepId;
    const capturedId = directive.id;

    if (directive.kind === 'lesson') {
      speechDoneRef.current = null;
      const started = speech.speak(
        directive.text,
        {
          onEnd: () => {
            speechDoneRef.current = capturedId;
            if (visualDoneRef.current === capturedId) {
              commitBoard(finishGenericStep(boardRef.current, steps, capturedEpoch, capturedStepId, autoAdvanceRef.current));
            }
          },
          onError: () => {
            speechDoneRef.current = capturedId;
            if (visualDoneRef.current === capturedId) {
              commitBoard(finishGenericStep(boardRef.current, steps, capturedEpoch, capturedStepId, autoAdvanceRef.current));
            }
          },
        },
        directive.audioSrc,
      );
      if (!started) speechDoneRef.current = capturedId;
    } else if (directive.kind === 'reply') {
      if (directive.interruptToken !== null && !isGenericReplyAudioAllowed(boardRef.current, directive.interruptToken)) {
        commitBoard(recordGenericBlockedAudio(boardRef.current));
        return;
      }
      speech.speak(directive.text, {}, directive.audioSrc);
    }
  }, [board.speakDirective, speech, commitBoard, steps]);

  useEffect(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (board.phase !== 'playing' || !board.speakDirective || board.speakDirective.kind !== 'lesson') {
      return;
    }

    const epoch = board.narrationEpoch;
    const stepId = board.currentStepId;
    const directiveId = board.speakDirective.id;
    const step = steps.find((s) => s.id === stepId) ?? steps[0];
    const startedAt = performance.now();
    const initialProgress = boardRef.current.stepProgress;
    visualDoneRef.current = null;

    const frame = (now: number) => {
      const live = boardRef.current;
      if (live.phase !== 'playing' || live.narrationEpoch !== epoch || live.currentStepId !== stepId) return;
      const elapsed = now - startedAt;
      const nextProgress = Math.min(1, initialProgress + elapsed / step.writeDurationMs);
      if (nextProgress > live.stepProgress) {
        commitBoard(tickGenericProgress(live, epoch, stepId, nextProgress));
      }
      if (nextProgress >= 1) {
        visualDoneRef.current = directiveId;
        if (speechDoneRef.current === directiveId) {
          commitBoard(finishGenericStep(boardRef.current, steps, epoch, stepId, autoAdvanceRef.current));
          return;
        }
        if (elapsed >= step.writeDurationMs + 6500) {
          speech.cancel('speech timeout');
          commitBoard(finishGenericStep(boardRef.current, steps, epoch, stepId, autoAdvanceRef.current));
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
  }, [board.phase, board.narrationEpoch, board.currentStepId, board.speakDirective, commitBoard, speech, steps]);

  const scheduleDelayed = (
    capturedToken: number,
    askingStepId: string,
    reply: LessonReply,
    delayMs: number,
    userQuestion?: string,
  ) => {
    window.setTimeout(() => {
      const delivery = deliverGenericDelayedReply(boardRef.current, capturedToken, askingStepId, reply, userQuestion);
      commitBoard(delivery.state);
      if (!isGenericReplyAudioAllowed(boardRef.current, capturedToken)) {
        commitBoard(recordGenericBlockedAudio(boardRef.current));
      }
    }, delayMs);
  };

  const handleSelectStep = (stepId: string) => {
    live.cancel();
    speech.cancel('interrupted by board tap');
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const activeDelay = delayNextReplyMs;
    const { state: next, token, reply, delayed } = interruptGenericStep(boardRef.current, steps, stepId, {
      delayMs: activeDelay,
    });
    commitBoard(next);
    if (delayed) {
      onConsumeDelayAfterUse();
      scheduleDelayed(token, stepId, reply, activeDelay);
    }
  };

  const handleFollowUp = (reply: LessonReply, userQuestion?: string) => {
    if (boardRef.current.phase !== 'interrupted' || !boardRef.current.askingStepId) return;
    speech.cancel('follow-up');
    const askingId = boardRef.current.askingStepId;
    const activeDelay = delayNextReplyMs;
    const { state: next, token, delayed } = requestGenericFollowUp(boardRef.current, reply, {
      delayMs: activeDelay,
      userQuestion,
    });
    commitBoard(next);
    if (delayed) {
      onConsumeDelayAfterUse();
      scheduleDelayed(token, askingId, reply, activeDelay, userQuestion);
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
    const asking = steps.find(s => s.id === id);
    if (!asking) return;
    const fallback = matchStepTypedReply(asking, question);
    speech.cancel('learner question');
    setTypedQuestion('');
    void live.ask(question, fallback, handleFollowUp);
  };

  const handleToggleVoice = () => {
    if (voiceListening) {
      voiceRef.current?.stop();
      setVoiceListening(false);
      return;
    }
    const askingId = boardRef.current.askingStepId;
    if (!askingId) return;
    const asking = steps.find((s) => s.id === askingId);
    if (!asking) return;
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

  const currentStep = steps.find((s) => s.id === board.currentStepId) ?? steps[0];
  const askingStep = board.askingStepId ? steps.find((s) => s.id === board.askingStepId) ?? null : null;
  const pausedStep = board.pausedAtStepId ? steps.find((s) => s.id === board.pausedAtStepId) ?? null : null;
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

  const glanceTarget: StepId =
    currentStep.order === 0 ? 's100' : currentStep.order === 1 ? 's120' : 's96';

  const lastReply = board.replies.at(-1);
  const boardNote = lastReply?.id.startsWith('live-tutor-') ? lastReply.visualHint : null;

  return (
    <div className={`teach-view ${isInterrupted ? 'has-doubt-open' : ''}`}>
      <div className="subbar subbar--compact">
        <span className="eyebrow">Tap any step on the board to ask why</span>
        <div className="subbar__actions">
          <button
            type="button"
            className={`pill-toggle ${autoAdvance ? 'is-on' : ''}`}
            onClick={() => setAutoAdvance((v) => !v)}
            aria-pressed={autoAdvance}
          >
            {autoAdvance ? 'Auto-advance: On' : 'Manual step'}
          </button>
          <button
            type="button"
            className={`pill-toggle ${muted ? 'is-muted' : ''}`}
            onClick={onToggleMute}
            aria-pressed={muted}
          >
            {muted ? '🔇 Muted' : '🔊 Sound on'}
          </button>
        </div>
      </div>

      <div className={`lesson-stage ${isInterrupted ? 'is-split' : ''}`}>
        <div className="lesson-stage__board">
          <ChapterBoard
            chapter={chapter}
            board={board}
            onSelectStep={handleSelectStep}
            creatureState={creatureState}
            creatureLabel={creatureState === 'teaching' ? (muted ? 'Speaking (muted)' : 'Speaking') : creatureState === 'listening' ? 'Listening' : 'Waiting'}
            creatureGlance={glanceTarget}
            creatureColor={creatureColor}
            onChangeCreatureColor={onChangeCreatureColor}
          />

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
                  {isInterrupted ? `Paused on ${pausedStep?.label ?? currentStep.label}` : currentStep.label}
                </span>
                {muted && <span className="caption-strip__hint">Silent captions</span>}
              </div>
              <p className="caption-strip__text">{currentStep.caption}</p>
            </div>
          </section>

          <div className="control-row">
            {board.phase === 'idle' && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  speech.cancel('start');
                  onLessonStarted();
                  commitBoard(startGenericLesson(boardRef.current, steps));
                }}
              >
                Start lesson
              </button>
            )}

            {board.phase === 'waiting' && (
              <>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => {
                    speech.cancel('next');
                    commitBoard(advanceGenericStep(boardRef.current, steps));
                  }}
                >
                  Next step →
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    speech.cancel('replay');
                    commitBoard(jumpGenericStep(boardRef.current, steps, currentStep.id));
                  }}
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
                  onClick={() => {
                    if (boardRef.current.phase === 'playing') {
                      speech.cancel('pause');
                      commitBoard(pauseGenericLesson(boardRef.current));
                    } else {
                      commitBoard(resumeGenericPause(boardRef.current, steps));
                    }
                  }}
                >
                  {board.phase === 'playing' ? 'Pause' : 'Resume'}
                </button>
                {currentStep.order < steps.length - 1 && (
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => {
                      speech.cancel('next');
                      commitBoard(advanceGenericStep(boardRef.current, steps));
                    }}
                  >
                    Next step →
                  </button>
                )}
              </>
            )}

            {board.phase === 'completed' && (
              <>
                <button type="button" className="btn btn--primary" onClick={onGoToPractice}>
                  Practice {chapter.practiceQuestions.length} questions →
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => {
                    speech.cancel('replay');
                    onLessonStarted();
                    commitBoard(startGenericLesson(boardRef.current, steps));
                  }}
                >
                  Replay board
                </button>
              </>
            )}

            {!isInterrupted && (
              <div className="step-jumps" aria-label="Jump to line">
                {steps.map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    className={`step-chip ${board.currentStepId === step.id && board.phase === 'playing' ? 'is-active' : ''}`}
                    onClick={() => {
                      speech.cancel('jump');
                      commitBoard(jumpGenericStep(boardRef.current, steps, step.id));
                    }}
                  >
                    {step.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {isInterrupted && askingStep && (
          <aside className="doubt-sheet" aria-label={`Explanation for ${askingStep.label}`}>
            <div className="doubt-sheet__grip" aria-hidden="true" />
            <div className="doubt-sheet__badges">
              <span className="line-marker line-marker--asking">Asking about {askingStep.label}</span>
              {pausedStep && (
                <span className="line-marker line-marker--paused">Paused at {pausedStep.label}</span>
              )}
            </div>

            <div className="doubt-sheet__scroll">
              {board.replies.map((entry) => (
                <article key={entry.id} className="reply-bubble">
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
                <div className="reply-loading">
                  Waiting for reply &amp; audio…
                  {delaySecondsLeft !== null && ` (${delaySecondsLeft}s left)`}
                </div>
              )}

              {askingStep.extraReplies.length > 0 && (
                <div className="ask-chips">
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
              )}

              <BoardPractice key={askingStep.id} chapterId={chapter.id} />
              <LiveTutorControls enabled={live.enabled} status={live.status} toggle={live.toggle} ask={askBoard} />
              <form className="ask-form" onSubmit={handleTypedSubmit}>
                <label htmlFor={`ask-${askingStep.id}`} className="sr-only">
                  Ask about {askingStep.label}
                </label>
                <input
                  id={`ask-${askingStep.id}`}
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
                  >
                    {voiceListening ? '■ Stop' : 'Mic'}
                  </button>
                )}
                <button type="submit" className="btn btn--secondary btn--sm" disabled={!typedQuestion.trim()}>
                  Ask
                </button>
              </form>
            </div>

            <div className="doubt-sheet__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => { live.cancel(); handleFollowUp(askingStep.anotherWayReply); }}
              >
                Another way
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  live.cancel();
                  voiceRef.current?.stop();
                  voiceRef.current = null;
                  setVoiceListening(false);
                  speech.cancel('continue');
                  commitBoard(continueGenericInterrupt(boardRef.current, steps));
                }}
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
