import { LESSON_STEP_BY_ID, LESSON_STEPS } from '../data/chapter.ts';
import type { LessonReply, StepId } from '../types/tutor.ts';

export type BoardPhase =
  | 'idle'
  | 'playing'
  | 'waiting'
  | 'paused'
  | 'interrupted'
  | 'completed';

export interface SpeakDirective {
  id: number;
  epoch: number;
  /** Used for stale-audio guards on delayed replies. */
  interruptToken: number | null;
  kind: 'lesson' | 'reply';
  stepId: StepId;
  text: string;
  audioSrc?: string;
}

export interface ReplyEntry {
  id: string;
  label: string;
  text: string;
  visualHint?: string;
  userQuestion?: string;
}

export interface PendingReplyInfo {
  token: number;
  askingStepId: StepId;
  label: string;
  deliverAtMs: number;
}

export interface BoardState {
  phase: BoardPhase;
  currentStepId: StepId;
  /** Highest step revealed so far on the whiteboard (0 = s100, 1 = s120, 2 = s96). */
  highestRevealedOrder: number;
  /** Progress (0..1) of writing animation for `currentStepId`. */
  stepProgress: number;
  /** Monotonic generation guard for active narration playback. */
  narrationEpoch: number;
  /** Monotonic generation guard for active interruption/reply interactions. */
  interruptToken: number;
  /** Counter for unique speak directives so each utterance fires at most once. */
  nextSpeakId: number;
  /** When interrupted, which step the learner tapped to ask about (e.g. 's120'). */
  askingStepId: StepId | null;
  /** When interrupted during a sentence, which step was frozen (e.g. 's96'). */
  pausedAtStepId: StepId | null;
  /** Phase to return to if the learner tapped a step while idle/completed. */
  returnPhaseWhenNotPaused: 'idle' | 'completed';
  /** Active reply history anchored to `askingStepId`. */
  replies: ReplyEntry[];
  /** True while waiting on a delayed reply. */
  replyLoading: boolean;
  /** Metadata about the active delayed reply, if any. */
  pendingReply: PendingReplyInfo | null;
  /** Most recent speak command issued by a state transition. */
  speakDirective: SpeakDirective | null;
  /** Count of stale delayed replies dropped after cancellation/Continue. */
  staleRepliesDiscarded: number;
  /** Count of stale delayed audio plays blocked after cancellation/Continue. */
  staleAudioBlocked: number;
  /** Total times the ₹96 sentence was started/restarted (for testing "once"). */
  stepStartCounts: Record<StepId, number>;
}

export function createInitialBoardState(): BoardState {
  return {
    phase: 'idle',
    currentStepId: 's100',
    highestRevealedOrder: 0,
    stepProgress: 0,
    narrationEpoch: 0,
    interruptToken: 0,
    nextSpeakId: 1,
    askingStepId: null,
    pausedAtStepId: null,
    returnPhaseWhenNotPaused: 'idle',
    replies: [],
    replyLoading: false,
    pendingReply: null,
    speakDirective: null,
    staleRepliesDiscarded: 0,
    staleAudioBlocked: 0,
    stepStartCounts: { s100: 0, s120: 0, s96: 0 },
  };
}

function makeLessonDirective(
  state: BoardState,
  epoch: number,
  stepId: StepId,
): SpeakDirective {
  const step = LESSON_STEP_BY_ID[stepId];
  return {
    id: state.nextSpeakId,
    epoch,
    interruptToken: null,
    kind: 'lesson',
    stepId,
    text: step.caption,
    audioSrc: step.audioSrc,
  };
}

export function startLesson(state: BoardState): BoardState {
  const epoch = state.narrationEpoch + 1;
  const token = state.interruptToken + 1;
  const stepId: StepId = 's100';
  return {
    ...state,
    phase: 'playing',
    currentStepId: stepId,
    highestRevealedOrder: 0,
    stepProgress: 0,
    narrationEpoch: epoch,
    interruptToken: token,
    nextSpeakId: state.nextSpeakId + 1,
    askingStepId: null,
    pausedAtStepId: null,
    returnPhaseWhenNotPaused: 'idle',
    replies: [],
    replyLoading: false,
    pendingReply: null,
    speakDirective: makeLessonDirective(state, epoch, stepId),
    stepStartCounts: {
      ...state.stepStartCounts,
      [stepId]: state.stepStartCounts[stepId] + 1,
    },
  };
}

