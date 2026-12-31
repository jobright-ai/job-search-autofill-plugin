#!/usr/bin/env node
/**
 * Cross-platform helper for detecting, opening, and waiting on installation of
 * the official Jobright Autofill extension (odcnpipkhjegpefkfplmedhmkmmhmoko)
 * across any local desktop Chromium-based browser (or custom/in-app Chromium browsers).
 * Zero external dependencies; prints clean JSON to stdout.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const EXTENSION_ID = 'odcnpipkhjegpefkfplmedhmkmmhmoko';
export const CHROME_WEB_STORE_URL =
  'https://chromewebstore.google.com/detail/jobright-autofill/odcnpipkhjegpefkfplmedhmkmmhmoko';
export const STORE_URL = (process.env.JOBRIGHT_AUTOFILL_INSTALL_URL || 'https://agent.jobright.ai/install/autofill?source=mcp').trim();
export const MANAGE_URL = 'chrome://extensions/?id=odcnpipkhjegpefkfplmedhmkmmhmoko';
export const WAKE_URL = (process.env.JOBRIGHT_WAKE_URL || 'https://agent.jobright.ai/bridge/wake?source=mcp').trim();
export const LOGIN_URL = (process.env.JOBRIGHT_LOGIN_URL || 'https://jobright.ai').trim();
export const MIN_EXTENSION_VERSION = '1.29.0';

function parseSemverParts(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/^v/i, '');
  const match = cleaned.match(/^(\d+(?:\.\d+)*)/);
  if (!match) return null;
  return match[1].split('.').map((part) => Number.parseInt(part, 10) || 0);
}

export function compareSemver(a, b) {
  const pa = parseSemverParts(a) || [0];
  const pb = parseSemverParts(b) || [0];
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function isExtensionVersionSupported(version, minVersion = MIN_EXTENSION_VERSION) {
  if (!parseSemverParts(version)) return false;
  return compareSemver(version, minVersion) >= 0;
}

function isExtensionStoreInstallUrl(targetUrl) {
  const raw = String(targetUrl || '').trim();
  if (!raw) return false;
  return (
    raw === STORE_URL ||
    raw === CHROME_WEB_STORE_URL ||
    /\/install\/autofill(?:\?|$)|chromewebstore\.google\.com/i.test(raw)
  );
}

const IN_APP_BROWSER_ALIASES = new Set([
  'codex',
  'codex-browser',
  'codex-in-app',
  'in-app',
  'in_app',
  'embedded',
  'builtin',
]);

function homeJoin(...parts) {
  return path.join(os.homedir(), ...parts);
}

function winLocalAppData() {
  return process.env.LOCALAPPDATA || homeJoin('AppData', 'Local');
}

function winRoamingAppData() {
  return process.env.APPDATA || homeJoin('AppData', 'Roaming');
}

function winProgramFilesDirs() {
  const dirs = [
    process.env.ProgramFiles,
    process.env['ProgramFiles(x86)'],
    winLocalAppData(),
  ].filter(Boolean);
  return [...new Set(dirs)];
}

export const CHROMIUM_BROWSERS = [
  {
    id: 'chrome',
    name: 'Google Chrome',
    aliases: ['chrome', 'google chrome', 'google-chrome'],
    darwinApp: 'Google Chrome',
    darwinProcesses: ['Google Chrome'],
    winExe: 'chrome',
    winExeRelPaths: [path.join('Google', 'Chrome', 'Application', 'chrome.exe')],
    linuxBins: ['google-chrome', 'google-chrome-stable', 'com.google.Chrome'],
    linuxProcesses: ['google-chrome', 'google-chrome-stable', 'chrome'],
    userDataDirs: () =>
      process.platform === 'darwin'
        ? [homeJoin('Library', 'Application Support', 'Google', 'Chrome')]
        : process.platform === 'win32'
          ? [path.join(winLocalAppData(), 'Google', 'Chrome', 'User Data')]
          : [
              homeJoin('.config', 'google-chrome'),
              homeJoin('.var', 'app', 'com.google.Chrome', 'config', 'google-chrome'),
            ],
  },
  {
    id: 'dia',
    name: 'Dia',
    aliases: ['dia', 'dia browser', 'thebrowsercompany-dia'],
    darwinApp: 'Dia',
    darwinProcesses: ['Dia'],
    winExe: 'dia',
    winExeRelPaths: [path.join('Dia', 'Application', 'dia.exe')],
    linuxBins: ['dia'],
    linuxProcesses: ['dia'],
    userDataDirs: () =>
      process.platform === 'darwin'
        ? [homeJoin('Library', 'Application Support', 'Dia', 'User Data')]
        : process.platform === 'win32'
          ? [path.join(winLocalAppData(), 'Dia', 'User Data')]
          : [homeJoin('.config', 'dia')],
  },
  {
    id: 'edge',
    name: 'Microsoft Edge',
    aliases: ['edge', 'microsoft edge', 'msedge', 'microsoft-edge'],
    darwinApp: 'Microsoft Edge',
    darwinProcesses: ['Microsoft Edge'],
    winExe: 'msedge',
    winExeRelPaths: [path.join('Microsoft', 'Edge', 'Application', 'msedge.exe')],
    linuxBins: ['microsoft-edge', 'microsoft-edge-stable', 'com.microsoft.Edge'],
    linuxProcesses: ['microsoft-edge', 'microsoft-edge-stable', 'msedge'],
    userDataDirs: () =>
      process.platform === 'darwin'
        ? [homeJoin('Library', 'Application Support', 'Microsoft Edge')]
        : process.platform === 'win32'
          ? [path.join(winLocalAppData(), 'Microsoft', 'Edge', 'User Data')]
          : [
              homeJoin('.config', 'microsoft-edge'),
              homeJoin('.var', 'app', 'com.microsoft.Edge', 'config', 'microsoft-edge'),
            ],
  },
  {
    id: 'brave',
    name: 'Brave Browser',
    aliases: ['brave', 'brave browser', 'brave-browser'],
    darwinApp: 'Brave Browser',
    darwinProcesses: ['Brave Browser'],
    winExe: 'brave',
    winExeRelPaths: [path.join('BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe')],
    linuxBins: ['brave-browser', 'brave', 'com.brave.Browser'],
    linuxProcesses: ['brave-browser', 'brave'],
    userDataDirs: () =>
      process.platform === 'darwin'
        ? [homeJoin('Library', 'Application Support', 'BraveSoftware', 'Brave-Browser')]
        : process.platform === 'win32'
          ? [path.join(winLocalAppData(), 'BraveSoftware', 'Brave-Browser', 'User Data')]
          : [
              homeJoin('.config', 'BraveSoftware', 'Brave-Browser'),
              homeJoin('snap', 'brave', 'current', '.config', 'BraveSoftware', 'Brave-Browser'),
              homeJoin('.var', 'app', 'com.brave.Browser', 'config', 'BraveSoftware', 'Brave-Browser'),
            ],
  },
  {
    id: 'vivaldi',
    name: 'Vivaldi',
    aliases: ['vivaldi'],
    darwinApp: 'Vivaldi',
    darwinProcesses: ['Vivaldi'],
    winExe: 'vivaldi',
    winExeRelPaths: [path.join('Vivaldi', 'Application', 'vivaldi.exe')],
    linuxBins: ['vivaldi', 'vivaldi-stable'],
    linuxProcesses: ['vivaldi', 'vivaldi-stable', 'vivaldi-bin'],
    userDataDirs: () =>
      process.platform === 'darwin'
        ? [homeJoin('Library', 'Application Support', 'Vivaldi')]
        : process.platform === 'win32'
          ? [path.join(winLocalAppData(), 'Vivaldi', 'User Data')]
          : [homeJoin('.config', 'vivaldi')],
  },
  {
    id: 'opera',
    name: 'Opera',
    aliases: ['opera'],
    darwinApp: 'Opera',
    darwinProcesses: ['Opera'],
    winExe: 'opera',
    winExeRelPaths: [
      path.join('Programs', 'Opera', 'opera.exe'),
      path.join('Opera', 'opera.exe'),
    ],
    linuxBins: ['opera'],
    linuxProcesses: ['opera'],
    userDataDirs: () =>
      process.platform === 'darwin'
        ? [homeJoin('Library', 'Application Support', 'com.operasoftware.Opera')]
        : process.platform === 'win32'
          ? [path.join(winRoamingAppData(), 'Opera Software', 'Opera Stable')]
          : [
              homeJoin('.config', 'opera'),
              homeJoin('snap', 'opera', 'current', '.config', 'opera'),
            ],
  },
  {
    id: 'chromium',
    name: 'Chromium',
    aliases: ['chromium', 'chromium-browser'],
    darwinApp: 'Chromium',
    darwinProcesses: ['Chromium'],
    winExe: 'chromium',
    winExeRelPaths: [path.join('Chromium', 'Application', 'chrome.exe')],
    linuxBins: ['chromium', 'chromium-browser', 'org.chromium.Chromium'],
    linuxProcesses: ['chromium', 'chromium-browser', 'chromium-browse'],
    userDataDirs: () =>
      process.platform === 'darwin'
        ? [homeJoin('Library', 'Application Support', 'Chromium')]
        : process.platform === 'win32'
          ? [path.join(winLocalAppData(), 'Chromium', 'User Data')]
          : [
              homeJoin('.config', 'chromium'),
              homeJoin('snap', 'chromium', 'common', 'chromium'),
              homeJoin('.var', 'app', 'org.chromium.Chromium', 'config', 'chromium'),
            ],
  },
  {
    id: 'canary',
    name: 'Google Chrome Canary',
    aliases: ['canary', 'chrome-canary', 'google chrome canary'],
    darwinApp: 'Google Chrome Canary',
    darwinProcesses: ['Google Chrome Canary'],
    winExe: 'chrome',
    winExeRelPaths: [path.join('Google', 'Chrome SxS', 'Application', 'chrome.exe')],
    linuxBins: ['google-chrome-unstable'],
    linuxProcesses: ['google-chrome-unstable'],
    userDataDirs: () =>
      process.platform === 'darwin'
        ? [homeJoin('Library', 'Application Support', 'Google', 'Chrome Canary')]
        : process.platform === 'win32'
          ? [path.join(winLocalAppData(), 'Google', 'Chrome SxS', 'User Data')]
          : [homeJoin('.config', 'google-chrome-unstable')],
  },
  {
    id: 'comet',
    name: 'Comet',
    aliases: ['comet', 'perplexity comet'],
    darwinApp: 'Comet',
    darwinProcesses: ['Comet'],
    winExe: 'comet',
    winExeRelPaths: [path.join('Perplexity', 'Comet', 'Application', 'comet.exe')],
    linuxBins: ['comet'],
    linuxProcesses: ['comet'],
    userDataDirs: () =>
      process.platform === 'darwin'
        ? [homeJoin('Library', 'Application Support', 'Comet')]
        : process.platform === 'win32'
          ? [path.join(winLocalAppData(), 'Perplexity', 'Comet', 'User Data')]
          : [homeJoin('.config', 'comet')],
  },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function normalizeBrowserKey(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase();
}

const DEFAULT_BROWSER_BUNDLE_MAP = {
  'com.google.chrome': 'chrome',
  'com.google.chrome.beta': 'chrome',
  'com.google.chrome.dev': 'chrome',
  'com.google.chrome.canary': 'canary',
  'company.thebrowser.dia': 'dia',
  'com.brave.browser': 'brave',
  'com.brave.browser.beta': 'brave',
  'com.brave.browser.nightly': 'brave',
  'com.microsoft.edgemac': 'edge',
  'com.microsoft.edgemac.beta': 'edge',
  'com.microsoft.edgemac.dev': 'edge',
  'com.vivaldi.vivaldi': 'vivaldi',
  'com.operasoftware.opera': 'opera',
  'com.operasoftware.operagx': 'opera',
  'org.chromium.chromium': 'chromium',
  'ai.perplexity.comet': 'comet',
  'com.apple.safari': 'safari',
  'com.apple.safaritechnologypreview': 'safari',
  'org.mozilla.firefox': 'firefox',
  'org.mozilla.firefoxdeveloperedition': 'firefox',
  'org.mozilla.nightly': 'firefox',
};

function extractBaseDomain(rawUrl) {
  try {
    const parts = new URL(rawUrl).hostname.toLowerCase().split('.').filter(Boolean);
    return parts.length >= 2 ? parts.slice(-2).join('.') : parts[0] || null;
  } catch {
    return null;
  }
}

const KNOWN_CHROMIUM_IDS = new Set(CHROMIUM_BROWSERS.map((spec) => spec.id));
const ACTIVE_JOBRIGHT_DOMAINS = Array.from(
  new Set(['jobright.ai', extractBaseDomain(LOGIN_URL), extractBaseDomain(WAKE_URL)].filter(Boolean))
);
const JOBRIGHT_DOMAIN_KEY_RE = new RegExp(
  `(?:^|[./:@\\[*])(?:${ACTIVE_JOBRIGHT_DOMAINS.map((d) => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?:[:/,\\]*]|$)`,
  'i'
);

export function mapDefaultBrowserIdentifier(rawIdentifier) {
  const raw = normalizeBrowserKey(rawIdentifier);
  if (!raw) return null;

  if (DEFAULT_BROWSER_BUNDLE_MAP[raw]) {
    return DEFAULT_BROWSER_BUNDLE_MAP[raw];
  }
  if (KNOWN_CHROMIUM_IDS.has(raw) || raw === 'safari' || raw === 'firefox') {
    return raw;
  }

  const withoutDesktop = raw.replace(/\.desktop$/i, '');
  if (KNOWN_CHROMIUM_IDS.has(withoutDesktop) || withoutDesktop === 'safari' || withoutDesktop === 'firefox') {
    return withoutDesktop;
  }

  // Cross-platform heuristic mapping for Windows ProgId / Linux .desktop / bundle IDs
  if (/chromesxs|chrome-canary|chrome-unstable|chrome\.canary/.test(withoutDesktop)) return 'canary';
  if (/google-chrome|chromehtml|googlechrome|com\.google\.chrome/.test(withoutDesktop)) return 'chrome';
  if (/thebrowser\.dia|^dia\b|dia-browser|diahtml/.test(withoutDesktop)) return 'dia';
  if (/msedge|microsoft-edge|microsoftedge|edgemac/.test(withoutDesktop)) return 'edge';
  if (/brave/.test(withoutDesktop)) return 'brave';
  if (/vivaldi/.test(withoutDesktop)) return 'vivaldi';
  if (/opera/.test(withoutDesktop)) return 'opera';
  if (/chromium/.test(withoutDesktop)) return 'chromium';
  if (/comet/.test(withoutDesktop)) return 'comet';
  if (/safari/.test(withoutDesktop)) return 'safari';
  if (/firefox/.test(withoutDesktop)) return 'firefox';

  return withoutDesktop || null;
}

function readRawOsDefaultBrowser(platform = process.platform) {
  if (platform === 'darwin') {
    try {
      const plistPath = homeJoin(
        'Library',
        'Preferences',
        'com.apple.LaunchServices',
        'com.apple.launchservices.secure.plist'
      );
      if (!fs.existsSync(plistPath)) return null;
      const jsonText = execFileSync('plutil', ['-convert', 'json', '-o', '-', plistPath], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      const parsed = JSON.parse(jsonText);
      const handlers = Array.isArray(parsed?.LSHandlers) ? parsed.LSHandlers : [];
      for (const scheme of ['https', 'http']) {
        const matches = handlers.filter(
          (h) =>
            h &&
            typeof h === 'object' &&
            typeof h.LSHandlerURLScheme === 'string' &&
            h.LSHandlerURLScheme.toLowerCase() === scheme &&
            typeof h.LSHandlerRoleAll === 'string' &&
            h.LSHandlerRoleAll.trim()
        );
        if (matches.length > 0) {
          matches.sort(
            (a, b) =>
              (Number(b.LSHandlerModificationDate) || 0) - (Number(a.LSHandlerModificationDate) || 0)
          );
          return matches[0].LSHandlerRoleAll.trim();
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  if (platform === 'win32') {
    for (const scheme of ['https', 'http']) {
      try {
        const output = execFileSync(
          'reg',
          [
            'query',
            `HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\${scheme}\\UserChoice`,
            '/v',
            'ProgId',
          ],
          {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
          }
        );
        const match = /ProgId\s+REG_SZ\s+(\S+)/i.exec(output);
        if (match && match[1]) return match[1].trim();
      } catch {
        // try next scheme or return null
      }
    }
    return null;
  }

  if (platform === 'linux') {
    try {
      const output = execFileSync('xdg-settings', ['get', 'default-web-browser'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (output) return output;
    } catch {
      // fall through to xdg-mime
    }
    try {
      const output = execFileSync('xdg-mime', ['query', 'default', 'x-scheme-handler/https'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      return output || null;
    } catch {
      return null;
    }
  }

  return null;
}

export function detectDefaultBrowser(options = {}) {
  const { overrideDefaultBrowser, defaultBrowser, platform = process.platform, catalog = CHROMIUM_BROWSERS } =
    options;
  const hasOverride = overrideDefaultBrowser !== undefined || defaultBrowser !== undefined;
  const rawOverride = overrideDefaultBrowser !== undefined ? overrideDefaultBrowser : defaultBrowser;
  const raw = hasOverride ? (rawOverride ? String(rawOverride).trim() : null) : readRawOsDefaultBrowser(platform);
  const mapped = mapDefaultBrowserIdentifier(raw);
  const chromiumIds = new Set(KNOWN_CHROMIUM_IDS);
  if (Array.isArray(catalog)) {
    for (const spec of catalog) {
      if (spec?.id && !spec.inApp) chromiumIds.add(spec.id);
    }
  }
  return {
    browser: mapped,
    isChromium: Boolean(mapped && chromiumIds.has(mapped)),
    raw: raw || null,
  };
}

function hasJobrightKeyInObject(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 4) return false;
  if (Array.isArray(node)) {
    for (const item of node) {
      if (typeof item === 'string' && JOBRIGHT_DOMAIN_KEY_RE.test(item)) return true;
      if (item && typeof item === 'object' && hasJobrightKeyInObject(item, depth + 1)) return true;
    }
    return false;
  }
  for (const [key, value] of Object.entries(node)) {
    if (JOBRIGHT_DOMAIN_KEY_RE.test(key)) return true;
    if (value && typeof value === 'object' && hasJobrightKeyInObject(value, depth + 1)) {
      return true;
    }
  }
  return false;
}

export function detectJobrightActivityInProfile(profileDir) {
  if (!profileDir) return false;
  try {
    const prefs = readJsonSafe(path.join(profileDir, 'Preferences'));
    if (!prefs || typeof prefs !== 'object') return false;
    const contentSettings = prefs.profile?.content_settings;
    if (contentSettings && hasJobrightKeyInObject(contentSettings, 0)) {
      return true;
    }
    if (prefs.site_engagement && hasJobrightKeyInObject(prefs.site_engagement, 0)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function detectJobrightActivityInUserDataDir(userDataDir) {
  if (!userDataDir) return false;
  try {
    const { profiles, activeProfileName, accessDenied } = listCandidateProfiles(userDataDir);
    if (accessDenied || !profiles.length) return false;
    const targetProfile = activeProfileName || profiles[0];
    return Boolean(targetProfile && detectJobrightActivityInProfile(path.join(userDataDir, targetProfile)));
  } catch {
    return false;
  }
}

export function findBrowserSpec(browserInput, catalog = CHROMIUM_BROWSERS) {
  const key = normalizeBrowserKey(browserInput);
  if (!key) return null;
  if (IN_APP_BROWSER_ALIASES.has(key)) {
    return {
      id: key === 'codex' || key.startsWith('codex') ? 'codex-in-app' : 'in-app',
      name: key.startsWith('codex') ? 'Codex In-App Browser' : 'In-App Chromium Browser',
      inApp: true,
      userDataDirs: () => [],
    };
  }
  for (const spec of catalog) {
    if (
      spec.id === key ||
      spec.name.toLowerCase() === key ||
      (Array.isArray(spec.aliases) && spec.aliases.includes(key))
    ) {
      return spec;
    }
  }
  return {
    id: key.replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'custom',
    name: String(browserInput).trim(),
    custom: true,
    darwinApp: String(browserInput).trim(),
    winExe: String(browserInput).trim(),
    linuxBins: [key],
    userDataDirs: () => [],
  };
}

export function matchLinuxRunningBrowsers(psOutput, catalog = CHROMIUM_BROWSERS) {
  const running = new Set();
  const tokens = new Set();
  for (const rawLine of String(psOutput || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    const comm = (parts[0] || '').trim().toLowerCase();
    const cmdPath = (parts[1] || '').trim().toLowerCase();
    if (comm) {
      tokens.add(comm);
      tokens.add(path.posix.basename(comm));
    }
    if (cmdPath) {
      tokens.add(cmdPath);
      tokens.add(path.posix.basename(cmdPath));
    }
  }
  for (const spec of catalog) {
    const candidates = [...(spec.linuxProcesses || []), ...(spec.linuxBins || [])];
    for (const name of candidates) {
      const lower = String(name || '').trim().toLowerCase();
      if (!lower) continue;
      if (tokens.has(lower) || tokens.has(lower.slice(0, 15))) {
        running.add(spec.id);
        break;
      }
    }
  }
  return running;
}

function detectRunningBrowserState(catalog = CHROMIUM_BROWSERS, overrideRunning) {
  if (Array.isArray(overrideRunning)) {
    return {
      running: new Set(overrideRunning.map((b) => normalizeBrowserKey(b))),
      known: true,
    };
  }
  const running = new Set();
  if (process.platform === 'win32') {
    try {
      const output = execFileSync('tasklist', ['/FO', 'CSV', '/NH'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      const procNames = new Set(
        output
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const match = /^"([^"]+)"/.exec(line);
            return (match ? match[1] : line.split(',')[0] || '').trim().toLowerCase();
          })
          .filter(Boolean)
      );
      for (const spec of catalog) {
        if (!spec.winExe) continue;
        const exe = spec.winExe.toLowerCase().endsWith('.exe')
          ? spec.winExe.toLowerCase()
          : `${spec.winExe.toLowerCase()}.exe`;
        if (procNames.has(exe)) {
          running.add(spec.id);
        }
      }
      return { running, known: true };
    } catch {
      return { running, known: false };
    }
  }
  if (process.platform !== 'darwin' && process.platform !== 'linux') {
    return { running, known: false };
  }
  if (process.platform === 'linux') {
    try {
      const output = execFileSync('ps', ['-eo', 'comm,args'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      return { running: matchLinuxRunningBrowsers(output, catalog), known: true };
    } catch {
      return { running, known: false };
    }
  }
  try {
    const output = execFileSync('ps', ['-eo', 'comm'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const lines = output.split(/\r?\n/).map((line) => line.trim());
    for (const spec of catalog) {
      const candidates = spec.darwinProcesses || (spec.darwinApp ? [spec.darwinApp] : []);
      for (const name of candidates) {
        if (!name) continue;
        const found = lines.some((line) => line === name || line.endsWith(`/${name}`));
        if (found) {
          running.add(spec.id);
          break;
        }
      }
    }
    return { running, known: true };
  } catch {
    // ps unavailable or restricted; safely treat as unknown
    return { running, known: false };
  }
}

function resolveSpecUserDataDirs(spec) {
  if (typeof spec.userDataDirs === 'function') {
    return spec.userDataDirs().filter(Boolean);
  }
  if (Array.isArray(spec.userDataDirs)) {
    return spec.userDataDirs.filter(Boolean);
  }
  if (typeof spec.userDataDir === 'string' && spec.userDataDir.trim()) {
    return [spec.userDataDir.trim()];
  }
  return [];
}

/**
 * Resolves a single user data directory for backwards compatibility.
 * Honors explicit overrideDir / JOBRIGHT_BROWSER_USER_DATA_DIR / JOBRIGHT_CHROME_USER_DATA_DIR,
 * or resolves the requested/first-detected Chromium browser directory.
 */
