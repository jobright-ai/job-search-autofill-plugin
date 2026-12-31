#!/usr/bin/env node
/**
 * Standalone validator and packager for the Job Search by Jobright Claude plugin.
 * Zero external dependencies; requires Node.js >= 20 and `zip` (when packaging).
 *
 * Usage:
 *   node scripts/validate-and-package.mjs              # Validate only
 *   node scripts/validate-and-package.mjs --package    # Validate and build dist/claude-remote-plugin-v<version>.zip
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXPECTED_MCP_URL = 'https://agent.jobright.ai/mcp';
const EXPECTED_SKILLS = [
  'jobright-job-search',
  'jobright-onboarding',
  'jobright-autofill',
  'jobright-chrome-setup',
];
const EXPECTED_COMMANDS = ['autofill.md', 'search.md'];

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function shouldSkipEntry(name) {
  return (
    name === '.DS_Store' ||
    name === 'Thumbs.db' ||
    name === 'desktop.ini' ||
    name === '__MACOSX' ||
    name.startsWith('.env') ||
    name.endsWith('.map') ||
    name.endsWith('.d.ts') ||
    name.endsWith('.tsbuildinfo') ||
    /-zh\.md$/i.test(name)
  );
}

function copySafeRecursive(src, dest) {
  const stat = fs.lstatSync(src);
  assert.ok(!stat.isSymbolicLink(), `Refusing to package symlink: ${src}`);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (shouldSkipEntry(entry)) continue;
      copySafeRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    if (shouldSkipEntry(path.basename(src))) return;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function validateMarkdownFrontmatter(relPath) {
  const raw = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  assert.ok(match, `${relPath} must start with valid YAML frontmatter delimited by ---`);
  const fields = {};
  let inList = false;
  const lines = match[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (/^\s+-\s+\S/.test(line)) {
      assert.ok(inList, `${relPath} frontmatter line ${i + 1}: unexpected list item outside sequence`);
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9_-]+):(?:\s*(.*))?$/);
    assert.ok(kv, `${relPath} frontmatter line ${i + 1} is not valid YAML: ${line}`);
    const val = (kv[2] || '').trim();
    if (!val) {
      inList = true;
      continue;
    }
    inList = false;
    assert.ok(
      !/^[|>][+-]?\d*$/.test(val),
      `${relPath} frontmatter line ${i + 1}: use single-line scalar instead of block scalar (${val})`
    );
    const isQuoted = (val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"));
    if (!isQuoted) {
      assert.ok(
        !/:\s/.test(val) && !/\s#/.test(val),
        `${relPath} frontmatter line ${i + 1}: quote YAML scalar containing ": " or " #": ${line}`
      );
    }
    fields[kv[1]] = isQuoted ? val.slice(1, -1) : val;
  }
  return fields;
}

function validatePluginRepo() {
  const manifest = readJson('.claude-plugin/plugin.json');
  const marketplace = readJson('.claude-plugin/marketplace.json');
  const mcp = readJson('.mcp.json');

  assert.equal(manifest.name, 'jobright-job-search');
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/, `Invalid manifest version: ${manifest.version}`);
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.privacyPolicyUrl, 'https://jobright.ai/legal/privacy');
  assert.equal(manifest.commands, './commands/');
  assert.equal(manifest.skills, './skills/');
  assert.equal(manifest.mcpServers, './.mcp.json');

  assert.equal(marketplace.name, 'jobright-career-plugins');
  assert.equal(marketplace.metadata?.version, manifest.version);
  assert.equal(marketplace.plugins?.[0]?.name, manifest.name);
  assert.equal(marketplace.plugins?.[0]?.version, manifest.version);
  assert.equal(marketplace.plugins?.[0]?.source, './');

  const srv = mcp.mcpServers?.['jobright-job-search'];
  assert.ok(srv, '.mcp.json must define jobright-job-search');
  assert.equal(srv.type, 'http');
  assert.equal(srv.url, EXPECTED_MCP_URL);
  assert.equal(srv.headers, undefined, '.mcp.json must omit custom headers for Claude compatibility');

  assert.ok(fs.existsSync(path.join(ROOT, 'README.md')), 'Missing README.md');
  assert.ok(fs.existsSync(path.join(ROOT, 'LICENSE')), 'Missing LICENSE');
  assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'logo.svg')), 'Missing assets/logo.svg');

  const commandFiles = fs.readdirSync(path.join(ROOT, 'commands')).filter((f) => f.endsWith('.md')).sort();
  assert.deepEqual(commandFiles, EXPECTED_COMMANDS);
  for (const cmd of commandFiles) {
    validateMarkdownFrontmatter(path.join('commands', cmd));
  }

  const skillDirs = fs
    .readdirSync(path.join(ROOT, 'skills'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(skillDirs, [...EXPECTED_SKILLS].sort());
  for (const skill of skillDirs) {
    const relSkill = path.join('skills', skill, 'SKILL.md');
    assert.ok(fs.existsSync(path.join(ROOT, relSkill)), `Missing ${relSkill}`);
    const fm = validateMarkdownFrontmatter(relSkill);
    assert.equal(fm.name, skill, `${relSkill} name must match directory "${skill}"`);
    assert.ok(fm.name.length <= 64, `${relSkill} name must be <= 64 chars`);
    assert.ok(fm.description && fm.description.length <= 1024, `${relSkill} description must be <= 1024 chars`);
  }

  return { version: manifest.version, skills: skillDirs, commands: commandFiles };
}

function packagePluginZip(version) {
  const distDir = path.join(ROOT, 'dist');
  const stageDir = path.join(distDir, 'claude-remote-plugin');
  const zipName = `claude-remote-plugin-v${version}.zip`;
  const zipPath = path.join(distDir, zipName);
  const checksumPath = path.join(distDir, 'SHA256SUMS.txt');

  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.rmSync(zipPath, { force: true });
  fs.mkdirSync(path.join(stageDir, '.claude-plugin'), { recursive: true });

  fs.copyFileSync(
    path.join(ROOT, '.claude-plugin', 'plugin.json'),
    path.join(stageDir, '.claude-plugin', 'plugin.json')
  );
  fs.copyFileSync(path.join(ROOT, '.mcp.json'), path.join(stageDir, '.mcp.json'));
  copySafeRecursive(path.join(ROOT, 'commands'), path.join(stageDir, 'commands'));
  copySafeRecursive(path.join(ROOT, 'skills'), path.join(stageDir, 'skills'));
  copySafeRecursive(path.join(ROOT, 'assets'), path.join(stageDir, 'assets'));
  fs.copyFileSync(path.join(ROOT, 'README.md'), path.join(stageDir, 'README.md'));
  fs.copyFileSync(path.join(ROOT, 'LICENSE'), path.join(stageDir, 'LICENSE'));

  execFileSync('zip', ['-rq', zipPath, '.'], { cwd: stageDir });
  const digest = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
  fs.writeFileSync(checksumPath, `${digest}  ${zipName}\n`);

  return { zipName, zipPath, sha256: digest, checksumPath };
}

function main() {
  const shouldPackage = process.argv.includes('--package');
  const validated = validatePluginRepo();
  const result = { validated: true, ...validated };
  if (shouldPackage) {
    const pkg = packagePluginZip(validated.version);
    result.package = {
      zip: path.relative(ROOT, pkg.zipPath),
      checksumFile: path.relative(ROOT, pkg.checksumPath),
      sha256: pkg.sha256,
    };
  }
  console.log(JSON.stringify(result, null, 2));
}

main();
