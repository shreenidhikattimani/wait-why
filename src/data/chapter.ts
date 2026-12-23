import type {
  ErrorTag,
  ErrorTagMeta,
  LessonReply,
  LessonStep,
  QuizQuestion,
  StepId,
} from '../types/tutor.ts';

export const CHAPTER_ID = 'successive-percentages';
export const SKILL_ID = 'successive-percentages-base-shift';
export const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export const ERROR_TAGS: Record<ErrorTag, ErrorTagMeta> = {
  used_original_base: {
    id: 'used_original_base',
    label: 'Used the original base',
    shortLabel: 'Original base',
    description: 'Applied the second percentage to the starting amount instead of the updated amount.',
    isConceptual: true,
    linkedRetryId: 'r_base',
    trapRefId: 'trap-pct-original-base',
  },
  combined_rates: {
    id: 'combined_rates',
    label: 'Combined the percentages directly',
    shortLabel: 'Combined %',
    description: 'Added or subtracted the two percentages directly (such as +10% and −10% = 0%).',
    isConceptual: true,
    linkedRetryId: 'r_combined',
    trapRefId: 'trap-pct-cancel',
  },
  stopped_early: {
    id: 'stopped_early',
    label: 'Missed or stopped before a step',
    shortLabel: 'Missed step',
    description: 'Applied only one of the two percentage changes instead of completing both steps.',
    isConceptual: true,
    linkedRetryId: 'r_steps',
    trapRefId: 'trap-pct-stopped-early',
  },
  wrong_base_cp_sp_mp: {
    id: 'wrong_base_cp_sp_mp',
    label: 'Mixed up CP, MP, or SP base',
    shortLabel: 'CP/MP/SP base',
    description: 'Calculated discount on cost price instead of marked price, or profit % on selling price instead of cost price.',
    isConceptual: true,
    linkedRetryId: 'pl_r_base',
    trapRefId: 'trap-pl-discount-cp',
  },
  ratio_parts_mixup: {
    id: 'ratio_parts_mixup',
    label: 'Divided by wrong number of ratio parts',
    shortLabel: 'Ratio parts',
    description: 'Divided by one part or the difference instead of the total sum of ratio parts.',
    isConceptual: true,
    linkedRetryId: 'rp_r_parts',
    trapRefId: 'trap-rp-sum-parts',
  },
  si_ci_formula_mixup: {
    id: 'si_ci_formula_mixup',
    label: 'Treated compound interest like simple interest',
    shortLabel: 'SI vs CI',
    description: 'Applied interest only on the original principal and missed the interest earned on prior interest.',
    isConceptual: true,
    linkedRetryId: 'sici_r_comp',
    trapRefId: 'trap-sici-linear',
  },
  ignored_unchanged_part: {
    id: 'ignored_unchanged_part',
    label: 'Ignored the unchanged component',
    shortLabel: 'Unchanged part',
    description: 'Did not anchor the new total to the ingredient whose quantity stayed constant.',
    isConceptual: true,
    linkedRetryId: 'mix_r_anchor',
    trapRefId: 'trap-mix-anchor',
  },
  missed_weight_count: {
    id: 'missed_weight_count',
    label: 'Averaged group averages without weights',
    shortLabel: 'Missed weight',
    description: 'Took a plain mean of averages instead of converting through total sum = average × count.',
    isConceptual: true,
    linkedRetryId: 'avg_r_weight',
    trapRefId: 'trap-avg-unweighted',
  },
  averaged_rates_directly: {
    id: 'averaged_rates_directly',
    label: 'Averaged speeds directly instead of total distance ÷ total time',
    shortLabel: 'Averaged speeds',
    description: 'Used (s₁ + s₂) ÷ 2 for equal distance when the slower leg takes more time.',
    isConceptual: true,
    linkedRetryId: 'tsd_r_avg',
    trapRefId: 'trap-tsd-avg-speed',
  },
  added_days_not_rates: {
    id: 'added_days_not_rates',
    label: 'Added days instead of work rates',
    shortLabel: 'Days vs rate',
    description: 'Combined completion days directly instead of adding units of work per day via LCM.',
    isConceptual: true,
    linkedRetryId: 'tw_r_lcm',
    trapRefId: 'trap-tw-days',
  },
  slip: {
    id: 'slip',
    label: 'Arithmetic or tapping slip',
    shortLabel: 'Slip',
    description: 'Knew which amount to use, but miscalculated or tapped the wrong choice.',
    isConceptual: false,
  },
  guess: {
    id: 'guess',
    label: 'Guessed',
    shortLabel: 'Guess',
    description: 'Picked an answer without completing the steps yet.',
    isConceptual: false,
  },
  unclassified: {
    id: 'unclassified',
    label: 'Unclassified (skipped)',
    shortLabel: 'Unclassified',
    description: 'Left without a conceptual mistake tag so the log stays honest.',
    isConceptual: false,
  },
};

