import type { MathOperation, QuizQuestion } from '../types/tutor.ts';

/**
 * Exact rational arithmetic backed by BigInt so percentage, ratio, interest,
 * speed, mixture, and work checks never suffer floating-point drift.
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

/**
 * Converts a finite JS number (integer or decimal like 7.2, 12.5, 33.75) to an exact Fraction
 * via its decimal string representation (never binary float approximation).
 */
export function numberToFraction(value: number): Fraction {
  if (!Number.isFinite(value)) {
    throw new Error(`Non-finite number in Fraction: ${value}`);
  }
  if (Number.isInteger(value)) {
    return makeFraction(BigInt(value), 1n);
  }
  const str = String(value);
  if (str.includes('e') || str.includes('E')) {
    const [mantissa, expStr] = str.split(/[eE]/);
    const exp = Number(expStr);
    const mFrac = parseDecimalString(mantissa);
    if (exp >= 0) {
      return makeFraction(mFrac.num * 10n ** BigInt(exp), mFrac.den);
    }
    return makeFraction(mFrac.num, mFrac.den * 10n ** BigInt(-exp));
  }
  return parseDecimalString(str);
}

function parseDecimalString(str: string): Fraction {
  const neg = str.startsWith('-');
  const clean = neg || str.startsWith('+') ? str.slice(1) : str;
  const parts = clean.split('.');
  const intPart = parts[0] || '0';
  const fracPart = parts[1] || '';
  const den = 10n ** BigInt(fracPart.length);
  const rawNum = BigInt(intPart + fracPart);
  return makeFraction(neg ? -rawNum : rawNum, den);
}

export function makeFraction(num: bigint | number, den: bigint | number = 1n): Fraction {
  const n =
    typeof num === 'bigint' ? num : Number.isInteger(num) ? BigInt(num) : numberToFraction(num).num;
  const extraDen =
    typeof num === 'bigint' ? 1n : Number.isInteger(num) ? 1n : numberToFraction(num).den;
  const dFrac =
    typeof den === 'bigint'
      ? { num: den, den: 1n }
      : Number.isInteger(den)
        ? { num: BigInt(den), den: 1n }
        : numberToFraction(den);

  const combinedNum = n * dFrac.den;
  const combinedDen = extraDen * dFrac.num;
  if (combinedDen === 0n) {
    throw new Error('Division by zero in Fraction.');
  }
  const sign = combinedDen < 0n ? -1n : 1n;
  const g = gcd(combinedNum, combinedDen);
  return {
    num: (combinedNum * sign) / g,
    den: (combinedDen * sign) / g,
  };
}

