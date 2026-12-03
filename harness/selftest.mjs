// Checks the measuring pipeline itself, without any agent:
//   1. the bare starter passes the selftest suite (4/4);
//   2. a patch that breaks one behaviour and adds a spec file applies, fails exactly that test,
//      and its spec lines are counted as spec, not code;
//   3. a patch that breaks compilation scores 0, not "no tests";
//   4. for S and M, a reference solution passes every hidden test and the bare starter only the floor.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { grade, patchStats } from './grade.mjs';
import { GRADER, STARTER, TMP, commitBaseline, copyDir, diffSinceBaseline } from './lib.mjs';

let failures = 0;
function expect(label, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: got ${JSON.stringify(actual)}${ok ? '' : `, expected ${JSON.stringify(expected)}`}`);
  if (!ok) failures++;
}

function makePatch(name, edit) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `sdd-selftest-${name}-`));
  copyDir(STARTER, dir);
  commitBaseline(dir);
  edit(dir);
  const file = path.join(dir, '..', `${path.basename(dir)}.diff`);
  fs.writeFileSync(file, diffSinceBaseline(dir));
  return file;
}

// 1
const bare = grade('selftest', null, 'selftest-bare');
expect('bare starter passes all selftest tests', [bare.passed, bare.total], [4, 4]);

// 2
const broken = makePatch('break404', (dir) => {
  const f = path.join(dir, 'src', 'routes', 'events.ts');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace("'not_found', `Event", "'missing', `Event"));
  fs.mkdirSync(path.join(dir, '.specify', 'memory'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.specify', 'memory', 'constitution.md'), '# Constitution\n\nline 1\nline 2\n');
});
const g2 = grade('selftest', broken, 'selftest-break404');
expect('patch with a spec file applies', g2.applied, true);
expect('the patch really changed the graded code', fs.readFileSync(path.join(TMP, 'grade', 'selftest-break404', 'src', 'routes', 'events.ts'), 'utf8').includes("'missing'"), true);
expect('only the 404 test fails', [g2.passed, g2.total], [3, 4]);
expect('spec lines counted as spec, code lines as code', (({ specLines, codeLines }) => [specLines, codeLines])(patchStats(fs.readFileSync(broken, 'utf8'))), [4, 1]);

// 3
const noCompile = makePatch('syntax', (dir) => {
  fs.appendFileSync(path.join(dir, 'src', 'app.ts'), '\nexport const = ;\n');
});
const g3 = grade('selftest', noCompile, 'selftest-syntax');
expect('a patch that does not compile scores 0 of 4', [g3.passed, g3.total], [0, 4]);

// 4. The hidden suites are passable and test the new feature: a reference solution
//    (grader/reference/<feature>.diff, written by us from the brief) passes every hidden test, and the bare
//    starter passes only the "existing behaviour still works" checks (the floor every arm starts from).
const FLOOR = { S: 5, M: 4 };
for (const feature of ['S', 'M']) {
  const ref = grade(feature, path.join(GRADER, 'reference', `${feature}.diff`), `selftest-${feature}-reference`);
  expect(`${feature}: reference solution passes every hidden test`, [ref.applied, ref.passed, ref.total], [true, ref.total, ref.total]);
  const floor = grade(feature, null, `selftest-${feature}-bare`);
  expect(`${feature}: bare starter scores only the floor`, [floor.passed, floor.total], [FLOOR[feature], ref.total]);
}

if (failures) {
  console.error(`\n${failures} selftest check(s) failed.`);
  process.exit(1);
}
console.log('\nSelftest OK: the grading pipeline works on this machine.');
