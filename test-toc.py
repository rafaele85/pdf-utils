import sys
import json
import fitz
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8000/v1", api_key="not-needed")

def extract_pages(pdf_path: str) -> list[str]:
    doc = fitz.open(pdf_path)
    pages = []
    for page in doc:
        pages.append(page.get_text())
    doc.close()
    return pages

def extract_toc(pdf_path: str):
    doc = fitz.open(pdf_path)
    toc = doc.get_toc()  # returns [[level, title, page_number], ...]
    doc.close()
    return toc

def main():
    if len(sys.argv) < 2:
        print("Usage: python test_toc.py <path_to_pdf>")
        sys.exit(1)

    pdf_path = sys.argv[1]
    pages = extract_pages(pdf_path)
    print(f"PDF has {len(pages)} pages")


    toc = extract_toc(pdf_path)
    print("=== PDF TOC (from bookmarks) ===")
    for level, title, page in toc:
       indent = "  " * level
       print(f"{indent}{title} → page {page}")


if __name__ == "__main__":
    main()