export const ERROR_TAG_ORDER: ErrorTag[] = [
  'used_original_base',
  'combined_rates',
  'stopped_early',
  'wrong_base_cp_sp_mp',
  'ratio_parts_mixup',
  'si_ci_formula_mixup',
  'ignored_unchanged_part',
  'missed_weight_count',
  'averaged_rates_directly',
  'added_days_not_rates',
  'slip',
  'guess',
  'unclassified',
];

export const LESSON_STEPS: LessonStep[] = [
  {
    id: 's100',
    order: 0,
    label: '₹100',
    amount: 100,
    shortTag: 'Start',
    equationLabel: 'Starting price',
    caption: 'Start with an item priced at ₹100.',
    writeDurationMs: 3600,
    markTriggerAt: 0.15,
    defaultReply: {
      id: 's100-default',
      label: 'Explain ₹100',
      text: '₹100 is only the starting price. The 20% increase uses ₹100, giving ₹20 extra.',
      keywords: ['start', 'base', '100', 'begin', 'why', 'what'],
    },
    anotherWayReply: {
      id: 's100-another',
      label: 'Another way',
      text: 'Think of ₹100 as five equal parts of ₹20. Adding one more part makes six parts, or ₹120.',
      visualHint: '5 parts of ₹20 → 6 parts of ₹20',
      keywords: ['another', 'different', 'visual', 'part', 'fifth', 'picture'],
    },
    extraReplies: [
      {
        id: 's100-not-back',
        label: 'Why not end at ₹100?',
        text: 'The +20% adds a fifth of ₹100 (₹20), while the −20% removes a fifth of ₹120 (₹24). Because ₹24 is bigger than ₹20, you finish ₹4 below ₹100.',
        keywords: ['cancel', 'same', 'end', 'zero', 'back', '4', '96', 'less'],
      },
    ],
    fallbackReply:
      'Checked offline reply for ₹100: tap “Another way” or “Why not end at ₹100?” to see another explanation of the starting price.',
  },
  {
    id: 's120',
    order: 1,
    label: '₹120',
    amount: 120,
    shortTag: 'After +20%',
    equationLabel: '₹100 + 20% of ₹100 (+₹20)',
    arrowLabel: '+20%',
    arrowSubLabel: 'of ₹100 (+₹20)',
    caption: 'Add 20% of ₹100, which is ₹20, so the new price becomes ₹120.',
    writeDurationMs: 4800,
    markTriggerAt: 0.25,
    defaultReply: {
      id: 's120-default',
      label: 'Explain ₹120',
      // Exact text required by Section 2 acceptance test:
      text: '₹120 is the price when the discount starts. A fifth of ₹120 is ₹24.',
      keywords: ['120', 'discount', 'fifth', '24', 'why', 'base', 'start'],
    },
    anotherWayReply: {
      id: 's120-another',
      label: 'Another way',
      // Exact text required by Section 2 acceptance test:
      text: 'Imagine five equal parts of ₹24. Four parts remain.',
      visualHint: '₹24 | ₹24 | ₹24 | ₹24 | [−₹24]',
      keywords: ['another', 'different', 'visual', 'five', 'parts', 'four', 'picture'],
    },
    extraReplies: [
      {
        id: 's120-not-20',
        label: 'Why not ₹20?',
        text: '₹20 was 20% of ₹100. Once the price becomes ₹120, the 20% discount is calculated on ₹120, which is ₹24.',
        keywords: ['20', 'not 20', 'old', 'original', 'difference', 'bigger'],
      },
      {
        id: 's120-factor',
        label: 'Why multiply by 0.8?',
        text: 'Taking off 20% leaves 80%, which is 4/5 or 0.8. On ₹120, 4/5 × 120 = ₹96.',
        keywords: ['0.8', '80', 'multiply', 'shortcut', 'factor', 'fraction', '4/5'],
      },
    ],
    fallbackReply:
      'Checked offline reply for ₹120: try “Another way”, “Why not ₹20?”, or “Why multiply by 0.8?”.',
  },
  {
    id: 's96',
    order: 2,
    label: '₹96',
    amount: 96,
    shortTag: 'Final price',
    equationLabel: '₹120 − 20% of ₹120 (−₹24)',
    arrowLabel: '−20%',
    arrowSubLabel: 'of ₹120 (−₹24)',
    caption:
      'Now apply a 20% discount. The discount uses the new price, so it takes ₹24 off ₹120, leaving ₹96.',
    writeDurationMs: 7600,
    markTriggerAt: 0.22,
    defaultReply: {
      id: 's96-default',
      label: 'Explain ₹96',
      text: '₹96 is the final price after removing ₹24 from ₹120. Overall, that is ₹4 below ₹100, a 4% fall.',
      keywords: ['96', 'final', 'net', '4%', 'why', 'drop', 'loss'],
    },
    anotherWayReply: {
      id: 's96-another',
      label: 'Another way',
      text: 'Notice 120 = 24 × 5. Dropping one ₹24 chunk leaves four chunks: 4 × 24 = ₹96.',
      visualHint: '4 × ₹24 = ₹96',
      keywords: ['another', 'different', 'chunk', 'visual', 'four', 'parts'],
    },
    extraReplies: [
      {
        id: 's96-shortcut',
        label: 'Shortcut check',
        text: 'Multiply the factors directly: 100 × 6/5 × 4/5 = 100 × 24/25 = ₹96.',
        keywords: ['shortcut', 'fraction', 'formula', 'factor', 'check', '6/5', '4/5'],
      },
    ],
    fallbackReply:
      'Checked offline reply for ₹96: try “Another way” or “Shortcut check” to verify the final price.',
  },
];

