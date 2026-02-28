import sys
import json
import fitz
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8000/v1", api_key="not-needed")

RELEVANT_KEYWORDS = [
    "synopsis", "objective", "study design", "selection", "enrollment",
    "inclusion", "exclusion", "eligibility", "intervention", "treatment",
    "drug", "dosing", "outcome", "endpoint", "statistical", "sample size",
]


def extract_pages(pdf_path: str) -> list[str]:
    doc = fitz.open(pdf_path)
    pages = [page.get_text() for page in doc]
    doc.close()
    return pages


def llm_extract_toc(pages: list[str]) -> dict[str, int]:
    first_pages = "\n\n".join(
        f"[Page {i+1}]\n{pages[i]}" for i in range(min(20, len(pages)))
    )

    prompt = f"""Below are the first 20 pages of a clinical trial protocol PDF.
Find the Table of Contents and extract section titles with their page numbers.

Return ONLY a JSON object mapping section titles to their starting page numbers, like:
{{
  "SYNOPSIS": 1,
  "1. STUDY OBJECTIVES": 5,
  "1.1 Primary Objective": 5,
  "3. STUDY DESIGN": 8
}}

Include all sections and subsections listed in the TOC.

Document text:

{first_pages}"""

    response = client.chat.completions.create(
        model="Qwen/Qwen2.5-7B-Instruct",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1,
        max_tokens=2048,
        response_format={"type": "json_object"},
    )

    return json.loads(response.choices[0].message.content)


def filter_relevant_sections(toc: dict[str, int]) -> dict[str, int]:
    relevant = {}
    for title, page in toc.items():
        lower = title.lower()
        for kw in RELEVANT_KEYWORDS:
            if kw in lower:
                relevant[title] = page
                break
    return relevant



def find_toc_text(pages: list[str]) -> str:
    for i, text in enumerate(pages):
        if "TABLE OF CONTENTS" in text.upper():
            # Grab this page and next 2 (TOC might span multiple pages)
            toc_text = ""
            for j in range(i, min(i + 3, len(pages))):
                toc_text += f"\n[Page {j+1}]\n{pages[j]}"
            return toc_text
    # Fallback: send first 5 pages
    return "\n\n".join(f"[Page {i+1}]\n{pages[i]}" for i in range(min(5, len(pages))))


def llm_extract_toc(pages: list[str]) -> dict[str, int]:
    toc_text = find_toc_text(pages)

    prompt = f"""Below is the Table of Contents from a clinical trial protocol PDF.
Extract ALL section titles with their page numbers.

Return ONLY a JSON object mapping section titles to their starting page numbers, like:
{{
  "SYNOPSIS": 1,
  "1. STUDY OBJECTIVES": 5,
  "1.1 Primary Objective": 5,
  "3. STUDY DESIGN": 8
}}

Include ALL sections and subsections. Do not stop early.

Document text:

{toc_text}"""

    response = client.chat.completions.create(
        model="Qwen/Qwen2.5-7B-Instruct",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1,
        max_tokens=2048,
        response_format={"type": "json_object"},
    )

    return json.loads(response.choices[0].message.content)


def main():
    if len(sys.argv) < 2:
        print("Usage: python test_toc.py <path_to_pdf>")
        sys.exit(1)

    pdf_path = sys.argv[1]
    pages = extract_pages(pdf_path)
    print(f"PDF has {len(pages)} pages\n")

    # Step 1: LLM extracts TOC
    toc = llm_extract_toc(pages)
    print("=== EXTRACTED TOC ===")
    for title, page in toc.items():
        print(f"  {title} → page {page}")

    # Step 2: Filter to relevant sections
    relevant = filter_relevant_sections(toc)
    print(f"\n=== RELEVANT SECTIONS ===")
    for title, page in relevant.items():
        print(f"  {title} → page {page}")

    # Step 3: Calculate page ranges
    sorted_all = sorted(set(toc.values()))
    relevant_pages = set()
    for page in relevant.values():
        idx = sorted_all.index(page)
        end = sorted_all[idx + 1] if idx + 1 < len(sorted_all) else page + 2
        for p in range(page, end):
            relevant_pages.add(p)

    relevant_pages = sorted(relevant_pages)
    total_chars = sum(len(pages[p-1]) for p in relevant_pages if p-1 < len(pages))
    print(f"\n=== PAGES TO EXTRACT ===")
    print(f"  Pages: {relevant_pages}")
    print(f"  Total: {len(relevant_pages)} pages, {total_chars} chars (~{total_chars//4} tokens)")




if __name__ == "__main__":
    main()
