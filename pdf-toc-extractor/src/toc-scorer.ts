// src/toc-scorer.ts

const TOC_HEADERS = [
  // English
  /table\s+of\s+contents/i,
  /\btoc\b/i,
  /contents/i,
  // Russian
  /содержание/i,
  /оглавление/i,
  // Bulgarian
  /съдържание/i,
];

const DOTTED_LEADER = /\.{3,}\s*\d+\s*$/;
const SECTION_NUMBER = /^\s*\d+(\.\d+){0,4}\s+\S/;
const TRAILING_PAGE_NUM = /\d+\s*$/;

export const scorePage = (text: string, pageNum: number, totalPages: number) => {
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { pageNum, score: 0, reasons: [] as string[] };

  let score = 0;
  const reasons: string[] = [];

  // 1. Header match
  const hasHeader = TOC_HEADERS.some((r) => r.test(text));
  if (hasHeader) {
    score += 0.4;
    reasons.push("toc_header");
  }

  // 2. Dotted leaders (e.g. "Chapter 1 ......... 12")
  const dottedCount = lines.filter((l) => DOTTED_LEADER.test(l)).length;
  const dottedRatio = dottedCount / lines.length;
  if (dottedRatio > 0.3) {
    score += 0.3;
    reasons.push(`dotted_leaders(${dottedCount}/${lines.length})`);
  }

  // 3. Section numbering density
  const sectionCount = lines.filter((l) => SECTION_NUMBER.test(l)).length;
  const sectionRatio = sectionCount / lines.length;
  if (sectionRatio > 0.3) {
    score += 0.2;
    reasons.push(`section_numbers(${sectionCount}/${lines.length})`);
  }

  // 4. Trailing page numbers
  const trailingCount = lines.filter((l) => TRAILING_PAGE_NUM.test(l)).length;
  const trailingRatio = trailingCount / lines.length;
  if (trailingRatio > 0.4) {
    score += 0.1;
    reasons.push(`trailing_pages(${trailingCount}/${lines.length})`);
  }

  // 5. Position bias — TOC usually in first 15% of doc
  const positionRatio = pageNum / totalPages;
  if (positionRatio <= 0.15) {
    score += 0.05;
    reasons.push("early_position");
  }

  return { pageNum, score, reasons };
};
