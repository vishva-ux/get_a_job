---
name: onboard
description: >-
  Friendly step-by-step setup wizard for new users. Creates cv.md,
  config/profile.yml, config/scan-config.yml, modes/_profile.md, and portals.yml
  without overwriting existing personal files.
arguments: args
user_invocable: true
argument-hint: "[--check]"
---

# /onboard — First-Time User Setup

Guide ANY new user through setting up career-ops cleanly in ~2–3 minutes.

## Rules
- **Ask ONE short question group at a time** (don't overwhelm the user with a wall of questions).
- **Never overwrite** existing personal files (`cv.md`, `config/profile.yml`, `config/scan-config.yml`, `portals.yml`, `modes/_profile.md`) without asking and saving a `.bak` backup.
- **Never fabricate** experience, metrics, phone numbers, or addresses.
- Store personal settings ONLY in user-layer files (gitignored).

## Execution Steps

1. **Check current status first** (read-only):
   ```bash
   node onboard.mjs --check
   ```
   Show the user what's already ready and what's missing.

2. **Offer two setup paths**:
   - **Terminal wizard (fastest):** User runs `npm run onboard` directly.
   - **Guided chat onboarding (right here):** Walk through 4 short steps:
     1. **About You:** Full name, email, phone (with country code), home city/country, LinkedIn/portfolio URL, languages, notice period.
     2. **Target Roles & Rules:** Target job titles, experience range (e.g. `0-1` or `2-4` yrs), preferred & excluded locations, work modes (`onsite`, `hybrid`, `remote`), minimum salary + currency, companies/roles to skip.
     3. **Scan Preferences:** Time posted (`6h`, `12h`, `24h`, `3d`, `7d`), job portals (`linkedin`, `naukri`, `wellfound`, `instahyre`, `unstop`, `cutshort`, `ats`), optional daily Naukri refresh time.
     4. **Resume (`cv.md`):** Ask the user to paste their resume text or point to a file — format it cleanly into `cv.md` without inventing any facts or metrics.

3. **Write & verify files**:
   - Write `config/profile.yml`, `config/scan-config.yml` (via `node scan-config.mjs init` + `set`), `modes/_profile.md`, `modes/_brief.md`, and `cv.md` (with user confirmation if any file already exists).
   - If `portals.yml` is missing, copy `templates/portals.example.yml` → `portals.yml` and run `node scan-config.mjs sync-portals --dry-run` before asking to sync.
   - Finish by running:
     ```bash
     node onboard.mjs --check
     ```

4. **Show the user their next commands**:
   - `/scan config` — change time posted, job titles, locations, or portals anytime
   - `/scan` — find fresh matching jobs
   - `/naukri refresh` — keep Naukri profile "Active Today"
   - `/tailor` — build a tailored 1-page resume
   - `/commands` — see all available commands
