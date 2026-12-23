import type { GenericLessonStep, LessonReply } from '../types/tutor.ts';
import type { BoardPhase, PendingReplyInfo, ReplyEntry } from './boardState.ts';

export interface GenericSpeakDirective {
  id: number;
  epoch: number;
  interruptToken: number | null;
  kind: 'lesson' | 'reply';
  stepId: string;
  text: string;
  audioSrc?: string;
}

export interface GenericPendingReplyInfo extends Omit<PendingReplyInfo, 'askingStepId'> {
  askingStepId: string;
}

export interface GenericBoardState {
  phase: BoardPhase;
  currentStepId: string;
  highestRevealedOrder: number;
  stepProgress: number;
  narrationEpoch: number;
  interruptToken: number;
  nextSpeakId: number;
  askingStepId: string | null;
  pausedAtStepId: string | null;
  returnPhaseWhenNotPaused: 'idle' | 'completed';
  replies: ReplyEntry[];
  replyLoading: boolean;
  pendingReply: GenericPendingReplyInfo | null;
  speakDirective: GenericSpeakDirective | null;
  staleRepliesDiscarded: number;
  staleAudioBlocked: number;
  stepStartCounts: Record<string, number>;
}

function findStep(steps: GenericLessonStep[], id: string): GenericLessonStep {
  return steps.find((s) => s.id === id) ?? steps[0];
}

