#!/usr/bin/env node
/**
 * naukri-refresh.mjs — Daily Naukri profile activity refresh & search helper.
 *
 * Keeps your profile showing "Active Today" in Naukri recruiter searches
 * by guiding you (or your logged-in browser agent) to toggle and re-save
 * a Key Skill on your profile. Never asks for or stores passwords.
 *
 * Usage:
 *   node naukri-refresh.mjs              # show checklist + last refresh status
 *   node naukri-refresh.mjs status       # show last refresh log entry
 *   node naukri-refresh.mjs urls         # print Naukri search URLs from scan-config.yml
 *   node naukri-refresh.mjs schedule     # print daily schedule setup (cron + /schedule)
 *   node naukri-refresh.mjs mark-done    # record today's refresh in data/naukri-refresh-log.tsv
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { getCareerOpsRoot } from './path-resolver.mjs';
import { buildSearchUrls, loadScanConfig } from './scan-config.mjs';

const ROOT = getCareerOpsRoot();
const LOG_PATH = join(ROOT, 'data', 'naukri-refresh-log.tsv');

const isTTY = process.stdout.isTTY;
const c = {
  b: (s) => (isTTY ? `\x1b[1m${s}\x1b[0m` : s),
  g: (s) => (isTTY ? `\x1b[32m${s}\x1b[0m` : s),
  y: (s) => (isTTY ? `\x1b[33m${s}\x1b[0m` : s),
  cy: (s) => (isTTY ? `\x1b[36m${s}\x1b[0m` : s),
  d: (s) => (isTTY ? `\x1b[2m${s}\x1b[0m` : s),
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function readLastRefresh() {
  if (!existsSync(LOG_PATH)) return null;
  const lines = readFileSync(LOG_PATH, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('date\t'));
  if (!lines.length) return null;
  const [date, timestamp, note] = lines[lines.length - 1].split('\t');
  return { date, timestamp, note: note || 'ok', total: lines.length };
}

function markDone(note = 'Active Today verified') {
  const dir = dirname(LOG_PATH);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  if (!existsSync(LOG_PATH)) {
    appendFileSync(LOG_PATH, 'date\ttimestamp\tnote\n', 'utf8');
  }
  const now = new Date().toISOString();
  appendFileSync(LOG_PATH, `${todayISO()}\t${now}\t${note}\n`, 'utf8');
  console.log(c.g(`✓ Recorded Naukri refresh for ${todayISO()} (${note})`));
  console.log(c.d(`  Log: ${LOG_PATH}`));
}

function showStatus() {
  const { config } = loadScanConfig();
  const last = readLastRefresh();
  const nr = config.naukri_refresh || {};
  const doneToday = last && last.date === todayISO();

  console.log('');
  console.log(c.b('Naukri Daily Refresh Status'));
  console.log(c.d('──────────────────────────────────────────────────'));
  console.log(`  ${c.cy('Schedule:')}       ${nr.enabled ? `daily @ ${nr.time || '09:00'} (${nr.timezone || 'Asia/Kolkata'})` : 'disabled'}`);
  console.log(`  ${c.cy('Profile URL:')}    ${nr.profile_url || 'https://www.naukri.com/mnjuser/profile'}`);
  console.log(`  ${c.cy('Today:')}          ${doneToday ? c.g('✓ Refreshed today') : c.y('Pending — run /naukri refresh')}`);
  console.log(`  ${c.cy('Last refresh:')}   ${last ? `${last.date} (${last.note}) · ${last.total} total logged` : 'never logged'}`);
  console.log('');
}

function showChecklist() {
  const { config } = loadScanConfig();
  const nr = config.naukri_refresh || {};
  const profileUrl = nr.profile_url || 'https://www.naukri.com/mnjuser/profile';
  const skillHint = nr.skill_to_toggle
    ? `Toggle the skill "${nr.skill_to_toggle}"`
    : 'Remove any one existing Key Skill, then immediately re-add the exact same skill';

  showStatus();
  console.log(c.b('Refresh Steps (takes ~15 seconds in your logged-in browser)'));
  console.log(`  1. Open ${profileUrl}`);
  console.log('  2. Log in manually if prompted (never save passwords in this repo).');
  console.log('  3. Scroll to the Key Skills section and click Edit.');
  console.log(`  4. ${skillHint}.`);
  console.log('  5. Click Save and confirm your profile says "Active Today".');
  console.log('  6. Log it: npm run naukri:refresh -- mark-done');
  console.log('');
}

function showUrls() {
  const { config } = loadScanConfig();
  const urls = buildSearchUrls(config);
  const naukriUrls = urls.naukri;
  if (!naukriUrls.length) {
    console.log(c.y('Naukri is disabled in config/scan-config.yml. Enable it with:'));
    console.log('  node scan-config.mjs set portals "linkedin,naukri,wellfound,ats"');
    return;
  }
  console.log('');
  console.log(c.b(`Naukri Search URLs (time_posted: ${urls.time_posted}, exp: ${config.portals?.naukri?.experience_param ?? 0})`));
  console.log(c.d('──────────────────────────────────────────────────'));
  for (const item of naukriUrls) {
    console.log(`  • ${item.title} — ${item.location}`);
    console.log(`    ${c.d(item.url)}`);
  }
  console.log('');
}

function showSchedule() {
  const { config } = loadScanConfig();
  const nr = config.naukri_refresh || {};
  const [hh, mm] = (nr.time || '09:00').split(':');
  const cronExpr = `${Number(mm) || 0} ${Number(hh) || 9} * * *`;
  const tz = nr.timezone || 'Asia/Kolkata';

  console.log('');
  console.log(c.b('Daily Naukri Refresh Schedule'));
  console.log(c.d('──────────────────────────────────────────────────'));
  console.log(`${c.cy('AI Agent / Antigravity /schedule prompt:')}`);
  console.log(`  Cron: ${cronExpr} (${tz})`);
  console.log('  Prompt: Run /naukri refresh to keep my Naukri profile Active Today and verify status.');
  console.log('');
  console.log(`${c.cy('macOS / Linux crontab reminder (prints checklist notification):')}`);
  console.log(`  ${cronExpr} cd "${ROOT}" && node naukri-refresh.mjs status >> data/naukri-reminder.log 2>&1`);
  console.log('');
  console.log(c.d('Change time anytime with: node scan-config.mjs set naukri_refresh.time 09:00'));
  console.log('');
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const cmd = (args[0] || 'checklist').toLowerCase();
  if (cmd === 'status') showStatus();
  else if (cmd === 'urls' || cmd === 'scan') showUrls();
  else if (cmd === 'schedule') showSchedule();
  else if (cmd === 'mark-done' || cmd === 'done') markDone(args.slice(1).join(' ') || undefined);
  else if (cmd === 'checklist' || cmd === 'refresh') showChecklist();
  else if (cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log([
      'Usage: node naukri-refresh.mjs <command>',
      '  checklist    Show refresh steps + status (default)',
      '  status       Show today/last refresh status',
      '  urls         Print Naukri search URLs from config/scan-config.yml',
      '  schedule     Show cron / AI /schedule setup for daily refresh',
      '  mark-done    Log today\'s refresh in data/naukri-refresh-log.tsv',
    ].join('\n'));
  } else {
    console.error(`Unknown command "${cmd}". Run with --help for usage.`);
    process.exit(1);
  }
}
