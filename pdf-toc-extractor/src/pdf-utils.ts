// src/pdf-utils.ts
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export const extractPages = async (pdfPath: string) => {
  const doc = await getDocument(pdfPath).promise;
  const pages: { pageNum: number; text: string; lineCount: number }[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item: any) => ("str" in item ? item.str : ""))
      .join("\n");

    pages.push({
      pageNum: i,
      text,
      lineCount: text.split("\n").filter((l) => l.trim().length > 0).length,
    });
  }

  return { pages, totalPages: doc.numPages };
};

export const extractLinks = async (pdfPath: string) => {
  const doc = await getDocument(pdfPath).promise;
  const destinations = await doc.getDestinations();
  const links: { fromPage: number; destPage: number; y: number }[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const annotations = await page.getAnnotations();

    for (const ann of annotations) {
      if (ann.subtype !== "Link") continue;

      let destPage: number | null = null;

      if (typeof ann.dest === "string" && destinations[ann.dest]) {
        const ref = destinations[ann.dest][0];
        destPage = (await doc.getPageIndex(ref)) + 1;
      } else if (Array.isArray(ann.dest) && ann.dest[0]) {
        try {
          destPage = (await doc.getPageIndex(ann.dest[0])) + 1;
        } catch {
	console.warn(`Failed to resolve link dest on page ${i}:`, err);
	}
      }

      if (destPage !== null) {
        links.push({
          fromPage: i,
          destPage,
          y: ann.rect[1],
        });
      }
    }
  }

  return links;
};


export const extractPrintedPageNumbers = (pages: { pageNum: number; text: string }[]) => {
  const result: { pdfPage: number; printedPage: number | null }[] = [];

  for (const page of pages) {
    const lines = page.text.split("\n").filter((l) => l.trim().length > 0);
    if (lines.length === 0) {
      result.push({ pdfPage: page.pageNum, printedPage: null });
      continue;
    }

    // Check last and first lines for a standalone number
    const candidates = [
      lines[lines.length - 1].trim(),
      lines[0].trim(),
    ];

    let printedPage: number | null = null;
    for (const c of candidates) {
      if (/^\d{1,4}$/.test(c)) {
        printedPage = parseInt(c, 10);
        break;
      }
    }

    result.push({ pdfPage: page.pageNum, printedPage });
  }

  return result;
};


export const detectDocumentBoundaries = (
  numbered: { pdfPage: number; printedPage: number | null }[],
  totalPages: number
) => {
  const boundaries: { startPage: number; endPage: number }[] = [];
  let currentStart: number | null = null;
  let prevPrinted: number | null = null;

  for (const { pdfPage, printedPage } of numbered) {
    if (printedPage === null) continue;

    if (prevPrinted !== null && printedPage < prevPrinted - 5) {
      if (currentStart !== null) {
        boundaries.push({ startPage: currentStart, endPage: pdfPage - 1 });
      }
      currentStart = pdfPage;
    }

    if (currentStart === null) {
      currentStart = pdfPage;
    }

    prevPrinted = printedPage;
  }

  if (currentStart !== null) {
    boundaries.push({ startPage: currentStart, endPage: totalPages });
  }

  // Extend first doc to page 1, and each doc backwards to cover unpaginated gaps
  if (boundaries.length > 0) {
    boundaries[0].startPage = 1;
    for (let i = 1; i < boundaries.length; i++) {
      // If there's a gap between previous endPage and current startPage,
      // check if the gap pages are unpaginated — if so, they belong to current doc
      const prevEnd = boundaries[i - 1].endPage;
      const currStart = boundaries[i].startPage;
      if (currStart > prevEnd + 1) {
        // Gap pages — assign to next doc (likely its front matter)
        boundaries[i].startPage = prevEnd + 1;
      }
    }
  }

  return boundaries;
};