export function matchStepTypedReply(step: GenericLessonStep, rawInput: string): LessonReply {
  const query = rawInput.trim().toLowerCase();
  if (!query) return step.defaultReply;

  const candidates = [step.anotherWayReply, ...step.extraReplies, step.defaultReply];
  let bestReply: LessonReply | null = null;
  let bestScore = 0;

  for (const candidate of candidates) {
    let score = 0;
    for (const kw of candidate.keywords) {
      if (query.includes(kw.toLowerCase())) {
        score += kw.length > 3 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestReply = candidate;
    }
  }

  if (bestReply && bestScore > 0) return bestReply;

  return {
    id: `${step.id}-fallback`,
    label: 'Offline tutor note',
    text: step.fallbackReply,
    keywords: [],
  };
}

export function createGenericBoardState(steps: GenericLessonStep[]): GenericBoardState {
  const counts: Record<string, number> = {};
  for (const s of steps) counts[s.id] = 0;
  return {
    phase: 'idle',
    currentStepId: steps[0]?.id ?? '',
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
    stepStartCounts: counts,
  };
}

function makeDirective(
  state: GenericBoardState,
  steps: GenericLessonStep[],
  epoch: number,
  stepId: string,
): GenericSpeakDirective {
  const step = findStep(steps, stepId);
  return {
    id: state.nextSpeakId,
    epoch,
    interruptToken: null,
    kind: 'lesson',
    stepId: step.id,
    text: step.caption,
    audioSrc: step.audioSrc,
  };
}

export function startGenericLesson(
  state: GenericBoardState,
  steps: GenericLessonStep[],
): GenericBoardState {
  const first = steps[0];
  const epoch = state.narrationEpoch + 1;
  const token = state.interruptToken + 1;
  return {
    ...state,
    phase: 'playing',
    currentStepId: first.id,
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
    speakDirective: makeDirective(state, steps, epoch, first.id),
    stepStartCounts: {
      ...state.stepStartCounts,
      [first.id]: (state.stepStartCounts[first.id] ?? 0) + 1,
    },
  };
}

export function jumpGenericStep(
  state: GenericBoardState,
  steps: GenericLessonStep[],
  stepId: string,
): GenericBoardState {
  const step = findStep(steps, stepId);
  const epoch = state.narrationEpoch + 1;
  const token = state.interruptToken + 1;
  return {
    ...state,
    phase: 'playing',
    currentStepId: step.id,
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
    speakDirective: makeDirective(state, steps, epoch, step.id),
    stepStartCounts: {
      ...state.stepStartCounts,
      [step.id]: (state.stepStartCounts[step.id] ?? 0) + 1,
    },
  };
}

export function pauseGenericLesson(state: GenericBoardState): GenericBoardState {
  if (state.phase !== 'playing') return state;
  return {
    ...state,
    phase: 'paused',
    narrationEpoch: state.narrationEpoch + 1,
    speakDirective: null,
  };
}

export function resumeGenericPause(
  state: GenericBoardState,
  steps: GenericLessonStep[],
): GenericBoardState {
  if (state.phase !== 'paused') return state;
  const epoch = state.narrationEpoch + 1;
  return {
    ...state,
    phase: 'playing',
    stepProgress: 0,
    narrationEpoch: epoch,
    nextSpeakId: state.nextSpeakId + 1,
    speakDirective: makeDirective(state, steps, epoch, state.currentStepId),
    stepStartCounts: {
      ...state.stepStartCounts,
      [state.currentStepId]: (state.stepStartCounts[state.currentStepId] ?? 0) + 1,
    },
  };
}

export function tickGenericProgress(
  state: GenericBoardState,
  epoch: number,
  stepId: string,
  progress: number,
): GenericBoardState {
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

export function advanceGenericStep(
  state: GenericBoardState,
  steps: GenericLessonStep[],
): GenericBoardState {
  if (state.phase === 'interrupted') return state;
  const current = findStep(steps, state.currentStepId);
  const next = steps[current.order + 1];
  if (!next) {
    return {
      ...state,
      phase: 'completed',
      stepProgress: 1,
      highestRevealedOrder: steps.length - 1,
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
    speakDirective: makeDirective(state, steps, nextEpoch, next.id),
    stepStartCounts: {
      ...state.stepStartCounts,
      [next.id]: (state.stepStartCounts[next.id] ?? 0) + 1,
    },
  };
}

export function finishGenericStep(
  state: GenericBoardState,
  steps: GenericLessonStep[],
  epoch: number,
  stepId: string,
  autoAdvance = true,
): GenericBoardState {
  if (
    state.phase !== 'playing' ||
    state.narrationEpoch !== epoch ||
    state.currentStepId !== stepId
  ) {
    return state;
  }
  const current = findStep(steps, stepId);
  const next = steps[current.order + 1];
  if (!next) {
    return {
      ...state,
      phase: 'completed',
      stepProgress: 1,
      highestRevealedOrder: steps.length - 1,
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
  return advanceGenericStep(state, steps);
}

export function interruptGenericStep(
  state: GenericBoardState,
  steps: GenericLessonStep[],
  askingStepId: string,
  options: { delayMs?: number; nowMs?: number; userQuestion?: string } = {},
): { state: GenericBoardState; token: number; reply: LessonReply; delayed: boolean } {
  const step = findStep(steps, askingStepId);
  const reply = step.defaultReply;
  const epoch = state.narrationEpoch + 1;
  const token = state.interruptToken + 1;
  const delayMs = options.delayMs ?? 0;
  const delayed = delayMs > 0;

  let pausedAtStepId: string | null;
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

  const nextState: GenericBoardState = {
    ...state,
    phase: 'interrupted',
    narrationEpoch: epoch,
    interruptToken: token,
    askingStepId: step.id,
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
          askingStepId: step.id,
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
          stepId: step.id,
          text: reply.text,
          audioSrc: reply.audioSrc,
        },
  };

  return { state: nextState, token, reply, delayed };
}

export function requestGenericFollowUp(
  state: GenericBoardState,
  reply: LessonReply,
  options: { delayMs?: number; nowMs?: number; userQuestion?: string } = {},
): { state: GenericBoardState; token: number; delayed: boolean } {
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
  return {
    token,
    delayed,
    state: {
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
    },
  };
}

export function deliverGenericDelayedReply(
  state: GenericBoardState,
  capturedToken: number,
  askingStepId: string,
  reply: LessonReply,
  userQuestion?: string,
): { state: GenericBoardState; accepted: boolean } {
  if (
    state.phase !== 'interrupted' ||
    state.interruptToken !== capturedToken ||
    state.askingStepId !== askingStepId
  ) {
    return {
      accepted: false,
      state: { ...state, staleRepliesDiscarded: state.staleRepliesDiscarded + 1 },
    };
  }
  return {
    accepted: true,
    state: {
      ...state,
      replies: [
        ...state.replies,
        {
          id: `${reply.id}-${capturedToken}`,
          label: reply.label,
          text: reply.text,
          visualHint: reply.visualHint,
          userQuestion,
        },
      ],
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

export function isGenericReplyAudioAllowed(
  state: GenericBoardState,
  capturedToken: number,
): boolean {
  return state.phase === 'interrupted' && state.interruptToken === capturedToken;
}

export function recordGenericBlockedAudio(state: GenericBoardState): GenericBoardState {
  return { ...state, staleAudioBlocked: state.staleAudioBlocked + 1 };
}

export function continueGenericInterrupt(
  state: GenericBoardState,
  steps: GenericLessonStep[],
): GenericBoardState {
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
  const resumeId = state.pausedAtStepId;
  return {
    ...state,
    phase: 'playing',
    currentStepId: resumeId,
    stepProgress: 0,
    narrationEpoch: epoch,
    interruptToken: token,
    nextSpeakId: state.nextSpeakId + 1,
    askingStepId: null,
    pausedAtStepId: null,
    replies: [],
    replyLoading: false,
    pendingReply: null,
    speakDirective: makeDirective(state, steps, epoch, resumeId),
    stepStartCounts: {
      ...state.stepStartCounts,
      [resumeId]: (state.stepStartCounts[resumeId] ?? 0) + 1,
    },
  };
}
