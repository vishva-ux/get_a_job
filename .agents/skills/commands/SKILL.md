---
name: commands
description: >-
  Show the friendly cheat sheet of all getajob slash commands and terminal scripts.
arguments: args
user_invocable: true
---

# /commands — getajob Cheat Sheet

Display this concise, user-friendly command menu to the user:

### Setup
- `/onboard` (or `npm run onboard`) — Guided first-time setup wizard
- `node onboard.mjs --check` — Check what's configured and what's missing

### Autopilot Applying (Primary — BrowserOS Neo)
- `/apply-flow <URL>` — 5-stage BrowserOS Neo autopilot apply (analyze → tailor 1-page CV → compare → ATS check → pre-fill, **stops before Submit**)
- `/tailor <JD or URL>` — Build a strictly 1-page, truthful, ATS-clean resume

### Scanning & Config (BrowserOS Neo Primary, ATS Secondary)
- `/scan` — Sweep enabled portals (BrowserOS Neo first, Direct ATS secondary)
- `/scan config` — View/edit time posted, job titles, locations, portals, salary, exclusions
- `/scan config time_posted 24h` — Change freshness (`6h`, `12h`, `24h`, `3d`, `7d`, `14d`, `30d`)
- `/scan config job_titles "Data Analyst, Business Analyst"` — Set target titles
- `/scan config portals "linkedin,naukri,wellfound,ats"` — Choose & order portals
- `/scan config locations "Bengaluru, Chennai, Remote"` — Set target locations
- `/scan urls` — Print ready-to-open search URLs + secondary ATS command
- `/scan linkedin` · `/scan naukri` · `/scan wellfound` — Primary BrowserOS Neo portal sweeps
- `/scan ats` — Secondary zero-token Direct ATS scan (`node scan.mjs`)
- `/scan auto` — Set up recurring automatic scans

### Naukri Daily Helper (via BrowserOS Neo)
- `/naukri refresh` — Keep profile showing **"Active Today"** (toggles & re-saves a Key Skill)
- `/naukri scan` — Dedicated Naukri search using your config
- `/naukri status` — Check if today's refresh is done
- `/naukri schedule` — Set up daily refresh schedule (default `09:00`)

### Tracking & Full Suite
- `/career-ops tracker` (or `npm run status`) — Pipeline stats & application counts
- `/career-ops pipeline` — Process pending jobs in `data/pipeline.md`
- `/career-ops interview-prep` — Company-specific interview prep
- `/career-ops followup` — Follow-up cadence tracker

See `QUICKSTART.md` for full walkthrough and BrowserOS Neo setup.
