#!/usr/bin/env node
/**
 * scan-config.mjs — Manage scan settings for /scan config, /naukri, and scan.mjs.
 *
 * Usage:
 *   node scan-config.mjs                     # show current config (default)
 *   node scan-config.mjs show                # pretty-print settings
 *   node scan-config.mjs init [--force]      # copy example -> config/scan-config.yml
 *   node scan-config.mjs wizard              # interactive setup prompts
 *   node scan-config.mjs set <key> <value>   # update a single setting
 *   node scan-config.mjs urls                # print search URLs & scan.mjs command
 *   node scan-config.mjs sync-portals [--dry-run]  # sync titles/locations into portals.yml
 *   node scan-config.mjs json                # machine-readable output
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import * as yaml from 'js-yaml';
import { getCareerOpsRoot } from './path-resolver.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = getCareerOpsRoot();
const CONFIG_PATH = join(ROOT, 'config', 'scan-config.yml');
const EXAMPLE_PATH = resolve(__dirname, 'config', 'scan-config.example.yml');
const PORTALS_PATH = join(ROOT, 'portals.yml');

const isTTY = process.stdout.isTTY;
const c = {
  b: (s) => (isTTY ? `\x1b[1m${s}\x1b[0m` : s),
  g: (s) => (isTTY ? `\x1b[32m${s}\x1b[0m` : s),
  y: (s) => (isTTY ? `\x1b[33m${s}\x1b[0m` : s),
  r: (s) => (isTTY ? `\x1b[31m${s}\x1b[0m` : s),
  cy: (s) => (isTTY ? `\x1b[36m${s}\x1b[0m` : s),
  d: (s) => (isTTY ? `\x1b[2m${s}\x1b[0m` : s),
};

const KNOWN_PORTALS = ['linkedin', 'naukri', 'wellfound', 'instahyre', 'unstop', 'cutshort', 'ats'];

/**
 * Parse a time_posted string like "6h", "24h", "3d", "7d", "30d" into seconds & days.
 */
export function parseTimePosted(raw) {
  const s = String(raw || '24h').trim().toLowerCase();
  const match = s.match(/^(\d+)\s*(h|hr|hrs|hour|hours|d|day|days|w|wk|week|weeks)$/);
  if (!match) {
    throw new Error(`Invalid time_posted "${raw}". Use values like 6h, 12h, 24h, 3d, 7d, 14d, 30d.`);
  }
  const value = Number(match[1]);
  const unit = match[2];
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`time_posted must be positive, got "${raw}".`);
  }
  let hours = value;
  if (unit.startsWith('d')) hours = value * 24;
  if (unit.startsWith('w')) hours = value * 24 * 7;

  const seconds = Math.round(hours * 3600);
  const days = Math.max(1, Math.ceil(hours / 24));
  const canonical = hours % (24 * 7) === 0 ? `${hours / 168}w` : hours % 24 === 0 && hours >= 48 ? `${hours / 24}d` : `${hours}h`;
  return { raw: canonical, hours, seconds, days };
}

export function loadScanConfig({ allowExample = true } = {}) {
  const target = existsSync(CONFIG_PATH) ? CONFIG_PATH : allowExample && existsSync(EXAMPLE_PATH) ? EXAMPLE_PATH : null;
  if (!target) {
    throw new Error('No config/scan-config.yml or config/scan-config.example.yml found.');
  }
  const parsed = yaml.load(readFileSync(target, 'utf8')) || {};
  return { config: parsed, path: target, isExample: target === EXAMPLE_PATH };
}

export function saveScanConfig(config) {
  const dir = dirname(CONFIG_PATH);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const header = [
    '# Scan Configuration — managed by scan-config.mjs / /scan config',
    '# Personal config file (gitignored). Never commit secrets here.',
    '',
  ].join('\n');
  writeFileSync(CONFIG_PATH, header + yaml.dump(config, { lineWidth: 100, noRefs: true }), 'utf8');
  return CONFIG_PATH;
}

