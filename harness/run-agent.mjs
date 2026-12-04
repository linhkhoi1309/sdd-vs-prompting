// LIVE mode: run one Claude Code arm on one feature, headless, and save the result under runs/ (or pilots/).
//
//   npm run measure:live -- --feature M --arm cc-speckit --run 1 --model <model-id> [--pilot] [--force]
//
// Needs a logged-in Claude Code (uses your plan's usage) and, for cc-speckit, the `specify` CLI.
// The agent works in a fresh copy OUTSIDE this repo, so it can never read grader/.
// Permission checks are bypassed inside that throwaway copy so the run needs no human clicks.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { getArm, SPECKIT_VERSION, OPENSPEC_VERSION } from './arms.mjs';
import {
  FEATURES, FIX_MESSAGE, FIX_ROUND_CAP, RUNS, commitBaseline, die, diffSinceBaseline, machineInfo, makeWorkCopy,
  parseArgs, readBrief, run, runDirFor, starterCommit, surviveNodeTaskkill, writeJson,
} from './lib.mjs';

surviveNodeTaskkill();

const args = parseArgs();
const feature = args.feature;
const armName = args.arm;
const runNo = Number(args.run);
const model = args.model ?? process.env.SDD_MODEL;
const pilot = Boolean(args.pilot);

if (!FEATURES.includes(feature)) die(`--feature must be one of ${FEATURES.join(', ')}`);
if (!Number.isInteger(runNo) || runNo < 1) die('--run must be a positive integer');
if (!model) die('pin the model: --model <id> or SDD_MODEL=<id> (the same id for every run)');
const arm = getArm(armName);
if (arm.manual) die(`${armName} is a manual (Kiro) arm: use "npm run workdir" and "npm run save-manual"`);

const outDir = runDirFor({ feature, arm: armName, run: runNo, pilot });
if (fs.existsSync(outDir) && !args.force) die(`${outDir} exists; pass --force to replace it`);

const brief = readBrief(feature);
const workRoot = args['work-root'] ?? path.join(os.tmpdir(), 'sdd-work');
const workDir = path.join(workRoot, `${feature}-${armName}-${runNo}-${Date.now()}`);

console.log(`[run] ${feature} / ${armName} / run ${runNo}${pilot ? ' (pilot)' : ''}  model=${model}`);
console.log(`[run] work dir: ${workDir}`);

// 1. Work copy + tool scaffold, then the baseline commit the patch is measured against.
makeWorkCopy(workDir, feature);
for (const [cmd, cmdArgs] of arm.setup) {
  console.log(`[setup] ${cmd} ${cmdArgs.join(' ')}`);
  run(cmd, cmdArgs, { cwd: workDir });
}
const baselineSha = commitBaseline(workDir);

// 2. Agent steps, all in one Claude Code session.
const startedAt = new Date();
const steps = [];
let sessionId;
let limitHit = false;

function claudeStep(name, prompt) {
  const cliArgs = ['-p', '--output-format', 'json', '--model', model, '--permission-mode', 'bypassPermissions'];
  if (sessionId) cliArgs.push('--resume', sessionId);
  const t0 = Date.now();
  const res = run('claude', cliArgs, { cwd: workDir, input: prompt, allowFail: true });
  const wallMs = Date.now() - t0;
  let out;
  try {
    out = JSON.parse(res.stdout);
  } catch {
    out = { is_error: true, result: `unparseable output (exit ${res.code}): ${res.stdout.slice(0, 2000)} ${res.stderr.slice(0, 2000)}` };
  }
  sessionId = out.session_id ?? sessionId;
  const step = { name, prompt, wallMs, exitCode: res.code, output: out };
  steps.push(step);
  const usage = out.usage ?? {};
  console.log(`[step] ${name}: ${(wallMs / 1000).toFixed(0)}s, turns=${out.num_turns ?? '?'}, out_tokens=${usage.output_tokens ?? '?'}${out.is_error ? ' ERROR' : ''}`);
  if (out.is_error && /limit|quota|rate/i.test(String(out.result))) limitHit = true;
  return step;
}