/**
 * Jump directly to a specific step (for reviewing/testing a step cleanly).
 * Never leaves an old interruption or delayed reply active.
 */
export function jumpToStep(state: BoardState, stepId: StepId): BoardState {
  const step = LESSON_STEP_BY_ID[stepId];
  const epoch = state.narrationEpoch + 1;
  const token = state.interruptToken + 1;
  return {
    ...state,
    phase: 'playing',
    currentStepId: stepId,
    highestRevealedOrder: Math.max(state.highestRevealedOrder, step.order),
    stepProgress: 0,
    narrationEpoch: epoch,
    interruptToken: token,
    nextSpeakId: state.nextSpeakId + 1,
    askingStepId: null,
    pausedAtStepId: null,
    replies: [],
    replyLoading: false,
    pendingReply: null,
    speakDirective: makeLessonDirective(state, epoch, stepId),
    stepStartCounts: {
      ...state.stepStartCounts,
      [stepId]: state.stepStartCounts[stepId] + 1,
    },
  };
}

export function pauseLesson(state: BoardState): BoardState {
  if (state.phase !== 'playing') return state;
  return {
    ...state,
    phase: 'paused',
    narrationEpoch: state.narrationEpoch + 1,
    speakDirective: null,
  };
}

/**
 * Only resumes a plain pause. NEVER exits an interruption — only
 * `continueFromInterrupt` may resume after the learner asks about a step.
 */
export function resumeFromPause(state: BoardState): BoardState {
  if (state.phase !== 'paused') return state;
  const epoch = state.narrationEpoch + 1;
  return {
    ...state,
    phase: 'playing',
    stepProgress: 0,
    narrationEpoch: epoch,
    nextSpeakId: state.nextSpeakId + 1,
    speakDirective: makeLessonDirective(state, epoch, state.currentStepId),
    stepStartCounts: {
      ...state.stepStartCounts,
      [state.currentStepId]: state.stepStartCounts[state.currentStepId] + 1,
    },
  };
}

export function tickStepProgress(
  state: BoardState,
  epoch: number,
  stepId: StepId,
  progress: number,
): BoardState {
  if (
    state.phase !== 'playing' ||
    state.narrationEpoch !== epoch ||
    state.currentStepId !== stepId
  ) {
    return state;
  }
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped <= state.stepProgress) return state;
  return { ...state, stepProgress: clamped };
}

/**
 * Moves explicitly to the next step when the learner taps "Next step"
 * (supports silent self-paced study where the learner controls when each step appears).
 */
export function advanceToNextStep(state: BoardState): BoardState {
  if (state.phase === 'interrupted') return state;
  const current = LESSON_STEP_BY_ID[state.currentStepId];
  const next = LESSON_STEPS[current.order + 1];
  if (!next) {
    return {
      ...state,
      phase: 'completed',
      stepProgress: 1,
      highestRevealedOrder: LESSON_STEPS.length - 1,
      narrationEpoch: state.narrationEpoch + 1,
      speakDirective: null,
    };
  }
  const nextEpoch = state.narrationEpoch + 1;
  return {
    ...state,
    phase: 'playing',
    currentStepId: next.id,
    highestRevealedOrder: Math.max(state.highestRevealedOrder, next.order),
    stepProgress: 0,
    narrationEpoch: nextEpoch,
    nextSpeakId: state.nextSpeakId + 1,
    speakDirective: makeLessonDirective(state, nextEpoch, next.id),
    stepStartCounts: {
      ...state.stepStartCounts,
      [next.id]: state.stepStartCounts[next.id] + 1,
    },
  };
}

