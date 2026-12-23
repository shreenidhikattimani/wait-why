import type { ChapterId } from '../types/tutor.ts';

export interface ProblemAnalysis {
  chapterId: ChapterId;
  confidence: 'high' | 'medium' | 'low';
  matchedKeywords: string[];
  extractedNumbers: string[];
  suggestedChecklist: string[];
}

const RULES: Array<{
  chapterId: ChapterId;
  keywords: Array<{ term: string; weight: number }>;
  checklist: string[];
}> = [
  {
    chapterId: 'profit-loss',
    keywords: [
      { term: 'cost price', weight: 4 },
      { term: 'selling price', weight: 4 },
      { term: 'marked price', weight: 4 },
      { term: 'markup', weight: 3 },
      { term: 'profit', weight: 3 },
      { term: 'loss', weight: 2 },
      { term: 'cp', weight: 3 },
      { term: 'mp', weight: 3 },
      { term: 'sp', weight: 3 },
      { term: 'trader', weight: 2 },
      { term: 'shopkeeper', weight: 2 },
    ],
    checklist: [
      'Write CP, MP, and SP on three separate lines.',
      'Check which base each % uses: markup on CP, discount on MP, profit/loss on CP.',
      'Use CP / MP = (100 − d) / (100 + p) when both discount and profit % are given.',
      'Verify by starting at your MP, subtracting discount, and checking gain vs CP.',
    ],
  },
  {
    chapterId: 'si-ci',
    keywords: [
      { term: 'compound interest', weight: 5 },
      { term: 'simple interest', weight: 5 },
      { term: 'principal', weight: 3 },
      { term: 'compounded', weight: 4 },
      { term: 'half-yearly', weight: 4 },
      { term: 'annum', weight: 3 },
      { term: 'p.a.', weight: 3 },
      { term: 'si', weight: 2 },
      { term: 'ci', weight: 3 },
      { term: 'deposit', weight: 2 },
      { term: 'interest', weight: 2 },
    ],
    checklist: [
      'Check whether the question asks for INTEREST alone or final AMOUNT (P + Interest).',
      'For half-yearly compounding, halve the rate (R/2) and double the periods (2T).',
      'For 2 years, CI − SI = P × (r/100)². Do NOT reuse it for 3 years!',
      'Verify Year 1: SI and CI MUST match exactly.',
    ],
  },
  {
    chapterId: 'mixtures',
    keywords: [
      { term: 'alligation', weight: 5 },
      { term: 'mixture', weight: 4 },
      { term: 'evaporat', weight: 4 },
      { term: 'milk', weight: 3 },
      { term: 'water', weight: 2 },
      { term: 'solution', weight: 3 },
      { term: 'alcohol', weight: 3 },
      { term: 'acid', weight: 3 },
      { term: 'salt', weight: 3 },
      { term: 'replaced', weight: 3 },
      { term: 'litres', weight: 2 },
      { term: 'vessel', weight: 2 },
    ],
    checklist: [
      'Convert ratios/percentages into real litres (BEFORE vs AFTER table).',
      'Lock onto the UNCHANGED component (pure milk, salt, acid, or pulp).',
      'Don’t forget to update the TOTAL volume when water is added or evaporated.',
      'For repeated replacement, use V × (1 − x/V)^n instead of subtracting flat litres.',
    ],
  },
  {
    chapterId: 'time-work',
    keywords: [
      { term: 'working together', weight: 5 },
      { term: 'cistern', weight: 5 },
      { term: 'inlet', weight: 4 },
      { term: 'outlet', weight: 4 },
      { term: 'leak', weight: 4 },
      { term: 'pipe', weight: 3 },
      { term: 'tank', weight: 3 },
      { term: 'days', weight: 2 },
      { term: 'work', weight: 2 },
      { term: 'wages', weight: 3 },
      { term: 'finish', weight: 2 },
      { term: 'paint', weight: 2 },
    ],
    checklist: [
      'Set Total Work = LCM of all completion days to remove fractions.',
      'Find each worker’s rate (units/day = Total Work ÷ Days).',
      'Add rates for helpers; SUBTRACT rates for leaks/outlets — never add days!',
      'Sanity check: two helpers together must finish faster than either one alone.',
    ],
  },
  {
    chapterId: 'tsd',
    keywords: [
      { term: 'average speed', weight: 5 },
      { term: 'km/h', weight: 4 },
      { term: 'm/s', weight: 4 },
      { term: 'train', weight: 4 },
      { term: 'platform', weight: 4 },
      { term: 'downstream', weight: 5 },
      { term: 'upstream', weight: 5 },
      { term: 'speed', weight: 3 },
      { term: 'distance', weight: 3 },
      { term: 'chases', weight: 3 },
      { term: 'late', weight: 2 },
      { term: 'early', weight: 2 },
      { term: 'meet', weight: 2 },
    ],
    checklist: [
      'Check units first: km/h × 5/18 = m/s; minutes ÷ 60 = hours.',
      'Average speed is ALWAYS Total Distance ÷ Total Time — never (x+y)/2 for equal distance!',
      'Crossing a platform/bridge adds train length + platform length.',
      'Opposite speeds ADD; same-direction chase speeds SUBTRACT.',
    ],
  },
  {
    chapterId: 'averages',
    keywords: [
      { term: 'average', weight: 5 },
      { term: 'mean', weight: 3 },
      { term: 'innings', weight: 4 },
      { term: 'runs', weight: 2 },
      { term: 'consecutive', weight: 3 },
      { term: 'replaced by', weight: 3 },
      { term: 'joins', weight: 2 },
      { term: 'leaves', weight: 2 },
      { term: 'marks', weight: 2 },
    ],
    checklist: [
      'Convert every average into Total = Average × Count before adding or subtracting.',
      'Update the headcount (N + 1 or N − 1) when someone joins or leaves.',
      'Or use the surplus shortcut: New Avg = Old Avg + (New − Old Avg) ÷ New Count.',
      'Check bounds: weighted average MUST sit between group averages, leaning toward the larger group.',
    ],
  },
  {
    chapterId: 'ratio-proportion',
    keywords: [
      { term: 'ratio', weight: 5 },
      { term: 'proportion', weight: 4 },
      { term: 'divided among', weight: 4 },
      { term: 'shared', weight: 3 },
      { term: 'share', weight: 2 },
      { term: 'coins', weight: 4 },
      { term: 'a : b', weight: 5 },
      { term: 'a:b', weight: 5 },
      { term: 'difference between', weight: 2 },
    ],
    checklist: [
      'Find 1 part = (Known amount) ÷ (Matching parts) first.',
      'Total given → divide by sum of parts; difference given → divide by difference of parts.',
      'To merge A:B and B:C, equalize B using LCM(B₁, B₂).',
      'For coin ratios, multiply count × face value BEFORE dividing total rupees.',
    ],
  },
  {
    chapterId: 'percentages',
    keywords: [
      { term: 'successive', weight: 5 },
      { term: 'discount', weight: 3 },
      { term: 'population', weight: 3 },
      { term: 'salary', weight: 2 },
      { term: 'percent', weight: 3 },
      { term: 'expenditure', weight: 4 },
      { term: 'consumption', weight: 4 },
      { term: '%', weight: 2 },
      { term: 'increase', weight: 2 },
      { term: 'decrease', weight: 2 },
      { term: 'raise', weight: 2 },
    ],
    checklist: [
      'Put each percentage change on its own line — the second % hits the NEW base.',
      'Or chain multipliers: Start × (1 + r₁/100) × (1 + r₂/100).',
      'Equal ±r% always yields a net loss of r²/100%.',
      'Reverse-check by dividing backward through every factor to recover the start.',
    ],
  },
];