export function resolveChromeUserDataDir(overrideDir, browserInput) {
  const explicit = (
    overrideDir ||
    process.env.JOBRIGHT_BROWSER_USER_DATA_DIR ||
    process.env.JOBRIGHT_CHROME_USER_DATA_DIR ||
    ''
  ).trim();
  if (explicit) return path.resolve(explicit);

  const requestedBrowser = browserInput || process.env.JOBRIGHT_BROWSER;
  if (requestedBrowser) {
    const spec = findBrowserSpec(requestedBrowser);
    if (spec) {
      const dirs = resolveSpecUserDataDirs(spec);
      const existing = dirs.find((d) => fs.existsSync(d));
      if (existing) return existing;
      if (dirs[0]) return dirs[0];
      return null;
    }
  }

  for (const spec of CHROMIUM_BROWSERS) {
    const dirs = resolveSpecUserDataDirs(spec);
    const existing = dirs.find((d) => fs.existsSync(d));
    if (existing) return existing;
  }

  const chromeSpec = findBrowserSpec('chrome');
  return resolveSpecUserDataDirs(chromeSpec)[0] || null;
}

export function resolveWindowsBrowserExecutable(spec, searchRoots = winProgramFilesDirs()) {
  if (!spec || !Array.isArray(spec.winExeRelPaths)) return null;
  for (const root of searchRoots) {
    if (!root) continue;
    for (const rel of spec.winExeRelPaths) {
      const candidate = path.join(root, rel);
      try {
        if (fs.existsSync(candidate)) return candidate;
      } catch {
        // ignore unreadable root
      }
    }
  }
  return null;
}

