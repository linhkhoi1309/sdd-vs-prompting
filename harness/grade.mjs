// Score one saved run: clean starter + its patch + the hidden tests for its feature.
import fs from 'node:fs';
import path from 'node:path';
import { SPEC_PATHS } from './arms.mjs';
import { GRADER, ROOT, STARTER, TMP, copyDir, git, readJson, run } from './lib.mjs';

// Tool scaffolding and spec documents are not app code; they may not even exist in a clean starter.
const APPLY_EXCLUDES = ['specs/*', '.specify/*', 'openspec/*', '.kiro/*', '.claude/*', 'CLAUDE.md', 'AGENTS.md', 'package-lock.json'];

export function graderManifest(feature) {
  const file = path.join(GRADER, feature, 'manifest.json');
  if (!fs.existsSync(file)) throw new Error(`missing ${path.relative(ROOT, file)} (it holds the expected number of hidden tests)`);
  return readJson(file);
}

/** Added lines per area, read from the patch text. */
export function patchStats(patch) {
  const stats = { codeLines: 0, testLines: 0, specLines: 0, otherLines: 0, filesChanged: 0 };
  let current = null;
  for (const line of patch.split('\n')) {
    const m = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
    if (m) {
      current = m[2];
      stats.filesChanged++;
      continue;
    }
    if (!current || !line.startsWith('+') || line.startsWith('+++')) continue;
    if (SPEC_PATHS.some((re) => re.test(current))) stats.specLines++;
    else if (current.startsWith('src/')) stats.codeLines++;
    else if (current.startsWith('tests/')) stats.testLines++;
    else stats.otherLines++;
  }
  return stats;
}

/**
 * @param {string} feature  S | M | selftest
 * @param {string|null} patchFile  patch to apply on top of the starter (null = bare starter)
 * @param {string} id  folder name under .tmp/grade
 */
export function grade(feature, patchFile, id) {
  const { total: expectedTotal } = graderManifest(feature);
  // Under the repo, so `express`, `supertest`, `vitest` resolve from the root node_modules.
  const dir = path.join(TMP, 'grade', id);
  fs.rmSync(dir, { recursive: true, force: true });
  copyDir(STARTER, dir);

  let applied = true;
  let applyError = null;
  if (patchFile && fs.statSync(patchFile).size > 0) {
    // The grade dir lives inside this repo. Without its own .git, `git apply` would resolve the patch's paths
    // against the repo root and silently skip every file (caught by CI on 2026-12-01).
    git(dir, ['init', '-q']);
    const res = git(dir, ['apply', '--whitespace=nowarn', ...APPLY_EXCLUDES.map((e) => `--exclude=${e}`), patchFile], { allowFail: true });
    if (res.code !== 0) {
      applied = false;
      applyError = res.stderr.trim();
    }
  }

  fs.cpSync(path.join(GRADER, feature), path.join(dir, '__grader__'), {
    recursive: true,
    filter: (p) => !p.endsWith('manifest.json'),
  });

  const outFile = path.join(dir, 'grader-result.json');
  const vitest = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
  run(process.execPath, [vitest, 'run', '--config', path.join(ROOT, 'harness', 'vitest.grader.config.mjs'),
    '--root', dir, '--reporter=json', `--outputFile=${outFile}`], { cwd: dir, allowFail: true });

  let passed = 0;
  let loadErrors = 0;
  const tests = [];
  if (fs.existsSync(outFile)) {
    const report = readJson(outFile);
    for (const file of report.testResults ?? []) {
      if ((file.assertionResults ?? []).length === 0 && file.status === 'failed') loadErrors++;
      for (const t of file.assertionResults ?? []) {
        tests.push({ name: t.fullName, status: t.status });
        if (t.status === 'passed') passed++;
      }
    }
  } else {
    loadErrors++;
  }
  // A suite that does not even load (compile error, missing export) counts as all its tests failing.
  const total = Math.max(expectedTotal, tests.length);
  tests.sort((a, b) => a.name.localeCompare(b.name));
  return {
    applied,
    applyError,
    loadErrors,
    passed,
    total,
    passPct: total ? Math.round((passed / total) * 10000) / 100 : 0,
    tests,
  };
}
