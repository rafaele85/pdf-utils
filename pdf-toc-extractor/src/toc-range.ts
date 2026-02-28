// src/toc-range.ts

import { scorePage } from "./toc-scorer";

interface PageData {
  pageNum: number;
  text: string;
  lineCount: number;
}

const SCORE_THRESHOLD = 0.3;
const DROP_THRESHOLD = 0.2;

export const findAllTocRanges = (pages: PageData[], totalPages: number) => {
  const scored = pages.map((p) => ({
    ...scorePage(p.text, p.pageNum, totalPages),
    lineCount: p.lineCount,
  }));

  const ranges: { startPage: number; endPage: number; pages: typeof scored }[] = [];
  let i = 0;

  while (i < scored.length) {
    if (scored[i].score >= SCORE_THRESHOLD) {
      const startIdx = i;
      let endIdx = i;

      for (let j = i + 1; j < scored.length; j++) {
        if (scored[j].score >= DROP_THRESHOLD) {
          endIdx = j;
        } else {
          break;
        }
      }

      ranges.push({
        startPage: scored[startIdx].pageNum,
        endPage: scored[endIdx].pageNum,
        pages: scored.slice(startIdx, endIdx + 1),
      });

      i = endIdx + 1;
    } else {
      i++;
    }
  }

  return ranges;
};