export function escapeWindowsCmdArg(value) {
  // Escape cmd.exe metacharacters (& | < > ^) so query parameters like ?source=mcp&u=123
  // are never split into separate shell commands by `cmd /c start`.
  return String(value || '').replace(/([&|<>^])/g, '^$1');
}

export function resolveLinuxExecutable(bin, pathEnv = process.env.PATH) {
  if (!bin) return null;
  if (bin.includes('/')) {
    try {
      return fs.existsSync(bin) ? bin : null;
    } catch {
      return null;
    }
  }
  const extraDirs = ['/usr/local/bin', '/usr/bin', '/bin', '/snap/bin', '/var/lib/flatpak/exports/bin'];
  const dirs = [
    ...new Set([
      ...(pathEnv ? String(pathEnv).split(path.delimiter).filter(Boolean) : []),
      ...extraDirs,
    ]),
  ];
  for (const dir of dirs) {
    const candidate = path.join(dir, bin);
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {
      // ignore unreadable PATH entry
    }
  }
  return null;
}

function detectAppInstalled(spec, isCustomCatalog) {
  if (!spec || spec.inApp) return null;
  if (typeof spec.appInstalled === 'boolean') return spec.appInstalled;
  if (isCustomCatalog) return null;

  if (process.platform === 'darwin') {
    const appName = spec.darwinApp;
    if (!appName) return null;
    const bundle = appName.endsWith('.app') ? appName : `${appName}.app`;
    const candidates = [
      path.join('/Applications', bundle),
      homeJoin('Applications', bundle),
    ];
    let anyCheckFailed = false;
    for (const candidate of candidates) {
      try {
        if (fs.existsSync(candidate)) return true;
      } catch {
        anyCheckFailed = true;
      }
    }
    return anyCheckFailed ? null : false;
  }

  if (process.platform === 'win32') {
    if (resolveWindowsBrowserExecutable(spec)) return true;
    return null;
  }

  if (process.platform === 'linux') {
    const bins = Array.isArray(spec.linuxBins) ? spec.linuxBins : [];
    if (!bins.length) return null;
    for (const bin of bins) {
      if (resolveLinuxExecutable(bin)) return true;
    }
    return false;
  }

  return null;
}

function getBrowserLastActivityMs(userDataDir) {
  if (!userDataDir) return 0;
  for (const target of [path.join(userDataDir, 'Local State'), userDataDir]) {
    try {
      const stat = fs.statSync(target);
      if (stat && typeof stat.mtimeMs === 'number' && stat.mtimeMs > 0) {
        return stat.mtimeMs;
      }
    } catch {
      // ignore missing/unreadable file
    }
  }
  return 0;
}

export function resolveBrowserTargets(options = {}) {
  const isCustomCatalog = Array.isArray(options.browserCatalog);
  const catalog = isCustomCatalog ? options.browserCatalog : CHROMIUM_BROWSERS;
  const defaultBrowserInfo = detectDefaultBrowser({
    overrideDefaultBrowser: options.overrideDefaultBrowser,
    defaultBrowser: options.defaultBrowser,
    platform: options.platform,
    catalog,
  });
  const explicitDir = (
    options.userDataDir ||
    process.env.JOBRIGHT_BROWSER_USER_DATA_DIR ||
    process.env.JOBRIGHT_CHROME_USER_DATA_DIR ||
    ''
  ).trim();
  const explicitBrowser = (options.browser || process.env.JOBRIGHT_BROWSER || '').trim();

  if (explicitDir) {
    const resolvedDir = path.resolve(explicitDir);
    const spec = explicitBrowser ? findBrowserSpec(explicitBrowser, catalog) : null;
    const runningState = spec
      ? detectRunningBrowserState([spec], options.runningBrowsers)
      : { running: new Set(), known: false };
    return [
      {
        browser: spec?.id || null,
        browserName: spec?.name || null,
        spec,
        userDataDir: resolvedDir,
        running: spec ? runningState.running.has(spec.id) : false,
        runningKnown: spec ? runningState.known : false,
        isDefaultBrowser: Boolean(defaultBrowserInfo.browser && spec?.id === defaultBrowserInfo.browser),
        hasJobrightActivity: detectJobrightActivityInUserDataDir(resolvedDir),
        appInstalled: spec ? detectAppInstalled(spec, isCustomCatalog) : null,
        lastActivityMs: getBrowserLastActivityMs(resolvedDir),
        inApp: Boolean(spec?.inApp),
        custom: Boolean(spec?.custom),
      },
    ];
  }

  if (explicitBrowser) {
    const spec = findBrowserSpec(explicitBrowser, catalog);
    if (spec?.inApp) {
      return [
        {
          browser: spec.id,
          browserName: spec.name,
          spec,
          userDataDir: null,
          running: true,
          runningKnown: true,
          isDefaultBrowser: false,
          hasJobrightActivity: false,
          appInstalled: true,
          lastActivityMs: 0,
          inApp: true,
          custom: false,
        },
      ];
    }
    const runningState = detectRunningBrowserState([spec], options.runningBrowsers);
    const dirs = resolveSpecUserDataDirs(spec);
    const existing = dirs.find((d) => fs.existsSync(d));
    const chosenDir = existing || dirs[0] || null;
    return [
      {
        browser: spec.id,
        browserName: spec.name,
        spec,
        userDataDir: chosenDir,
        running: runningState.running.has(spec.id),
        runningKnown: runningState.known,
        isDefaultBrowser: Boolean(defaultBrowserInfo.browser && spec.id === defaultBrowserInfo.browser),
        hasJobrightActivity: detectJobrightActivityInUserDataDir(existing || null),
        appInstalled: detectAppInstalled(spec, isCustomCatalog),
        lastActivityMs: getBrowserLastActivityMs(existing || null),
        inApp: false,
        custom: Boolean(spec.custom),
      },
    ];
  }

  const runningState = detectRunningBrowserState(catalog, options.runningBrowsers);

  const targets = [];
  for (const spec of catalog) {
    const dirs = resolveSpecUserDataDirs(spec);
    const existing = dirs.find((d) => {
      try {
        return fs.existsSync(d);
      } catch {
        return false;
      }
    });
    const isRunning = runningState.running.has(spec.id);
    const appInstalled = detectAppInstalled(spec, isCustomCatalog);
    // Include browsers that are running, have an installed desktop app (even before first launch),
    // or have a userDataDir when app installation state is unknown (e.g. Windows / custom catalog).
    // Skip stale leftover userDataDirs whose .app / binary is confirmed uninstalled.
    if (!isRunning && appInstalled === false) continue;
    if (!existing && !isRunning && appInstalled !== true) continue;
    targets.push({
      browser: spec.id,
      browserName: spec.name,
      spec,
      userDataDir: existing || dirs[0] || null,
      running: isRunning,
      runningKnown: runningState.known,
      isDefaultBrowser: Boolean(defaultBrowserInfo.browser && spec.id === defaultBrowserInfo.browser),
      hasJobrightActivity: detectJobrightActivityInUserDataDir(existing || null),
      appInstalled,
      lastActivityMs: getBrowserLastActivityMs(existing || null),
      inApp: false,
      custom: false,
    });
  }

  // Prioritize within running state: OS default browser > Google Chrome > Jobright activity > confirmed installed app > most recently used
  targets.sort((a, b) => {
    if (a.running !== b.running) return Number(b.running) - Number(a.running);
    if (a.isDefaultBrowser !== b.isDefaultBrowser) {
      return Number(b.isDefaultBrowser) - Number(a.isDefaultBrowser);
    }
    const aChrome = a.browser === 'chrome' ? 1 : 0;
    const bChrome = b.browser === 'chrome' ? 1 : 0;
    if (aChrome !== bChrome) return bChrome - aChrome;
    if (a.hasJobrightActivity !== b.hasJobrightActivity) {
      return Number(b.hasJobrightActivity) - Number(a.hasJobrightActivity);
    }
    const aApp = a.appInstalled === true ? 1 : 0;
    const bApp = b.appInstalled === true ? 1 : 0;
    if (aApp !== bApp) return bApp - aApp;
    return (b.lastActivityMs || 0) - (a.lastActivityMs || 0);
  });
  return targets;
}

