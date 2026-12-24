import { CHAPTERS } from '../src/data/chapters/index.ts';
import {
  LIBRARY_FORMULAS,
  TRAP_GUIDE,
  WORKED_EXAMPLES,
} from '../src/data/library.ts';

const limit = (text, max) =>
  typeof text === 'string' && text.trim().length > 0 && text.length <= max;
const fail = (status, error) => ({ status, body: { error } });

export async function answerQuestion(
  input,
  { key, model = 'openai/gpt-oss-20b', signal, request = fetch },
) {
  const chapter = CHAPTERS.find((c) => c.id === input?.chapterId);
  const selected = chapter?.lessonSteps.find((s) => s.id === input.selectedId);
  const paused = chapter?.lessonSteps.find((s) => s.id === input.pausedId);
  if (
    !selected ||
    (input.pausedId != null && !paused) ||
    !limit(input.question, 700)
  ) {
    return fail(
      400,
      'Choose a step and ask a question of up to 700 characters.',
    );
  }
  if (
    !Array.isArray(input.history) ||
    input.history.length > 4 ||
    input.history.some(
      (m) =>
        !limit(m?.answer, 1600) ||
        (m.question != null && !limit(m.question, 700)),
    )
  ) {
    return fail(400, 'Reopen the step to start a fresh conversation.');
  }
  if (!key)
    return fail(503, 'Groq is off. Showing the saved lesson explanation.');
  const cards = [
    ...LIBRARY_FORMULAS.filter((c) => c.chapterId === chapter.id).map((c) => ({
      id: c.id,
      title: c.title,
      note: c.formula,
      detail: c.guardrail,
    })),
    ...TRAP_GUIDE.filter((c) => c.chapterId === chapter.id).map((c) => ({
      id: c.id,
      title: c.title,
      note: c.instantFix,
      detail: c.counterExample,
    })),
    ...WORKED_EXAMPLES.filter((c) => c.chapterId === chapter.id).map((c) => ({
      id: c.id,
      title: c.title,
      note: c.problem,
      detail: c.steps.join(' '),
    })),
  ];
  const context = {
    chapter: chapter.title,
    selected: selected.label,
    paused: paused?.label,
    board: chapter.lessonSteps.map((s) => ({
      line: s.label,
      equation: s.equationLabel,
      explanation: s.caption,
    })),
    cards,
  };
  try {
    const upstream = await request(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        signal,
        headers: {
          Authorization: 'Bearer ' + key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          max_completion_tokens: 1300,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are a friendly banking-exam tutor. Answer the learner about the selected board line. Use the paused line only for context. Give a short hint if asked. Use provided lesson material for factual claims. If the question falls outside the lesson or is ambiguous, say so. Return a JSON object with answer (one to three plain-English sentences), boardNote (one short equation or visual explanation), and cardId (a supplied resource ID if relevant, otherwise null).',
            },
            { role: 'system', content: JSON.stringify(context) },
            ...input.history.flatMap((m) => [
              ...(m.question ? [{ role: 'user', content: m.question }] : []),
              { role: 'assistant', content: m.answer },
            ]),
            { role: 'user', content: input.question.trim() },
          ],
        }),
      },
    );
    if (upstream.status === 429)
      return fail(
        429,
        'Groq reached its rate limit. Showing the saved explanation.',
      );
    if (!upstream.ok)
      return fail(502, 'Groq is unavailable. Showing the saved explanation.');
    const payload = await upstream.json();
    const result = JSON.parse(payload.choices?.[0]?.message?.content ?? 'null');
    if (
      !limit(result?.answer, 1400) ||
      typeof result.boardNote !== 'string' ||
      result.boardNote.length > 250
    ) {
      return fail(
        502,
        'The reply could not be read. Showing the saved explanation.',
      );
    }
    const card = cards.find((c) => c.id === result.cardId);
    return {
      status: 200,
      body: {
        answer: result.answer.trim(),
        boardNote: result.boardNote.trim(),
        resource: card?.title,
      },
    };
  } catch {
    return fail(
      502,
      'The live reply was interrupted. Showing the saved explanation.',
    );
  }
}
