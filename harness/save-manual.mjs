// Save a MANUAL (Kiro) run from its work dir into runs/ (or pilots/).
//
//   npm run save-manual -- --feature M --arm kiro-spec --run 1 --workdir <dir> --minutes 23.5 --credits 4.2
//                          --rounds 1 --model <model> --kiro-version <version> [--transcript <file>] [--pilot] [--force]
//
// --rounds is how many fix messages you pasted. The public-test result is not typed in: it is re-run here.
import fs from 'node:fs';
import path from 'node:path';
import { getArm } from './arms.mjs';
import {
  FEATURES, FIX_ROUND_CAP, die, diffSinceBaseline, machineInfo, parseArgs, run, runDirFor, starterCommit, writeJson,
} from './lib.mjs';

const args = parseArgs();
const { feature, arm: armName, workdir } = args;
const runNo = Number(args.run);
const pilot = Boolean(args.pilot);
if (!FEATURES.includes(feature)) die(`--feature must be one of ${FEATURES.join(', ')}`);
const arm = getArm(armName);
if (!arm.manual) die(`${armName} is a headless arm`);
if (!workdir || !fs.existsSync(workdir)) die('--workdir must point at the folder created by "npm run workdir"');
for (const k of ['minutes', 'credits', 'rounds', 'model', 'kiro-version']) if (args[k] === undefined) die(`--${k} is required`);
const fixRounds = Number(args.rounds);
if (!Number.isInteger(fixRounds) || fixRounds < 0 || fixRounds > FIX_ROUND_CAP) die(`--rounds must be 0..${FIX_ROUND_CAP}`);

const outDir = runDirFor({ feature, arm: armName, run: runNo, pilot });
if (fs.existsSync(outDir) && !args.force) die(`${outDir} exists; pass --force to replace it`);

const test = run('npm', ['test'], { cwd: workdir, allowFail: true });
const patch = diffSinceBaseline(workdir);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'patch.diff'), patch);
fs.writeFileSync(path.join(outDir, 'public-tests.log'), `${test.stdout}\n${test.stderr}`);
if (args.transcript) {
  fs.mkdirSync(path.join(outDir, 'transcript'), { recursive: true });
  fs.copyFileSync(args.transcript, path.join(outDir, 'transcript', path.basename(args.transcript)));
}

writeJson(path.join(outDir, 'meta.json'), {
  feature,
  arm: armName,
  family: arm.family,
  run: runNo,
  pilot,
  mode: 'manual',
  model: args.model,
  toolVersions: { kiro: String(args['kiro-version']) },
  machine: machineInfo(),
  starterCommit: starterCommit(),
  activeMinutes: Number(args.minutes),
  fixRounds,
  fixRoundCap: FIX_ROUND_CAP,
  publicGreen: test.code === 0,
  tokens: null,
  costUsd: null,
  credits: Number(args.credits),
});
console.log(`[done] saved ${outDir}  publicGreen=${test.code === 0}`);