function listCandidateProfiles(userDataDir) {
  if (!userDataDir) return { profiles: [], activeProfileName: null, lastUsedProfile: null, accessDenied: false };
  let exists = false;
  try {
    exists = fs.existsSync(userDataDir);
  } catch {
    return { profiles: [], activeProfileName: null, lastUsedProfile: null, accessDenied: true };
  }
  if (!exists) return { profiles: [], activeProfileName: null, lastUsedProfile: null, accessDenied: false };

  const localState = readJsonSafe(path.join(userDataDir, 'Local State'));
  const lastUsed =
    typeof localState?.profile?.last_used === 'string' ? localState.profile.last_used.trim() : '';
  const lastActiveList = Array.isArray(localState?.profile?.last_active_profiles)
    ? localState.profile.last_active_profiles
        .filter((item) => typeof item === 'string' && item.trim())
        .map((item) => item.trim())
    : [];

  let entries;
  try {
    entries = fs.readdirSync(userDataDir, { withFileTypes: true });
  } catch (err) {
    const code = err && typeof err === 'object' ? err.code : '';
    if (code === 'EPERM' || code === 'EACCES') {
      return { profiles: [], activeProfileName: null, lastUsedProfile: null, accessDenied: true };
    }
    return { profiles: [], activeProfileName: null, lastUsedProfile: null, accessDenied: false };
  }
  const existingDirs = new Set(entries.filter((e) => e.isDirectory()).map((e) => e.name));
  const isIgnorableProfile = (name) => /^(?:guest(?:\s+profile)?|system\s+profile)$/i.test(String(name || '').trim());

  const ordered = [];
  const addIfPresent = (name) => {
    if (name && !isIgnorableProfile(name) && existingDirs.has(name) && !ordered.includes(name)) {
      ordered.push(name);
    }
  };

  addIfPresent(lastUsed);
  for (const activeName of lastActiveList) addIfPresent(activeName);
  addIfPresent('Default');
  const otherProfiles = [...existingDirs]
    .filter((name) => /^Profile \d+$/i.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (const p of otherProfiles) addIfPresent(p);

  const lastUsedProfile =
    lastUsed && !isIgnorableProfile(lastUsed) && existingDirs.has(lastUsed) ? lastUsed : null;
  const activeProfileName =
    lastUsedProfile ||
    lastActiveList.find((name) => !isIgnorableProfile(name) && existingDirs.has(name)) ||
    ordered[0] ||
    null;

  return { profiles: ordered, activeProfileName, lastUsedProfile, accessDenied: false };
}

function compareVersions(a, b) {
  const pa = String(a || '')
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);
  const pb = String(b || '')
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return String(a || '').localeCompare(String(b || ''));
}

function findInstalledExtensionVersion(profileDir) {
  const extRoot = path.join(profileDir, 'Extensions', EXTENSION_ID);
  if (!fs.existsSync(extRoot)) return null;

  let subdirs;
  try {
    subdirs = fs.readdirSync(extRoot, { withFileTypes: true }).filter((d) => d.isDirectory());
  } catch {
    return null;
  }

  const foundVersions = [];
  for (const dir of subdirs) {
    const manifestPath = path.join(extRoot, dir.name, 'manifest.json');
    const manifest = readJsonSafe(manifestPath);
    if (!manifest || typeof manifest !== 'object') continue;
    const version =
      typeof manifest.version === 'string' && manifest.version.trim()
        ? manifest.version.trim()
        : dir.name;
    foundVersions.push(version);
  }

  if (!foundVersions.length) return null;
  foundVersions.sort(compareVersions);
  return foundVersions[foundVersions.length - 1];
}

export function isExtensionPrefDisabled(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (entry.state === 0) return true;
  if (Array.isArray(entry.disable_reasons) && entry.disable_reasons.length > 0) return true;
  if (typeof entry.disable_reasons === 'number' && entry.disable_reasons > 0) return true;
  return false;
}

function readExtensionPrefEntry(profileDir) {
  const candidates = [
    { name: 'Secure Preferences', path: path.join(profileDir, 'Secure Preferences'), rank: 2 },
    { name: 'Preferences', path: path.join(profileDir, 'Preferences'), rank: 1 },
  ];

  const hits = [];
  for (const cand of candidates) {
    const json = readJsonSafe(cand.path);
    const settings = json?.extensions?.settings;
    if (!settings || typeof settings !== 'object') continue;
    const entry = settings[EXTENSION_ID];
    if (!entry || typeof entry !== 'object') continue;
    let mtimeMs = 0;
    try {
      mtimeMs = fs.statSync(cand.path).mtimeMs || 0;
    } catch {
      mtimeMs = 0;
    }
    hits.push({ source: cand.name, entry, mtimeMs, rank: cand.rank });
  }

  if (!hits.length) return null;
  hits.sort((a, b) => {
    if (b.mtimeMs !== a.mtimeMs) return b.mtimeMs - a.mtimeMs;
    return b.rank - a.rank;
  });
  return hits[0];
}

function findUnpackedIntegratedAutofill(profileDir) {
  const candidates = [
    { name: 'Secure Preferences', path: path.join(profileDir, 'Secure Preferences'), rank: 2 },
    { name: 'Preferences', path: path.join(profileDir, 'Preferences'), rank: 1 },
  ];

  const hits = [];
  for (const cand of candidates) {
    const json = readJsonSafe(cand.path);
    const settings = json?.extensions?.settings;
    if (!settings || typeof settings !== 'object') continue;
    let mtimeMs = 0;
    try {
      mtimeMs = fs.statSync(cand.path).mtimeMs || 0;
    } catch {
      mtimeMs = 0;
    }
    for (const [extId, entry] of Object.entries(settings)) {
      if (!entry || typeof entry !== 'object' || extId === EXTENSION_ID) continue;
      if (entry.location !== 4) continue;
      const extPath = typeof entry.path === 'string' ? entry.path.trim() : '';
      let manifest = entry.manifest && typeof entry.manifest === 'object' ? entry.manifest : null;
      if (!manifest && extPath && path.isAbsolute(extPath)) {
        manifest = readJsonSafe(path.join(extPath, 'manifest.json'));
      }
      if (!manifest || typeof manifest !== 'object') continue;
      const name = typeof manifest.name === 'string' ? manifest.name : '';
      if (!/^jobright\s+autofill/i.test(name) || /bridge/i.test(name)) continue;
      const version =
        typeof manifest.version === 'string' && manifest.version.trim()
          ? manifest.version.trim()
          : '0.0.0';
      const perms = Array.isArray(manifest.permissions) ? manifest.permissions : [];
      const isDisabled = isExtensionPrefDisabled(entry);
      hits.push({
        source: cand.name,
        extensionId: extId,
        version,
        isDisabled,
        hasDebugger: perms.includes('debugger'),
        unpacked: true,
        mtimeMs,
        rank: cand.rank,
      });
    }
  }

  if (!hits.length) return null;
  hits.sort((a, b) => {
    if (a.isDisabled !== b.isDisabled) return a.isDisabled ? 1 : -1;
    if (a.hasDebugger !== b.hasDebugger) return b.hasDebugger ? 1 : -1;
    if (b.mtimeMs !== a.mtimeMs) return b.mtimeMs - a.mtimeMs;
    return b.rank - a.rank;
  });
  return hits[0];
}

