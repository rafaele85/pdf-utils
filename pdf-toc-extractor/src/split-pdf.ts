// src/split-pdf.ts

import { readFile, writeFile, mkdir } from "fs/promises";
import { join, basename, extname } from "path";
import { PDFDocument } from "pdf-lib";
import { extractPages } from "./pdf-utils";
import { extractPrintedPageNumbers, detectDocumentBoundaries } from "./pdf-utils";

const splitPdf = async (pdfPath: string, outputDir?: string) => {
  const { pages, totalPages } = await extractPages(pdfPath);
  const numbered = extractPrintedPageNumbers(pages);
  const docs = detectDocumentBoundaries(numbered, totalPages);

  if (docs.length <= 1) {
    console.log("Single document detected, no splitting needed.");
    return;
  }

  console.log(`Detected ${docs.length} documents in ${pdfPath}`);

  const pdfBytes = await readFile(pdfPath);
  const srcDoc = await PDFDocument.load(pdfBytes);
  const name = basename(pdfPath, extname(pdfPath));
  const outDir = outputDir ?? join(".", `${name}-split`);

  await mkdir(outDir, { recursive: true });

  for (let i = 0; i < docs.length; i++) {
    const { startPage, endPage } = docs[i];
    const newDoc = await PDFDocument.create();
    // pdf-lib uses 0-based page indices
    const pageIndices = Array.from(
      { length: endPage - startPage + 1 },
      (_, idx) => startPage - 1 + idx
    );
    const copiedPages = await newDoc.copyPages(srcDoc, pageIndices);
    for (const page of copiedPages) {
      newDoc.addPage(page);
    }

    const outPath = join(outDir, `${name}-part${i + 1}.pdf`);
    const bytes = await newDoc.save();
    await writeFile(outPath, bytes);
    console.log(`  Doc ${i + 1}: pages ${startPage}–${endPage} → ${outPath}`);
  }

  console.log(`\nDone. ${docs.length} files written to ${outDir}/`);
};

const main = async () => {
  const pdfPath = process.argv[2];
  const outputDir = process.argv[3];

  if (!pdfPath) {
    console.error("Usage: npx tsx src/split-pdf.ts <path-to-pdf> [output-dir]");
    process.exit(1);
  }

  await splitPdf(pdfPath, outputDir);
};

main().catch(console.error);
