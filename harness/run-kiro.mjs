// LIVE mode for the Kiro family: run one Kiro arm on one feature headless through Kiro CLI, save under runs/ (or pilots/).
//
//   npm run measure:live:kiro -- --feature M --arm kiro-spec --run 1 --model claude-sonnet-5.5 [--pilot] [--force]
//
// Needs a logged-in Kiro CLI (`kiro-cli login`; uses that account's credits). Flags checked against
// `kiro-cli chat --help` of kiro-cli 3.8.1 on 2026-12-03.
// The agent works in a fresh copy OUTSIDE this repo, so it can never read grader/.
// Tools are trusted (--trust-all-tools) inside that throwaway copy so the run needs no human clicks.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getArm, KIRO_SPEC_CONTINUE, KIRO_SPEC_RUN_TASKS, KIRO_SPEC_TURN_CAP } from './arms.mjs';
import {
  FEATURES, FIX_MESSAGE, FIX_ROUND_CAP, RUNS, commitBaseline, die, diffSinceBaseline, machineInfo, makeWorkCopy,
  parseArgs, readBrief, run, runDirFor, starterCommit, surviveNodeTaskkill, writeJson,
} from './lib.mjs';

surviveNodeTaskkill();

const args = parseArgs();
const feature = args.feature;
const armName = args.arm;
const runNo = Number(args.run);
const model = args.model ?? process.env.SDD_KIRO_MODEL;
const pilot = Boolean(args.pilot);
const STEP_TIMEOUT_MS = 60 * 60 * 1000;

if (!FEATURES.includes(feature)) die(`--feature must be one of ${FEATURES.join(', ')}`);
if (!Number.isInteger(runNo) || runNo < 1) die('--run must be a positive integer');
if (!model) die('pin the model: --model <id> or SDD_KIRO_MODEL=<id> (the same id for every run)');
const arm = getArm(armName);
if (arm.family !== 'kiro' || !arm.kiroMode) die(`${armName} is not a Kiro arm`);

/** kiro-cli is a real .exe, so it is spawned directly (no shell): prompts with newlines and quotes pass through argv intact. */
function findKiroCli() {
  if (args['kiro-cli']) return args['kiro-cli'];
  if (process.env.KIRO_CLI) return process.env.KIRO_CLI;
  const win = path.join(process.env.LOCALAPPDATA ?? '', 'Kiro-Cli', 'kiro-cli.exe');
  return process.platform === 'win32' && fs.existsSync(win) ? win : 'kiro-cli';
}
const KIRO = findKiroCli();

function kiro(cliArgs, opts = {}) {
  const res = spawnSync(KIRO, cliArgs, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: STEP_TIMEOUT_MS, ...opts });
  if (res.error && res.error.code !== 'ETIMEDOUT') throw res.error;
  return { code: res.status, stdout: res.stdout ?? '', stderr: res.stderr ?? '', timedOut: res.error?.code === 'ETIMEDOUT' };
}

const who = kiro(['whoami']);
if (who.code !== 0) die(`Kiro CLI is not logged in (run "kiro-cli login"): ${who.stdout}${who.stderr}`);
const kiroVersion = kiro(['--version']).stdout.trim();

const outDir = runDirFor({ feature, arm: armName, run: runNo, pilot });
if (fs.existsSync(outDir) && !args.force) die(`${outDir} exists; pass --force to replace it`);

const brief = readBrief(feature);
const workRoot = args['work-root'] ?? path.join(os.tmpdir(), 'sdd-work');
const workDir = path.join(workRoot, `${feature}-${armName}-${runNo}-${Date.now()}`);

console.log(`[run] ${feature} / ${armName} / run ${runNo}${pilot ? ' (pilot)' : ''}  model=${model}  ${kiroVersion}`);
console.log(`[run] work dir: ${workDir}`);

// 1. Work copy, then the baseline commit the patch is measured against. Kiro needs no scaffold step.
makeWorkCopy(workDir, feature);
const baselineSha = commitBaseline(workDir);

// 2. Agent steps, all in one Kiro session.
const startedAt = new Date();
const steps = [];
let sessionId;
let limitHit = false;

