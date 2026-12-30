#!/usr/bin/env node
/**
 * onboard.mjs — Friendly interactive setup wizard for ANY new user.
 *
 * Sets up your local job search workspace in ~2 minutes without touching
 * system files or overwriting existing personal data unless you confirm.
 *
 * Usage:
 *   npm run onboard          # interactive setup wizard
 *   node onboard.mjs --check # read-only checklist of what's ready / missing
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import * as yaml from 'js-yaml';
import { getCareerOpsRoot } from './path-resolver.mjs';
import { parseTimePosted, saveScanConfig } from './scan-config.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = getCareerOpsRoot();

const PATHS = {
  cv: join(ROOT, 'cv.md'),
  profile: join(ROOT, 'config', 'profile.yml'),
  scanConfig: join(ROOT, 'config', 'scan-config.yml'),
  portals: join(ROOT, 'portals.yml'),
  modeProfile: join(ROOT, 'modes', '_profile.md'),
  modeBrief: join(ROOT, 'modes', '_brief.md'),
  modeCustom: join(ROOT, 'modes', '_custom.md'),
  blacklist: join(ROOT, 'data', 'blacklist.md'),
  pipeline: join(ROOT, 'data', 'pipeline.md'),
};

const EXAMPLES = {
  cv: resolve(__dirname, 'examples', 'cv-example.md'),
  profile: resolve(__dirname, 'config', 'profile.example.yml'),
  scanConfig: resolve(__dirname, 'config', 'scan-config.example.yml'),
  portals: resolve(__dirname, 'templates', 'portals.example.yml'),
  modeProfile: resolve(__dirname, 'modes', '_profile.template.md'),
  modeBrief: resolve(__dirname, 'modes', '_brief.template.md'),
  modeCustom: resolve(__dirname, 'modes', '_custom.template.md'),
  blacklist: resolve(__dirname, 'templates', 'blacklist.example.md'),
};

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

function splitList(raw) {
  return String(raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function getStatus() {
  const checks = [
    { key: 'cv.md', path: PATHS.cv, label: 'Your master resume (cv.md)', required: true },
    { key: 'config/profile.yml', path: PATHS.profile, label: 'Personal & targeting profile', required: true },
    { key: 'config/scan-config.yml', path: PATHS.scanConfig, label: 'Scan preferences (/scan config)', required: true },
    { key: 'portals.yml', path: PATHS.portals, label: 'ATS company boards (portals.yml)', required: true },
    { key: 'modes/_profile.md', path: PATHS.modeProfile, label: 'Evaluation narrative & archetypes', required: false },
    { key: 'modes/_brief.md', path: PATHS.modeBrief, label: 'Quick triage brief', required: false },
    { key: 'data/blacklist.md', path: PATHS.blacklist, label: 'Company blacklist (optional)', required: false },
  ];
  return checks.map((item) => ({ ...item, exists: existsSync(item.path) }));
}

function printCheck() {
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  const statuses = getStatus();
  const missingReq = statuses.filter((s) => s.required && !s.exists);

  console.log('');
  console.log(c.b('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(c.b('  getajob — Onboarding Check'));
  console.log(c.b('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(`  ${nodeMajor >= 18 ? c.g('✓') : c.r('✗')} Node.js ${process.versions.node} ${c.d('(>= 18 required, >= 22.5 recommended)')}`);
  console.log('');
  for (const s of statuses) {
    const icon = s.exists ? c.g('✓') : s.required ? c.r('✗') : c.y('○');
    console.log(`  ${icon} ${s.key.padEnd(26)} ${c.d(s.label)}`);
  }
  console.log('');
  if (missingReq.length) {
    console.log(c.y(`  ${missingReq.length} required file(s) missing. Run: npm run onboard`));
  } else {
    console.log(c.g('  All core files are ready!'));
    console.log(c.d('  Useful commands: /scan | /scan config | /naukri refresh | /tailor | /commands'));
  }
  console.log('');
}

function ensureDir(filePath) {
  const dir = dirname(filePath);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function copyIfMissing(src, dst) {
  if (!existsSync(src) || existsSync(dst)) return false;
  ensureDir(dst);
  copyFileSync(src, dst);
  return true;
}

function buildProfileObject(answers) {
  return {
    candidate: {
      full_name: answers.fullName,
      email: answers.email,
      phone: answers.phone,
      location: answers.homeCity,
      linkedin: answers.linkedin,
      portfolio_url: answers.portfolio,
      github: answers.github,
      notice_period: answers.noticePeriod,
      languages: answers.languages,
    },
    target_roles: {
      primary: answers.titles,
      archetypes: answers.titles.slice(0, 4).map((t, i) => ({
        name: t,
        level: `${answers.expMin}-${answers.expMax} yrs`,
        fit: i === 0 ? 'primary' : 'secondary',
      })),
    },
    compensation: {
      currency: answers.currency,
      minimum: answers.minSalary > 0 ? `${answers.currency} ${answers.minSalary}` : 'Open',
      target_range: answers.targetSalary || 'Open',
    },
    location: {
      country: answers.country,
      city: answers.homeCity,
      preferred_locations: answers.locations,
      work_modes: answers.workModes,
      authorized_in: [answers.country].filter(Boolean),
      needs_sponsorship: false,
    },
    language: {
      output: answers.outputLang || 'en',
    },
  };
}

function buildModeProfileMd(answers) {
  const titlesList = answers.titles.map((t) => `- ${t}`).join('\n') || '- (Add your target roles)';
  return `# Personal Targeting Profile

> This file belongs to **you** (user layer — never auto-updated).
> Fill in more stories and proof points anytime so evaluations get sharper.

## Target Roles
${titlesList}

## Experience Level
- ${answers.expMin}–${answers.expMax} years${answers.includeUnstated ? ' (unstated listings allowed)' : ''}

## Location & Work Mode Policy
- **Preferred locations:** ${answers.locations.join(', ') || 'Any'}
- **Allowed work modes:** ${answers.workModes.join(', ') || 'onsite, hybrid, remote'}
- **Excluded locations:** ${answers.excludedLocations.join(', ') || 'None'}

## Compensation Policy
- **Currency:** ${answers.currency}
- **Minimum floor:** ${answers.minSalary > 0 ? `${answers.currency} ${answers.minSalary.toLocaleString()}/yr` : 'Not set'}
- **Target range:** ${answers.targetSalary || 'Not set'}

## Exclusions / Deal-Breakers
- **Skipped companies:** ${answers.excludedCompanies.join(', ') || 'None'}
- **Skipped role keywords:** ${answers.excludedRoles.join(', ') || 'None'}

## Core Proof Points (replace with your real numbers from cv.md)
- Proof point 1: (Add a concrete outcome with tool + metric)
- Proof point 2: (Add a concrete outcome with tool + metric)
- Proof point 3: (Add a concrete outcome with tool + metric)
`;
}

function buildBriefMd(answers) {
  return `# Quick Triage Brief

- **Target roles:** ${answers.titles.join(', ')}
- **Experience:** ${answers.expMin}–${answers.expMax} yrs
- **Locations:** ${answers.locations.join(', ')} (${answers.workModes.join(' / ')})
- **Min salary:** ${answers.minSalary > 0 ? `${answers.currency} ${answers.minSalary.toLocaleString()}/yr` : 'Open'}
- **Skip companies:** ${answers.excludedCompanies.join(', ') || 'None'}
- **Skip keywords:** ${answers.excludedRoles.join(', ') || 'None'}
- **Freshness:** ${answers.timePosted}
`;
}

function seedBlacklist(companies) {
  ensureDir(PATHS.blacklist);
  const rows = companies.map((name) => `| ${name} | Added during onboarding | ${new Date().toISOString().slice(0, 10)} |`).join('\n');
  const content = [
    '# Company Blacklist',
    '',
    'Companies listed here are skipped by scanners and evaluation gates.',
    '',
    '| Company | Reason | Added |',
    '|---|---|---|',
    rows,
    '',
  ].join('\n');
  writeFileSync(PATHS.blacklist, content, 'utf8');
}

async function runOnboarding() {
  const rl = readline.createInterface({ input, output });
  try {
    console.log('');
    console.log(c.b('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
    console.log(c.b('  Welcome to getajob Setup'));
    console.log(c.d('  Takes ~2 minutes. Press Enter to accept [defaults].'));
    console.log(c.d('  Existing personal files are never overwritten without asking.'));
    console.log(c.b('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n'));

    const ask = async (label, fallback = '') => {
      const suffix = fallback ? ` ${c.d(`[${fallback}]`)}` : '';
      const val = (await rl.question(`${c.cy(label)}${suffix}: `)).trim();
      return val === '' ? fallback : val;
    };

    const confirm = async (label, defaultYes = true) => {
      const hint = defaultYes ? 'Y/n' : 'y/N';
      const val = (await rl.question(`${c.y(label)} ${c.d(`(${hint})`)}: `)).trim().toLowerCase();
      if (!val) return defaultYes;
      return val === 'y' || val === 'yes';
    };

    console.log(c.b('Step 1 of 4 — About You'));
    const fullName = await ask('Full name', 'Your Name');
    const email = await ask('Email', 'you@example.com');
    const phone = await ask('Phone (with country code, e.g. +91 9876543210)', '');
    const homeCity = await ask('Home city / state', 'Remote');
    const country = await ask('Country', 'India');
    const linkedin = await ask('LinkedIn URL (optional)', '');
    const portfolio = await ask('Portfolio / website URL (optional)', '');
    const github = await ask('GitHub URL (optional)', '');
    const noticePeriod = await ask('Notice period', 'Immediate');
    const languages = splitList(await ask('Languages (comma-separated)', 'English'));
    const outputLang = await ask('Output language ISO code (en, es, hi, de, fr...)', 'en');

    console.log(`\n${c.b('Step 2 of 4 — Target Roles & Filters')}`);
    const titles = splitList(
      await ask('Target job titles (comma-separated)', 'Business Operations Analyst, Data Analyst, Business Analyst')
    );
    const expRaw = await ask('Experience range in years (e.g. 0-1, 2-4)', '0-1');
    const em = expRaw.match(/^(\d+)(?:\s*[-–to]+\s*(\d+))?$/i);
    const expMin = em ? Number(em[1]) : 0;
    const expMax = em ? (em[2] !== undefined ? Number(em[2]) : Number(em[1])) : 1;
    const locations = splitList(await ask('Preferred locations (comma-separated)', 'Bengaluru, Chennai, Remote'));
    const excludedLocations = splitList(await ask('Excluded locations (comma-separated, optional)', ''));
    const workModes = splitList(await ask('Work modes (onsite, hybrid, remote)', 'onsite, hybrid, remote')).map((m) => m.toLowerCase());
    const currency = (await ask('Salary currency (INR, USD, EUR, GBP)', 'INR')).toUpperCase();
    const minSalary = Math.max(0, Number((await ask(`Minimum annual salary in ${currency} (0 = no floor)`, '0')).replace(/[,_\s]/g, '')) || 0);
    const targetSalary = await ask('Target salary range label (optional, e.g. 6-10 LPA)', '');
    const excludedCompanies = splitList(await ask('Companies to skip (comma-separated, optional)', ''));
    const excludedRoles = splitList(await ask('Role keywords to skip (e.g. Cold Calling, Telesales)', ''));

    console.log(`\n${c.b('Step 3 of 4 — Scan & Portal Preferences')}`);
    const tpRaw = await ask('Time posted window (6h, 12h, 24h, 3d, 7d, 14d)', '24h');
    const timePosted = parseTimePosted(tpRaw).raw;
    const portalList = splitList(
      await ask(`Portals to enable (${KNOWN_PORTALS.join(', ')})`, 'linkedin, naukri, wellfound, ats')
    )
      .map((p) => p.toLowerCase())
      .filter((p) => KNOWN_PORTALS.includes(p));
    const portalsChosen = portalList.length ? portalList : ['linkedin', 'ats'];

    let naukriRefreshEnabled = false;
    let naukriRefreshTime = '09:00';
    let naukriTimezone = country.toLowerCase() === 'india' ? 'Asia/Kolkata' : 'UTC';
    if (portalsChosen.includes('naukri')) {
      naukriRefreshEnabled = await confirm('Enable daily Naukri profile "Active Today" refresh reminder?', true);
      if (naukriRefreshEnabled) {
        naukriRefreshTime = await ask('Daily Naukri refresh time (HH:MM, 24-hour)', '09:00');
        naukriTimezone = await ask('Timezone', naukriTimezone);
      }
    }

    const answers = {
      fullName,
      email,
      phone,
      homeCity,
      country,
      linkedin,
      portfolio,
      github,
      noticePeriod,
      languages,
      outputLang,
      titles,
      expMin,
      expMax,
      includeUnstated: true,
      locations,
      excludedLocations,
      workModes,
      currency,
      minSalary,
      targetSalary,
      excludedCompanies,
      excludedRoles,
      timePosted,
      portalsChosen,
      naukriRefreshEnabled,
      naukriRefreshTime,
      naukriTimezone,
    };

    console.log(`\n${c.b('Step 4 of 4 — Writing Your Files (safely)')}`);

    // config/profile.yml
    let writeProfile = !existsSync(PATHS.profile);
    if (!writeProfile) {
      writeProfile = await confirm('config/profile.yml already exists. Overwrite (backup will be saved)?', false);
      if (writeProfile) copyFileSync(PATHS.profile, `${PATHS.profile}.bak-${Date.now()}`);
    }
    if (writeProfile) {
      ensureDir(PATHS.profile);
      writeFileSync(PATHS.profile, yaml.dump(buildProfileObject(answers), { lineWidth: 100, noRefs: true }), 'utf8');
      console.log(c.g('  ✓ Wrote config/profile.yml'));
    } else {
      console.log(c.d('  • Kept existing config/profile.yml'));
    }

    // config/scan-config.yml
    let writeScan = !existsSync(PATHS.scanConfig);
    if (!writeScan) {
      writeScan = await confirm('config/scan-config.yml already exists. Overwrite (backup will be saved)?', false);
      if (writeScan) copyFileSync(PATHS.scanConfig, `${PATHS.scanConfig}.bak-${Date.now()}`);
    }
    if (writeScan) {
      const portalMap = {};
      for (const p of KNOWN_PORTALS) {
        const idx = portalsChosen.indexOf(p);
        portalMap[p] = {
          enabled: idx !== -1,
          priority: idx !== -1 ? idx + 1 : 99,
        };
        if (p === 'linkedin') {
          portalMap[p].include_easy_apply = true;
          portalMap[p].include_external = true;
          portalMap[p].sort_by = 'recent';
        }
        if (p === 'naukri') portalMap[p].experience_param = expMin;
      }
      saveScanConfig({
        apply_engine: {
          primary: 'browseros-neo',
          secondary: 'ats',
          stop_before_submit: true,
          triple_check_contact: true,
        },
        time_posted: timePosted,
        job_titles: titles,
        locations,
        excluded_locations: excludedLocations,
        work_modes: workModes,
        experience: { min: expMin, max: expMax, include_unstated: true },
        compensation: { currency, min_amount: minSalary, startup_flex_min: 0 },
        min_score: 4.0,
        target_fresh_per_sweep: 10,
        portals: portalMap,
        exclusions: { companies: excludedCompanies, role_keywords: excludedRoles, banned_portals: [] },
        auto_scan: { enabled: false, cron: '15,45 * * * *', timezone: naukriTimezone, fresh_first: true },
        naukri_refresh: {
          enabled: naukriRefreshEnabled,
          time: /^\d{2}:\d{2}$/.test(naukriRefreshTime) ? naukriRefreshTime : '09:00',
          timezone: naukriTimezone,
          profile_url: 'https://www.naukri.com/mnjuser/profile',
          skill_to_toggle: '',
        },
      });
      console.log(c.g('  ✓ Wrote config/scan-config.yml'));
    } else {
      console.log(c.d('  • Kept existing config/scan-config.yml'));
    }

    // modes/_profile.md & modes/_brief.md
    if (!existsSync(PATHS.modeProfile)) {
      ensureDir(PATHS.modeProfile);
      writeFileSync(PATHS.modeProfile, buildModeProfileMd(answers), 'utf8');
      console.log(c.g('  ✓ Created modes/_profile.md'));
    } else {
      console.log(c.d('  • Kept existing modes/_profile.md'));
    }

    if (!existsSync(PATHS.modeBrief)) {
      ensureDir(PATHS.modeBrief);
      writeFileSync(PATHS.modeBrief, buildBriefMd(answers), 'utf8');
      console.log(c.g('  ✓ Created modes/_brief.md'));
    } else {
      console.log(c.d('  • Kept existing modes/_brief.md'));
    }

    // Optional copies if missing
    if (copyIfMissing(EXAMPLES.modeCustom, PATHS.modeCustom)) console.log(c.g('  ✓ Created modes/_custom.md from template'));
    if (copyIfMissing(EXAMPLES.cv, PATHS.cv)) console.log(c.y('  ✓ Created starter cv.md (replace with your real resume!)'));
    if (copyIfMissing(EXAMPLES.portals, PATHS.portals)) console.log(c.g('  ✓ Created portals.yml from example'));
    if (!existsSync(PATHS.blacklist) && excludedCompanies.length) {
      seedBlacklist(excludedCompanies);
      console.log(c.g('  ✓ Seeded data/blacklist.md'));
    }
    if (!existsSync(PATHS.pipeline)) {
      ensureDir(PATHS.pipeline);
      writeFileSync(PATHS.pipeline, '# Job Pipeline\n\n## Pending\n\n## Processed\n', 'utf8');
      console.log(c.g('  ✓ Created data/pipeline.md'));
    }

    console.log('');
    console.log(c.b('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
    console.log(c.g('  ✓ You are all set!'));
    console.log(c.b('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
    console.log('  Next steps:');
    console.log(`    1. Make sure ${c.cy('cv.md')} has your real resume & metrics`);
    console.log(`    2. Sign in to your portals inside ${c.cy('BrowserOS Neo')} (primary apply engine)`);
    console.log(`    3. View/edit scan settings: ${c.cy('/scan config')}  ${c.d('(or npm run scan:config)')}`);
    console.log(`    4. Start autopilot apply:   ${c.cy('/apply-flow <URL>')}  ${c.d('(stops before Submit)')}`);
    console.log(`    5. Find fresh jobs:         ${c.cy('/scan')}         ${c.d('(BrowserOS Neo first, ATS secondary)')}`);
    if (portalsChosen.includes('naukri')) {
      console.log(`    6. Stay Active Today:       ${c.cy('/naukri refresh')} ${c.d('(or npm run naukri:refresh)')}`);
    }
    console.log(`    → See all commands:         ${c.cy('/commands')}     ${c.d('(or open QUICKSTART.md)')}`);
    console.log('');
  } finally {
    rl.close();
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  if (args.includes('--check') || args.includes('check') || args.includes('--status')) {
    printCheck();
  } else if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node onboard.mjs [--check]');
    console.log('  (no args)   Run interactive onboarding wizard');
    console.log('  --check     Show read-only setup status without modifying any file');
  } else {
    await runOnboarding();
  }
}
