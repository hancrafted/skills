/// <reference path="../rules.d.ts" />

import { describe, expect, it } from 'vitest';
import ruleSet from './ARCH-004-script-module-boundaries.rules';
import { fakeRuleContext } from '../rule-context.testing';

const { rules } = ruleSet;
const DRIVE = 'skills/drive/scripts';
const GRADER = 'evals/skills/refine/graders/code/asks/grade.ts';

async function linesOf(rule: keyof typeof rules, files: Record<string, string>): Promise<string[]> {
  const { ctx, violations } = fakeRuleContext(files);
  await rules[rule].check(ctx);
  return violations.map(({ file, line }) => `${file}:${line}`);
}

describe('success cases', () => {
  it.each([
    ["import { log } from '../core/index.ts';", 'push/push.ts'],
    ["import { log } from './core/index.ts';", 'drive.ts'],
    ["import { log } from './log.ts';", 'core/project.ts'],
    ["import type { Fact } from '../facts.ts';", 'core/inner/deep.ts'],
  ])('module-through-index accepts %s in %s', async (source, file) => {
    // ARRANGE
    const files = { [`${DRIVE}/${file}`]: source };
    // ACT
    const found = await linesOf('module-through-index', files);
    // ASSERT
    expect(found).toEqual([]);
  });

  it('pure-no-node-io accepts node:path in a pure file and node:fs in an adapter', async () => {
    // ARRANGE
    const files = {
      'tools/a/a.pure.ts': "import path from 'node:path';",
      'tools/a/a.ts': "import { readFileSync } from 'node:fs';",
    };
    // ACT
    const found = await linesOf('pure-no-node-io', files);
    // ASSERT
    expect(found).toEqual([]);
  });

  it('no-cross-skill-scripts accepts an import within the skill and one outside skills/', async () => {
    // ARRANGE
    const files = {
      'skills/a/scripts/store/x.test.ts': "import { y } from '../y.ts';",
      'skills/a/scripts/z.ts': "import { t } from '../../../tests/t.ts';",
    };
    // ACT
    const found = await linesOf('no-cross-skill-scripts', files);
    // ASSERT
    expect(found).toEqual([]);
  });

  it('verdict-by-constructor accepts the assertion in verdict.pure.ts', async () => {
    // ARRANGE
    const files = {
      'evals/harness/graders/verdict.pure.ts': 'return { pass } as Verdict;',
      [GRADER]: 'return verdict(true, reason);',
    };
    // ACT
    const found = await linesOf('verdict-by-constructor', files);
    // ASSERT
    expect(found).toEqual([]);
  });
});

describe('failure cases', () => {
  it.each(['skills/a/scripts/x.ts', 'skills/a/scripts/x.test.ts'])(
    'no-cross-skill-scripts flags an import of another skill in %s',
    async (file) => {
      // ARRANGE
      const files = { [file]: "import { y } from '../../b/scripts/y.ts';" };
      const expected = [`${file}:1`];
      // ACT
      const found = await linesOf('no-cross-skill-scripts', files);
      // ASSERT
      expect(found).toEqual(expected);
    },
  );

  it.each([
    ["import { log } from '../core/log.ts';", 'push/push.ts'],
    ["import { log } from './core/log.ts';", 'drive.ts'],
    ["export { log } from '../core/log.ts';", 'push/index.ts'],
    ["const core = await import('../core/log.ts');", 'push/push.ts'],
  ])('module-through-index flags %s in %s', async (source, file) => {
    // ARRANGE
    const expected = [`${DRIVE}/${file}:1`];
    // ACT
    const found = await linesOf('module-through-index', { [`${DRIVE}/${file}`]: source });
    // ASSERT
    expect(found).toEqual(expected);
  });

  it.each(['skills/drive/scripts/core/a.pure.ts', 'skills/to-review/evals/runner/a.pure.ts', 'evals/harness/a.pure.ts'])(
    'pure-no-node-io flags node:fs in %s',
    async (file) => {
      // ARRANGE
      const expected = [`${file}:2`];
      // ACT
      const found = await linesOf('pure-no-node-io', { [file]: "\nimport { readFileSync } from 'node:fs';" });
      // ASSERT
      expect(found).toEqual(expected);
    },
  );

  it('verdict-by-constructor flags an assertion in a grader', async () => {
    // ARRANGE
    const expected = [`${GRADER}:1`];
    // ACT
    const found = await linesOf('verdict-by-constructor', { [GRADER]: 'return { pass, score, reason } as Verdict;' });
    // ASSERT
    expect(found).toEqual(expected);
  });
});

describe('edge cases', () => {
  it('pure-no-node-io flags a builtin subpath without the node: prefix', async () => {
    // ARRANGE
    const expected = ['tools/a/a.pure.ts:1'];
    // ACT
    const found = await linesOf('pure-no-node-io', { 'tools/a/a.pure.ts': "import fs from 'fs/promises';" });
    // ASSERT
    expect(found).toEqual(expected);
  });

  it('module-through-index reads the closing line of a multi-line import', async () => {
    // ARRANGE
    const file = `${DRIVE}/push/push.ts`;
    const expected = [`${file}:3`];
    // ACT
    const found = await linesOf('module-through-index', { [file]: "import {\n  log,\n} from '../core/log.ts';" });
    // ASSERT
    expect(found).toEqual(expected);
  });
});
