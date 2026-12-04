// The five arms of the experiment. Inside one family, arms differ only in workflow.
//
// Command names and init flags were checked against the official docs on 2026-12-01:
//   Spec Kit v1.4.5: docs/integrations/claude.md, docs/how-to/existing-projects.md, docs/reference/agentic-sdd.md
//   OpenSpec v2.2.0: README "Quick start" and `openspec init --help`
// Re-check them in the Day-2 pilot; if a tool renames a step, change it here and note it in AI-LOG.md.

export const SPECKIT_VERSION = '1.4.5';
export const OPENSPEC_VERSION = '2.2.0';

/**
 * How many converge passes we allow. The speckit-converge skill reports one of two outcomes: `converged`
 * (stop) or `tasks_appended` (it added tasks to tasks.md and recommends /speckit-implement to do them).
 */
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
      // run-agent.mjs then loops: converge; if it appended tasks, implement them; up to the cap
    ],
    converge: {
      prompt: '/speckit-converge',
      appended: /tasks_appended/i,
      implementPrompt: '/speckit-implement',
      cap: SPECKIT_CONVERGE_CAP,
    },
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

  // Kiro runs go headless through Kiro CLI (`npm run measure:live:kiro`, harness/run-kiro.mjs).
  // Both arms get the same first message; only the CLI mode differs. `manual: true` keeps the
  // by-hand IDE route (`npm run workdir` + `npm run save-manual`) available as a fallback.
  'kiro-vibe': {
    family: 'kiro',
    role: 'baseline',
    manual: true,
    kiroMode: 'default',
    steps: (brief) => [{ name: 'implement', prompt: `${brief}\n\nImplement this feature in this repository now.` }],
  },
  'kiro-spec': {
    family: 'kiro',
    role: 'change',
    manual: true,
    kiroMode: 'spec',
    steps: (brief) => [{ name: 'spec', prompt: `${brief}\n\nImplement this feature in this repository now.` }],
    // run-kiro.mjs then sends KIRO_SPEC_CONTINUE / KIRO_SPEC_RUN_TASKS until tasks.md is all done or the cap is hit
  },
};

/**
 * Fixed follow-up messages for kiro-spec. Spec mode stops for approval after requirements, design and tasks;
 * we always approve without editing, and clarifications are answered only from the brief (PLAN §2.4).
 */
export const KIRO_SPEC_CONTINUE =
  'Approved, no changes. Continue with the next step of the spec workflow. Answer any open question only from the feature description in my first message; where it is silent, choose the simplest option that is consistent with it.';
export const KIRO_SPEC_RUN_TASKS = 'Approved, no changes. Run all remaining tasks in tasks.md now, in order, until every required task is done.';
export const KIRO_SPEC_TURN_CAP = 10;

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
