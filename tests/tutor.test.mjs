import test from 'node:test';
import assert from 'node:assert/strict';
import { answerQuestion } from '../server/tutor.mjs';
import { CHAPTERS } from '../src/data/chapters/index.ts';

const input = {
  chapterId: 'percentages',
  selectedId: 's120',
  pausedId: 's96',
  question: 'What is the base?',
  history: [],
};
test('each chapter grounds a live reply in the selected step and its own library', async () => {
  for (const chapter of CHAPTERS) {
    const selected = chapter.lessonSteps[0],
      paused = chapter.lessonSteps.at(-1);
    const result = await answerQuestion(
      {
        ...input,
        chapterId: chapter.id,
        selectedId: selected.id,
        pausedId: paused.id,
        history: [
          { question: 'Which step?', answer: 'Start with the first line.' },
        ],
      },
      {
        key: 'mock-only',
        request: async (_url, opts) => {
          const payload = JSON.parse(opts.body);
          const context = JSON.parse(payload.messages[1].content);
          assert.equal(context.selected, selected.label);
          assert.equal(context.paused, paused.label);
          assert.ok(context.cards.length);
          assert.equal(
            payload.messages.at(-2).content,
            'Start with the first line.',
          );
          return Response.json({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    answer: 'Try grouping the values.',
                    boardNote: 'First line',
                    cardId: context.cards[0].id,
                  }),
                },
              },
            ],
          });
        },
      },
    );
    assert.equal(result.status, 200);
    assert.ok(result.body.resource);
  }
});
test('invalid context is rejected before inference; missing key is an offline condition', async () => {
  const unused = () => assert.fail('unwanted provider request');
  for (const invalid of [
    null,
    { ...input, selectedId: 'absent' },
    { ...input, history: [{ answer: 7 }] },
    { ...input, question: ' '.repeat(5) },
  ]) {
    assert.equal(
      (await answerQuestion(invalid, { key: 'test', request: unused })).status,
      400,
    );
  }
  assert.equal((await answerQuestion(input, { request: unused })).status, 503);
});
test('provider failures remain recoverable, and the model cannot invent a library citation', async () => {
  const run = (request) => answerQuestion(input, { key: 'test', request });
  assert.equal(
    (await run(() => new Response(null, { status: 429 }))).status,
    429,
  );
  assert.equal((await run(() => new Response('bad payload'))).status, 502);
  assert.equal(
    (
      await run(() => {
        throw new Error('timeout');
      })
    ).status,
    502,
  );
  const result = await run(() =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              answer: 'Example',
              boardNote: 'Note',
              cardId: 'fake',
            }),
          },
        },
      ],
    }),
  );
  assert.equal(result.body.resource, undefined);
});

test('all 96 extra board variants have unique prompts and satisfy independent checks', async () => {
  const { boardPractice, variantsPerChapter } = await import(
    '../src/data/boardPractice.ts'
  );
  const prompts = new Set();
  for (const { id } of CHAPTERS)
    for (let seed = 0; seed < variantsPerChapter; seed++) {
      const q = boardPractice(id, seed),
        n = seed + 1,
        a = q.answer;
      const identities = {
        percentages: a * 8 === 400 * n * 9,
        'profit-loss': (a + 500 * n) * 100 === 500 * n * 126,
        'ratio-proportion': a * 7 === 420 * n,
        'si-ci': a + 2000 * n * 1.2 === 2420 * n,
        mixtures: 8 * n + a === 12 * n,
        averages: a + 3 * (10 + n) === 4 * (12 + n),
        tsd: a * ((6 * n) / (6 * n) + (6 * n) / (3 * n)) === 12 * n,
        'time-work': a * 3 === 12 * n,
      };
      assert.ok(identities[id], id);
      assert.equal(prompts.has(q.prompt), false);
      prompts.add(q.prompt);
    }
  assert.equal(prompts.size, 96);
});
