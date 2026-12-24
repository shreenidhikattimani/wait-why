import { useState } from 'react';
import type { ChapterId } from '../types/tutor.ts';
import { boardPractice, variantsPerChapter } from '../data/boardPractice.ts';

export function BoardPractice({ chapterId }: { chapterId: ChapterId }) {
  const [seed, setSeed] = useState(() =>
    Math.floor(Math.random() * variantsPerChapter),
  );
  const [input, setInput] = useState('');
  const [checked, setChecked] = useState(false);
  const drill = boardPractice(chapterId, seed);
  const value = Number(input.trim());
  const valid = input.trim() !== '' && Number.isFinite(value);
  return (
    <details className="board-practice">
      <summary>Try a fresh question</summary>
      <p>{drill.prompt}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) setChecked(true);
        }}
      >
        <label>
          Your answer ({drill.unit}){' '}
          <input
            inputMode="decimal"
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setChecked(false);
            }}
          />
        </label>
        <button className="btn btn--chip" disabled={!valid}>
          Check
        </button>
      </form>
      {checked && (
        <div role="status">
          <p>
            <strong>
              {value === drill.answer
                ? 'Correct.'
                : `Answer: ${drill.answer} ${drill.unit}.`}
            </strong>{' '}
            {drill.check}
          </p>
          <button
            type="button"
            className="btn btn--chip"
            onClick={() => {
              setSeed((s) => (s + 1) % variantsPerChapter);
              setInput('');
              setChecked(false);
            }}
          >
            Another question
          </button>
        </div>
      )}
    </details>
  );
}
