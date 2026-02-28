// src/index.ts

import { extractPages } from "./pdf-utils";
import { findTocRange } from "./toc-range";
import { parseTocText } from "./toc-parser";
import { scorePage } from "./toc-scorer";

import { extractPrintedPageNumbers } from "./pdf-utils";
import { extractPages, extractLinks } from "./pdf-utils";
import { extractPrintedPageNumbers, detectDocumentBoundaries } from "./pdf-utils";

export const extractToc = async (pdfPath: string) => {
  const { pages, totalPages } = await extractPages(pdfPath);
  const range = findTocRange(pages, totalPages);

  if (!range) {
    return { found: false, entries: [], range: null, pages, totalPages };
  }

  const tocText = pages
    .filter((p) => p.pageNum >= range.startPage && p.pageNum <= range.endPage)
    .map((p) => p.text)
    .join("\n");

  const entries = parseTocText(tocText);

  return {
    found: true,
    range: { startPage: range.startPage, endPage: range.endPage },
    scores: range.pages,
    entries,
    pages,
    totalPages,
  };
};

const main = async () => {
  const pdfPath = process.argv[2];
  if (!pdfPath) {
    console.error("Usage: npx tsx src/index.ts <path-to-pdf>");
    process.exit(1);
  }

  console.log(`Extracting TOC from: ${pdfPath}`);
  const result = await extractToc(pdfPath);

  // Debug: first 15 pages
  console.log("\nDebug - first 15 pages:");
  for (let i = 0; i < Math.min(15, result.pages.length); i++) {
    const s = scorePage(result.pages[i].text, result.pages[i].pageNum, result.totalPages);
    console.log(`  p${s.pageNum}: ${s.score.toFixed(2)} [${s.reasons.join(", ")}]`);
  }

  if (!result.found) {
    console.log("No TOC found.");
    return;
  }

  console.log(`\nTOC found on pages ${result.range!.startPage}-${result.range!.endPage}`);

  console.log(`\nEntries (${result.entries.length}):`);
  for (const e of result.entries) {
    const indent = "  ".repeat(e.level - 1);
    const page = e.pageNum !== null ? ` → p.${e.pageNum}` : "";
    console.log(`${indent}${e.title}${page}`);
  }

  const links = await extractLinks(pdfPath);
  const tocLinks = links.filter(
    (l) => result.found && l.fromPage >= result.range!.startPage && l.fromPage <= result.range!.endPage
  );


  const numbered = extractPrintedPageNumbers(result.pages);
const docs = detectDocumentBoundaries(numbered, result.totalPages);
console.log("\nDetected documents:");
for (let i = 0; i < docs.length; i++) {
  console.log(`  Doc ${i + 1}: PDF pages ${docs[i].startPage}–${docs[i].endPage}`);
}

};

main().catch(console.error);