export function addFraction(a: Fraction, b: Fraction): Fraction {
  return makeFraction(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function subFraction(a: Fraction, b: Fraction): Fraction {
  return makeFraction(a.num * b.den - b.num * a.den, a.den * b.den);
}

export function mulFraction(a: Fraction, b: Fraction): Fraction {
  return makeFraction(a.num * b.num, a.den * b.den);
}

export function divFraction(a: Fraction, b: Fraction): Fraction {
  if (b.num === 0n) {
    throw new Error('Division by zero in divFraction.');
  }
  return makeFraction(a.num * b.den, a.den * b.num);
}

export function powFraction(a: Fraction, exp: number): Fraction {
  let out = makeFraction(1n, 1n);
  for (let i = 0; i < exp; i++) {
    out = mulFraction(out, a);
  }
  return out;
}

export function pctFactor(pct: number): Fraction {
  return addFraction(makeFraction(1n), divFraction(numberToFraction(pct), makeFraction(100n)));
}

export function pctDelta(pct: number): Fraction {
  return divFraction(numberToFraction(pct), makeFraction(100n));
}

export function evaluateOperation(op: MathOperation): Fraction {
  switch (op.kind) {
    case 'start_only':
      return numberToFraction(op.start);
    case 'single_pct':
      return mulFraction(numberToFraction(op.start), pctFactor(op.pct));
    case 'successive_pct':
      return mulFraction(
        mulFraction(numberToFraction(op.start), pctFactor(op.pct1)),
        pctFactor(op.pct2),
      );
    case 'both_on_original': {
      const start = numberToFraction(op.start);
      const change1 = mulFraction(start, pctDelta(op.pct1));
      const change2 = mulFraction(start, pctDelta(op.pct2));
      return addFraction(addFraction(start, change1), change2);
    }
    case 'first_then_wrong_sign_second':
      return mulFraction(
        mulFraction(numberToFraction(op.start), pctFactor(op.pct1)),
        pctFactor(op.pct2Wrong),
      );
    case 'cp_markup_discount': {
      const mp = mulFraction(numberToFraction(op.cp), pctFactor(op.markupPct));
      return mulFraction(mp, pctFactor(-op.discountPct));
    }
    case 'discount_on_cp_bug': {
      const cp = numberToFraction(op.cp);
      const markup = mulFraction(cp, pctDelta(op.markupPct));
      const discountOnCp = mulFraction(cp, pctDelta(op.discountPct));
      return subFraction(addFraction(cp, markup), discountOnCp);
    }
    case 'net_pct_change': {
      const a = numberToFraction(op.pct1);
      const b = numberToFraction(op.pct2);
      const prod = divFraction(mulFraction(a, b), makeFraction(100n));
      return addFraction(addFraction(a, b), prod);
    }
    case 'profit_pct_from_cp': {
      const cp = numberToFraction(op.cp);
      const sp = numberToFraction(op.sp);
      return mulFraction(divFraction(subFraction(sp, cp), cp), makeFraction(100n));
    }
    case 'profit_pct_on_sp_bug': {
      const cp = numberToFraction(op.cp);
      const sp = numberToFraction(op.sp);
      return mulFraction(divFraction(subFraction(sp, cp), sp), makeFraction(100n));
    }
    case 'cost_from_sp_profit':
      return divFraction(numberToFraction(op.sp), pctFactor(op.profitPct));
    case 'ratio_share':
      return divFraction(
        mulFraction(numberToFraction(op.total), numberToFraction(op.part)),
        numberToFraction(op.sumParts),
      );
    case 'ratio_diff': {
      const diff = absBigInt(
        subFraction(numberToFraction(op.partA), numberToFraction(op.partB)).num,
      );
      const diffDen = subFraction(numberToFraction(op.partA), numberToFraction(op.partB)).den;
      return divFraction(
        mulFraction(numberToFraction(op.total), makeFraction(diff, diffDen)),
        numberToFraction(op.sumParts),
      );
    }
    case 'simple_interest': {
      const p = numberToFraction(op.principal);
      const si = mulFraction(mulFraction(p, pctDelta(op.ratePct)), numberToFraction(op.years));
      return op.addPrincipal ? addFraction(p, si) : si;
    }
    case 'compound_interest': {
      const p = numberToFraction(op.principal);
      const amount = mulFraction(p, powFraction(pctFactor(op.ratePct), op.years));
      return op.addPrincipal ? amount : subFraction(amount, p);
    }
    case 'ci_si_diff_2yr': {
      const p = numberToFraction(op.principal);
      return mulFraction(p, powFraction(pctDelta(op.ratePct), 2));
    }
    case 'mixture_pct':
      return mulFraction(
        divFraction(numberToFraction(op.part), numberToFraction(op.total)),
        makeFraction(100n),
      );
    case 'mixture_added_water_total': {
      const milk = mulFraction(numberToFraction(op.initialVol), pctDelta(op.initialMilkPct));
      return divFraction(milk, pctDelta(op.targetMilkPct));
    }
    case 'alligation_weighted_pct': {
      const a = numberToFraction(op.qtyA);
      const b = numberToFraction(op.qtyB);
      const num = addFraction(
        mulFraction(a, numberToFraction(op.pctA)),
        mulFraction(b, numberToFraction(op.pctB)),
      );
      return divFraction(num, addFraction(a, b));
    }
    case 'average_value':
      return divFraction(numberToFraction(op.sum), numberToFraction(op.count));
    case 'weighted_avg': {
      let totalSum = makeFraction(0n);
      let totalCount = makeFraction(0n);
      for (const g of op.groups) {
        const c = numberToFraction(g.count);
        totalSum = addFraction(totalSum, mulFraction(c, numberToFraction(g.avg)));
        totalCount = addFraction(totalCount, c);
      }
      return divFraction(totalSum, totalCount);
    }
    case 'missing_value_for_avg': {
      const totalNew = mulFraction(numberToFraction(op.newCount), numberToFraction(op.newAvg));
      const totalOld = mulFraction(numberToFraction(op.oldCount), numberToFraction(op.oldAvg));
      return subFraction(totalNew, totalOld);
    }
    case 'avg_speed_equal_dist': {
      const s1 = numberToFraction(op.s1);
      const s2 = numberToFraction(op.s2);
      return divFraction(mulFraction(makeFraction(2n), mulFraction(s1, s2)), addFraction(s1, s2));
    }
    case 'avg_speed_total': {
      const t = divFraction(
        numberToFraction(op.totalTimeNum),
        numberToFraction(op.totalTimeDen ?? 1),
      );
      return divFraction(numberToFraction(op.totalDist), t);
    }
    case 'distance_eq': {
      const t = divFraction(numberToFraction(op.timeNum), numberToFraction(op.timeDen ?? 1));
      return mulFraction(numberToFraction(op.speed), t);
    }
    case 'time_eq':
      return divFraction(numberToFraction(op.dist), numberToFraction(op.speed));
    case 'combined_work_days': {
      const a = numberToFraction(op.daysA);
      const b = numberToFraction(op.daysB);
      return divFraction(mulFraction(a, b), addFraction(a, b));
    }
    case 'work_days_three': {
      const rate = addFraction(
        addFraction(
          divFraction(makeFraction(1n), numberToFraction(op.daysA)),
          divFraction(makeFraction(1n), numberToFraction(op.daysB)),
        ),
        divFraction(makeFraction(1n), numberToFraction(op.daysC)),
      );
      return divFraction(makeFraction(1n), rate);
    }
    case 'remaining_work_days': {
      const rateA = divFraction(makeFraction(1n), numberToFraction(op.daysA));
      const rateB = divFraction(makeFraction(1n), numberToFraction(op.daysB));
      const done = mulFraction(addFraction(rateA, rateB), numberToFraction(op.togetherDays));
      const rem = subFraction(makeFraction(1n), done);
      return mulFraction(rem, numberToFraction(op.finisherDays));
    }
    case 'ratio_expr':
      return divFraction(numberToFraction(op.num), numberToFraction(op.den));
    case 'sum_expr':
      return addFraction(numberToFraction(op.a), numberToFraction(op.b));
    case 'diff_expr':
      return subFraction(numberToFraction(op.a), numberToFraction(op.b));
    case 'mul_expr':
      return mulFraction(numberToFraction(op.a), numberToFraction(op.b));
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

  const expected = evaluateOperation(
    q.expectedOperation ?? {
      kind: 'successive_pct',
      start: q.startAmount,
      pct1: q.pct1,
      pct2: q.pct2,
    },
  );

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
    const optFrac = numberToFraction(opt.numericValue);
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