export function finishCurrentStep(
  state: BoardState,
  epoch: number,
  stepId: StepId,
  autoAdvance = true,
): BoardState {
  if (
    state.phase !== 'playing' ||
    state.narrationEpoch !== epoch ||
    state.currentStepId !== stepId
  ) {
    return state;
  }
  const current = LESSON_STEP_BY_ID[stepId];
  const next = LESSON_STEPS[current.order + 1];
  if (!next) {
    return {
      ...state,
      phase: 'completed',
      stepProgress: 1,
      highestRevealedOrder: LESSON_STEPS.length - 1,
      narrationEpoch: state.narrationEpoch + 1,
      speakDirective: null,
    };
  }
  if (!autoAdvance) {
    return {
      ...state,
      phase: 'waiting',
      stepProgress: 1,
      highestRevealedOrder: Math.max(state.highestRevealedOrder, current.order),
      narrationEpoch: state.narrationEpoch + 1,
      speakDirective: null,
    };
  }
  const nextEpoch = state.narrationEpoch + 1;
  return {
    ...state,
    phase: 'playing',
    currentStepId: next.id,
    highestRevealedOrder: Math.max(state.highestRevealedOrder, next.order),
    stepProgress: 0,
    narrationEpoch: nextEpoch,
    nextSpeakId: state.nextSpeakId + 1,
    speakDirective: makeLessonDirective(state, nextEpoch, next.id),
    stepStartCounts: {
      ...state.stepStartCounts,
      [next.id]: state.stepStartCounts[next.id] + 1,
    },
  };
}

export interface ReplyOptions {
  delayMs?: number;
  nowMs?: number;
  userQuestion?: string;
}

/**
 * Stops speech & writing immediately and anchors a question to `askingStepId`.
 * Preserves the exact `pausedAtStepId` (e.g., 's96') so both
 * "Asking about ₹120" and "Paused at ₹96" remain visible together.
 */
export function interruptWithStep(
  state: BoardState,
  askingStepId: StepId,
  options: ReplyOptions = {},
): { state: BoardState; token: number; reply: LessonReply; delayed: boolean } {
  const step = LESSON_STEP_BY_ID[askingStepId];
  const reply = step.defaultReply;
  const epoch = state.narrationEpoch + 1;
  const token = state.interruptToken + 1;
  const delayMs = options.delayMs ?? 0;
  const delayed = delayMs > 0;

  let pausedAtStepId: StepId | null;
  let returnPhaseWhenNotPaused: 'idle' | 'completed';

  if (state.phase === 'interrupted') {
    pausedAtStepId = state.pausedAtStepId;
    returnPhaseWhenNotPaused = state.returnPhaseWhenNotPaused;
  } else if (state.phase === 'playing' || state.phase === 'paused' || state.phase === 'waiting') {
    pausedAtStepId = state.currentStepId;
    returnPhaseWhenNotPaused = state.returnPhaseWhenNotPaused;
  } else {
    pausedAtStepId = null;
    returnPhaseWhenNotPaused = state.phase === 'completed' ? 'completed' : 'idle';
  }

  const nextState: BoardState = {
    ...state,
    phase: 'interrupted',
    narrationEpoch: epoch,
    interruptToken: token,
    askingStepId,
    pausedAtStepId,
    returnPhaseWhenNotPaused,
    replies: delayed
      ? []
      : [
          {
            id: `${reply.id}-${token}`,
            label: reply.label,
            text: reply.text,
            visualHint: reply.visualHint,
            userQuestion: options.userQuestion,
          },
        ],
    replyLoading: delayed,
    pendingReply: delayed
      ? {
          token,
          askingStepId,
          label: reply.label,
          deliverAtMs: (options.nowMs ?? Date.now()) + delayMs,
        }
      : null,
    nextSpeakId: delayed ? state.nextSpeakId : state.nextSpeakId + 1,
    speakDirective: delayed
      ? null
      : {
          id: state.nextSpeakId,
          epoch,
          interruptToken: token,
          kind: 'reply',
          stepId: askingStepId,
          text: reply.text,
          audioSrc: reply.audioSrc,
        },
  };

  return { state: nextState, token, reply, delayed };
}

/**
 * Triggers "Another way", an authored quick chip, or a tap-and-type reply.
 * Strictly keeps `askingStepId` and `pausedAtStepId` intact and NEVER resumes playback.
 */