/** Parse the stream-json (ACP events, one per line) into what we record. */
function parseStream(stdout) {
  const events = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try { events.push(JSON.parse(line)); } catch { /* non-JSON noise */ }
  }
  let credits = 0;
  let turnMs = 0;
  let toolCalls = 0;
  let finished = null;
  const errors = [];
  for (const e of events) {
    if (e.type === 'metadata') {
      for (const m of e.data?.meteringUsage ?? []) if (m.unit === 'credit') credits += Number(m.value) || 0;
      turnMs += Number(e.data?.turnDurationMs) || 0;
    }
    if (e.type === 'runFinished') finished = e.data;
    const u = e.data?.update;
    if (u?.sessionUpdate === 'tool_call') toolCalls++;
    const k = u?._meta?.kiro;
    if (k?.kind === 'display_error' && k.errorType !== 'mcp_connection_error') errors.push(k.message);
  }
  return { events, credits, turnMs, toolCalls, finished, errors };
}

function kiroStep(name, prompt) {
  const cliArgs = ['chat', '--no-interactive', '--trust-all-tools', '--trust-workspace', '--model', model,
    '--mode', arm.kiroMode, '--output-format', 'stream-json'];
  if (sessionId) cliArgs.push('--resume-id', sessionId);
  cliArgs.push(prompt);
  const t0 = Date.now();
  const res = kiro(cliArgs, { cwd: workDir });
  const wallMs = Date.now() - t0;
  const parsed = parseStream(res.stdout);
  sessionId = parsed.finished?.sessionId ?? parsed.events.find((e) => e.data?.sessionId)?.data.sessionId ?? sessionId;
  const isError = res.code !== 0 || res.timedOut || (parsed.finished && parsed.finished.status !== 'success');
  const finalText = parsed.finished?.finalText ?? '';
  const step = {
    name, prompt, wallMs, exitCode: res.code, timedOut: res.timedOut, isError: Boolean(isError),
    credits: parsed.credits, toolCalls: parsed.toolCalls, finalText, errors: parsed.errors, stderr: res.stderr.slice(-4000),
    events: parsed.events,
  };
  steps.push(step);
  console.log(`[step] ${name}: ${(wallMs / 1000).toFixed(0)}s, tools=${parsed.toolCalls}, credits=${parsed.credits.toFixed(3)}${isError ? ` ERROR (exit ${res.code})` : ''}`);
  if (isError && /limit|quota|throttl|insufficient|credit/i.test(`${finalText} ${parsed.errors.join(' ')} ${res.stderr}`)) limitHit = true;
  return step;
}

/** Kiro writes its spec to .kiro/specs/<name>/{requirements,design,tasks}.md. */
function specState() {
  const root = path.join(workDir, '.kiro', 'specs');
  const state = { tasksFile: null, open: 0, done: 0 };
  if (!fs.existsSync(root)) return state;
  for (const d of fs.readdirSync(root)) {
    const f = path.join(root, d, 'tasks.md');
    if (!fs.existsSync(f)) continue;
    state.tasksFile = path.relative(workDir, f);
    for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      // "- [ ]*" marks an optional task in Kiro; only required tasks count as open.
      if (/^\s*[-*] \[[ -]\](?!\*)/.test(line)) state.open++;
      else if (/^\s*[-*] \[x\]/i.test(line)) state.done++;
    }
  }
  return state;
}

for (const { name, prompt } of arm.steps(brief)) {
  kiroStep(name, prompt);
  if (limitHit) break;
}

let specTurns = 0;
if (arm.kiroMode === 'spec' && !limitHit) {
  // Spec mode stops for approval after each document. We always approve without editing (fixed messages,
  // see arms.mjs), then ask it to run the tasks, until every required task is checked or the cap is hit.
  while (specTurns < KIRO_SPEC_TURN_CAP && !limitHit) {
    const s = specState();
    if (s.tasksFile && s.open === 0 && s.done > 0) break;
    specTurns++;
    kiroStep(`spec-${specTurns}`, s.tasksFile ? KIRO_SPEC_RUN_TASKS : KIRO_SPEC_CONTINUE);
  }
}

