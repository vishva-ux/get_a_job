<p align="center">
  <img src="docs/cover.jpg" alt="getajob — Autopilot Job Applying powered by BrowserOS Neo" width="100%" />
</p>

<h1 align="center">getajob</h1>

<p align="center">
  <strong>Autopilot job applying powered by BrowserOS Neo.</strong><br />
  Discover fresh roles, tailor a truthful 1-page resume per JD, audit ATS fit, and pre-fill applications directly in your real logged-in browser — with Direct ATS portals as a secondary backup channel.
</p>

<p align="center">
  <a href="QUICKSTART.md"><strong>Quickstart Guide »</strong></a> ·
  <a href="#commands">Slash Commands</a> ·
  <a href="#how-it-works">How It Works</a> ·
  <a href="#safety--privacy">Safety &amp; Privacy</a>
</p>

---

## Why getajob?

Most job-search tools stop at scraping links or dumping generic resumes. **getajob** puts **real-browser autopilot applying first**:

- **Primary engine — BrowserOS Neo:** Works inside your real, already-logged-in browser across **LinkedIn** (Easy Apply + external redirects), **Naukri** (daily `"Active Today"` refresh + tailored resume upload), **Wellfound**, **Instahyre**, **Cutshort**, and **Unstop**.
- **Secondary engine — Direct ATS Portals:** Keeps zero-token API scanning for **Greenhouse, Ashby, Lever, and Workday** (`portals.yml` + `scan.mjs`) running quietly as a supplementary channel.
- **Strictly 1-page, zero-fabrication tailoring:** Every application gets a role-specific resume grounded 100% in your `cv.md`. No invented metrics, tools, or titles.
- **Safe autopilot by design:** Pre-fills forms carefully, triple-checks phone country code, address, and attached PDF — then **stops before Submit** so you always have the final click.

---

## Channel Architecture

| Priority | Engine | Platforms | Role |
|---|---|---|---|
| **Primary** | **BrowserOS Neo** (live authenticated browser) | LinkedIn (Easy Apply & External), Naukri, Wellfound, Instahyre, Cutshort, Unstop | Main discovery, daily Naukri activity refresh, tailored resume upload & form pre-fill |
| **Secondary** | **Direct ATS Scanner** (zero-token CLI) | Greenhouse, Ashby, Lever, Workday (`portals.yml`) | Supplementary discovery & fallback apply queue |

---

## Quickstart (2 Minutes)

Requires **Node.js 18+** (22.5+ recommended) and **BrowserOS Neo** (for primary live-browser apply & refresh).

```bash
git clone https://github.com/ashrarulhaq/getajob.git
cd getajob
npm install
npm run onboard
```

Or open the folder in your AI coding tool (**Antigravity, Claude Code, Cursor, Codex, or OpenCode**) and type:

```text
/onboard
```

The wizard creates your personal (gitignored) files without touching system files or overwriting existing data:
- `cv.md` — your master resume (single source of truth)
- `config/profile.yml` — contact info, target roles, salary, location, work authorization
- `config/scan-config.yml` — BrowserOS Neo priority, time posted, job titles, locations, portals, daily Naukri refresh
- `portals.yml` — secondary Direct ATS company boards
- `modes/_profile.md` & `modes/_brief.md` — evaluation narrative & quick triage brief

Read the full walkthrough in **[QUICKSTART.md](QUICKSTART.md)**.

---

## How It Works

Every application runs through a deliberate **5-stage autopilot flow** (`/apply-flow`):

1. **Discover & Filter** — BrowserOS Neo sweeps your configured portals (`time_posted`, `job_titles`, `locations`, `experience`, `min_salary`, blacklist, dedup). Direct ATS boards supplement in the background.
2. **Analyze the Full JD** — Semantic fit check against your `cv.md` (never rejects on title alone; skips roles below your `min_score`).
3. **Tailor a 1-Page Resume** — Generates an ATS-clean, strictly 1-page resume into `output/YYYY-MM-DD/` matching the JD's genuine keywords and emphasis (technical vs non-technical).
4. **Compare & Audit ATS Score** — Cross-checks resume vs JD for coverage, formatting, parseability, and truthfulness (`cv:verify-facts` + `cv:verify-ats`).
5. **Pre-Fill via BrowserOS Neo (Stop Before Submit)** — Uploads the freshly tailored PDF, dispatches React/controlled inputs reliably, **triple-checks country code, phone, address, and attached file**, and pauses at the final Submit button for your review.

---

## Commands

| Command | What it does | Terminal equivalent |
|---|---|---|
| `/onboard` | First-time interactive setup wizard | `npm run onboard` |
| `/apply-flow <URL>` | 5-stage BrowserOS Neo autopilot apply (stops before Submit) | — |
| `/scan` | Sweep portals in priority order (BrowserOS Neo first, ATS secondary) | `npm run scan` (ATS only) |
| `/scan config` | View/edit time posted, job titles, locations, portals & apply engine | `npm run scan:config` |
| `/scan config time_posted 24h` | Filter freshness (`6h`, `12h`, `24h`, `3d`, `7d`, `14d`, `30d`) | `node scan-config.mjs set time_posted 24h` |
| `/scan config job_titles "Data Analyst, Business Analyst"` | Update target job titles | `node scan-config.mjs set job_titles "..."` |
| `/scan config portals "linkedin,naukri,wellfound,ats"` | Choose & order portals | `node scan-config.mjs set portals "..."` |
| `/scan config locations "Bengaluru, Chennai, Remote"` | Set target cities / Remote | `node scan-config.mjs set locations "..."` |
| `/scan urls` | Generate ready-to-open search URLs + secondary ATS command | `npm run scan:urls` |
| `/scan auto` | Set up recurring auto-scans | — |
| `/naukri refresh` | Keep Naukri profile **"Active Today"** via BrowserOS Neo | `npm run naukri:refresh` |
| `/naukri scan` | Dedicated Naukri job sweep from your config | `npm run naukri:scan` |
| `/naukri status` | Check if today's refresh was logged | `npm run naukri:status` |
| `/naukri schedule` | Print daily cron / `/schedule` setup (default `09:00`) | `node naukri-refresh.mjs schedule` |
| `/tailor <JD or URL>` | Build a truthful, strictly 1-page tailored resume | — |
| `/commands` | Friendly cheat sheet of all commands | Open [QUICKSTART.md](QUICKSTART.md) |
| `/career-ops tracker` | Pipeline stats & application counts | `npm run status` |

---

## Safety & Privacy

- **Zero credential storage:** Never asks for or saves passwords. BrowserOS Neo uses your own already-logged-in browser session.
- **No anti-bot bypass:** If a site prompts for login, 2FA, or a CAPTCHA, getajob pauses so you can handle it directly.
- **Always human-in-the-loop:** Pre-fills forms completely, triple-checks contact/location fields and attached PDF, and **stops before clicking Submit**.
- **Zero fabrication:** Tailored resumes only draw from your `cv.md` and `config/profile.yml`.
- **Personal data stays local:** `cv.md`, `config/profile.yml`, `config/scan-config.yml`, `portals.yml`, `modes/_profile.md`, `modes/_custom.md`, `data/*`, `reports/*`, `output/*`, `jds/*`, and `.env` are all gitignored.

---

## Credits & License

Built on top of the open-source [career-ops](https://github.com/career-ops-hq/career-ops) engine (MIT License).
**getajob** adds BrowserOS Neo-first autopilot applying, universal onboarding (`/onboard`), configurable `/scan config`, daily `/naukri refresh`, truthful 1-page `/tailor`, and the 5-stage `/apply-flow` command experience.

Released under the [MIT License](LICENSE).