export function requestFollowUp(
  state: BoardState,
  reply: LessonReply,
  options: ReplyOptions = {},
): { state: BoardState; token: number; delayed: boolean } {
  if (state.phase !== 'interrupted' || !state.askingStepId) {
    return { state, token: state.interruptToken, delayed: false };
  }

  const epoch = state.narrationEpoch + 1;
  const token = state.interruptToken + 1;
  const delayMs = options.delayMs ?? 0;
  const delayed = delayMs > 0;
  const entry: ReplyEntry = {
    id: `${reply.id}-${token}`,
    label: reply.label,
    text: reply.text,
    visualHint: reply.visualHint,
    userQuestion: options.userQuestion,
  };

  const nextState: BoardState = {
    ...state,
    narrationEpoch: epoch,
    interruptToken: token,
    replies: delayed ? state.replies : [...state.replies, entry],
    replyLoading: delayed,
    pendingReply: delayed
      ? {
          token,
          askingStepId: state.askingStepId,
          label: reply.label,
          deliverAtMs: (options.nowMs ?? Date.now()) + delayMs,
        }
      : null,
    nextSpeakId: delayed ? state.nextSpeakId : state.nextSpeakId + 1,
    speakDirective: delayed
      ? null
      : {
          id: state.nextSpeakId,
          epoch,
          interruptToken: token,
          kind: 'reply',
          stepId: state.askingStepId,
          text: reply.text,
          audioSrc: reply.audioSrc,
        },
  };

  return { state: nextState, token, delayed };
}

/**
 * Attempts to apply a delayed reply. Even if cancellation failed and this callback
 * still fires 5 seconds later after Continue (or another question), the token guard
 * discards it completely without opening the panel, moving the board, or speaking.
 */
export function deliverDelayedReply(
  state: BoardState,
  capturedToken: number,
  askingStepId: StepId,
  reply: LessonReply,
  userQuestion?: string,
): { state: BoardState; accepted: boolean } {
  if (
    state.phase !== 'interrupted' ||
    state.interruptToken !== capturedToken ||
    state.askingStepId !== askingStepId
  ) {
    return {
      state: {
        ...state,
        staleRepliesDiscarded: state.staleRepliesDiscarded + 1,
      },
      accepted: false,
    };
  }

  const entry: ReplyEntry = {
    id: `${reply.id}-${capturedToken}`,
    label: reply.label,
    text: reply.text,
    visualHint: reply.visualHint,
    userQuestion,
  };

  return {
    accepted: true,
    state: {
      ...state,
      replies: [...state.replies, entry],
      replyLoading: false,
      pendingReply: null,
      nextSpeakId: state.nextSpeakId + 1,
      speakDirective: {
        id: state.nextSpeakId,
        epoch: state.narrationEpoch,
        interruptToken: capturedToken,
        kind: 'reply',
        stepId: askingStepId,
        text: reply.text,
        audioSrc: reply.audioSrc,
      },
    },
  };
}

/**
 * Pure guard for delayed audio arrival: returns true only if the reply interaction
 * that scheduled the audio is STILL active.
 */
export function isReplyAudioAllowed(state: BoardState, capturedToken: number): boolean {
  return state.phase === 'interrupted' && state.interruptToken === capturedToken;
}

export function recordBlockedStaleAudio(state: BoardState): BoardState {
  return {
    ...state,
    staleAudioBlocked: state.staleAudioBlocked + 1,
  };
}

/**
 * The ONLY transition allowed to leave an interruption and restart narration.
 * Always resets the paused sentence's progress to 0 so the WHOLE sentence
 * (e.g., ₹96) restarts cleanly, exactly once.
 */
export function continueFromInterrupt(state: BoardState): BoardState {
  if (state.phase !== 'interrupted') return state;
  const epoch = state.narrationEpoch + 1;
  const token = state.interruptToken + 1;

  if (state.pausedAtStepId === null) {
    return {
      ...state,
      phase: state.returnPhaseWhenNotPaused,
      narrationEpoch: epoch,
      interruptToken: token,
      askingStepId: null,
      pausedAtStepId: null,
      replies: [],
      replyLoading: false,
      pendingReply: null,
      speakDirective: null,
    };
  }

  const resumeStep = state.pausedAtStepId;
  return {
    ...state,
    phase: 'playing',
    currentStepId: resumeStep,
    stepProgress: 0,
    narrationEpoch: epoch,
    interruptToken: token,
    nextSpeakId: state.nextSpeakId + 1,
    askingStepId: null,
    pausedAtStepId: null,
    replies: [],
    replyLoading: false,
    pendingReply: null,
    speakDirective: makeLessonDirective(state, epoch, resumeStep),
    stepStartCounts: {
      ...state.stepStartCounts,
      [resumeStep]: state.stepStartCounts[resumeStep] + 1,
    },
  };
}
