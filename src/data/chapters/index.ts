import type { ChapterDefinition, ChapterId, QuizQuestion } from '../../types/tutor.ts';
import { AVERAGES_CHAPTER } from './averages.ts';
import { MIXTURES_CHAPTER } from './mixtures.ts';
import { PERCENTAGES_CHAPTER } from './percentages.ts';
import { PROFIT_LOSS_CHAPTER } from './profitLoss.ts';
import { RATIO_PROPORTION_CHAPTER } from './ratioProportion.ts';
import { SI_CI_CHAPTER } from './siCi.ts';
import { TIME_WORK_CHAPTER } from './timeWork.ts';
import { TSD_CHAPTER } from './tsd.ts';

export const CHAPTERS: ChapterDefinition[] = [
  PERCENTAGES_CHAPTER,
  PROFIT_LOSS_CHAPTER,
  RATIO_PROPORTION_CHAPTER,
  SI_CI_CHAPTER,
  MIXTURES_CHAPTER,
  AVERAGES_CHAPTER,
  TSD_CHAPTER,
  TIME_WORK_CHAPTER,
];

export const CHAPTER_BY_ID: Record<ChapterId, ChapterDefinition> = {
  percentages: PERCENTAGES_CHAPTER,
  'profit-loss': PROFIT_LOSS_CHAPTER,
  'ratio-proportion': RATIO_PROPORTION_CHAPTER,
  'si-ci': SI_CI_CHAPTER,
  mixtures: MIXTURES_CHAPTER,
  averages: AVERAGES_CHAPTER,
  tsd: TSD_CHAPTER,
  'time-work': TIME_WORK_CHAPTER,
};

export function getChapterById(id: ChapterId): ChapterDefinition {
  return CHAPTER_BY_ID[id];
}

export const ALL_BANK_PRACTICE_QUESTIONS: QuizQuestion[] = CHAPTERS.flatMap((c) =>
  c.practiceQuestions.map((q) => ({ ...q, chapterId: q.chapterId ?? c.id })),
);

export const ALL_BANK_RETRY_QUESTIONS: QuizQuestion[] = CHAPTERS.flatMap((c) =>
  c.retryQuestions.map((q) => ({ ...q, chapterId: q.chapterId ?? c.id })),
);

export const ALL_BANK_QUESTIONS: QuizQuestion[] = [
  ...ALL_BANK_PRACTICE_QUESTIONS,
  ...ALL_BANK_RETRY_QUESTIONS,
];

export function getQuestionAnywhere(id: string): QuizQuestion | undefined {
  return ALL_BANK_QUESTIONS.find((q) => q.id === id);
}

export function getChapterForQuestion(questionId: string): ChapterDefinition | undefined {
  return CHAPTERS.find(
    (c) =>
      c.practiceQuestions.some((q) => q.id === questionId) ||
      c.retryQuestions.some((q) => q.id === questionId),
  );
}
