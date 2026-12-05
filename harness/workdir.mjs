// Prepare a fresh work copy for a MANUAL run (Kiro), outside the repo.
//
//   npm run workdir -- --feature M --arm kiro-spec --run 1 [--work-root C:\sdd-work]
//
// Prints the folder to open in Kiro, the exact text to paste, and the fix-round message to use.
import os from 'node:os';
import path from 'node:path';
import { getArm } from './arms.mjs';
import { FEATURES, FIX_ROUND_CAP, commitBaseline, die, makeWorkCopy, parseArgs, readBrief } from './lib.mjs';

const args = parseArgs();
const { feature, arm: armName } = args;
const runNo = Number(args.run);
if (!FEATURES.includes(feature)) die(`--feature must be one of ${FEATURES.join(', ')}`);
if (!Number.isInteger(runNo) || runNo < 1) die('--run must be a positive integer');
if (!getArm(armName).manual) die(`${armName} is a headless arm; use "npm run measure:live"`);

const workRoot = args['work-root'] ?? path.join(os.tmpdir(), 'sdd-work');
const workDir = path.join(workRoot, `${feature}-${armName}-${runNo}-${Date.now()}`);
makeWorkCopy(workDir, feature);
commitBaseline(workDir);

const brief = readBrief(feature);
console.log(`
Work dir ready: ${workDir}

1. Open that folder in Kiro. Pick the pinned model. Start the stopwatch and note the credits shown.
2. ${armName === 'kiro-spec'
    ? 'Start a new SPEC session and paste the text below. When Kiro asks "new feature or bugfix?", pick "Build a Feature" (not "Fix a Bug", not "Quick Spec"). Accept requirements, design and tasks WITHOUT editing them; answer any question only by quoting the brief. Then run all tasks.'
    : 'Start a new chat with NO workflow selected (the docs call it the Default agent; the CLI calls it vibe/default) and paste the text below, followed by: "Implement this feature in this repository now."'}
3. Run "npm test" in the work dir. While it fails (max ${FIX_ROUND_CAP} rounds), paste exactly:
     npm test fails with:
     <the npm test output>
     Fix it. Do not edit the tests.
4. Stop the stopwatch, note the credits, export the chat (or screenshot it), then run:
     npm run save-manual -- --feature ${feature} --arm ${armName} --run ${runNo} --workdir "${workDir}" --minutes <active minutes> --credits <credits used> --rounds <fix messages sent> --model <model> --kiro-version <version> [--transcript <file>]

----- text to paste -----
${brief}
-------------------------
`);
