// src/toc-parser.ts

export interface TocEntry {
  level: number;
  title: string;
  pageNum: number | null;
}

// "3.2.1 Some Title ......... 42"
const ENTRY_WITH_DOTS = /^(\s*)(\d+(?:\.\d+)*)\s+(.+?)\s*\.{3,}\s*(\d+)\s*$/;

// "3.2.1 Some Title   42"
const ENTRY_WITH_SPACES = /^(\s*)(\d+(?:\.\d+)*)\s+(.+?)\s{2,}(\d+)\s*$/;

// "3.2.1 Some Title" (no page number — hyperlink TOC)
const ENTRY_NO_PAGE = /^(\s*)(\d+(?:\.\d+)*)\s+(.+?)\s*$/;

// "Some Title ......... 42" (no section number)
const ENTRY_TITLE_DOTS = /^(\s*)([A-ZА-ЯЁа-яёA-Za-z].+?)\s*\.{3,}\s*(\d+)\s*$/;

// "14. REFERENCES" — numbered with dot prefix
const ENTRY_NUMBERED_DOT = /^(\s*)(\d+)\.\s+(.+?)\s*$/;

// "PROTOCOL CHANGES" — all-caps top-level entries
const ENTRY_ALLCAPS = /^(\s*)([A-ZА-ЯЁ][A-ZА-ЯЁ\s\-\/]{2,})\s*$/;

const TOC_HEADER_FILTER = /^(TABLE\s+OF\s+CONTENTS|CONTENTS|TOC|СОДЕРЖАНИЕ|ОГЛАВЛЕНИЕ|СЪДЪРЖАНИЕ)$/i;

const inferLevel = (sectionNum: string | null, indent: string): number => {
  if (sectionNum) {
    return sectionNum.split(".").length;
  }
  const spaces = indent.length;
  if (spaces <= 1) return 1;
  if (spaces <= 4) return 2;
  if (spaces <= 8) return 3;
  return 4;
};

export const parseTocText = (text: string): TocEntry[] => {
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  const entries: TocEntry[] = [];

  for (const line of lines) {
    let match: RegExpMatchArray | null;

    if ((match = line.match(ENTRY_WITH_DOTS))) {
      entries.push({
        level: inferLevel(match[2], match[1]),
        title: match[3].trim(),
        pageNum: parseInt(match[4], 10),
      });
    } else if ((match = line.match(ENTRY_WITH_SPACES))) {
      entries.push({
        level: inferLevel(match[2], match[1]),
        title: match[3].trim(),
        pageNum: parseInt(match[4], 10),
      });
    } else if ((match = line.match(ENTRY_TITLE_DOTS))) {
      entries.push({
        level: inferLevel(null, match[1]),
        title: match[2].trim(),
        pageNum: parseInt(match[3], 10),
      });
    } else if ((match = line.match(ENTRY_NUMBERED_DOT))) {
      entries.push({
        level: 1,
        title: match[3].trim(),
        pageNum: null,
      });
    } else if ((match = line.match(ENTRY_ALLCAPS))) {
      const title = match[2].trim();
      if (!TOC_HEADER_FILTER.test(title)) {
        entries.push({
          level: 1,
          title,
          pageNum: null,
        });
      }
    } else if ((match = line.match(ENTRY_NO_PAGE))) {
      const title = match[3].trim();
      if (!TOC_HEADER_FILTER.test(title)) {
        entries.push({
          level: inferLevel(match[2], match[1]),
          title,
          pageNum: null,
        });
      }
    }
  }

  return entries;
};
