# getajob — Quickstart Guide

Go from zero to **BrowserOS Neo autopilot applying** in under 5 minutes. No coding skills required.

---

## 1. Install & Onboard

Requires **Node.js 18+** (22.5+ recommended).

```bash
npm install
npm run onboard
```

Or open this folder in your AI coding tool (Antigravity, Claude Code, Cursor, Codex, or OpenCode) and type:

```text
/onboard
```

The wizard sets up your personal (gitignored) files without touching system files or overwriting existing data:
- `cv.md` — your master resume (single source of truth; zero fabricated claims)
- `config/profile.yml` — contact info, target roles, salary, location, work authorization
- `config/scan-config.yml` — BrowserOS Neo primary settings, time posted, job titles, locations, portals, daily Naukri refresh
- `portals.yml` — secondary Direct ATS company boards (Greenhouse, Ashby, Lever, Workday)
- `modes/_profile.md` & `modes/_brief.md` — evaluation narrative and quick triage brief

Check your setup status anytime (read-only):

```bash
node onboard.mjs --check
```

---

## 2. Connect BrowserOS Neo (Primary Engine)

**getajob** treats **BrowserOS Neo** as your primary engine for discovering and applying to jobs in your real logged-in browser:
1. Open **BrowserOS Neo** and sign in manually to the portals you use (LinkedIn, Naukri, Wellfound, Instahyre, Cutshort, Unstop).
2. Never put passwords or session cookies in this repo.
3. Keep BrowserOS Neo running when you invoke `/scan`, `/apply-flow`, or `/naukri refresh`.

> **Secondary channel:** Direct ATS boards (Greenhouse, Ashby, Lever, Workday) stay enabled as a lightweight backup via `portals.yml` and `npm run scan` (`node scan.mjs`).

---

## 3. Configure Your Scan (`/scan config`)

Customize freshness, titles, locations, and portal priority in seconds:

```text
/scan config
/scan config time_posted 24h
/scan config job_titles "Operations Analyst, Business Analyst, Data Analyst"
/scan config locations "Bengaluru, Chennai, Remote"
/scan config portals "linkedin,naukri,wellfound,ats"
/scan config experience 0-1
/scan config min_salary 500000
```

Or launch the interactive terminal menu:

```bash
node scan-config.mjs wizard
```

Generate ready-to-open search URLs + secondary ATS CLI command:

```bash
npm run scan:urls
```

Sync your configured job titles into `portals.yml` (creates a backup automatically):

```bash
node scan-config.mjs sync-portals --dry-run
node scan-config.mjs sync-portals
```

---

## 4. Autopilot Apply Flow (`/apply-flow`)

For each qualified role, run `/apply-flow <URL>` (or process your `data/pipeline.md` queue):

1. **Analyze the Job** — Reads full JD and checks blacklist, dedup, location, experience, salary, and fit score.
2. **Tailor a 1-Page Resume** — Creates a role-specific, strictly 1-page, zero-fabrication resume inside `output/YYYY-MM-DD/`.
3. **Compare Resume vs JD** — Verifies genuine JD keywords and responsibilities match cleanly.
4. **Check & Fix ATS Score** — Audits parseability, headings, spacing, and page count.
5. **Pre-Fill in BrowserOS Neo (Primary) — Stop Before Submit:**
   - **LinkedIn Easy Apply:** Explicitly clicks **"Upload Resume"** to attach the newly tailored PDF.
   - **Naukri:** Uploads the tailored PDF to your profile first (since Naukri attaches the profile resume), verifies upload, then opens the posting.
   - **External / Secondary ATS redirects:** Opens the destination form, uploads the tailored PDF, fills fields from `config/profile.yml`.
   - **Triple-checks** phone country code, phone number, city/state/PIN code, and attached PDF.
   - **Hard stops right before Submit** so you always review and click Submit yourself.

---

## 5. Daily Naukri Profile Refresh (`/naukri refresh`)

Keep your Naukri profile showing **"Active Today"** so recruiters rank you higher:

```text
/naukri refresh
```

What it does:
1. Opens `https://www.naukri.com/mnjuser/profile` in BrowserOS Neo.
2. Goes to **Key Skills**, temporarily removes one skill, immediately re-adds the exact same skill, and clicks **Save**.
3. Verifies **"Active Today"** and records the date in `data/naukri-refresh-log.tsv`.

Change time or get a daily cron / `/schedule` prompt:

```text
/scan config naukri_refresh.time 09:00
/scan config naukri_refresh.timezone Asia/Kolkata
```

```bash
node naukri-refresh.mjs schedule
```

---

## 6. Full Command Cheat Sheet

| Command | Action |
|---|---|
| `/commands` | Print this cheat sheet in chat |
| `/onboard` | First-time interactive setup wizard |
| `/apply-flow <URL>` | 5-stage BrowserOS Neo autopilot apply (stops before Submit) |
| `/scan` | Sweep portals (BrowserOS Neo primary, ATS secondary) |
| `/scan config` | View or change scan settings |
| `/scan linkedin` · `/scan naukri` · `/scan wellfound` | Scan a specific browser portal |
| `/scan ats` | Run secondary Direct ATS scan (`node scan.mjs`) |
| `/scan auto` | Set up recurring auto-scans |
| `/naukri refresh` · `/naukri scan` · `/naukri status` | Daily Naukri refresh & dedicated sweep |
| `/tailor <JD or URL>` | Generate a strictly 1-page tailored resume |
| `/career-ops tracker` | Pipeline stats & application counts (`npm run status`) |
| `/career-ops interview-prep` | Company-specific interview intelligence |

---

## 7. Privacy & Sharing Checklist

Personal data is gitignored automatically:
- `cv.md`, `article-digest.md`, `config/profile.yml`, `config/scan-config.yml`, `portals.yml`
- `modes/_profile.md`, `modes/_custom.md`, `modes/_brief.md`, `voice-dna.md`
- `data/*`, `reports/*.md`, `output/*`, `jds/*`, `interview-prep/*`, `.env`

> Never commit passwords, API keys, resume PDFs, or headshots.