export const LESSON_STEP_BY_ID: Record<StepId, LessonStep> = {
  s100: LESSON_STEPS[0],
  s120: LESSON_STEPS[1],
  s96: LESSON_STEPS[2],
};

export function matchTypedReply(stepId: StepId, rawInput: string): LessonReply {
  const step = LESSON_STEP_BY_ID[stepId];
  const query = rawInput.trim().toLowerCase();
  if (!query) {
    return step.defaultReply;
  }

  const candidates = [step.anotherWayReply, ...step.extraReplies, step.defaultReply];
  let bestReply: LessonReply | null = null;
  let bestScore = 0;

  for (const candidate of candidates) {
    let score = 0;
    for (const kw of candidate.keywords) {
      if (query.includes(kw)) {
        score += kw.length > 3 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestReply = candidate;
    }
  }

  if (bestReply && bestScore > 0) {
    return bestReply;
  }

  return {
    id: `${stepId}-fallback`,
    label: 'Offline tutor note',
    text: step.fallbackReply,
    keywords: [],
  };
}

/**
 * Original practice questions — deliberately distinct from:
 * - Lesson example (₹100 → ₹120 → ₹96)
 * - Brief's visible locker fee example (₹2,400, +25%, −20%)
 * - Brief's visible token retry example (600 → 750)
 */
export const PRACTICE_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    kind: 'practice',
    skillId: SKILL_ID,
    title: 'Practice 1 of 2',
    contextLabel: 'Festival price tag',
    prompt:
      'A shop prices a desk lamp at ₹1,500. Before a festival, it raises the price by 10%. After the festival, it gives a 10% discount on the raised price. What is the final price?',
    startAmount: 1500,
    pct1: 10,
    pct2: -10,
    missQuestionPrompt: 'Before we tag this miss, what did you take 10% of for the discount?',
    stepByStepCheck: [
      'Step 1 (+10% of ₹1,500): ₹1,500 + ₹150 = ₹1,650.',
      'Step 2 (−10% of ₹1,650): 10% of ₹1,650 is ₹165, so ₹1,650 − ₹165 = ₹1,485.',
      'Fraction check: ₹1,500 × 11/10 × 9/10 = ₹1,500 × 99/100 = ₹1,485.',
    ],
    reverseCheck: 'Reverse check: ₹1,485 ÷ 0.90 = ₹1,650, and ₹1,650 ÷ 1.10 = ₹1,500.',
    options: [
      {
        id: 'q1_a',
        label: '₹1,350',
        numericValue: 1350,
        operation: { kind: 'single_pct', start: 1500, pct: -10 },
        isCorrect: false,
        explanation: 'Applies only the 10% discount to ₹1,500 (₹1,500 × 0.90 = ₹1,350), skipping the 10% rise.',
        defaultMissTag: 'stopped_early',
        reasoningChoiceIds: ['q1_r_only_discount', 'q1_r_slip', 'q1_r_guess', 'q1_r_unsure'],
      },
      {
        id: 'q1_b',
        label: '₹1,485',
        numericValue: 1485,
        operation: { kind: 'successive_pct', start: 1500, pct1: 10, pct2: -10 },
        isCorrect: true,
        explanation: 'Raises ₹1,500 by ₹150 to ₹1,650, then removes 10% of ₹1,650 (₹165) to reach ₹1,485.',
      },
      {
        id: 'q1_c',
        label: '₹1,500',
        numericValue: 1500,
        operation: { kind: 'both_on_original', start: 1500, pct1: 10, pct2: -10 },
        isCorrect: false,
        explanation: 'Subtracted ₹150 (10% of the starting ₹1,500) instead of ₹165 (10% of ₹1,650), or treated +10% and −10% as canceling to 0%.',
        defaultMissTag: 'used_original_base',
        reasoningChoiceIds: ['q1_r_orig_base', 'q1_r_cancel', 'q1_r_slip', 'q1_r_guess', 'q1_r_unsure'],
      },
      {
        id: 'q1_d',
        label: '₹1,650',
        numericValue: 1650,
        operation: { kind: 'single_pct', start: 1500, pct: 10 },
        isCorrect: false,
        explanation: 'Stopped after adding 10% (₹1,500 × 1.10 = ₹1,650), before applying the 10% discount.',
        defaultMissTag: 'stopped_early',
        reasoningChoiceIds: ['q1_r_stopped', 'q1_r_slip', 'q1_r_guess', 'q1_r_unsure'],
      },
    ],
    reasoningChoices: [
      {
        id: 'q1_r_orig_base',
        text: 'I took 10% of ₹1,500 (₹150) and subtracted it from ₹1,650.',
        proposedTag: 'used_original_base',
        rationale: 'Supports “Used the original base”.',
      },
      {
        id: 'q1_r_cancel',
        text: 'I thought +10% and −10% cancel out to 0% change.',
        proposedTag: 'combined_rates',
        rationale: 'Supports “Combined the percentages directly”.',
      },
      {
        id: 'q1_r_stopped',
        text: 'I finished the +10% step and stopped before the discount.',
        proposedTag: 'stopped_early',
        rationale: 'Supports “Missed or stopped before a step”.',
      },
      {
        id: 'q1_r_only_discount',
        text: 'I applied the 10% discount directly to ₹1,500 and missed the +10% rise.',
        proposedTag: 'stopped_early',
        rationale: 'Supports “Missed or stopped before a step”.',
      },
      {
        id: 'q1_r_slip',
        text: 'I meant to subtract ₹165 from ₹1,650, but slipped on arithmetic or tapping.',
        proposedTag: 'slip',
        rationale: 'Supports “Arithmetic or tapping slip”.',
      },
      {
        id: 'q1_r_guess',
        text: 'I guessed.',
        proposedTag: 'guess',
        rationale: 'Logged honestly as a guess rather than a conceptual mistake.',
      },
      {
        id: 'q1_r_unsure',
        text: 'I am not sure why I picked this.',
        proposedTag: 'unclassified',
        rationale: 'Left unclassified until you feel sure.',
      },
    ],
    fallbackRetryId: 'r_base',
  },
  {
    id: 'q2',
    kind: 'practice',
    skillId: SKILL_ID,
    title: 'Practice 2 of 2',
    contextLabel: 'Monthly transit pass',
    prompt:
      'A commuter’s monthly pass costs ₹800. A transit subsidy lowers the fare by 25%. Six months later, the reduced fare is raised by 20%. What is the new monthly pass fare?',
    startAmount: 800,
    pct1: -25,
    pct2: 20,
    missQuestionPrompt: 'Before we tag this miss, what did you take 20% of for the fare rise?',
    stepByStepCheck: [
      'Step 1 (−25% of ₹800): a quarter of ₹800 is ₹200, so ₹800 − ₹200 = ₹600.',
      'Step 2 (+20% of ₹600): a fifth of ₹600 is ₹120, so ₹600 + ₹120 = ₹720.',
      'Fraction check: ₹800 × 3/4 × 6/5 = ₹800 × 18/20 = ₹800 × 9/10 = ₹720.',
    ],
    reverseCheck: 'Reverse check: ₹720 ÷ 1.20 = ₹600, and ₹600 ÷ 0.75 = ₹800.',
    options: [
      {
        id: 'q2_a',
        label: '₹480',
        numericValue: 480,
        operation: { kind: 'first_then_wrong_sign_second', start: 800, pct1: -25, pct2Wrong: -20 },
        isCorrect: false,
        explanation: 'Dropped 25% to ₹600, then subtracted 20% of ₹600 (₹120) instead of adding it.',
        defaultMissTag: 'slip',
        reasoningChoiceIds: ['q2_r_wrong_sign', 'q2_r_slip', 'q2_r_guess', 'q2_r_unsure'],
      },
      {
        id: 'q2_b',
        label: '₹600',
        numericValue: 600,
        operation: { kind: 'single_pct', start: 800, pct: -25 },
        isCorrect: false,
        explanation: 'Applied the 25% reduction (₹800 × 3/4 = ₹600) and stopped before the 20% increase.',
        defaultMissTag: 'stopped_early',
        reasoningChoiceIds: ['q2_r_stopped', 'q2_r_slip', 'q2_r_guess', 'q2_r_unsure'],
      },
      {
        id: 'q2_c',
        label: '₹720',
        numericValue: 720,
        operation: { kind: 'successive_pct', start: 800, pct1: -25, pct2: 20 },
        isCorrect: true,
        explanation: 'Drops ₹800 by ₹200 to ₹600, then adds 20% of ₹600 (₹120) to get ₹720.',
      },
      {
        id: 'q2_d',
        label: '₹760',
        numericValue: 760,
        operation: { kind: 'both_on_original', start: 800, pct1: -25, pct2: 20 },
        isCorrect: false,
        explanation: 'Added 20% of the original ₹800 (₹160) to ₹600, or combined −25% + 20% = −5% directly on ₹800.',
        defaultMissTag: 'used_original_base',
        reasoningChoiceIds: ['q2_r_orig_base', 'q2_r_combined', 'q2_r_slip', 'q2_r_guess', 'q2_r_unsure'],
      },
    ],
    reasoningChoices: [
      {
        id: 'q2_r_orig_base',
        text: 'I took 20% of ₹800 (₹160) and added it to ₹600.',
        proposedTag: 'used_original_base',
        rationale: 'Supports “Used the original base”.',
      },
      {
        id: 'q2_r_combined',
        text: 'I combined −25% and +20% into −5%, and took 5% off ₹800.',
        proposedTag: 'combined_rates',
        rationale: 'Supports “Combined the percentages directly”.',
      },
      {
        id: 'q2_r_stopped',
        text: 'I lowered ₹800 by 25% to ₹600 and forgot the +20% rise.',
        proposedTag: 'stopped_early',
        rationale: 'Supports “Missed or stopped before a step”.',
      },
      {
        id: 'q2_r_wrong_sign',
        text: 'I subtracted the second 20% instead of adding it.',
        proposedTag: 'slip',
        rationale: 'Supports “Arithmetic or tapping slip”.',
      },
      {
        id: 'q2_r_slip',
        text: 'I meant to add ₹120 to ₹600, but slipped on arithmetic or tapping.',
        proposedTag: 'slip',
        rationale: 'Supports “Arithmetic or tapping slip”.',
      },
      {
        id: 'q2_r_guess',
        text: 'I guessed.',
        proposedTag: 'guess',
        rationale: 'Logged honestly as a guess rather than a conceptual mistake.',
      },
      {
        id: 'q2_r_unsure',
        text: 'I am not sure why I picked this.',
        proposedTag: 'unclassified',
        rationale: 'Left unclassified until you feel sure.',
      },
    ],
    fallbackRetryId: 'r_combined',
  },
];

