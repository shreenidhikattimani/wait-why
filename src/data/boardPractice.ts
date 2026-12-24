import type { ChapterId } from '../types/tutor.ts';

export const variantsPerChapter = 12;

/** One extra practice family per chapter. Every seed changes a quantity in the stem. */
export function boardPractice(chapter: ChapterId, seed: number) {
  const n = (seed % variantsPerChapter) + 1;
  switch (chapter) {
    case 'percentages': {
      const start = 400 * n,
        raised = (start * 5) / 4,
        end = (raised * 9) / 10;
      return {
        prompt: `A fare of ₹${start} rises by 25%, then the revised fare falls by 10%. What is the final fare?`,
        unit: '₹',
        answer: end,
        check: `After the rise it is ₹${raised}. The cut is ₹${raised / 10}, leaving ₹${end}.`,
      };
    }
    case 'profit-loss': {
      const cost = 500 * n,
        marked = (cost * 7) / 5,
        sale = (marked * 9) / 10;
      return {
        prompt: `A dealer marks a ₹${cost} chair up by 40% and gives a 10% discount on the marked price. Find the profit in rupees.`,
        unit: '₹',
        answer: sale - cost,
        check: `Marked price = ₹${marked}. Sale price = ₹${sale}. Subtract the ₹${cost} cost.`,
      };
    }
    case 'ratio-proportion': {
      const part = 60 * n;
      return {
        prompt: `Two trainees split a ₹${7 * part} bonus in the ratio 3:4. How much more does the second receive?`,
        unit: '₹',
        answer: part,
        check: `The two shares differ by one part. Divide ₹${7 * part} by seven to get ₹${part}.`,
      };
    }
    case 'si-ci': {
      const principal = 2000 * n,
        rate = 10;
      return {
        prompt: `At ${rate}% annually on ₹${principal}, how much extra interest does annual compounding earn over simple interest in two years?`,
        unit: '₹',
        answer: 20 * n,
        check: `Both schemes earn ₹${200 * n} in year one. Only compounding earns 10% on that interest in year two: ₹${20 * n}.`,
      };
    }
    case 'mixtures': {
      const volume = 8 * n,
        juice = 6 * n;
      return {
        prompt: `A ${volume}-litre drink contains ${juice} litres of juice and the rest water. How many litres of water make the mixture exactly half juice?`,
        unit: 'litres',
        answer: 4 * n,
        check: `Juice stays at ${juice} litres. A half-juice drink must total ${2 * juice} litres. Subtract the starting ${volume} litres.`,
      };
    }
    case 'averages': {
      const avg = 10 + n,
        missing = avg + 8;
      return {
        prompt: `Three shifts average ${avg} calls each. What fourth-shift count would raise the four-shift average to ${avg + 2} calls?`,
        unit: 'calls',
        answer: missing,
        check: `The target total is 4 × ${avg + 2} = ${4 * (avg + 2)}. The first three total ${3 * avg}. Their difference is ${missing}.`,
      };
    }
    case 'tsd': {
      const fast = 6 * n,
        slow = 3 * n,
        leg = 6 * n;
      return {
        prompt: `A van covers ${leg} km at ${fast} km/h and returns the same distance at ${slow} km/h. What is its average speed?`,
        unit: 'km/h',
        answer: 4 * n,
        check: `The legs take one and two hours. Divide the total ${2 * leg} km by three hours.`,
      };
    }
    case 'time-work': {
      const t = 2 * n;
      return {
        prompt: `One machine can finish a batch in ${3 * t} hours. A second can do it in ${6 * t} hours. Working together at steady rates, how long will they take?`,
        unit: 'hours',
        answer: 2 * t,
        check: `Across ${6 * t} hours they could finish two batches plus one batch. One batch takes ${6 * t} ÷ 3 = ${2 * t} hours.`,
      };
    }
  }
}