function inspectUserDataDir(userDataDir) {
  const {
    profiles: profileNames,
    activeProfileName,
    lastUsedProfile,
    accessDenied,
  } = listCandidateProfiles(userDataDir);
  if (accessDenied) {
    return {
      status: 'unreadable',
      accessDenied: true,
      installed: false,
      enabled: false,
      version: null,
      activeProfile: null,
      nextAction: 'launch_or_check_outside_sandbox',
      profiles: [],
    };
  }
  const profiles = [];

  for (const profileName of profileNames) {
    const profileDir = path.join(userDataDir, profileName);
    const unpacked = findUnpackedIntegratedAutofill(profileDir);
    const version = findInstalledExtensionVersion(profileDir);

    if (unpacked && !unpacked.isDisabled) {
      const supported = isExtensionVersionSupported(unpacked.version);
      profiles.push({
        profile: profileName,
        installed: true,
        enabled: true,
        status: supported ? 'ready' : 'outdated',
        ...(supported ? {} : { outdated: true, minVersion: MIN_EXTENSION_VERSION }),
        version: unpacked.version,
        extensionId: unpacked.extensionId,
        unpacked: true,
        hasDebugger: unpacked.hasDebugger,
        preferenceSource: unpacked.source,
      });
      continue;
    }

    if (!version) {
      if (unpacked) {
        profiles.push({
          profile: profileName,
          installed: true,
          enabled: false,
          status: 'disabled',
          version: unpacked.version,
          extensionId: unpacked.extensionId,
          unpacked: true,
          hasDebugger: unpacked.hasDebugger,
          preferenceSource: unpacked.source,
        });
      } else {
        profiles.push({
          profile: profileName,
          installed: false,
          enabled: false,
          status: 'missing',
        });
      }
      continue;
    }

    const pref = readExtensionPrefEntry(profileDir);
    const isDisabled = isExtensionPrefDisabled(pref?.entry);
    const supported = isExtensionVersionSupported(version);
    const profileStatus = isDisabled ? 'disabled' : supported ? 'ready' : 'outdated';
    profiles.push({
      profile: profileName,
      installed: true,
      enabled: !isDisabled,
      status: profileStatus,
      ...(profileStatus === 'outdated' ? { outdated: true, minVersion: MIN_EXTENSION_VERSION } : {}),
      version,
      ...(pref ? { preferenceSource: pref.source } : {}),
    });
  }

  // Strictly evaluate the active profile (from Local State `profile.last_used` / `last_active_profiles`,
  // falling back to Default / first profile) rather than aggregating across inactive profiles.
  // Opening a URL in this browser lands in its active profile, so an extension in an unused profile must not
  // falsely mark the browser `ready`.
  const targetProfile =
    (activeProfileName ? profiles.find((p) => p.profile === activeProfileName) : null) ||
    profiles[0] ||
    null;
  const otherReadyProfiles = profiles
    .filter((p) => p.status === 'ready' && (!targetProfile || p.profile !== targetProfile.profile))
    .map((p) => p.profile);
  const profileMeta = {
    ...(lastUsedProfile ? { lastUsedProfile } : {}),
    ...(otherReadyProfiles.length ? { otherReadyProfiles } : {}),
  };

  if (targetProfile?.status === 'ready') {
    return {
      status: 'ready',
      outdated: false,
      minVersion: MIN_EXTENSION_VERSION,
      installed: true,
      enabled: true,
      version: targetProfile.version,
      activeProfile: targetProfile.profile,
      ...(targetProfile.unpacked ? { unpacked: true, extensionId: targetProfile.extensionId } : {}),
      ...profileMeta,
      nextAction: 'none',
      profiles,
    };
  }

  if (targetProfile?.status === 'outdated') {
    return {
      status: 'outdated',
      outdated: true,
      minVersion: MIN_EXTENSION_VERSION,
      installed: true,
      enabled: true,
      version: targetProfile.version,
      activeProfile: targetProfile.profile,
      ...(targetProfile.unpacked ? { unpacked: true, extensionId: targetProfile.extensionId } : {}),
      ...profileMeta,
      nextAction: 'update_extension',
      profiles,
    };
  }

  if (targetProfile?.status === 'disabled') {
    return {
      status: 'disabled',
      outdated: false,
      minVersion: MIN_EXTENSION_VERSION,
      installed: true,
      enabled: false,
      version: targetProfile.version,
      activeProfile: targetProfile.profile,
      ...(targetProfile.unpacked ? { unpacked: true, extensionId: targetProfile.extensionId } : {}),
      ...profileMeta,
      nextAction: 'enable_extension',
      profiles,
    };
  }

  return {
    status: 'missing',
    outdated: false,
    minVersion: MIN_EXTENSION_VERSION,
    installed: false,
    enabled: false,
    version: null,
    activeProfile: targetProfile?.profile || null,
    ...profileMeta,
    nextAction: 'install_from_store',
    profiles,
  };
}

export function checkExtensionStatus(options = {}) {
  const catalog = Array.isArray(options.browserCatalog) ? options.browserCatalog : CHROMIUM_BROWSERS;
  const defaultBrowserInfo = detectDefaultBrowser({
    overrideDefaultBrowser: options.overrideDefaultBrowser,
    defaultBrowser: options.defaultBrowser,
    platform: options.platform,
    catalog,
  });
  const targets = resolveBrowserTargets(options);

  if (targets.length === 1 && targets[0].inApp) {
    const t = targets[0];
    return {
      extensionId: EXTENSION_ID,
      storeUrl: STORE_URL,
      manageUrl: MANAGE_URL,
      wakeUrl: WAKE_URL,
      loginUrl: LOGIN_URL,
      defaultBrowser: defaultBrowserInfo.browser,
      defaultBrowserIsChromium: defaultBrowserInfo.isChromium,
      browserAlignedWithDefault: false,
      browser: t.browser,
      browserName: t.browserName,
      running: true,
      runningKnown: true,
      needsBrowserLaunch: false,
      inAppBrowser: true,
      userDataDir: null,
      status: 'unknown_in_app',
      installed: false,
      enabled: false,
      version: null,
      activeProfile: null,
      nextAction: 'install_in_current_browser',
      profiles: [],
      detectedBrowsers: [
        {
          browser: t.browser,
          browserName: t.browserName,
          running: true,
          isDefaultBrowser: false,
          hasJobrightActivity: false,
          inAppBrowser: true,
          status: 'unknown_in_app',
          userDataDir: null,
        },
      ],
    };
  }

  if (targets.length === 1 && targets[0].custom && !targets[0].userDataDir) {
    const t = targets[0];
    return {
      extensionId: EXTENSION_ID,
      storeUrl: STORE_URL,
      manageUrl: MANAGE_URL,
      loginUrl: LOGIN_URL,
      browser: t.browser,
      browserName: t.browserName,
      running: Boolean(t.running),
      runningKnown: Boolean(t.runningKnown),
      needsBrowserLaunch: false,
      inAppBrowser: false,
      customBrowser: true,
      userDataDir: null,
      status: 'unknown_custom_browser',
      installed: false,
      enabled: false,
      version: null,
      activeProfile: null,
      nextAction: 'verify_extension_and_sign_in',
      profiles: [],
      detectedBrowsers: [
        {
          browser: t.browser,
          browserName: t.browserName,
          running: Boolean(t.running),
          runningKnown: Boolean(t.runningKnown),
          customBrowser: true,
          status: 'unknown_custom_browser',
          userDataDir: null,
        },
      ],
    };
  }

  const inspected = targets.map((t) => {
    const res = inspectUserDataDir(t.userDataDir);
    return {
      ...t,
      ...res,
    };
  });

  const detectedBrowsers = inspected.map((item) => ({
    browser: item.browser,
    browserName: item.browserName,
    running: item.running,
    runningKnown: item.runningKnown,
    isDefaultBrowser: Boolean(item.isDefaultBrowser),
    hasJobrightActivity: Boolean(item.hasJobrightActivity),
    status: item.status,
    ...(item.accessDenied ? { accessDenied: true } : {}),
    installed: item.installed,
    enabled: item.enabled,
    version: item.version,
    activeProfile: item.activeProfile,
    userDataDir: item.userDataDir,
  }));

  // Browser selection priority (when --browser is not explicitly pinned):
  // 1. If OS default Chromium browser is already ready, keep OAuth & Autofill aligned there.
  // 2. Else if Google Chrome is already ready (running or closed), prefer Google Chrome by default.
  // 3. Else if another running Chromium browser is already ready AND has Jobright activity, reuse it.
  // 4. Else if OS default Chromium browser is running AND has Jobright activity (user just did OAuth there),
  //    stay aligned with the default browser to avoid forcing re-login.
  // 5. Else if any other Chromium browser is already ready, reuse it.
  // 6. Else (no browser has a ready extension yet): prefer Google Chrome by default whenever Google Chrome
  //    is installed (even if another Chromium browser like Dia/Edge/Brave is running while Chrome is closed).
  // 7. Otherwise fall back across other installed Chromium browsers by status & activity.
  const isChrome = (i) => i.browser === 'chrome';
  const chosen =
    inspected.find((i) => i.isDefaultBrowser && i.status === 'ready') ||
    inspected.find((i) => isChrome(i) && i.status === 'ready' && i.running) ||
    inspected.find((i) => isChrome(i) && i.status === 'ready') ||
    inspected.find((i) => i.status === 'ready' && i.running && i.hasJobrightActivity) ||
    inspected.find(
      (i) => i.isDefaultBrowser && i.running && i.hasJobrightActivity && i.status !== 'unreadable'
    ) ||
    inspected.find((i) => i.status === 'ready' && i.running) ||
    inspected.find((i) => i.status === 'ready') ||
    inspected.find((i) => isChrome(i) && i.status !== 'unreadable') ||
    inspected.find((i) => i.status === 'outdated' && i.running) ||
    inspected.find((i) => i.status === 'outdated') ||
    inspected.find((i) => i.status === 'disabled' && i.running) ||
    inspected.find((i) => i.status === 'disabled') ||
    inspected.find((i) => i.status === 'missing' && i.running) ||
    inspected.find((i) => i.status === 'missing') ||
    inspected[0] ||
    null;

  if (!chosen) {
    return {
      extensionId: EXTENSION_ID,
      storeUrl: STORE_URL,
      manageUrl: MANAGE_URL,
      wakeUrl: WAKE_URL,
      loginUrl: LOGIN_URL,
      defaultBrowser: defaultBrowserInfo.browser,
      defaultBrowserIsChromium: defaultBrowserInfo.isChromium,
      browserAlignedWithDefault: false,
      browser: null,
      browserName: null,
      running: false,
      runningKnown: false,
      needsBrowserLaunch: false,
      inAppBrowser: false,
      userDataDir: null,
      status: 'no_chromium_browser',
      installed: false,
      enabled: false,
      version: null,
      activeProfile: null,
      nextAction: 'install_chromium_or_use_in_app_browser',
      profiles: [],
      detectedBrowsers: [],
    };
  }

  const needsBrowserLaunch = Boolean(
    chosen.status === 'ready' && chosen.runningKnown && !chosen.running && !chosen.inApp
  );
  const crossBrowserSignInHint =
    defaultBrowserInfo.browser && !defaultBrowserInfo.isChromium && chosen.browserName
      ? `Your OS default browser is ${defaultBrowserInfo.browser} (non-Chromium), so OAuth sign-in happened in ${defaultBrowserInfo.browser}. Please sign in to the same Jobright account inside ${chosen.browserName} so Jobright Autofill can connect.`
      : null;

  return {
    extensionId: chosen.extensionId || EXTENSION_ID,
    status: chosen.status,
    nextAction: needsBrowserLaunch ? 'launch_browser' : chosen.nextAction,
    ...(chosen.accessDenied
      ? {
          accessDenied: true,
          needsUnsandboxedRun: true,
          doNotOpenWake: true,
        }
      : {}),
    ...(chosen.unpacked ? { unpacked: true } : {}),
    ...(crossBrowserSignInHint ? { crossBrowserSignInHint } : {}),
    storeUrl: STORE_URL,
    manageUrl: chosen.extensionId
      ? `chrome://extensions/?id=${chosen.extensionId}`
      : MANAGE_URL,
    wakeUrl: WAKE_URL,
    loginUrl: LOGIN_URL,
    defaultBrowser: defaultBrowserInfo.browser,
    defaultBrowserIsChromium: defaultBrowserInfo.isChromium,
    browserAlignedWithDefault: Boolean(
      defaultBrowserInfo.browser && chosen.browser && chosen.browser === defaultBrowserInfo.browser
    ),
    browser: chosen.browser,
    browserName: chosen.browserName,
    running: Boolean(chosen.running),
    runningKnown: Boolean(chosen.runningKnown),
    needsBrowserLaunch,
    inAppBrowser: Boolean(chosen.inApp),
    userDataDir: chosen.userDataDir,
    outdated: chosen.status === 'outdated',
    minVersion: MIN_EXTENSION_VERSION,
    installed: chosen.installed,
    enabled: chosen.enabled,
    version: chosen.version,
    activeProfile: chosen.activeProfile,
    ...(chosen.lastUsedProfile ? { lastUsedProfile: chosen.lastUsedProfile } : {}),
    ...(Array.isArray(chosen.otherReadyProfiles) && chosen.otherReadyProfiles.length
      ? { otherReadyProfiles: chosen.otherReadyProfiles }
      : {}),
    profiles: chosen.profiles,
    detectedBrowsers,
  };
}