for (const { name, prompt } of arm.steps(brief)) {
  claudeStep(name, prompt);
  if (limitHit) break;
}
if (arm.converge && !limitHit) {
  // Converge only appends tasks; the appended tasks are done by another implement pass, as the skill recommends.
  for (let i = 1; i <= arm.converge.cap; i++) {
    const step = claudeStep(`converge-${i}`, arm.converge.prompt);
    if (limitHit || !arm.converge.appended.test(String(step.output.result ?? ''))) break;
    claudeStep(`implement-${i + 1}`, arm.converge.implementPrompt);
    if (limitHit) break;
  }
}

// 3. Fix rounds: same message for every arm, driven by the public tests only.
let fixRounds = 0;
let publicGreen = false;
let lastTest;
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
    claudeStep(`fix-${fixRounds}`, FIX_MESSAGE(output));
    lastTest = publicTests();
    publicGreen = lastTest.code === 0;
  }
}

if (limitHit) {
  // A run cut by a usage limit is not comparable. Record it and redo the run after the reset.
  fs.mkdirSync(RUNS, { recursive: true });
  fs.appendFileSync(path.join(RUNS, 'DISCARDED.md'),
    `- ${new Date().toISOString()} ${feature}/${armName}/${runNo}: usage limit hit at step "${steps.at(-1).name}"; redo after reset. Work dir: ${workDir}\n`);
  die('usage limit hit; run discarded and logged in runs/DISCARDED.md. Re-run it after the limit resets.');
}

// 4. Save patch, transcripts and metadata.
const endedAt = new Date();
const patch = diffSinceBaseline(workDir);
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'transcript'), { recursive: true });
fs.writeFileSync(path.join(outDir, 'patch.diff'), patch);
steps.forEach((s, i) => writeJson(path.join(outDir, 'transcript', `${String(i + 1).padStart(2, '0')}-${s.name}.json`), s));
fs.writeFileSync(path.join(outDir, 'public-tests.log'), `${lastTest.stdout}\n${lastTest.stderr}`);

const sum = (f) => steps.reduce((acc, s) => acc + (Number(f(s.output)) || 0), 0);
const tokens = {
  input: sum((o) => o.usage?.input_tokens),
  output: sum((o) => o.usage?.output_tokens),
  cacheCreation: sum((o) => o.usage?.cache_creation_input_tokens),
  cacheRead: sum((o) => o.usage?.cache_read_input_tokens),
};
tokens.total = tokens.input + tokens.output + tokens.cacheCreation + tokens.cacheRead;

const toolVersions = { claudeCode: run('claude', ['--version'], { allowFail: true }).stdout.trim() };
if (armName === 'cc-speckit') toolVersions.specKit = SPECKIT_VERSION;
if (armName === 'cc-openspec') toolVersions.openSpec = OPENSPEC_VERSION;

writeJson(path.join(outDir, 'meta.json'), {
  feature,
  arm: armName,
  family: arm.family,
  run: runNo,
  pilot,
  mode: 'headless',
  model,
  toolVersions,
  machine: machineInfo(),
  starterCommit: starterCommit(),
  workBaselineCommit: baselineSha,
  startedAt: startedAt.toISOString(),
  endedAt: endedAt.toISOString(),
  agentMs: steps.reduce((a, s) => a + s.wallMs, 0),
  testMs: testMsTotal.ms,
  activeMinutes: Math.round(((steps.reduce((a, s) => a + s.wallMs, 0) + testMsTotal.ms) / 60000) * 100) / 100,
  steps: steps.map((s) => ({ name: s.name, wallMs: s.wallMs, numTurns: s.output.num_turns ?? null, isError: Boolean(s.output.is_error) })),
  fixRounds,
  fixRoundCap: FIX_ROUND_CAP,
  publicGreen,
  tokens,
  costUsd: Math.round(sum((o) => o.total_cost_usd) * 10000) / 10000,
  credits: null,
});

console.log(`[done] saved ${path.relative(process.cwd(), outDir)}  fixRounds=${fixRounds} publicGreen=${publicGreen} tokens=${tokens.total}`);
console.log(`[done] work dir kept for inspection: ${workDir}`);
