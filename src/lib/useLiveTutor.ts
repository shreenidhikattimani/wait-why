import { useCallback, useEffect, useRef, useState } from 'react';
import type { LessonReply } from '../types/tutor.ts';
import type { ReplyEntry } from './boardState.ts';

interface ActiveBoard {
  phase: string;
  askingStepId: string | null;
  pausedAtStepId: string | null;
  interruptToken: number;
  replies: ReplyEntry[];
}

export function useLiveTutor(
  chapterId: string,
  boardRef: { current: ActiveBoard },
) {
  const [enabled, setEnabled] = useState(false);
  const [status, setStatus] = useState('');
  const pending = useRef<AbortController | null>(null);
  const cancel = useCallback(() => {
    pending.current?.abort();
    pending.current = null;
    setStatus('');
  }, []);
  useEffect(
    () => () => {
      pending.current?.abort();
    },
    [chapterId],
  );
  const toggle = () => {
    cancel();
    setEnabled((v) => !v);
  };

  async function ask(
    question: string,
    fallback: LessonReply,
    deliver: (reply: LessonReply, question: string) => void,
  ) {
    cancel();
    if (!enabled) {
      deliver(fallback, question);
      return;
    }
    const { askingStepId, pausedAtStepId, interruptToken, replies } =
      boardRef.current;
    const controller = new AbortController();
    pending.current = controller;
    const current = () =>
      !controller.signal.aborted &&
      pending.current === controller &&
      boardRef.current.phase === 'interrupted' &&
      boardRef.current.interruptToken === interruptToken &&
      boardRef.current.askingStepId === askingStepId;
    setStatus('Thinking with your chapter notes…');
    let reply = fallback;
    let message =
      'Live tutor unavailable. Showing the saved lesson explanation.';
    try {
      const response = await fetch('/api/tutor', {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId,
          selectedId: askingStepId,
          pausedId: pausedAtStepId,
          question,
          history: replies
            .slice(-4)
            .map((r) => ({
              question: r.userQuestion?.slice(0, 700),
              answer: r.text.slice(0, 1600),
            })),
        }),
      });
      const data = await response.json();
      if (response.ok && typeof data.answer === 'string') {
        reply = {
          id: 'live-tutor',
          label: 'Groq tutor',
          text: data.answer,
          visualHint: [
            data.boardNote,
            data.resource && 'From your library · ' + data.resource,
          ]
            .filter(Boolean)
            .join(' · '),
          keywords: [],
        };
        message = '';
      } else if (typeof data.error === 'string') message = data.error;
    } catch {
      /* Static hosting and network failures use the local reply. */
    }
    if (current()) {
      deliver(reply, question);
      setStatus(message);
    }
    if (pending.current === controller) pending.current = null;
  }
  return { enabled, status, toggle, cancel, ask };
}
