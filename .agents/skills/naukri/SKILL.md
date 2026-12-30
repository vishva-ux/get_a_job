---
name: naukri
description: >-
  Daily Naukri profile activity refresh ("Active Today"), dedicated Naukri job
  sweeps, and refresh scheduling. Never stores passwords.
arguments: args
user_invocable: true
argument-hint: "[refresh | scan | status | schedule | config]"
---

# /naukri — Naukri Refresh & Dedicated Search

## Subcommands

| Command | Action |
|---|---|
| `/naukri refresh` | Refresh profile activity timestamp so it shows **"Active Today"** |
| `/naukri scan` | Run a dedicated Naukri job sweep using `config/scan-config.yml` |
| `/naukri status` | Check if today's refresh was logged and view schedule |
| `/naukri schedule` | Show / set up daily automatic reminder or `/schedule` job |
| `/naukri config` | Change daily refresh time, timezone, or skill to toggle |

## `/naukri refresh` Workflow

1. Check status and config:
   ```bash
   node naukri-refresh.mjs checklist
   ```
2. Using the user's **already logged-in browser** (never ask for or store passwords; never bypass login/CAPTCHA gates):
   - Open `naukri_refresh.profile_url` (default: `https://www.naukri.com/mnjuser/profile`).
   - If the user is signed out or faces a verification prompt, pause and ask them to sign in manually in the browser, then resume.
   - Scroll to the **Key Skills** section and click **Edit**.
   - Temporarily remove one existing skill (or the configured `naukri_refresh.skill_to_toggle`), then immediately re-add the **exact same skill** (keep the skill set unchanged!).
   - Click **Save** and confirm the profile status updates to **"Active Today"**.
3. Log completion:
   ```bash
   node naukri-refresh.mjs mark-done "Active Today verified"
   ```
4. Report the updated status clearly to the user.

## `/naukri scan` Workflow

1. Print search URLs derived from `config/scan-config.yml` (`job_titles`, `locations`, `experience`, `time_posted`):
   ```bash
   node naukri-refresh.mjs urls
   ```
2. Open the URLs in the browser, read matching listings, apply the 5-pass filter (blacklist, dedup, JD fit, location, experience/comp), and append survivors to `data/pipeline.md` under `## Pending`.
3. Output the standard table: `| # | Role Title | Company | Location | Apply Link | Time Posted | Score & Focus |`.
4. **Tailoring note:** Never blindly 1-click apply on Naukri with a generic resume — if applying, follow `/apply-flow` to upload a role-specific 1-page resume first.

## `/naukri config` & `/naukri schedule`
- Update settings using:
  - `node scan-config.mjs set naukri_refresh.time 09:00`
  - `node scan-config.mjs set naukri_refresh.timezone Asia/Kolkata`
  - `node scan-config.mjs set naukri_refresh.skill_to_toggle "<skill>"`
- Show schedule snippets via:
  ```bash
  node naukri-refresh.mjs schedule
  ```
