import type { MathOperation, QuizQuestion } from '../types/tutor.ts';

/**
 * Exact rational arithmetic backed by BigInt so percentage checks never suffer
 * floating-point drift (e.g. 0.1 + 0.2 !== 0.3).
 */
export interface Fraction {
  num: bigint;
  den: bigint;
}

function absBigInt(n: bigint): bigint {
  return n < 0n ? -n : n;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = absBigInt(a);
  let y = absBigInt(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function makeFraction(num: bigint | number, den: bigint | number = 1n): Fraction {
  const n = typeof num === 'bigint' ? num : BigInt(num);
  const d = typeof den === 'bigint' ? den : BigInt(den);
  if (d === 0n) {
    throw new Error('Division by zero in Fraction.');
  }
  const sign = d < 0n ? -1n : 1n;
  const g = gcd(n, d);
  return {
    num: (n * sign) / g,
    den: (d * sign) / g,
  };
}

export function addFraction(a: Fraction, b: Fraction): Fraction {
  return makeFraction(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function mulFraction(a: Fraction, b: Fraction): Fraction {
  return makeFraction(a.num * b.num, a.den * b.den);
}

export function pctFactor(pct: number): Fraction {
  return makeFraction(100 + pct, 100);
}

export function pctDelta(pct: number): Fraction {
  return makeFraction(pct, 100);
}

export function evaluateOperation(op: MathOperation): Fraction {
  const start = makeFraction(op.start);
  switch (op.kind) {
    case 'start_only':
      return start;
    case 'single_pct':
      return mulFraction(start, pctFactor(op.pct));
    case 'successive_pct':
      return mulFraction(mulFraction(start, pctFactor(op.pct1)), pctFactor(op.pct2));
    case 'both_on_original': {
      const change1 = mulFraction(start, pctDelta(op.pct1));
      const change2 = mulFraction(start, pctDelta(op.pct2));
      return addFraction(addFraction(start, change1), change2);
    }
    case 'first_then_wrong_sign_second':
      return mulFraction(mulFraction(start, pctFactor(op.pct1)), pctFactor(op.pct2Wrong));
  }
}

export function fractionToExactNumber(f: Fraction): number {
  if (f.den !== 1n) {
    throw new Error(`Expected integer result, got ${f.num}/${f.den}`);
  }
  return Number(f.num);
}

export interface QuestionAuditResult {
  questionId: string;
  ok: boolean;
  errors: string[];
}

export function auditQuestion(q: QuizQuestion): QuestionAuditResult {
  const errors: string[] = [];

  const expected = evaluateOperation({
    kind: 'successive_pct',
    start: q.startAmount,
    pct1: q.pct1,
    pct2: q.pct2,
  });

  if (q.options.length !== 4) {
    errors.push(`Expected 4 options, found ${q.options.length}`);
  }

  const correctOptions = q.options.filter((o) => o.isCorrect);
  if (correctOptions.length !== 1) {
    errors.push(`Expected exactly 1 correct option, found ${correctOptions.length}`);
  }

  const seenValues = new Set<number>();
  for (const opt of q.options) {
    if (seenValues.has(opt.numericValue)) {
      errors.push(`Duplicate option numeric value: ${opt.numericValue}`);
    }
    seenValues.add(opt.numericValue);

    const computed = evaluateOperation(opt.operation);
    const optFrac = makeFraction(opt.numericValue);
    if (computed.num !== optFrac.num || computed.den !== optFrac.den) {
      errors.push(
        `Option ${opt.id} (${opt.label}) states ${opt.numericValue}, but formula evaluates to ${computed.num}/${computed.den}`,
      );
    }

    if (opt.isCorrect) {
      if (computed.num !== expected.num || computed.den !== expected.den) {
        errors.push(
          `Correct option ${opt.id} evaluates to ${computed.num}/${computed.den}, expected ${expected.num}/${expected.den}`,
        );
      }
    } else if (computed.num === expected.num && computed.den === expected.den) {
      errors.push(`Distractor option ${opt.id} accidentally equals the correct answer.`);
    }
  }

  return {
    questionId: q.id,
    ok: errors.length === 0,
    errors,
  };
}
