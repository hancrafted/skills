import path from 'node:path';

import { configDefaults, defineConfig } from 'vitest/config';

const PACKAGE_INPUTS = ['package-lock.json', 'package.json'];

const SKILL_SHAPE_INPUTS = [
  'skills/*/SKILL.md',
  'skills/**/markdown-harness.config.yaml',
  'tests/skills-frontmatter/**',
];

const SPAWNED_SCRIPTS = [
  'skills/claude-project-context/scripts/**',
  'skills/drive/scripts/**',
  'skills/learnings/scripts/**',
  'skills/refine/scripts/**',
  'tools/references/**',
];

const SCANNED_MARKDOWN = [
  'skills/drive/**/*.md',
  'docs/agents/skill-home/learnings/**',
  'docs/agents/reference-repos.md',
];

const TO_REVIEW_PAGES = ['skills/to-review/assets/**', 'skills/to-review/scripts/**', 'skills/to-review/evals/**'];

// decision: ARCH-003 §2
const TRIGGERS = [
  ...PACKAGE_INPUTS,
  ...SKILL_SHAPE_INPUTS,
  ...SPAWNED_SCRIPTS,
  ...SCANNED_MARKDOWN,
  ...TO_REVIEW_PAGES,
];

export default defineConfig({
  test: {
    passWithNoTests: false,
    include: ['**/*.slow.test.ts'],
    exclude: [
      ...configDefaults.exclude,
      '**/*.live.test.ts',
      '.worktrees/**',
      '.references/**',
      '.agents/**',
      '.claude/**',
    ],
    globalSetup: ['tests/slow-fence/strip-git-env.setup.ts'],
    setupFiles: ['./vitest.setup.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    forceRerunTriggers: [
      ...configDefaults.forceRerunTriggers,
      ...TRIGGERS.map((glob) => path.join(import.meta.dirname, glob)),
    ],
  },
});
