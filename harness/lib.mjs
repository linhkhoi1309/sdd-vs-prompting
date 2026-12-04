// Shared helpers for the harness. Node only, no shell scripts, so it runs the same on Windows, macOS and Linux.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const STARTER = path.join(ROOT, 'starter');
export const BRIEFS = path.join(ROOT, 'briefs');
export const PUBLIC_TESTS = path.join(ROOT, 'public-tests');
export const GRADER = path.join(ROOT, 'grader');
export const RUNS = path.join(ROOT, 'runs');
export const PILOTS = path.join(ROOT, 'pilots');
export const RESULTS = path.join(ROOT, 'results');
export const TMP = path.join(ROOT, '.tmp');

export const FEATURES = ['S', 'M'];
export const BASELINE_TAG = 'sdd-baseline';
export const FIX_ROUND_CAP = 3;
export const FIX_MESSAGE = (output) =>
  `npm test fails with:\n\n${output}\n\nFix it. Do not edit the tests.`;

/**
 * Live runs only. On Windows an agent sometimes stops its own test server with `taskkill /F /IM node.exe`,
 * which kills every node.exe, including the harness. Re-run this script under a renamed copy of node
 * (.tmp/sdd-node.exe) that such a command cannot match. If the parent is killed, the copy keeps running and
 * still saves the run. No effect on other systems, or when already running under the copy.
 */
export function surviveNodeTaskkill() {
  if (process.platform !== 'win32' || path.basename(process.execPath).toLowerCase() !== 'node.exe') return;
  const copy = path.join(TMP, 'sdd-node.exe');
  fs.mkdirSync(TMP, { recursive: true });
  if (!fs.existsSync(copy) || fs.statSync(copy).size !== fs.statSync(process.execPath).size) {
    fs.copyFileSync(process.execPath, copy);
  }
  const res = spawnSync(copy, [...process.execArgv, ...process.argv.slice(1)], { stdio: 'inherit' });
  process.exit(res.status ?? 1);
}

/** Minimal --key value / --flag parser. */
export function parseArgs(argv = process.argv.slice(2)) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) args[key] = true;
    else { args[key] = next; i++; }
  }
  return args;
}

export function die(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

/** Real executables we can spawn directly. Everything else (npm, npx, claude, specify) may be a .cmd shim on Windows. */
const DIRECT = new Set(['git', process.execPath]);

/** Quote one argument for cmd.exe (paths here can contain spaces, e.g. "Advanced Web Development"). */
const winQuote = (a) => (/[\s"&|<>^()]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a);

/**
 * Run a command synchronously. On Windows, .cmd shims need the shell, so their arguments are quoted.
 * Long text (prompts) goes through `input` (stdin), never argv.
 */
export function run(cmd, args = [], { cwd, input, allowFail = false, env } = {}) {
  const useShell = process.platform === 'win32' && !DIRECT.has(cmd);
  const res = spawnSync(useShell ? winQuote(cmd) : cmd, useShell ? args.map(winQuote) : args, {
    cwd,
    input,
    encoding: 'utf8',
    shell: useShell,
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, ...env },
  });
  if (res.error) throw res.error;
  if (res.status !== 0 && !allowFail) {
    throw new Error(`${cmd} ${args.join(' ')} exited ${res.status}\n${res.stdout}\n${res.stderr}`);
  }
  return { code: res.status, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
}

/** Copy a directory tree, skipping node_modules and .git. */
export function copyDir(src, dst) {
  fs.cpSync(src, dst, {
    recursive: true,
    filter: (p) => !path.relative(src, p).split(path.sep).some((s) => s === 'node_modules' || s === '.git'),
  });
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Stable JSON: sorted keys, so the same data always gives the same bytes. */
export function stableStringify(value) {
  const sort = (v) =>
    Array.isArray(v) ? v.map(sort)
      : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])]))
        : v;
  return `${JSON.stringify(sort(value), null, 2)}\n`;
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, stableStringify(value));
}

export function isInside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

export function runDirFor({ feature, arm, run: n, pilot }) {
  return path.join(pilot ? PILOTS : RUNS, feature, arm, String(n));
}

/** Git identity for work copies, so commits never depend on the machine's global config. */
const GIT_ID = ['-c', 'user.name=sdd-harness', '-c', 'user.email=harness@example.invalid', '-c', 'core.autocrlf=false'];

export function git(cwd, args, opts = {}) {
  return run('git', [...GIT_ID, ...args], { cwd, ...opts });
}

/** Commit everything in `dir` and tag it as the baseline the patch is taken against. */
export function commitBaseline(dir) {
  git(dir, ['init', '-q']);
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '--allow-empty', '-m', 'baseline: starter + public tests + tool scaffold']);
  git(dir, ['tag', '-f', BASELINE_TAG]);
  return git(dir, ['rev-parse', 'HEAD']).stdout.trim();
}

/** Everything the agent changed since the baseline, as a binary-safe patch. */
export function diffSinceBaseline(dir) {
  git(dir, ['add', '-A']);
  return git(dir, ['diff', '--cached', '--binary', BASELINE_TAG]).stdout;
}

export function starterCommit() {
  const res = git(ROOT, ['rev-parse', 'HEAD:starter'], { allowFail: true });
  return res.code === 0 ? res.stdout.trim() : 'uncommitted';
}

/**
 * Fresh working copy for one run: starter + this feature's public tests (+ npm ci).
 * The arm's tool scaffold is added by the caller before the baseline commit.
 */
export function makeWorkCopy(workDir, feature, { install = true } = {}) {
  if (isInside(workDir, ROOT)) die(`work dir must be outside the repo (the agent must not see grader/): ${workDir}`);
  if (fs.existsSync(workDir)) die(`work dir already exists: ${workDir}`);
  copyDir(STARTER, workDir);
  const pub = path.join(PUBLIC_TESTS, feature);
  for (const f of fs.readdirSync(pub).filter((f) => f.endsWith('.test.ts'))) {
    fs.copyFileSync(path.join(pub, f), path.join(workDir, 'tests', f));
  }
  if (install) run('npm', ['ci', '--no-fund', '--no-audit'], { cwd: workDir });
}

export function readBrief(feature) {
  const file = path.join(BRIEFS, `${feature}.md`);
  if (!fs.existsSync(file)) die(`missing brief: ${file}`);
  return fs.readFileSync(file, 'utf8').trim();
}

export function machineInfo() {
  return {
    platform: process.platform,
    release: os.release(),
    arch: process.arch,
    cpu: os.cpus()[0]?.model ?? 'unknown',
    cores: os.cpus().length,
    ramGiB: Math.round(os.totalmem() / 2 ** 30),
    node: process.version,
  };
}
