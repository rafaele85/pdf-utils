import sys
import json
import re
import fitz
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8000/v1", api_key="not-needed")

SECTION_KEYWORDS = {
    "study_design": [
        r"study\s+design", r"study\s+overview", r"trial\s+design",
        r"study\s+schema", r"study\s+plan",
    ],
    "eligibility": [
        r"inclusion\s+criteria", r"exclusion\s+criteria",
        r"eligibility", r"study\s+population",
    ],
    "endpoints": [
        r"primary\s+endpoint", r"secondary\s+endpoint",
        r"primary\s+outcome", r"secondary\s+outcome",
        r"efficacy\s+endpoint", r"study\s+objectives",
    ],
    "treatment_arms": [
        r"treatment\s+arm", r"study\s+drug", r"dosing",
        r"dose\s+regimen", r"investigational\s+product",
        r"study\s+treatment", r"intervention",
    ],
    "visit_schedule": [
        r"visit\s+schedule", r"study\s+schedule",
        r"schedule\s+of\s+assessment", r"study\s+procedures",
        r"schedule\s+of\s+events",
    ],
}

def extract_pages(pdf_path: str) -> list[str]:
    doc = fitz.open(pdf_path)
    pages = [page.get_text() for page in doc]
    doc.close()
    return pages

def keyword_search(pages: list[str]) -> dict[str, list[int]]:
    results: dict[str, list[int]] = {k: [] for k in SECTION_KEYWORDS}
    for i, text in enumerate(pages):
        lower = text.lower()
        for section, patterns in SECTION_KEYWORDS.items():
            for pattern in patterns:
                if re.search(pattern, lower):
                    results[section].append(i + 1)
                    break
    return results

def llm_search(pages: list[str]) -> dict[str, list[int]]:
    toc_text = "\n\n--- PAGE BREAK ---\n\n".join(
        f"[Page {i+1}]\n{pages[i]}" for i in range(min(10, len(pages)))
    )

    prompt = f"""Below are the first pages of a clinical trial protocol PDF. 
Identify which page numbers contain these sections:
- Study Design / Study Overview
- Eligibility Criteria (Inclusion/Exclusion)
- Endpoints (Primary/Secondary Outcomes)
- Treatment Arms / Dosing
- Visit Schedule

Return ONLY a JSON object like:
{{
  "study_design": [page_numbers],
  "eligibility": [page_numbers],
  "endpoints": [page_numbers],
  "treatment_arms": [page_numbers],
  "visit_schedule": [page_numbers]
}}

If you can identify the section but not exact pages, give your best estimate.
If a section is not found, use an empty array.

First pages of the protocol:

{toc_text}"""

    response = client.chat.completions.create(
        model="Qwen/Qwen2.5-7B-Instruct",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1,
        max_tokens=512,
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

    # Method 1: keyword search
    kw_results = keyword_search(pages)
    print("=== KEYWORD SEARCH ===")
    for section, page_nums in kw_results.items():
        print(f"  {section}: pages {page_nums}")

    kw_pages = set()
    for page_nums in kw_results.values():
        kw_pages.update(page_nums)
    kw_chars = sum(len(pages[p-1]) for p in kw_pages if p-1 < len(pages))
    print(f"  Total: {len(kw_pages)} pages, {kw_chars} chars (~{kw_chars//4} tokens)\n")

    # Method 2: LLM TOC analysis
    llm_results = llm_search(pages)
    print("=== LLM TOC ANALYSIS ===")
    for section, page_nums in llm_results.items():
        print(f"  {section}: pages {page_nums}")

    llm_pages = set()
    for page_nums in llm_results.values():
        llm_pages.update(page_nums)
    llm_chars = sum(len(pages[p-1]) for p in llm_pages if p-1 < len(pages))
    print(f"  Total: {len(llm_pages)} pages, {llm_chars} chars (~{llm_chars//4} tokens)\n")

    # Combined
    all_pages = sorted(kw_pages | llm_pages)
    total_chars = sum(len(pages[p-1]) for p in all_pages if p-1 < len(pages))
    print(f"=== COMBINED ===")
    print(f"  Pages: {all_pages}")
    print(f"  Total: {len(all_pages)} pages, {total_chars} chars (~{total_chars//4} tokens)")

if __name__ == "__main__":
    main()
