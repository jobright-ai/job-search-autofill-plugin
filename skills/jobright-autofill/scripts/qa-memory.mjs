#!/usr/bin/env node
/**
 * Local Skill-layer Q&A Self-Improvement Memory helper (zero external dependencies).
 * Stores custom ATS form Q&A locally in ~/.jobright/qa-memory.json with strict TTL
 * expiration, scope isolation (company / country / currency), secret blocking, and auto-pruning.
 * Runs entirely in the Agent Skill layer — does NOT add or modify any MCP Server tool.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_TTL_DAYS = 90;
const PRUNE_GRACE_DAYS = 30;

const CATEGORY_DEFAULTS = {
  company_specific: { ttlDays: 14, scope: 'company_specific' },
  volatile: { ttlDays: 14, scope: 'global' },
  compensation: { ttlDays: 30, scope: 'country_currency' },
  preference: { ttlDays: 30, scope: 'global' },
  open_ended: { ttlDays: 30, scope: 'global' },
  background: { ttlDays: 60, scope: 'country_specific' },
  eeo: { ttlDays: 60, scope: 'global' },
};

const FORBIDDEN_PATTERNS = [
  /\b(otp|one[- ]?time[- ]?(?:pass)?code|verification[- ]?code|security[- ]?code|2fa|mfa)\b/i,
  /\b(password|passcode|pin\b|secret[- ]?key)\b/i,
  /\b(captcha|recaptcha|turnstile)\b/i,
  /\b(ssn|social[- ]?security|tax[- ]?id|passport[- ]?number|driver'?s?[- ]?license|bank[- ]?account|routing[- ]?number|credit[- ]?card)\b/i,
];

const COMPANY_SPECIFIC_PATTERNS = [
  /\bwhy\b.*\b(join|work (?:at|for)|interested in|want to work|apply(?:ing)? (?:to|for))\b/i,
  /\b(who referred you|referral name|employee referral|how did you hear about)\b/i,
];

function getMemoryPath() {
  if (process.env.JOBRIGHT_QA_MEMORY_PATH) {
    return path.resolve(process.env.JOBRIGHT_QA_MEMORY_PATH);
  }
  return path.join(os.homedir(), '.jobright', 'qa-memory.json');
}

function normalizeText(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function tokenize(input) {
  const stop = new Set([
    'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'do', 'does', 'did',
    'your', 'you', 'my', 'our', 'their', 'this', 'that', 'to', 'of', 'in',
    'on', 'for', 'with', 'at', 'by', 'from', 'as', 'please', 'what', 'how',
  ]);
  return new Set(
    normalizeText(input)
      .split(' ')
      .filter((t) => t.length > 1 && !stop.has(t))
  );
}

function similarity(a, b) {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const ta = tokenize(na);
  const tb = tokenize(nb);
  if (!ta.size || !tb.size) return 0;
  let intersect = 0;
  for (const w of ta) if (tb.has(w)) intersect += 1;
  const union = new Set([...ta, ...tb]).size;
  return union === 0 ? 0 : intersect / union;
}

function isForbiddenQuestion(question) {
  return FORBIDDEN_PATTERNS.some((re) => re.test(String(question || '')));
}

function isCompanySpecificQuestion(question) {
  return COMPANY_SPECIFIC_PATTERNS.some((re) => re.test(String(question || '')));
}

function loadStore(filePath) {
  try {
    if (!fs.existsSync(filePath)) return { schemaVersion: 1, entries: [] };
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!parsed || !Array.isArray(parsed.entries)) return { schemaVersion: 1, entries: [] };
    return { schemaVersion: 1, entries: parsed.entries };
  } catch {
    return { schemaVersion: 1, entries: [] };
  }
}

function saveStore(filePath, store) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
  const tmpPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function normalizeContext(ctx = {}) {
  const out = {};
  if (ctx.company) out.company = normalizeText(ctx.company);
  if (ctx.country) out.country = String(ctx.country).trim().toUpperCase();
  if (ctx.currency) out.currency = String(ctx.currency).trim().toUpperCase();
  if (ctx.period) out.period = String(ctx.period).trim().toLowerCase();
  return out;
}

function scopeMatches(entry, queryCtx) {
  const ec = entry.context || {};
  const qc = normalizeContext(queryCtx);
  switch (entry.scope) {
    case 'company_specific':
      return Boolean(ec.company && qc.company && ec.company === qc.company);
    case 'country_currency':
      return Boolean(
        ec.country &&
          qc.country &&
          ec.country === qc.country &&
          ec.currency &&
          qc.currency &&
          ec.currency === qc.currency
      );
    case 'country_specific':
      return Boolean(ec.country && qc.country && ec.country === qc.country);
    case 'global':
    default:
      if (ec.country && qc.country && ec.country !== qc.country) return false;
      if (ec.currency && qc.currency && ec.currency !== qc.currency) return false;
      return true;
  }
}

function pruneStaleEntries(store, nowMs) {
  const before = store.entries.length;
  const cutoff = PRUNE_GRACE_DAYS * DAY_MS;
  store.entries = store.entries.filter((e) => {
    const exp = Date.parse(e.expiresAt);
    if (!Number.isFinite(exp)) return false;
    return nowMs - exp <= cutoff;
  });
  return before - store.entries.length;
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    }
  }
  return { command, flags };
}

function nowFromFlags(flags) {
  if (flags.now) {
    const t = Date.parse(String(flags.now));
    if (!Number.isFinite(t)) throw new Error(`Invalid --now ISO timestamp: ${flags.now}`);
    return t;
  }
  return Date.now();
}

function handleLookup(flags) {
  const question = flags.question;
  if (!question) throw new Error('Missing required --question');
  const nowMs = nowFromFlags(flags);

  if (isForbiddenQuestion(question)) {
    return { status: 'forbidden', reason: 'Sensitive/one-time field must never be cached or reused.' };
  }

  const filePath = getMemoryPath();
  const store = loadStore(filePath);
  const queryCtx = {
    company: flags.company,
    country: flags.country,
    currency: flags.currency,
    period: flags.period,
  };
  const companyOnly = isCompanySpecificQuestion(question);

  let best = null;
  let bestScore = 0;

  for (const entry of store.entries) {
    if (companyOnly && entry.scope !== 'company_specific') continue;
    if (!scopeMatches(entry, queryCtx)) continue;
    const candidates = [entry.canonicalQuestion, ...(entry.examples || [])];
    const score = Math.max(...candidates.map((c) => similarity(question, c)));
    if (score >= 0.6 && score > bestScore) {
      bestScore = score;
      best = entry;
    }
  }

  if (!best) {
    return { status: 'miss', match: null };
  }

  const expMs = Date.parse(best.expiresAt);
  const isFresh = Number.isFinite(expMs) && nowMs <= expMs;
  const ageDays = Math.max(0, Math.round((nowMs - Date.parse(best.updatedAt)) / DAY_MS));

  if (isFresh && flags['touch'] !== 'false') {
    best.lastUsedAt = new Date(nowMs).toISOString();
    best.useCount = (best.useCount || 0) + 1;
    saveStore(filePath, store);
  }

  return {
    status: isFresh ? 'fresh' : 'expired',
    similarity: Number(bestScore.toFixed(2)),
    ageDays,
    action: isFresh ? 'reuse_directly' : 'confirm_before_reuse',
    match: best,
  };
}

function handleRecord(flags) {
  const question = flags.question;
  const answer = flags.answer;
  if (!question) throw new Error('Missing required --question');
  if (answer === undefined || answer === true || String(answer).trim() === '') {
    throw new Error('Missing required --answer');
  }
  if (isForbiddenQuestion(question)) {
    return {
      stored: false,
      blocked: true,
      reason: 'Sensitive/one-time fields (OTP, CAPTCHA, password, SSN, ID, bank info) are strictly forbidden from Q&A memory.',
    };
  }

  const nowMs = nowFromFlags(flags);
  const detectedCompanyOnly = isCompanySpecificQuestion(question);
  const category = detectedCompanyOnly
    ? 'company_specific'
    : String(flags.category || 'preference');
  const defaults = CATEGORY_DEFAULTS[category] || CATEGORY_DEFAULTS.preference;
  const scope = detectedCompanyOnly ? 'company_specific' : String(flags.scope || defaults.scope);

  const rawTtl = flags['ttl-days'] !== undefined ? Number(flags['ttl-days']) : defaults.ttlDays;
  if (!Number.isFinite(rawTtl) || rawTtl < 1 || rawTtl > MAX_TTL_DAYS) {
    throw new Error(`ttl-days must be between 1 and ${MAX_TTL_DAYS} days.`);
  }
  const ttlDays = Math.round(rawTtl);
  const context = normalizeContext({
    company: flags.company,
    country: flags.country,
    currency: flags.currency,
    period: flags.period,
  });

  if (scope === 'company_specific' && !context.company) {
    throw new Error('company_specific entries require --company to prevent cross-company leakage.');
  }
  if (scope === 'country_currency' && (!context.country || !context.currency)) {
    throw new Error('country_currency entries require both --country and --currency.');
  }
  if (scope === 'country_specific' && !context.country) {
    throw new Error('country_specific entries require --country.');
  }

  const filePath = getMemoryPath();
  const store = loadStore(filePath);
  const prunedCount = pruneStaleEntries(store, nowMs);

  const normalizedQ = normalizeText(question);
  const nowIso = new Date(nowMs).toISOString();
  const expiresIso = new Date(nowMs + ttlDays * DAY_MS).toISOString();

  let existing = store.entries.find((e) => {
    if (e.scope !== scope) return false;
    if (JSON.stringify(e.context || {}) !== JSON.stringify(context)) return false;
    const candidates = [e.canonicalQuestion, ...(e.examples || [])];
    return candidates.some((c) => similarity(question, c) >= 0.8);
  });

  let operation = 'created';
  if (existing) {
    operation = existing.answer === String(answer) ? 'renewed' : 'updated';
    existing.answer = String(answer);
    existing.category = category;
    existing.ttlDays = ttlDays;
    existing.updatedAt = nowIso;
    existing.expiresAt = expiresIso;
    existing.lastUsedAt = nowIso;
    existing.useCount = (existing.useCount || 0) + 1;
    if (!existing.examples.includes(String(question))) {
      existing.examples = [...existing.examples.slice(-7), String(question)];
    }
  } else {
    const hash = crypto
      .createHash('sha256')
      .update(`${scope}|${JSON.stringify(context)}|${normalizedQ}`)
      .digest('hex')
      .slice(0, 12);
    existing = {
      id: `qa_${hash}`,
      canonicalQuestion: String(question),
      examples: [String(question)],
      answer: String(answer),
      fieldType: String(flags['field-type'] || 'text'),
      category,
      scope,
      context,
      ttlDays,
      createdAt: nowIso,
      updatedAt: nowIso,
      expiresAt: expiresIso,
      lastUsedAt: nowIso,
      useCount: 1,
      source: 'user_confirmed',
    };
    store.entries.push(existing);
  }

  saveStore(filePath, store);
  return { stored: true, operation, prunedCount, entry: existing };
}

function handleList(flags) {
  const nowMs = nowFromFlags(flags);
  const filePath = getMemoryPath();
  const store = loadStore(filePath);
  return {
    memoryPath: filePath,
    total: store.entries.length,
    entries: store.entries.map((e) => ({
      ...e,
      status: nowMs <= Date.parse(e.expiresAt) ? 'fresh' : 'expired',
    })),
  };
}

function handlePrune(flags) {
  const nowMs = nowFromFlags(flags);
  const filePath = getMemoryPath();
  const store = loadStore(filePath);
  const prunedCount = pruneStaleEntries(store, nowMs);
  saveStore(filePath, store);
  return { prunedCount, remaining: store.entries.length };
}

function handleForget(flags) {
  const filePath = getMemoryPath();
  const store = loadStore(filePath);
  if (flags.all) {
    const removed = store.entries.length;
    store.entries = [];
    saveStore(filePath, store);
    return { removed, remaining: 0 };
  }
  if (!flags.id) throw new Error('Specify --id <entry-id> or --all');
  const before = store.entries.length;
  store.entries = store.entries.filter((e) => e.id !== flags.id);
  saveStore(filePath, store);
  return { removed: before - store.entries.length, remaining: store.entries.length };
}

try {
  const { command, flags } = parseArgs(process.argv.slice(2));
  let result;
  switch (command) {
    case 'lookup':
      result = handleLookup(flags);
      break;
    case 'record':
      result = handleRecord(flags);
      break;
    case 'list':
      result = handleList(flags);
      break;
    case 'prune':
      result = handlePrune(flags);
      break;
    case 'forget':
      result = handleForget(flags);
      break;
    default:
      throw new Error('Usage: qa-memory.mjs <lookup|record|list|prune|forget> [--flags]');
  }
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  console.error(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
  process.exit(1);
}
