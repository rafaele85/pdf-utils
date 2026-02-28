// src/index.ts

import { extractPages, extractLinks } from "./pdf-utils";
import { findAllTocRanges } from "./toc-range";
import { parseTocText, TocEntry } from "./toc-parser";

export interface TocRow {
  title: string;
  level: number;
  startPage: number;
  endPage: number;
}

const buildTocRows = (entries: TocEntry[], links: { fromPage: number; destPage: number; y: number }[], tocStartPage: number, tocEndPage: number, totalPages: number): TocRow[] => {
  // Filter links to TOC pages, sort by page then y descending (top to bottom)
  const tocLinks = links
    .filter((l) => l.fromPage >= tocStartPage && l.fromPage <= tocEndPage)
    .sort((a, b) => a.fromPage - b.fromPage || b.y - a.y);

  // Match entries to links by order
  const rows: TocRow[] = [];
  const count = Math.min(entries.length, tocLinks.length);

  for (let i = 0; i < count; i++) {
    const entry = entries[i];
    const startPage = tocLinks[i].destPage;
    const nextPage = i + 1 < count ? tocLinks[i + 1].destPage : totalPages;
    const endPage = Math.max(startPage, nextPage - 1);

    rows.push({
      title: entry.title,
      level: entry.level,
      startPage,
      endPage,
    });
  }

  // Handle remaining entries without links
  for (let i = count; i < entries.length; i++) {
    rows.push({
      title: entries[i].title,
      level: entries[i].level,
      startPage: entries[i].pageNum ?? 0,
      endPage: 0,
    });
  }

  return rows;
};

const main = async () => {
  const pdfPath = process.argv[2];
  if (!pdfPath) {
    console.error("Usage: npx tsx src/index.ts <path-to-pdf>");
    process.exit(1);
  }

  const { pages, totalPages } = await extractPages(pdfPath);
  const ranges = findAllTocRanges(pages, totalPages);

  if (ranges.length === 0) {
    console.log("No TOC found.");
    process.exit(1);
  }

  const range = ranges[0];
  const tocText = pages
    .filter((p) => p.pageNum >= range.startPage && p.pageNum <= range.endPage)
    .map((p) => p.text)
    .join("\n");

  const entries = parseTocText(tocText);
  const links = await extractLinks(pdfPath);
  const rows = buildTocRows(entries, links, range.startPage, range.endPage, totalPages);

console.log(`Entries: ${entries.length}, TOC links: ${links.filter((l) => l.fromPage >= range.startPage && l.fromPage <= range.endPage).length}`);
console.log(`Matched: ${Math.min(entries.length, links.filter((l) => l.fromPage >= range.startPage && l.fromPage <= range.endPage).length)}`);

const tocLinks = links
  .filter((l) => l.fromPage >= range.startPage && l.fromPage <= range.endPage)
  .sort((a, b) => a.fromPage - b.fromPage || b.y - a.y);

for (let i = 0; i < Math.min(10, entries.length); i++) {
  const link = i < tocLinks.length ? `→ p${tocLinks[i].destPage}` : "NO LINK";
  console.log(`  "${entries[i].title}" ${link}`);
}

  for (const row of rows) {
    const indent = "  ".repeat(row.level - 1);
    console.log(`${indent}${row.title}  [pages ${row.startPage}–${row.endPage}]`);
  }
};

main().catch(console.error);
