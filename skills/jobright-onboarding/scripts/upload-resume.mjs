#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_BYTES = 10 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 120_000;

export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--url' || token === '-u') {
      args.url = argv[++i];
    } else if (token.startsWith('--url=')) {
      args.url = token.slice('--url='.length);
    } else if (token === '--file' || token === '-f') {
      args.file = argv[++i];
    } else if (token.startsWith('--file=')) {
      args.file = token.slice('--file='.length);
    } else if (token === '--name' || token === '-n') {
      args.name = argv[++i];
    } else if (token.startsWith('--name=')) {
      args.name = token.slice('--name='.length);
    } else if (token === '--timeout-ms') {
      args.timeoutMs = Number(argv[++i]);
    } else if (token.startsWith('--timeout-ms=')) {
      args.timeoutMs = Number(token.slice('--timeout-ms='.length));
    } else if (token === '--help' || token === '-h') {
      args.help = true;
    }
  }
  return args;
}

function validateUploadUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid --url: must be a valid HTTPS upload URL returned by initialize_profile.');
  }
  const isLoopback =
    parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost' || parsed.hostname === '::1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
    throw new Error('Invalid --url: upload URL must use HTTPS (or loopback HTTP in local dev).');
  }
  return parsed.toString();
}

export async function uploadLocalResumePdf({ url, file, name, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  if (!url || !file) {
    throw new Error('Usage: upload-resume.mjs --url "<uploadUrl>" --file "<path/to/resume.pdf>"');
  }

  const targetUrl = validateUploadUrl(url);
  const resolvedPath = path.resolve(file);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`PDF file not found: ${resolvedPath}`);
  }
  const stat = fs.statSync(resolvedPath);
  if (!stat.isFile()) {
    throw new Error(`Path is not a file: ${resolvedPath}`);
  }
  if (path.extname(resolvedPath).toLowerCase() !== '.pdf') {
    throw new Error('Resume file must have a .pdf extension.');
  }
  if (stat.size === 0) {
    throw new Error('Resume PDF file is empty.');
  }
  if (stat.size > MAX_BYTES) {
    throw new Error(`Resume PDF exceeds 10MB limit (${stat.size} bytes).`);
  }

  const buf = fs.readFileSync(resolvedPath);
  if (!buf.subarray(0, 1024).includes(Buffer.from('%PDF-', 'ascii'))) {
    throw new Error('Invalid PDF header (missing %PDF- within first 1024 bytes).');
  }

  const uploadFileName = (name && String(name).trim()) || path.basename(resolvedPath);
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buf)], { type: 'application/pdf' }), uploadFileName);
  form.append('file_name', uploadFileName);

  const effectiveTimeout =
    Number.isFinite(timeoutMs) && timeoutMs > 0 ? Math.min(timeoutMs, 180_000) : DEFAULT_TIMEOUT_MS;
  const response = await fetch(targetUrl, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(effectiveTimeout),
  });

  const rawText = await response.text();
  let parsedBody = null;
  try {
    parsedBody = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsedBody = null;
  }

  if (!response.ok) {
    const detail =
      parsedBody?.error_description ||
      parsedBody?.message ||
      parsedBody?.error ||
      `HTTP ${response.status}`;
    const err = new Error(`Resume upload failed (HTTP ${response.status}): ${detail}`);
    err.statusCode = response.status;
    err.responseBody = parsedBody ?? rawText;
    throw err;
  }

  return parsedBody ?? { ok: true, status: response.status };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write(
      'Usage: node upload-resume.mjs --url "<uploadUrl>" --file "<path/to/resume.pdf>" [--name "<fileName.pdf>"]\n'
    );
    return;
  }
  try {
    const result = await uploadLocalResumePdf(args);
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (err) {
    const payload = {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      ...(err && typeof err === 'object' && 'statusCode' in err ? { statusCode: err.statusCode } : {}),
    };
    process.stderr.write(`${JSON.stringify(payload, null, 2)}\n`);
    process.exitCode = 1;
  }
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
  void main();
}