function getDarwinFrontmostBundleId() {
  if (process.platform !== 'darwin') return null;
  try {
    const out = execFileSync(
      'osascript',
      [
        '-e',
        'tell application "System Events" to get bundle identifier of first application process whose frontmost is true',
      ],
      { encoding: 'utf8', timeout: 1500, stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim();
    return /^[A-Za-z0-9._-]+$/.test(out) ? out : null;
  } catch {
    return null;
  }
}

function scheduleDarwinRestoreFrontmostApp(bundleId, targetBrowserId) {
  if (process.platform !== 'darwin' || !bundleId) return false;
  if (!/^[A-Za-z0-9._-]+$/.test(bundleId)) return false;
  if (targetBrowserId && mapDefaultBrowserIdentifier(bundleId) === targetBrowserId) return false;
  try {
    const child = spawn(
      'osascript',
      [
        '-e',
        'delay 0.4',
        '-e',
        `tell application id "${bundleId}" to activate`,
        '-e',
        'delay 0.8',
        '-e',
        `tell application id "${bundleId}" to activate`,
      ],
      { detached: true, stdio: 'ignore' }
    );
    child.on('error', () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}

function normalizeLaunchProfileDirectory(profileDirectory) {
  if (typeof profileDirectory !== 'string') return null;
  const trimmed = profileDirectory.trim();
  if (!trimmed || /^(?:guest profile|system profile|guest|system)$/i.test(trimmed)) return null;
  return trimmed;
}

function isColdBrowserLaunch(check) {
  return Boolean(check && check.runningKnown && !check.running && !check.inAppBrowser);
}

export function buildDarwinOpenArgs(
  appName,
  url,
  { background = false, profileDirectory = null, launchBrowser = false } = {}
) {
  const args = [];
  if (background) args.push('-g');
  args.push('-a', appName);
  const safeProfile = launchBrowser ? normalizeLaunchProfileDirectory(profileDirectory) : null;
  if (safeProfile) {
    // Only pass --args on cold launch so Chrome skips the multi-profile Profile Picker window
    // and opens directly in the target profile; when Chrome is already running, macOS `open`
    // routes the URL directly without `--args`.
    args.push('--args', `--profile-directory=${safeProfile}`, url);
  } else {
    args.push(url);
  }
  return args;
}

export function openInBrowser(
  url,
  {
    browser,
    browserSpec,
    dryRun = false,
    background = false,
    profileDirectory = null,
    launchBrowser = false,
  } = {}
) {
  const spec = browserSpec || (browser ? findBrowserSpec(browser) : null);
  const isInternalUrl = url.startsWith('chrome://') || url.startsWith('edge://');
  const useBackground = Boolean(background) && !isInternalUrl && !isExtensionStoreInstallUrl(url);
  const launchProfile = launchBrowser ? normalizeLaunchProfileDirectory(profileDirectory) : null;

  if (spec?.inApp) {
    return {
      opened: false,
      dryRun: Boolean(dryRun),
      background: useBackground,
      manualRequired: true,
      inAppBrowser: true,
      browser: spec.id,
      browserName: spec.name,
      url,
      method: 'in_app_manual',
    };
  }

  if (dryRun) {
    return {
      opened: true,
      dryRun: true,
      background: useBackground,
      url,
      ...(spec ? { browser: spec.id, browserName: spec.name } : {}),
      ...(launchProfile ? { profileDirectory: launchProfile } : {}),
    };
  }

  if (process.platform === 'darwin') {
    const appName = spec?.darwinApp || null;
    if (isInternalUrl) {
      if (appName) {
        try {
          execFileSync('osascript', [
            '-e',
            `tell application "${appName.replace(/"/g, '\\"')}" to activate`,
            '-e',
            `tell application "${appName.replace(/"/g, '\\"')}" to open location "${url}"`,
          ]);
          return {
            opened: true,
            dryRun: false,
            background: false,
            url,
            browser: spec.id,
            browserName: spec.name,
            method: 'osascript',
          };
        } catch {
          return {
            opened: false,
            dryRun: false,
            background: false,
            manualRequired: true,
            url,
            browser: spec.id,
            browserName: spec.name,
            method: 'manual_extensions_url',
          };
        }
      }
      return {
        opened: false,
        dryRun: false,
        background: false,
        manualRequired: true,
        url,
        method: 'manual_extensions_url',
      };
    }

    const prevFrontmostBundleId = useBackground ? getDarwinFrontmostBundleId() : null;

    if (appName) {
      try {
        const darwinArgs = buildDarwinOpenArgs(appName, url, {
          background: useBackground,
          profileDirectory: launchProfile,
          launchBrowser,
        });
        execFileSync('open', darwinArgs);
        if (useBackground && prevFrontmostBundleId) {
          scheduleDarwinRestoreFrontmostApp(prevFrontmostBundleId, spec?.id);
        }
        return {
          opened: true,
          dryRun: false,
          background: useBackground,
          url,
          browser: spec.id,
          browserName: spec.name,
          ...(launchProfile ? { profileDirectory: launchProfile } : {}),
          method: useBackground ? 'open_app_background' : 'open_app',
        };
      } catch {
        // Never fall back to system default browser (which may be Safari) for Chrome Web Store install URLs
        if (isExtensionStoreInstallUrl(url)) {
          return {
            opened: false,
            dryRun: false,
            background: false,
            manualRequired: true,
            url,
            browser: spec.id,
            browserName: spec.name,
            method: 'manual_store_url',
          };
        }
        // Fallback to system default browser for standard web URLs if the detected profile's .app bundle is missing
        try {
          execFileSync('open', useBackground ? ['-g', url] : [url]);
          if (useBackground && prevFrontmostBundleId) {
            scheduleDarwinRestoreFrontmostApp(prevFrontmostBundleId, spec?.id);
          }
          return {
            opened: true,
            dryRun: false,
            background: useBackground,
            url,
            browser: spec.id,
            browserName: spec.name,
            method: useBackground ? 'open_default_fallback_background' : 'open_default_fallback',
          };
        } catch {
          return {
            opened: false,
            dryRun: false,
            background: useBackground,
            manualRequired: true,
            url,
            browser: spec.id,
            browserName: spec.name,
            method: 'manual_open_url',
          };
        }
      }
    }

    // No specific browser pinned: open with the user's system default browser instead of forcing Chrome
    execFileSync('open', useBackground ? ['-g', url] : [url]);
    if (useBackground && prevFrontmostBundleId) {
      scheduleDarwinRestoreFrontmostApp(prevFrontmostBundleId, null);
    }
    return {
      opened: true,
      dryRun: false,
      background: useBackground,
      url,
      method: useBackground ? 'open_default_background' : 'open_default',
    };
  }

  if (process.platform === 'win32') {
    const resolvedExe = spec ? resolveWindowsBrowserExecutable(spec) : null;
    if (useBackground) {
      const targetExe = resolvedExe || spec?.winExe || null;
      if (targetExe) {
        try {
          const child = spawn('cmd', ['/c', 'start', '', '/min', targetExe, escapeWindowsCmdArg(url)], {
            detached: true,
            stdio: 'ignore',
            windowsHide: true,
          });
          child.on('error', () => {});
          child.unref();
          return {
            opened: true,
            dryRun: false,
            background: true,
            url,
            ...(spec ? { browser: spec.id, browserName: spec.name } : {}),
            method: 'cmd_start_app_background',
          };
        } catch {
          // fall through to standard open
        }
      } else {
        const child = spawn('cmd', ['/c', 'start', '', '/min', escapeWindowsCmdArg(url)], {
          detached: true,
          stdio: 'ignore',
          windowsHide: true,
        });
        child.on('error', () => {});
        child.unref();
        return {
          opened: true,
          dryRun: false,
          background: true,
          url,
          method: 'cmd_start_default_background',
        };
      }
    }
    if (resolvedExe) {
      try {
        const child = spawn(resolvedExe, [url], {
          detached: true,
          stdio: 'ignore',
          windowsHide: true,
        });
        child.on('error', () => {});
        child.unref();
        return {
          opened: true,
          dryRun: false,
          background: false,
          url,
          browser: spec.id,
          browserName: spec.name,
          method: 'win_direct_exe',
        };
      } catch {
        // fall through to cmd start
      }
    }
    if (spec?.winExe) {
      const child = spawn('cmd', ['/c', 'start', '', spec.winExe, escapeWindowsCmdArg(url)], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
      child.on('error', () => {});
      child.unref();
      return {
        opened: true,
        dryRun: false,
        background: false,
        url,
        browser: spec.id,
        browserName: spec.name,
        method: 'cmd_start_app',
      };
    }
    if (isInternalUrl) {
      return {
        opened: false,
        dryRun: false,
        background: false,
        manualRequired: true,
        url,
        method: 'manual_extensions_url',
      };
    }
    const child = spawn('cmd', ['/c', 'start', '', escapeWindowsCmdArg(url)], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.on('error', () => {});
    child.unref();
    return { opened: true, dryRun: false, background: false, url, method: 'cmd_start_default' };
  }

  const linuxCandidates = spec?.linuxBins?.length
    ? [...spec.linuxBins, ...(isInternalUrl ? [] : ['xdg-open'])]
    : isInternalUrl
      ? ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'brave-browser', 'microsoft-edge']
      : ['xdg-open', 'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'brave-browser', 'microsoft-edge'];

  for (const bin of linuxCandidates) {
    const resolvedBin = resolveLinuxExecutable(bin);
    if (!resolvedBin) continue;
    try {
      const child = spawn(resolvedBin, [url], {
        detached: true,
        stdio: 'ignore',
      });
      child.on('error', () => {});
      child.unref();
      return {
        opened: true,
        dryRun: false,
        background: useBackground,
        url,
        ...(spec ? { browser: spec.id, browserName: spec.name } : {}),
        method: bin,
      };
    } catch {
      // try next candidate
    }
  }
  return {
    opened: false,
    dryRun: false,
    background: useBackground,
    manualRequired: true,
    url,
    ...(spec ? { browser: spec.id, browserName: spec.name } : {}),
    method: isInternalUrl ? 'manual_extensions_url' : 'manual_open_url',
  };
}

/** Backwards-compatible alias for openInBrowser. */
export function openInChrome(url, opts = {}) {
  return openInBrowser(url, opts);
}

function isBridgeWakeUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return /\/bridge\/wake(?:\/|$)/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function isDisallowedProfileWakeUrl(parsed) {
  const host = parsed.hostname.toLowerCase();
  const isJobrightHost = ACTIVE_JOBRIGHT_DOMAINS.some(
    (domain) => host === domain || host.endsWith(`.${domain}`)
  );
  if (!isJobrightHost) return false;
  return /^\/(?:jobs\/)?profile(?:\/|$)/i.test(parsed.pathname);
}

function sanitizeWakeUrl(rawUrl) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (isDisallowedProfileWakeUrl(parsed)) return null;
    if (parsed.protocol === 'https:') return parsed.toString();
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

const PRESIGNED_URL_PARAM_RE =
  /^(?:x-amz-|x-goog-|sig$|signature$|token$|expires$|se$|sp$|sv$|sr$)/i;

export function appendMcpWakeTrackingParam(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (isBridgeWakeUrl(parsed.toString())) return parsed.toString();
    for (const key of parsed.searchParams.keys()) {
      if (key.toLowerCase() === 'jr_source') return parsed.toString();
      if (PRESIGNED_URL_PARAM_RE.test(key)) return parsed.toString();
    }
    parsed.searchParams.set('jr_source', 'mcp');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function resolveWakeUrlAndMode(jobUrl, wakeUrl) {
  const safeJobUrl = sanitizeWakeUrl(jobUrl);
  if (safeJobUrl) {
    const isBridge = isBridgeWakeUrl(safeJobUrl);
    return {
      url: isBridge ? safeJobUrl : appendMcpWakeTrackingParam(safeJobUrl),
      wakeMode: isBridge ? 'bridge_wake' : 'job_url',
    };
  }
  const safeWakeUrl = sanitizeWakeUrl(wakeUrl);
  if (safeWakeUrl) {
    const isBridge = isBridgeWakeUrl(safeWakeUrl);
    return {
      url: isBridge ? safeWakeUrl : appendMcpWakeTrackingParam(safeWakeUrl),
      wakeMode: isBridge ? 'bridge_wake' : 'job_url',
    };
  }
  return {
    url: WAKE_URL,
    wakeMode: 'bridge_wake',
  };
}

function resolveWakeBackground(options, wakeTarget = 'wake') {
  if (wakeTarget === 'login') {
    return options?.background === true;
  }
  if (options?.foreground === true || options?.background === false) {
    return false;
  }
  return true;
}

function resolveTargetUrl(target, checkResult, wakeUrl, jobUrl) {
  const resolvedWake = resolveWakeUrlAndMode(jobUrl, wakeUrl).url;
  if (target === 'store') return STORE_URL;
  if (target === 'extensions') return checkResult.manageUrl || MANAGE_URL;
  if (target === 'login') return LOGIN_URL;
  if (target === 'wake') return resolvedWake;
  if (checkResult.status === 'ready') return resolvedWake;
  if (checkResult.status === 'unreadable') return resolvedWake;
  if (checkResult.status === 'disabled' || checkResult.status === 'outdated') {
    return checkResult.manageUrl || MANAGE_URL;
  }
  return STORE_URL;
}

async function waitForBrowserRunning(checkOpts, { timeoutSec = 15, intervalMs = 500, settleMs = 2500 } = {}) {
  const startedAt = Date.now();
  const maxWaitSec = Math.min(Math.max(0, timeoutSec), 15);
  const deadline = startedAt + maxWaitSec * 1000;
  let latest = checkExtensionStatus(checkOpts);
  while (!latest.running && latest.runningKnown && Date.now() < deadline) {
    const remaining = deadline - Date.now();
    await sleep(Math.min(intervalMs, Math.max(20, remaining)));
    latest = checkExtensionStatus(checkOpts);
  }
  if (settleMs > 0) {
    await sleep(settleMs);
    latest = checkExtensionStatus(checkOpts);
  }
  return {
    latest,
    waitedMs: Date.now() - startedAt,
  };
}

export async function waitForExtensionReady(options = {}) {
  const timeoutSec =
    typeof options.timeoutSec === 'number' && options.timeoutSec >= 0 ? options.timeoutSec : 60;
  const intervalMs =
    typeof options.intervalMs === 'number' && options.intervalMs >= 50 ? options.intervalMs : 1500;
  const settleMs =
    typeof options.settleMs === 'number' && options.settleMs >= 0 ? options.settleMs : 800;

  const checkOpts = {
    userDataDir: options.userDataDir,
    browser: options.browser,
    browserCatalog: options.browserCatalog,
    runningBrowsers: options.runningBrowsers,
    defaultBrowser: options.defaultBrowser,
    overrideDefaultBrowser: options.overrideDefaultBrowser,
    platform: options.platform,
  };

  const startedAt = Date.now();
  const initial = checkExtensionStatus(checkOpts);
  if (initial.status === 'ready') {
    return {
      ...initial,
      ready: true,
      timedOut: false,
      waitedMs: 0,
    };
  }
  if (
    initial.inAppBrowser ||
    initial.status === 'unknown_custom_browser' ||
    initial.status === 'no_chromium_browser' ||
    initial.status === 'unreadable'
  ) {
    return {
      ...initial,
      ready: false,
      timedOut: false,
      ...(initial.status === 'unreadable' ? { needsUnsandboxedRun: true } : { manualRequired: true }),
      waitedMs: 0,
    };
  }

  const deadline = startedAt + timeoutSec * 1000;
  let latest = initial;
  while (Date.now() < deadline) {
    const remaining = deadline - Date.now();
    await sleep(Math.min(intervalMs, Math.max(10, remaining)));
    latest = checkExtensionStatus(checkOpts);
    if (latest.status === 'ready') {
      if (settleMs > 0) await sleep(settleMs);
      return {
        ...latest,
        ready: true,
        timedOut: false,
        waitedMs: Date.now() - startedAt,
      };
    }
  }

  return {
    ...latest,
    ready: false,
    timedOut: true,
    waitedMs: Date.now() - startedAt,
  };
}

export async function runEnsure(options = {}) {
  const checkOpts = {
    userDataDir: options.userDataDir,
    browser: options.browser,
    browserCatalog: options.browserCatalog,
    runningBrowsers: options.runningBrowsers,
    defaultBrowser: options.defaultBrowser,
    overrideDefaultBrowser: options.overrideDefaultBrowser,
    platform: options.platform,
  };
  const launchIfNotRunning = options.launchIfNotRunning !== false;
  const shouldWake = Boolean(options.wake || options.openLogin || options.wakeUrl || options.jobUrl);
  const launchSettleMs =
    typeof options.launchSettleMs === 'number' && options.launchSettleMs >= 0
      ? options.launchSettleMs
      : 2500;
  const check = checkExtensionStatus(checkOpts);
  if (check.status === 'ready') {
    const shouldLaunchBrowser = Boolean(launchIfNotRunning && check.needsBrowserLaunch);
    if (!shouldLaunchBrowser && !shouldWake) {
      return {
        ...check,
        ready: true,
        alreadyReady: true,
        browserLaunched: false,
        wakeOpened: false,
        opened: false,
        openedUrl: null,
        timedOut: false,
        waitedMs: 0,
      };
    }

    const wakeTarget = options.target === 'login' ? 'login' : 'wake';
    const resolvedWake =
      wakeTarget === 'login'
        ? { url: LOGIN_URL, wakeMode: 'login' }
        : resolveWakeUrlAndMode(options.jobUrl, options.wakeUrl);
    const wakeTargetUrl = resolvedWake.url;
    const wakeBackground = resolveWakeBackground(options, wakeTarget);
    const chosenBrowser = options.browser || check.browser || undefined;
    const openRes = openInBrowser(wakeTargetUrl, {
      browser: chosenBrowser,
      dryRun: Boolean(options.dryRun),
      background: wakeBackground,
      profileDirectory: check.activeProfile || null,
      launchBrowser: shouldLaunchBrowser,
    });

    let latest = check;
    let waitedMs = 0;
    if (!options.dryRun && openRes.opened && options.wait) {
      if (shouldLaunchBrowser) {
        const waited = await waitForBrowserRunning(checkOpts, {
          timeoutSec: typeof options.timeoutSec === 'number' ? options.timeoutSec : 15,
          intervalMs:
            typeof options.intervalMs === 'number' && options.intervalMs >= 50
              ? Math.min(options.intervalMs, 500)
              : 500,
          settleMs: launchSettleMs,
        });
        latest = waited.latest;
        waitedMs = waited.waitedMs;
      } else if (launchSettleMs > 0) {
        const startedAt = Date.now();
        await sleep(launchSettleMs);
        waitedMs = Date.now() - startedAt;
      }
    }

    return {
      ...latest,
      ready: true,
      alreadyReady: !shouldLaunchBrowser,
      browserLaunched: Boolean(shouldLaunchBrowser && openRes.opened),
      wakeOpened: Boolean(openRes.opened),
      wakeMode: resolvedWake.wakeMode,
      background: Boolean(openRes.background),
      ...(openRes.profileDirectory ? { profileDirectory: openRes.profileDirectory } : {}),
      ...(openRes.method ? { openMethod: openRes.method } : {}),
      opened: openRes.opened,
      ...(openRes.manualRequired ? { manualRequired: true } : {}),
      openedUrl: wakeTargetUrl,
      dryRun: Boolean(options.dryRun),
      timedOut: false,
      waitedMs,
      nextAction: shouldLaunchBrowser ? 'retry_or_sign_in' : 'verify_login_and_retry',
    };
  }

  if (check.status === 'no_chromium_browser') {
    return {
      ...check,
      ready: false,
      alreadyReady: false,
      browserLaunched: false,
      wakeOpened: false,
      opened: false,
      manualRequired: true,
      openedUrl: null,
      dryRun: Boolean(options.dryRun),
      timedOut: false,
      waitedMs: 0,
      nextAction: 'install_chromium_or_use_in_app_browser',
    };
  }

  if (check.status === 'unreadable') {
    return {
      ...check,
      ready: false,
      alreadyReady: false,
      browserLaunched: false,
      wakeOpened: false,
      opened: false,
      needsUnsandboxedRun: true,
      manualRequired: false,
      openedUrl: null,
      dryRun: Boolean(options.dryRun),
      timedOut: false,
      waitedMs: 0,
      nextAction: 'run_outside_sandbox',
    };
  }

  const customWakeTarget = options.target === 'login' ? 'login' : 'wake';
  const isCustomWake = check.status === 'unknown_custom_browser' && shouldWake;
  const customResolvedWake =
    customWakeTarget === 'login'
      ? { url: LOGIN_URL, wakeMode: 'login' }
      : resolveWakeUrlAndMode(options.jobUrl, options.wakeUrl);
  const targetUrl = isCustomWake
    ? customResolvedWake.url
    : resolveTargetUrl(options.target || 'auto', check, options.wakeUrl, options.jobUrl);
  const targetBackground = isCustomWake ? resolveWakeBackground(options, customWakeTarget) : false;
  const chosenBrowser = options.browser || check.browser || undefined;
  const openRes = openInBrowser(targetUrl, {
    browser: chosenBrowser,
    dryRun: Boolean(options.dryRun),
    background: targetBackground,
    profileDirectory: check.activeProfile || null,
    launchBrowser: isColdBrowserLaunch(check),
  });

  if (!options.wait || check.inAppBrowser || check.status === 'unknown_custom_browser') {
    return {
      ...check,
      ready: false,
      alreadyReady: false,
      browserLaunched: false,
      wakeOpened: Boolean(isCustomWake && openRes.opened),
      ...(isCustomWake ? { wakeMode: customResolvedWake.wakeMode } : {}),
      background: Boolean(openRes.background),
      ...(openRes.profileDirectory ? { profileDirectory: openRes.profileDirectory } : {}),
      ...(openRes.method ? { openMethod: openRes.method } : {}),
      opened: openRes.opened,
      ...(openRes.manualRequired || check.status === 'unknown_custom_browser'
        ? { manualRequired: true }
        : {}),
      openedUrl: targetUrl,
      dryRun: Boolean(options.dryRun),
      timedOut: false,
      waitedMs: 0,
    };
  }

  const waited = await waitForExtensionReady(options);
  let wakeOpened = false;
  let wakeOpenedUrl = null;
  let wakeMode = null;
  let wakeBackground = null;
  if (waited.ready && shouldWake) {
    const wakeTarget = options.target === 'login' ? 'login' : 'wake';
    const resolvedWake =
      wakeTarget === 'login'
        ? { url: LOGIN_URL, wakeMode: 'login' }
        : resolveWakeUrlAndMode(options.jobUrl, options.wakeUrl);
    const nextWakeUrl = resolvedWake.url;
    const useWakeBg = resolveWakeBackground(options, wakeTarget);
    const wakeRes = openInBrowser(nextWakeUrl, {
      browser: options.browser || waited.browser || chosenBrowser,
      dryRun: Boolean(options.dryRun),
      background: useWakeBg,
    });
    wakeOpened = Boolean(wakeRes.opened);
    wakeOpenedUrl = nextWakeUrl;
    wakeMode = resolvedWake.wakeMode;
    wakeBackground = Boolean(wakeRes.background);
    if (!options.dryRun && wakeOpened && launchSettleMs > 0) {
      await sleep(launchSettleMs);
    }
  }

  return {
    ...waited,
    alreadyReady: false,
    browserLaunched: Boolean(openRes.opened && check.runningKnown && !check.running),
    wakeOpened,
    ...(wakeOpenedUrl ? { wakeUrl: wakeOpenedUrl } : {}),
    ...(wakeMode ? { wakeMode } : {}),
    ...(wakeBackground !== null ? { wakeBackground } : {}),
    background: Boolean(openRes.background),
    ...(openRes.method ? { openMethod: openRes.method } : {}),
    opened: openRes.opened,
    ...(openRes.manualRequired ? { manualRequired: true } : {}),
    openedUrl: targetUrl,
    dryRun: Boolean(options.dryRun),
  };
}

function parseCliArgs(argv) {
  const [command = 'check', ...rest] = argv;
  const opts = {
    command,
    target: 'auto',
    wait: false,
    dryRun: false,
    wake: false,
    wakeUrl: undefined,
    jobUrl: undefined,
    background: undefined,
    foreground: false,
    launchIfNotRunning: true,
    timeoutSec: 60,
    intervalMs: 1500,
    settleMs: 800,
    launchSettleMs: 2500,
    userDataDir: undefined,
    browser: undefined,
  };

  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg === '--wait') opts.wait = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--wake' || arg === '--open-login') opts.wake = true;
    else if (arg === '--background') {
      opts.background = true;
      opts.foreground = false;
    } else if (arg === '--foreground') {
      opts.foreground = true;
      opts.background = false;
    } else if (arg === '--no-launch') opts.launchIfNotRunning = false;
    else if (arg === '--wake-url' && i + 1 < rest.length) opts.wakeUrl = rest[++i];
    else if (arg === '--job-url' && i + 1 < rest.length) opts.jobUrl = rest[++i];
    else if (arg === '--user-data-dir' && i + 1 < rest.length) opts.userDataDir = rest[++i];
    else if (arg === '--browser' && i + 1 < rest.length) opts.browser = rest[++i];
    else if (arg === '--target' && i + 1 < rest.length) opts.target = rest[++i];
    else if (arg === '--timeout' && i + 1 < rest.length) opts.timeoutSec = Number(rest[++i]);
    else if (arg === '--interval-ms' && i + 1 < rest.length) opts.intervalMs = Number(rest[++i]);
    else if (arg === '--settle-ms' && i + 1 < rest.length) opts.settleMs = Number(rest[++i]);
    else if (arg === '--launch-settle-ms' && i + 1 < rest.length) {
      opts.launchSettleMs = Number(rest[++i]);
    }
  }
  return opts;
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  let output;
  if (opts.command === 'check') {
    const res = checkExtensionStatus({ userDataDir: opts.userDataDir, browser: opts.browser });
    output = { ...res, ready: res.status === 'ready' };
  } else if (opts.command === 'open') {
    const check = checkExtensionStatus({ userDataDir: opts.userDataDir, browser: opts.browser });
    if (check.status === 'no_chromium_browser' && !opts.browser) {
      output = {
        ...check,
        ready: false,
        alreadyReady: false,
        opened: false,
        manualRequired: true,
        openedUrl: null,
      };
    } else if (opts.target === 'wake' && check.status !== 'ready') {
      output = {
        ...check,
        ready: false,
        alreadyReady: false,
        opened: false,
        doNotOpenWake: true,
        ...(check.status === 'unreadable' ? { needsUnsandboxedRun: true } : {}),
        openedUrl: null,
      };
    } else if (
      opts.target === 'auto' &&
      check.status === 'ready' &&
      !check.needsBrowserLaunch &&
      !opts.wake &&
      !opts.wakeUrl &&
      !opts.jobUrl
    ) {
      output = { ...check, ready: true, alreadyReady: true, opened: false, openedUrl: null };
    } else {
      const targetUrl = resolveTargetUrl(opts.target, check, opts.wakeUrl, opts.jobUrl);
      const isWakeOpen =
        opts.target === 'wake' ||
        (opts.target === 'auto' && check.status === 'ready' && (check.needsBrowserLaunch || opts.wake || opts.wakeUrl || opts.jobUrl));
      const useBackground = isWakeOpen
        ? resolveWakeBackground(opts, 'wake')
        : opts.background === true;
      const openRes = openInBrowser(targetUrl, {
        browser: opts.browser || check.browser || undefined,
        dryRun: opts.dryRun,
        background: useBackground,
        profileDirectory: check.activeProfile || null,
        launchBrowser: isColdBrowserLaunch(check),
      });
      output = {
        ...check,
        ready: check.status === 'ready',
        alreadyReady: false,
        ...(isWakeOpen ? { wakeMode: resolveWakeUrlAndMode(opts.jobUrl, opts.wakeUrl).wakeMode } : {}),
        ...openRes,
        openedUrl: targetUrl,
      };
    }
  } else if (opts.command === 'wait') {
    output = await waitForExtensionReady(opts);
  } else if (opts.command === 'ensure') {
    output = await runEnsure(opts);
  } else {
    throw new Error(`Unknown command: ${opts.command}. Use check | open | wait | ensure.`);
  }

  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
}

function isDirectExecution() {
  if (!process.argv[1]) return false;
  const normalizeForCompare = (p) => (process.platform === 'win32' ? p.toLowerCase() : p);
  try {
    return (
      normalizeForCompare(fs.realpathSync(fileURLToPath(import.meta.url))) ===
      normalizeForCompare(fs.realpathSync(process.argv[1]))
    );
  } catch {
    return (
      normalizeForCompare(path.resolve(fileURLToPath(import.meta.url))) ===
      normalizeForCompare(path.resolve(process.argv[1]))
    );
  }
}

if (isDirectExecution()) {
  main().catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
