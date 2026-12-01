// The five arms of the experiment. Inside one family, arms differ only in workflow.
//
// Command names and init flags were checked against the official docs on 2026-12-01:
//   Spec Kit v1.4.5: docs/integrations/claude.md, docs/how-to/existing-projects.md, docs/reference/agentic-sdd.md
//   OpenSpec v2.2.0: README "Quick start" and `openspec init --help`
// Re-check them in the Day-2 pilot; if a tool renames a step, change it here and note it in AI-LOG.md.

export const SPECKIT_VERSION = '1.4.5';
export const OPENSPEC_VERSION = '2.2.0';

/** How many times /speckit-converge may be repeated before we stop (the tool says: repeat until "Converged"). */
export const SPECKIT_CONVERGE_CAP = 2;

export const ARMS = {
  'cc-prompt': {
    family: 'claude-code',
    role: 'baseline',
    setup: [],
    steps: (brief) => [{ name: 'implement', prompt: `${brief}\n\nImplement this feature in this repository now.` }],
  },

  'cc-speckit': {
    family: 'claude-code',
    role: 'change',
    // `specify` is installed with: uv tool install specify-cli==1.4.5
    setup: [['specify', ['init', '--here', '--force', '--integration', 'claude']]],
    steps: (brief) => [
      { name: 'constitution', prompt: '/speckit-constitution Follow the existing stack and code style of this repository.' },
      { name: 'specify', prompt: `/speckit-specify ${brief}` },
      { name: 'plan', prompt: '/speckit-plan Use the existing stack in this repository (Express 5, TypeScript, Vitest). Add no dependencies.' },
      { name: 'tasks', prompt: '/speckit-tasks' },
      { name: 'implement', prompt: '/speckit-implement' },
      // converge steps are appended by run-agent.mjs until the result says "Converged" or the cap is hit
    ],
    converge: { prompt: '/speckit-converge', done: /converged/i, cap: SPECKIT_CONVERGE_CAP },
  },

  'cc-openspec': {
    family: 'claude-code',
    role: 'change',
    // run through npx so the version is pinned and no global install is needed
    setup: [['npx', ['-y', `@fission-ai/openspec@${OPENSPEC_VERSION}`, 'init', '--tools', 'claude', '--scope', 'project', '--no-animation']]],
    steps: (brief) => [
      { name: 'propose', prompt: `/openspec-propose ${brief}` },
      { name: 'apply', prompt: '/openspec-apply-change' },
    ],
  },

  // Kiro runs are driven by hand in the Kiro IDE (see README "Kiro runs") and saved with `npm run save-manual`.
  'kiro-vibe': { family: 'kiro', role: 'baseline', manual: true },
  'kiro-spec': { family: 'kiro', role: 'change', manual: true },
};

/** Which arm is the baseline for each family; gains are only computed inside a family. */
export const FAMILIES = {
  'claude-code': { baseline: 'cc-prompt', changes: ['cc-speckit', 'cc-openspec'] },
  kiro: { baseline: 'kiro-vibe', changes: ['kiro-spec'] },
};

/** Paths that hold tool scaffolding or spec documents rather than app code. Used for line counts and grading. */
export const SPEC_PATHS = [/^specs\//, /^\.specify\//, /^openspec\//, /^\.kiro\//, /^\.claude\//, /^CLAUDE\.md$/, /^AGENTS\.md$/];

export function getArm(name) {
  const arm = ARMS[name];
  if (!arm) throw new Error(`unknown arm "${name}". Known: ${Object.keys(ARMS).join(', ')}`);
  return arm;
}