/**
 * Distinct, fresh checked retry questions scheduled 3 days later (Day 4).
 * Each maps to a specific confirmed conceptual mistake tag.
 */
export const RETRY_QUESTIONS: QuizQuestion[] = [
  {
    id: 'r_base',
    kind: 'retry',
    skillId: SKILL_ID,
    title: 'Fresh Retry — New Base Check',
    contextLabel: 'Library deposit',
    prompt:
      'A library card deposit of ₹500 is raised by 20%. The next month, a festive offer gives a 10% discount on the revised deposit. What is the discounted deposit?',
    startAmount: 500,
    pct1: 20,
    pct2: -10,
    missQuestionPrompt: 'Before we update this review, what did you take 10% of?',
    stepByStepCheck: [
      'Step 1 (+20% of ₹500): ₹500 + ₹100 = ₹600.',
      'Step 2 (−10% of ₹600): 10% of ₹600 is ₹60, so ₹600 − ₹60 = ₹540.',
      'Fraction check: ₹500 × 6/5 × 9/10 = ₹500 × 54/50 = ₹540.',
    ],
    reverseCheck: 'Reverse check: ₹540 ÷ 0.90 = ₹600, and ₹600 ÷ 1.20 = ₹500.',
    options: [
      {
        id: 'rb_a',
        label: '₹450',
        numericValue: 450,
        operation: { kind: 'single_pct', start: 500, pct: -10 },
        isCorrect: false,
        explanation: 'Applied only the 10% discount to ₹500 (₹500 × 0.90 = ₹450), missing the 20% rise.',
        defaultMissTag: 'stopped_early',
      },
      {
        id: 'rb_b',
        label: '₹540',
        numericValue: 540,
        operation: { kind: 'successive_pct', start: 500, pct1: 20, pct2: -10 },
        isCorrect: true,
        explanation: 'Raises ₹500 by ₹100 to ₹600, then removes 10% of ₹600 (₹60) to get ₹540.',
      },
      {
        id: 'rb_c',
        label: '₹550',
        numericValue: 550,
        operation: { kind: 'both_on_original', start: 500, pct1: 20, pct2: -10 },
        isCorrect: false,
        explanation: 'Removed 10% of the original ₹500 (₹50) instead of ₹600 (₹60), or combined +20% − 10% = +10%.',
        defaultMissTag: 'used_original_base',
      },
      {
        id: 'rb_d',
        label: '₹600',
        numericValue: 600,
        operation: { kind: 'single_pct', start: 500, pct: 20 },
        isCorrect: false,
        explanation: 'Stopped after raising ₹500 by 20% to ₹600, before applying the 10% discount.',
        defaultMissTag: 'stopped_early',
      },
    ],
    reasoningChoices: [
      {
        id: 'rb_r_orig',
        text: 'I took 10% of ₹500 (₹50) and subtracted it from ₹600.',
        proposedTag: 'used_original_base',
        rationale: 'Supports “Used the original base”.',
      },
      {
        id: 'rb_r_combined',
        text: 'I combined +20% and −10% as +10% on ₹500.',
        proposedTag: 'combined_rates',
        rationale: 'Supports “Combined the percentages directly”.',
      },
      {
        id: 'rb_r_stopped',
        text: 'I applied only one of the two percentage steps.',
        proposedTag: 'stopped_early',
        rationale: 'Supports “Missed or stopped before a step”.',
      },
      {
        id: 'rb_r_slip',
        text: 'Arithmetic or tapping slip.',
        proposedTag: 'slip',
        rationale: 'Supports “Arithmetic or tapping slip”.',
      },
      {
        id: 'rb_r_guess',
        text: 'I guessed.',
        proposedTag: 'guess',
        rationale: 'Logged honestly as a guess.',
      },
    ],
  },
  {
    id: 'r_combined',
    kind: 'retry',
    skillId: SKILL_ID,
    title: 'Fresh Retry — Equal % Changes Check',
    contextLabel: 'Train ticket fare',
    prompt:
      'A train ticket fare of ₹1,200 drops by 15% in the off-season, then rises by 15% in peak season. What is the peak-season fare?',
    startAmount: 1200,
    pct1: -15,
    pct2: 15,
    missQuestionPrompt: 'Before we update this review, what did you take the 15% rise of?',
    stepByStepCheck: [
      'Step 1 (−15% of ₹1,200): ₹180 off, so ₹1,200 − ₹180 = ₹1,020.',
      'Step 2 (+15% of ₹1,020): 15% of ₹1,020 is ₹153, so ₹1,020 + ₹153 = ₹1,173.',
      'Fraction check: ₹1,200 × 17/20 × 23/20 = ₹1,200 × 391/400 = 3 × ₹391 = ₹1,173.',
    ],
    reverseCheck: 'Reverse check: ₹1,173 ÷ 1.15 = ₹1,020, and ₹1,020 ÷ 0.85 = ₹1,200.',
    options: [
      {
        id: 'rc_a',
        label: '₹1,020',
        numericValue: 1020,
        operation: { kind: 'single_pct', start: 1200, pct: -15 },
        isCorrect: false,
        explanation: 'Stopped after the 15% drop (₹1,200 × 0.85 = ₹1,020), before adding the 15% rise.',
        defaultMissTag: 'stopped_early',
      },
      {
        id: 'rc_b',
        label: '₹1,173',
        numericValue: 1173,
        operation: { kind: 'successive_pct', start: 1200, pct1: -15, pct2: 15 },
        isCorrect: true,
        explanation: 'Drops ₹1,200 by ₹180 to ₹1,020, then adds 15% of ₹1,020 (₹153) to get ₹1,173.',
      },
      {
        id: 'rc_c',
        label: '₹1,200',
        numericValue: 1200,
        operation: { kind: 'both_on_original', start: 1200, pct1: -15, pct2: 15 },
        isCorrect: false,
        explanation: 'Treated −15% and +15% as canceling to 0%, or added 15% of ₹1,200 (₹180) instead of ₹1,020 (₹153).',
        defaultMissTag: 'combined_rates',
      },
      {
        id: 'rc_d',
        label: '₹1,380',
        numericValue: 1380,
        operation: { kind: 'single_pct', start: 1200, pct: 15 },
        isCorrect: false,
        explanation: 'Applied only the 15% rise to ₹1,200 (₹1,200 × 1.15 = ₹1,380), skipping the 15% drop.',
        defaultMissTag: 'stopped_early',
      },
    ],
    reasoningChoices: [
      {
        id: 'rc_r_combined',
        text: 'I assumed −15% and +15% cancel back to ₹1,200.',
        proposedTag: 'combined_rates',
        rationale: 'Supports “Combined the percentages directly”.',
      },
      {
        id: 'rc_r_orig',
        text: 'I added 15% of ₹1,200 (₹180) back onto ₹1,020.',
        proposedTag: 'used_original_base',
        rationale: 'Supports “Used the original base”.',
      },
      {
        id: 'rc_r_stopped',
        text: 'I applied only one of the two percentage changes.',
        proposedTag: 'stopped_early',
        rationale: 'Supports “Missed or stopped before a step”.',
      },
      {
        id: 'rc_r_slip',
        text: 'Arithmetic or tapping slip.',
        proposedTag: 'slip',
        rationale: 'Supports “Arithmetic or tapping slip”.',
      },
      {
        id: 'rc_r_guess',
        text: 'I guessed.',
        proposedTag: 'guess',
        rationale: 'Logged honestly as a guess.',
      },
    ],
  },
  {
    id: 'r_steps',
    kind: 'retry',
    skillId: SKILL_ID,
    title: 'Fresh Retry — Two-Step Check',
    contextLabel: 'Cooperative store markup',
    prompt:
      'A cooperative store buys rice sacks for ₹2,000. It adds a 20% markup, and later gives a 15% clearance discount on the marked price. What is the clearance price?',
    startAmount: 2000,
    pct1: 20,
    pct2: -15,
    missQuestionPrompt: 'Before we update this review, which steps did you apply?',
    stepByStepCheck: [
      'Step 1 (+20% of ₹2,000): ₹2,000 + ₹400 = ₹2,400.',
      'Step 2 (−15% of ₹2,400): 15% of ₹2,400 is ₹360, so ₹2,400 − ₹360 = ₹2,040.',
      'Fraction check: ₹2,000 × 6/5 × 17/20 = ₹2,000 × 102/100 = ₹2,040.',
    ],
    reverseCheck: 'Reverse check: ₹2,040 ÷ 0.85 = ₹2,400, and ₹2,400 ÷ 1.20 = ₹2,000.',
    options: [
      {
        id: 'rs_a',
        label: '₹1,700',
        numericValue: 1700,
        operation: { kind: 'single_pct', start: 2000, pct: -15 },
        isCorrect: false,
        explanation: 'Applied only the 15% discount to ₹2,000 (₹2,000 × 0.85 = ₹1,700), skipping the markup.',
        defaultMissTag: 'stopped_early',
      },
      {
        id: 'rs_b',
        label: '₹2,040',
        numericValue: 2040,
        operation: { kind: 'successive_pct', start: 2000, pct1: 20, pct2: -15 },
        isCorrect: true,
        explanation: 'Marks ₹2,000 up by ₹400 to ₹2,400, then subtracts 15% of ₹2,400 (₹360) to get ₹2,040.',
      },
      {
        id: 'rs_c',
        label: '₹2,100',
        numericValue: 2100,
        operation: { kind: 'both_on_original', start: 2000, pct1: 20, pct2: -15 },
        isCorrect: false,
        explanation: 'Took 15% of the original ₹2,000 (₹300) instead of ₹2,400 (₹360), or combined +20% − 15% = +5%.',
        defaultMissTag: 'used_original_base',
      },
      {
        id: 'rs_d',
        label: '₹2,400',
        numericValue: 2400,
        operation: { kind: 'single_pct', start: 2000, pct: 20 },
        isCorrect: false,
        explanation: 'Stopped after the 20% markup (₹2,000 × 1.20 = ₹2,400), before applying the clearance discount.',
        defaultMissTag: 'stopped_early',
      },
    ],
    reasoningChoices: [
      {
        id: 'rs_r_stopped',
        text: 'I applied only one of the two percentage steps.',
        proposedTag: 'stopped_early',
        rationale: 'Supports “Missed or stopped before a step”.',
      },
      {
        id: 'rs_r_orig',
        text: 'I took 15% of the original ₹2,000 (₹300) instead of ₹2,400.',
        proposedTag: 'used_original_base',
        rationale: 'Supports “Used the original base”.',
      },
      {
        id: 'rs_r_combined',
        text: 'I combined +20% and −15% directly as +5%.',
        proposedTag: 'combined_rates',
        rationale: 'Supports “Combined the percentages directly”.',
      },
      {
        id: 'rs_r_slip',
        text: 'Arithmetic or tapping slip.',
        proposedTag: 'slip',
        rationale: 'Supports “Arithmetic or tapping slip”.',
      },
      {
        id: 'rs_r_guess',
        text: 'I guessed.',
        proposedTag: 'guess',
        rationale: 'Logged honestly as a guess.',
      },
    ],
  },
];

export const ALL_QUESTIONS: QuizQuestion[] = [...PRACTICE_QUESTIONS, ...RETRY_QUESTIONS];

export function getQuestionById(id: string): QuizQuestion | undefined {
  return ALL_QUESTIONS.find((q) => q.id === id);
}

export function getRetryIdForTag(tag: ErrorTag, fallbackRetryId?: string): string | null {
  const meta = ERROR_TAGS[tag];
  if (meta.linkedRetryId) return meta.linkedRetryId;
  return fallbackRetryId ?? null;
}
