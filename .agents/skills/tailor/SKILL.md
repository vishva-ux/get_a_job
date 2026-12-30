---
name: tailor
description: >-
  Generate a strictly 1-page, ATS-friendly, zero-fabrication tailored resume
  for a specific job description using cv.md as the single source of truth.
arguments: jd_or_url
user_invocable: true
argument-hint: "<job URL or pasted JD>"
---

# /tailor — Truthful 1-Page Resume Tailoring

Create a clean, role-specific, strictly 1-page resume from `cv.md` + `config/profile.yml`.

## Non-Negotiable Truthfulness Rules
1. **Single source of truth:** Every fact, metric, date, employer, and tool MUST come from `cv.md` or `config/profile.yml` (or explicit user statements in the current chat).
2. **Claim Control (3 tiers):**
   - **Verified:** Clearly in `cv.md` → state and emphasize confidently.
   - **Adjacent:** Related coursework/project experience → frame cautiously; never claim production/enterprise ownership.
   - **Unsupported:** Not in `cv.md` → **omit completely**, even if the JD demands it.
3. **Never fabricate:** No invented tools, percentages, revenue, users, corporate titles, or years of experience. Never turn student/side projects into formal jobs.

## Execution Steps

1. **Parse the JD:** Extract role type, core responsibilities, required/preferred skills, tools, domain language, experience level, and ATS keywords.
2. **Choose layout emphasis by role type:**
   - **Technical / Analytical roles:** Highlight data workflows, tools, SQL/Python/BI, and top 1–2 relevant technical projects.
   - **Business / Operations / Generalist roles:** Prioritize operational execution, leadership, process improvements, budgets, stakeholder coordination, and concrete outcomes (de-emphasize unrelated coding/AI side projects).
3. **Write bullets cleanly:** `Action + What + Method/Tool + Outcome` (never put literal "Situation:", "Action:", or "Result:" prefixes).
4. **Keep it strictly 1 page & ATS-clean:**
   - Single-column layout, standard headings, dark text, restrained accent color.
   - No colored skill chips/boxes, no rating bars, no icons, no tables for critical text.
   - Deduplicate skills into one unified grouped section.
   - Fit onto 1 page by tightening margins/line-height (`1.25–1.32`) and spacing — **never drop key proof points** just to shrink height.
5. **Save date-organized output:** Put HTML/PDF files inside `output/YYYY-MM-DD/` (keep `output/` root clean). Use `node build-cv-html.mjs` + `node generate-pdf.mjs` when available.
6. **Audit before delivering:**
   - **ATS Check:** Required skills covered, terminology matched, clean parseability.
   - **Fact Check:** Confirm every claim traces back to `cv.md` (`npm run cv:verify-facts` if applicable).
   - **Report clearly:** Show what was emphasized, what JD requirements were genuinely covered, and any honest gaps (never hide them!).