// 3. Fix rounds: same message and cap as every other arm, driven by the public tests only.
let fixRounds = 0;
let publicGreen = false;
let lastTest = { stdout: '', stderr: '' };
const testMsTotal = { ms: 0 };
function publicTests() {
  const t0 = Date.now();
  const res = run('npm', ['test'], { cwd: workDir, allowFail: true });
  testMsTotal.ms += Date.now() - t0;
  return res;
}
if (!limitHit) {
  lastTest = publicTests();
  publicGreen = lastTest.code === 0;
  while (!publicGreen && fixRounds < FIX_ROUND_CAP && !limitHit) {
    fixRounds++;
    const output = `${lastTest.stdout}\n${lastTest.stderr}`.trim().slice(-4000);
    kiroStep(`fix-${fixRounds}`, FIX_MESSAGE(output));
    lastTest = publicTests();
    publicGreen = lastTest.code === 0;
  }
}

if (limitHit) {
  fs.mkdirSync(RUNS, { recursive: true });
  fs.appendFileSync(path.join(RUNS, 'DISCARDED.md'),
    `- ${new Date().toISOString()} ${feature}/${armName}/${runNo}${pilot ? ' (pilot)' : ''}: Kiro credit/usage limit at step "${steps.at(-1).name}"; redo later. Work dir: ${workDir}\n`);
  die('Kiro usage limit hit; run discarded and logged in runs/DISCARDED.md.');
}

// 4. Save patch, transcripts and metadata.
const endedAt = new Date();
const patch = diffSinceBaseline(workDir);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'transcript'), { recursive: true });
fs.writeFileSync(path.join(outDir, 'patch.diff'), patch);
steps.forEach((s, i) => {
  const base = `${String(i + 1).padStart(2, '0')}-${s.name}`;
  const { events, ...summary } = s;
  writeJson(path.join(outDir, 'transcript', `${base}.json`), summary);
  fs.writeFileSync(path.join(outDir, 'transcript', `${base}.jsonl`), `${events.map((e) => JSON.stringify(e)).join('\n')}\n`);
});
fs.writeFileSync(path.join(outDir, 'public-tests.log'), `${lastTest.stdout}\n${lastTest.stderr}`);

const agentMs = steps.reduce((a, s) => a + s.wallMs, 0);
const finalSpec = specState();
writeJson(path.join(outDir, 'meta.json'), {
  feature,
  arm: armName,
  family: arm.family,
  run: runNo,
  pilot,
  mode: 'headless',
  model,
  toolVersions: { kiroCli: kiroVersion },
  kiroMode: arm.kiroMode,
  machine: machineInfo(),
  starterCommit: starterCommit(),
  workBaselineCommit: baselineSha,
  sessionId: sessionId ?? null,
  startedAt: startedAt.toISOString(),
  endedAt: endedAt.toISOString(),
  agentMs,
  testMs: testMsTotal.ms,
  activeMinutes: Math.round(((agentMs + testMsTotal.ms) / 60000) * 100) / 100,
  steps: steps.map((s) => ({ name: s.name, wallMs: s.wallMs, toolCalls: s.toolCalls, credits: Math.round(s.credits * 1000) / 1000, isError: s.isError })),
  specTurns,
  specTurnCap: KIRO_SPEC_TURN_CAP,
  specTasks: arm.kiroMode === 'spec' ? { file: finalSpec.tasksFile, open: finalSpec.open, done: finalSpec.done } : null,
  fixRounds,
  fixRoundCap: FIX_ROUND_CAP,
  publicGreen,
  tokens: null,
  costUsd: null,
  credits: Math.round(steps.reduce((a, s) => a + s.credits, 0) * 1000) / 1000,
});

console.log(`[done] saved ${path.relative(process.cwd(), outDir)}  fixRounds=${fixRounds} publicGreen=${publicGreen} credits=${steps.reduce((a, s) => a + s.credits, 0).toFixed(2)}`);
console.log(`[done] work dir kept for inspection: ${workDir}`);
