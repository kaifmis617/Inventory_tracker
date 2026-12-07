// Static checks that run before anything else in CI.
// 1. Every inline <script> must parse (one syntax error blanks the whole app).
// 2. No personal data in the source (phone numbers, Gmail addresses): data belongs in the database.
// 3. No obvious secrets (API keys, tokens).
// 4. Scripts may only load from an allow-listed CDN.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const FILE = 'src/index.html';
const html = readFileSync(FILE, 'utf8');
const fail = [];

// 1. syntax
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) fail.push('No inline <script> found');
const dir = mkdtempSync(join(tmpdir(), 'it-'));
scripts.forEach((code, i) => {
  const f = join(dir, `script-${i}.js`);
  writeFileSync(f, code);
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { fail.push(`Inline script #${i + 1} has a syntax error:\n${String(e.stderr || e.message).trim()}`); }
});

// 2. personal data
const allowNumbers = new Set(['9876543210']); // placeholder shown in Public Verify
const lines = html.split('\n');
lines.forEach((line, n) => {
  for (const m of line.matchAll(/(?<![\w#.-])(?:\+?\d[\d ]{9,15}\d)(?![\w-])/g)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 13 && !allowNumbers.has(digits.slice(-10)) && !/^0+$/.test(digits))
      fail.push(`Line ${n + 1}: looks like a phone number (${m[0].trim()}). Keep real data out of the source.`);
  }
  for (const m of line.matchAll(/[A-Za-z0-9._%+-]+@(gmail|googlemail)\.com/gi))
    fail.push(`Line ${n + 1}: contains a Gmail address (${m[0]}). Keep real data out of the source.`);
});

// 3. secrets
const secretPatterns = [
  [/AKIA[0-9A-Z]{16}/, 'AWS access key'],
  [/ghp_[A-Za-z0-9]{36}/, 'GitHub token'],
  [/AIza[0-9A-Za-z_-]{35}/, 'Google API key'],
  [/sk-[A-Za-z0-9]{32,}/, 'API secret key'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'Private key'],
];
for (const [re, name] of secretPatterns) if (re.test(html)) fail.push(`Possible ${name} found in the source`);

// 4. external scripts
const allowedHosts = ['cdnjs.cloudflare.com'];
for (const m of html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)) {
  const host = new URL(m[1], 'https://local.invalid').host;
  if (host !== 'local.invalid' && !allowedHosts.includes(host)) fail.push(`Script from a host that is not allowed: ${m[1]}`);
}

if (fail.length) {
  console.error(`✗ ${fail.length} problem(s) in ${FILE}:\n\n- ` + fail.join('\n- '));
  process.exit(1);
}
console.log(`✓ ${FILE}: ${scripts.length} inline script(s) parse, no personal data, no secrets, external scripts allowed`);