function splitList(raw) {
  return String(raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function ensureExampleCopied(force = false) {
  if (existsSync(CONFIG_PATH) && !force) {
    return { created: false, path: CONFIG_PATH };
  }
  const dir = dirname(CONFIG_PATH);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  copyFileSync(EXAMPLE_PATH, CONFIG_PATH);
  return { created: true, path: CONFIG_PATH };
}

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildSearchUrls(config) {
  const time = parseTimePosted(config.time_posted || '24h');
  const titles = Array.isArray(config.job_titles) ? config.job_titles : [];
  const locations = Array.isArray(config.locations) ? config.locations : ['Remote'];
  const portals = config.portals || {};
  const expMin = Number(config.experience?.min ?? 0);
  const expParam = Number(config.portals?.naukri?.experience_param ?? Math.max(0, expMin));

  const urls = {
    time_posted: time.raw,
    scan_mjs_command: `node scan.mjs --since ${time.days}`,
    linkedin: [],
    naukri: [],
    wellfound: [],
  };

  if (portals.linkedin?.enabled) {
    for (const title of titles) {
      for (const loc of locations) {
        const params = new URLSearchParams({
          keywords: title,
          location: loc,
          f_TPR: `r${time.seconds}`,
          sortBy: portals.linkedin?.sort_by === 'relevant' ? 'R' : 'DD',
        });
        if (portals.linkedin?.include_easy_apply && !portals.linkedin?.include_external) {
          params.set('f_AL', 'true');
        }
        urls.linkedin.push({
          title,
          location: loc,
          url: `https://www.linkedin.com/jobs/search/?${params.toString()}`,
        });
      }
    }
  }

  if (portals.naukri?.enabled) {
    for (const title of titles) {
      for (const loc of locations) {
        const roleSlug = slugify(title);
        const citySlug = slugify(loc);
        const base = citySlug === 'remote'
          ? `https://www.naukri.com/${roleSlug}-jobs`
          : `https://www.naukri.com/${roleSlug}-jobs-in-${citySlug}`;
        urls.naukri.push({
          title,
          location: loc,
          url: `${base}?experience=${expParam}&jobAge=${time.days}`,
        });
      }
    }
  }

  if (portals.wellfound?.enabled) {
    for (const title of titles) {
      urls.wellfound.push({
        title,
        location: locations.join(', '),
        url: `https://wellfound.com/jobs?query=${encodeURIComponent(title)}`,
      });
    }
  }

  return urls;
}

function getEnabledPortals(config) {
  const portals = config.portals || {};
  return Object.entries(portals)
    .filter(([, v]) => v && v.enabled)
    .sort(([, a], [, b]) => (a.priority ?? 99) - (b.priority ?? 99))
    .map(([name]) => name);
}

function showConfig() {
  const { config, isExample, path } = loadScanConfig();
  const time = parseTimePosted(config.time_posted || '24h');
  const enabled = getEnabledPortals(config);
  const disabled = Object.keys(config.portals || {}).filter((k) => !enabled.includes(k));

  console.log('');
  console.log(c.b('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(c.b('  getajob — Scan & Autopilot Config') + (isExample ? c.y('  (using example — run: npm run scan:config -- init)') : ''));
  console.log(c.d(`  File: ${path}`));
  console.log(c.b('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(`  ${c.cy('Apply engine:')}    ${c.g(config.apply_engine?.primary || 'browseros-neo')} ${c.d(`(primary) · ${config.apply_engine?.secondary || 'ats'} (secondary)`)}`);
  console.log(`  ${c.cy('Time posted:')}     ${config.time_posted}  ${c.d(`(ATS --since ${time.days} | LinkedIn r${time.seconds} | Naukri jobAge=${time.days})`)}`);
  console.log(`  ${c.cy('Job titles:')}      ${(config.job_titles || []).join(', ') || '(none)'}`);
  console.log(`  ${c.cy('Locations:')}       ${(config.locations || []).join(', ') || '(any)'}`);
  if (config.excluded_locations?.length) {
    console.log(`  ${c.cy('Excluded locs:')}   ${config.excluded_locations.join(', ')}`);
  }
  console.log(`  ${c.cy('Work modes:')}      ${(config.work_modes || []).join(', ') || '(any)'}`);
  console.log(`  ${c.cy('Experience:')}      ${config.experience?.min ?? 0}–${config.experience?.max ?? 1} yrs${config.experience?.include_unstated ? ' (unstated ok)' : ''}`);
  const minAmt = Number(config.compensation?.min_amount ?? 0);
  console.log(`  ${c.cy('Min salary:')}      ${minAmt > 0 ? `${config.compensation?.currency || ''} ${minAmt.toLocaleString()}/yr`.trim() : '(no floor)'}`);
  console.log(`  ${c.cy('Min fit score:')}   ${config.min_score ?? 4.0} / 5.0`);
  console.log(`  ${c.cy('Active portals:')}  ${enabled.length ? c.g(enabled.join(' → ')) : c.r('(none)')}`);
  if (disabled.length) {
    console.log(`  ${c.cy('Off portals:')}     ${c.d(disabled.join(', '))}`);
  }
  if (config.exclusions?.companies?.length) {
    console.log(`  ${c.cy('Skip companies:')}  ${config.exclusions.companies.join(', ')}`);
  }
  if (config.exclusions?.role_keywords?.length) {
    console.log(`  ${c.cy('Skip roles:')}      ${config.exclusions.role_keywords.join(', ')}`);
  }
  console.log(`  ${c.cy('Auto-scan cron:')}  ${config.auto_scan?.enabled ? c.g(config.auto_scan.cron) : c.d(`off (default: ${config.auto_scan?.cron || '15,45 * * * *'})`)}`);
  console.log(`  ${c.cy('Naukri refresh:')}  ${config.naukri_refresh?.enabled ? c.g(`daily @ ${config.naukri_refresh.time} (${config.naukri_refresh.timezone})`) : c.d('off')}`);
  console.log('');
  console.log(c.d('  Quick edit examples:'));
  console.log(c.d('    node scan-config.mjs set time_posted 24h'));
  console.log(c.d('    node scan-config.mjs set job_titles "Data Analyst, Business Analyst"'));
  console.log(c.d('    node scan-config.mjs set portals "linkedin,naukri,wellfound,ats"'));
  console.log(c.d('    node scan-config.mjs set locations "Bengaluru, Chennai, Remote"'));
  console.log(c.d('    node scan-config.mjs set naukri_refresh.time 09:00'));
  console.log(c.d('    node scan-config.mjs wizard   # guided editor'));
  console.log('');
}

function setSetting(rawKey, rawValue) {
  if (!rawKey || rawValue === undefined) {
    console.error(c.r('Usage: node scan-config.mjs set <key> <value>'));
    console.error('Keys: time_posted, job_titles, locations, excluded_locations, work_modes,');
    console.error('      experience, min_salary, currency, min_score, portals,');
    console.error('      excluded_companies, excluded_roles, auto_scan.enabled, auto_scan.cron,');
    console.error('      naukri_refresh.enabled, naukri_refresh.time, naukri_refresh.timezone,');
    console.error('      naukri_refresh.skill_to_toggle');
    process.exit(1);
  }

  ensureExampleCopied(false);
  const { config } = loadScanConfig({ allowExample: false });
  const key = rawKey.trim().toLowerCase();
  const val = String(rawValue).trim();

  if (key === 'time_posted' || key === 'time' || key === 'freshness' || key === 'posted') {
    const parsed = parseTimePosted(val);
    config.time_posted = parsed.raw;
  } else if (key === 'job_titles' || key === 'titles' || key === 'roles') {
    config.job_titles = splitList(val);
  } else if (key === 'locations' || key === 'location' || key === 'cities') {
    config.locations = splitList(val);
  } else if (key === 'excluded_locations' || key === 'exclude_locations' || key === 'skip_locations') {
    config.excluded_locations = splitList(val);
  } else if (key === 'work_modes' || key === 'work_mode' || key === 'modes') {
    const modes = splitList(val).map((m) => m.toLowerCase());
    const invalid = modes.filter((m) => !['onsite', 'hybrid', 'remote'].includes(m));
    if (invalid.length) {
      throw new Error(`Invalid work_mode(s): ${invalid.join(', ')}. Use onsite, hybrid, remote.`);
    }
    config.work_modes = modes;
  } else if (key === 'experience' || key === 'exp') {
    const m = val.match(/^(\d+)(?:\s*[-–to]+\s*(\d+))?$/i);
    if (!m) throw new Error(`Invalid experience "${val}". Use e.g. "0-1" or "2".`);
    config.experience = config.experience || {};
    config.experience.min = Number(m[1]);
    config.experience.max = m[2] !== undefined ? Number(m[2]) : Number(m[1]);
    if (config.portals?.naukri) config.portals.naukri.experience_param = config.experience.min;
  } else if (key === 'min_salary' || key === 'salary' || key === 'comp') {
    const n = Number(val.replace(/[,_\s]/g, ''));
    if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid min_salary "${val}". Use a number like 500000 or 0.`);
    config.compensation = config.compensation || {};
    config.compensation.min_amount = n;
  } else if (key === 'currency') {
    config.compensation = config.compensation || {};
    config.compensation.currency = val.toUpperCase();
  } else if (key === 'min_score' || key === 'score') {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0 || n > 5) throw new Error(`min_score must be between 0 and 5, got "${val}".`);
    config.min_score = n;
  } else if (key === 'portals' || key === 'portal') {
    const list = splitList(val).map((p) => p.toLowerCase());
    const unknown = list.filter((p) => !KNOWN_PORTALS.includes(p));
    if (unknown.length) {
      throw new Error(`Unknown portal(s): ${unknown.join(', ')}. Valid: ${KNOWN_PORTALS.join(', ')}`);
    }
    config.portals = config.portals || {};
    for (const p of KNOWN_PORTALS) {
      config.portals[p] = config.portals[p] || {};
      const idx = list.indexOf(p);
      config.portals[p].enabled = idx !== -1;
      if (idx !== -1) config.portals[p].priority = idx + 1;
    }
  } else if (key === 'excluded_companies' || key === 'blacklist_companies') {
    config.exclusions = config.exclusions || {};
    config.exclusions.companies = splitList(val);
  } else if (key === 'excluded_roles' || key === 'exclude_roles') {
    config.exclusions = config.exclusions || {};
    config.exclusions.role_keywords = splitList(val);
  } else if (key === 'auto_scan.enabled') {
    config.auto_scan = config.auto_scan || {};
    config.auto_scan.enabled = /^(true|1|yes|on)$/i.test(val);
  } else if (key === 'auto_scan.cron') {
    config.auto_scan = config.auto_scan || {};
    config.auto_scan.cron = val;
  } else if (key === 'naukri_refresh.enabled') {
    config.naukri_refresh = config.naukri_refresh || {};
    config.naukri_refresh.enabled = /^(true|1|yes|on)$/i.test(val);
  } else if (key === 'naukri_refresh.time') {
    if (!/^\d{2}:\d{2}$/.test(val)) throw new Error('naukri_refresh.time must be HH:MM (24-hour), e.g. 09:00');
    config.naukri_refresh = config.naukri_refresh || {};
    config.naukri_refresh.time = val;
  } else if (key === 'naukri_refresh.timezone') {
    config.naukri_refresh = config.naukri_refresh || {};
    config.naukri_refresh.timezone = val;
  } else if (key === 'naukri_refresh.skill_to_toggle') {
    config.naukri_refresh = config.naukri_refresh || {};
    config.naukri_refresh.skill_to_toggle = val;
  } else if (key === 'target_fresh_per_sweep') {
    const n = Number(val);
    if (!Number.isInteger(n) || n < 1) throw new Error('target_fresh_per_sweep must be a positive integer.');
    config.target_fresh_per_sweep = n;
  } else {
    throw new Error(`Unknown setting "${rawKey}". Run "node scan-config.mjs set" with no args to list valid keys.`);
  }

  saveScanConfig(config);
  console.log(c.g(`✓ Updated ${key} → ${val}`));
  console.log(c.d(`  Saved to ${CONFIG_PATH}`));
}

async function runWizard() {
  ensureExampleCopied(false);
  const { config } = loadScanConfig({ allowExample: false });
  const rl = readline.createInterface({ input, output });
  try {
    console.log('');
    console.log(c.b('Configure Your Job Scan'));
    console.log(c.d('Press Enter to keep the current value shown in [brackets].\n'));

    const ask = async (label, fallback) => {
      const answer = (await rl.question(`${c.cy(label)} ${c.d(`[${fallback}]`)}: `)).trim();
      return answer === '' ? fallback : answer;
    };

    const tp = await ask('Time posted (6h, 12h, 24h, 3d, 7d, 14d, 30d)', config.time_posted || '24h');
    config.time_posted = parseTimePosted(tp).raw;

    const titles = await ask('Job titles (comma-separated)', (config.job_titles || []).join(', '));
    config.job_titles = splitList(titles);

    const locs = await ask('Locations (comma-separated, e.g. Bengaluru, Chennai, Remote)', (config.locations || []).join(', '));
    config.locations = splitList(locs);

    const modes = await ask('Work modes (onsite, hybrid, remote)', (config.work_modes || ['onsite', 'hybrid', 'remote']).join(', '));
    config.work_modes = splitList(modes).map((m) => m.toLowerCase());

    const curExp = `${config.experience?.min ?? 0}-${config.experience?.max ?? 1}`;
    const exp = await ask('Experience range in years (e.g. 0-1, 2-4)', curExp);
    const em = exp.match(/^(\d+)(?:\s*[-–to]+\s*(\d+))?$/i);
    if (em) {
      config.experience = config.experience || {};
      config.experience.min = Number(em[1]);
      config.experience.max = em[2] !== undefined ? Number(em[2]) : Number(em[1]);
    }

    const curEnabled = getEnabledPortals(config).join(', ');
    const pStr = await ask(`Job portals (${KNOWN_PORTALS.join(', ')})`, curEnabled);
    const chosen = splitList(pStr).map((p) => p.toLowerCase()).filter((p) => KNOWN_PORTALS.includes(p));
    if (chosen.length) {
      config.portals = config.portals || {};
      for (const p of KNOWN_PORTALS) {
        config.portals[p] = config.portals[p] || {};
        const idx = chosen.indexOf(p);
        config.portals[p].enabled = idx !== -1;
        if (idx !== -1) config.portals[p].priority = idx + 1;
      }
    }

    const minSal = await ask(`Minimum annual salary in ${config.compensation?.currency || 'INR'} (0 = no floor)`, String(config.compensation?.min_amount ?? 0));
    config.compensation = config.compensation || {};
    config.compensation.min_amount = Math.max(0, Number(minSal.replace(/[,_\s]/g, '')) || 0);

    const skipCos = await ask('Companies to skip (comma-separated, blank = none)', (config.exclusions?.companies || []).join(', '));
    config.exclusions = config.exclusions || {};
    config.exclusions.companies = splitList(skipCos);

    if (config.portals?.naukri?.enabled) {
      const nrTime = await ask('Daily Naukri profile refresh time (HH:MM, 24h)', config.naukri_refresh?.time || '09:00');
      config.naukri_refresh = config.naukri_refresh || {};
      config.naukri_refresh.enabled = true;
      config.naukri_refresh.time = /^\d{2}:\d{2}$/.test(nrTime) ? nrTime : (config.naukri_refresh.time || '09:00');
    }

    saveScanConfig(config);
    console.log('');
    console.log(c.g(`✓ Saved scan config to ${CONFIG_PATH}`));
    showConfig();
  } finally {
    rl.close();
  }
}

function showUrls() {
  const { config } = loadScanConfig();
  const urls = buildSearchUrls(config);
  console.log('');
  console.log(c.b(`Generated Search URLs (time_posted: ${urls.time_posted})`));
  console.log(c.d('──────────────────────────────────────────────────'));
  console.log(`${c.cy('Direct ATS CLI:')}  ${urls.scan_mjs_command}`);
  if (urls.linkedin.length) {
    console.log(`\n${c.cy(`LinkedIn (${urls.linkedin.length} queries):`)}`);
    for (const item of urls.linkedin.slice(0, 12)) {
      console.log(`  - ${item.title} · ${item.location}\n    ${c.d(item.url)}`);
    }
    if (urls.linkedin.length > 12) console.log(c.d(`  ...and ${urls.linkedin.length - 12} more (use "json" for all)`));
  }
  if (urls.naukri.length) {
    console.log(`\n${c.cy(`Naukri (${urls.naukri.length} queries):`)}`);
    for (const item of urls.naukri.slice(0, 12)) {
      console.log(`  - ${item.title} · ${item.location}\n    ${c.d(item.url)}`);
    }
    if (urls.naukri.length > 12) console.log(c.d(`  ...and ${urls.naukri.length - 12} more (use "json" for all)`));
  }
  if (urls.wellfound.length) {
    console.log(`\n${c.cy(`Wellfound (${urls.wellfound.length} queries):`)}`);
    for (const item of urls.wellfound) {
      console.log(`  - ${item.title}\n    ${c.d(item.url)}`);
    }
  }
  console.log('');
}

function syncPortals(dryRun = false) {
  const { config } = loadScanConfig();
  if (!existsSync(PORTALS_PATH)) {
    console.error(c.r(`Missing ${PORTALS_PATH}. Run "npm run onboard" first.`));
    process.exit(1);
  }
  const rawText = readFileSync(PORTALS_PATH, 'utf8');
  const portals = yaml.load(rawText) || {};

  const prevTitles = portals.title_filter?.positive || [];
  const nextTitles = Array.from(new Set([...(config.job_titles || [])]));
  portals.title_filter = portals.title_filter || {};
  portals.title_filter.positive = nextTitles;

  if (config.exclusions?.role_keywords?.length) {
    const existingNeg = Array.isArray(portals.title_filter.negative) ? portals.title_filter.negative : [];
    portals.title_filter.negative = Array.from(new Set([...existingNeg, ...config.exclusions.role_keywords]));
  }

  console.log(`Would update portals.yml title_filter.positive (${prevTitles.length} → ${nextTitles.length} titles):`);
  console.log(`  ${nextTitles.join(', ')}`);
  if (dryRun) {
    console.log(c.y('(dry-run — no files modified)'));
    return;
  }
  const backup = `${PORTALS_PATH}.bak-${Date.now()}`;
  copyFileSync(PORTALS_PATH, backup);
  writeFileSync(PORTALS_PATH, yaml.dump(portals, { lineWidth: 120, noRefs: true }), 'utf8');
  console.log(c.g(`✓ Synced portals.yml (backup saved to ${backup})`));
}

// Run as CLI only when executed directly
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const cmd = (args[0] || 'show').toLowerCase();
  try {
    if (cmd === 'show' || cmd === 'status') {
      showConfig();
    } else if (cmd === 'init') {
      const res = ensureExampleCopied(args.includes('--force'));
      console.log(res.created ? c.g(`✓ Created ${res.path}`) : c.y(`Already exists: ${res.path} (pass --force to overwrite)`));
    } else if (cmd === 'wizard' || cmd === 'edit') {
      await runWizard();
    } else if (cmd === 'set') {
      setSetting(args[1], args.slice(2).join(' '));
    } else if (cmd === 'urls') {
      showUrls();
    } else if (cmd === 'sync-portals') {
      syncPortals(args.includes('--dry-run'));
    } else if (cmd === 'json') {
      const { config, path, isExample } = loadScanConfig();
      console.log(JSON.stringify({ path, isExample, config, urls: buildSearchUrls(config) }, null, 2));
    } else if (cmd === '--help' || cmd === '-h' || cmd === 'help') {
      console.log([
        'Usage: node scan-config.mjs <command>',
        '  show                      Show current scan configuration',
        '  init [--force]            Copy config/scan-config.example.yml -> config/scan-config.yml',
        '  wizard                    Interactive editor for scan settings',
        '  set <key> <value>         Update a setting (e.g. set time_posted 24h)',
        '  urls                      Print ready-to-use LinkedIn / Naukri / Wellfound URLs + CLI command',
        '  sync-portals [--dry-run]  Sync titles & excluded keywords into portals.yml (creates backup)',
        '  json                      Output config + generated URLs as JSON',
      ].join('\n'));
    } else {
      console.error(c.r(`Unknown command "${cmd}". Run with --help for usage.`));
      process.exit(1);
    }
  } catch (err) {
    console.error(c.r(`Error: ${err.message}`));
    process.exit(1);
  }
}