export function analyzeProblemText(raw: string): ProblemAnalysis {
  const text = raw.trim();
  const lower = text.toLowerCase();

  const numMatches = text.match(/₹\s?[\d,]+(?:\.\d+)?|\d+(?:\.\d+)?%|\d+(?:\.\d+)?\s?(?:km\/h|m\/s|kg|hrs?|hours?|days?|min|l\b|litres?)|\d+:\d+|\d[\d,]*(?:\.\d+)?/gi) ?? [];
  const extractedNumbers = Array.from(new Set(numMatches.map((m) => m.trim()))).slice(0, 10);

  let bestRule = RULES[RULES.length - 1];
  let bestScore = 0;
  let bestKeywords: string[] = [];

  for (const rule of RULES) {
    let score = 0;
    const hits: string[] = [];
    for (const kw of rule.keywords) {
      if (lower.includes(kw.term)) {
        score += kw.weight;
        hits.push(kw.term);
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
      bestKeywords = hits;
    }
  }

  return {
    chapterId: bestRule.chapterId,
    confidence: bestScore >= 6 ? 'high' : bestScore >= 3 ? 'medium' : 'low',
    matchedKeywords: bestKeywords.slice(0, 5),
    extractedNumbers,
    suggestedChecklist: bestRule.checklist,
  };
}
