/// <reference path="../rules.d.ts" />

import { describe, expect, it } from 'vitest';

import { fakeRuleContext } from '../rule-context.testing';
import ruleSet from './SKL-003-skill-context.rules';

const rules = ruleSet.rules;

const CANON = 'docs/skills/context-protocol.md';

const BLOCK =
  'Context protocol (SKL-003), identical in every stateful skill:\n\n1. Read the README first.\n2. Run setup when it is missing.\n';

const FILE = 'skills/drive/SKILL.md';

async function run(rule: keyof typeof rules, files: Record<string, string>) {
  const { ctx, violations } = fakeRuleContext(files);
  await rules[rule].check(ctx);
  return violations;
}

const skillMd = (opts: { state?: string; context?: string }) =>
  `---\nname: drive\nmetadata:\n  version: '1.0.0'${opts.state ? `\n  state: ${opts.state}` : ''}\n---\n\n# Drive\n\n## When to Use\n\nx\n\n${opts.context ?? ''}## Human gates\n\n- a: b.\n`;

const context = (block: string, homes = 'Homes: `docs/agents/skill-home/drive/`, `docs/agents/`.') =>
  `## Context\n\n${homes}\n\n${block}\n`;

describe('success cases', () => {
  describe('skill-context-section', () => {
    const RULE = 'skill-context-section';

    it('passes a stateful skill whose Context names a home', async () => {
      // ARRANGE
      const files = { [FILE]: skillMd({ state: 'stateful', context: context(BLOCK) + '\n' }) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toEqual([]);
    });

    it('ignores a stateless skill with no Context section', async () => {
      // ARRANGE
      const files = { [FILE]: skillMd({}) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toEqual([]);
    });
  });

  describe('skill-context-protocol', () => {
    const RULE = 'skill-context-protocol';

    const withBlock = (block: string) => ({
      [CANON]: BLOCK,
      [FILE]: skillMd({ state: 'stateful', context: context(block) + '\n' }),
    });

    it('passes a stateful skill carrying the block byte for byte', async () => {
      // ARRANGE
      const files = withBlock(BLOCK.trimEnd());
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toEqual([]);
    });

    it('ignores a stateless skill', async () => {
      // ARRANGE
      const files = { [CANON]: BLOCK, [FILE]: skillMd({}) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toEqual([]);
    });
  });
});

describe('failure cases', () => {
  describe('skill-context-section', () => {
    const RULE = 'skill-context-section';

    it('fails a stateful skill with no Context section', async () => {
      // ARRANGE
      // ACT
      const violations = await run(RULE, { [FILE]: skillMd({ state: 'stateful' }) });
      // ASSERT
      expect(violations).toHaveLength(1);
      expect(violations[0].message).toContain('(SKL-003 [skill-context-section])');
      expect(violations[0].file).toBe(FILE);
    });

    it('fails a Context section that names no home', async () => {
      // ARRANGE
      const files = { [FILE]: skillMd({ state: 'stateful', context: context(BLOCK, 'Nothing.') + '\n' }) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toHaveLength(1);
      expect(violations[0].line).toBe(14);
    });

    it('fails a home outside docs/agents/', async () => {
      // ARRANGE
      const files = { [FILE]: skillMd({ state: 'stateful', context: context(BLOCK, 'Homes: `docs/drive/`.') + '\n' }) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toHaveLength(1);
      expect(violations[0].message).toContain('`docs/drive/`');
      expect(violations[0].message).toContain('(SKL-003 [skill-context-section])');
      expect(violations[0].line).toBe(14);
    });

    it("fails another skill's home", async () => {
      // ARRANGE
      const homes = 'Homes: `docs/agents/skill-home/refine/`.';
      // ACT
      const violations = await run(RULE, {
        [FILE]: skillMd({ state: 'stateful', context: context(BLOCK, homes) + '\n' }),
      });
      // ASSERT
      expect(violations).toHaveLength(1);
      expect(violations[0].message).toContain('`docs/agents/skill-home/refine/`');
    });
  });

  describe('skill-context-protocol', () => {
    const RULE = 'skill-context-protocol';

    const withBlock = (block: string) => ({
      [CANON]: BLOCK,
      [FILE]: skillMd({ state: 'stateful', context: context(block) + '\n' }),
    });

    it('fails a block that differs by one word', async () => {
      // ARRANGE
      // ACT
      const violations = await run(RULE, withBlock(BLOCK.trimEnd().replace('missing', 'absent')));
      // ASSERT
      expect(violations).toHaveLength(1);
      expect(violations[0].message).toContain('(SKL-003 [skill-context-protocol])');
      expect(violations[0].file).toBe(FILE);
    });

    it('fails a Context section with no block', async () => {
      // ARRANGE
      // ACT
      const violations = await run(RULE, withBlock('Just prose.'));
      // ASSERT
      expect(violations).toHaveLength(1);
    });

    it('fails when the canonical file is missing', async () => {
      // ARRANGE
      const files = { [FILE]: skillMd({ state: 'stateful', context: context(BLOCK) + '\n' }) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toHaveLength(1);
      expect(violations[0].message).toContain(CANON);
    });
  });
});

describe('edge cases', () => {
  describe('skill-context-section', () => {
    const RULE = 'skill-context-section';

    it('passes a quoted stateful value', async () => {
      // ARRANGE
      const files = { [FILE]: skillMd({ state: "'stateful'", context: context(BLOCK) + '\n' }) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toEqual([]);
    });

    it('passes a folder inside its own skill home', async () => {
      // ARRANGE
      const homes = 'Homes: `docs/agents/skill-home/drive/local/`.';
      // ACT
      const violations = await run(RULE, {
        [FILE]: skillMd({ state: 'stateful', context: context(BLOCK, homes) + '\n' }),
      });
      // ASSERT
      expect(violations).toEqual([]);
    });

    it('ignores a Context heading inside a code fence', async () => {
      // ARRANGE
      const fenced = '```md\n## Context\n\n`docs/drive/`\n```\n\n';
      // ACT
      const violations = await run(RULE, { [FILE]: skillMd({ state: 'stateful', context: fenced }) });
      // ASSERT
      expect(violations).toHaveLength(1);
    });

    it('ignores a skill that declares state: stateless', async () => {
      // ARRANGE
      const files = { [FILE]: skillMd({ state: 'stateless' }) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toEqual([]);
    });
  });

  describe('skill-context-protocol', () => {
    const RULE = 'skill-context-protocol';

    it('leaves a missing Context section to skill-context-section', async () => {
      // ARRANGE
      const files = { [CANON]: BLOCK, [FILE]: skillMd({ state: 'stateful' }) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toEqual([]);
    });

    it('does not check a stateless skill when the canonical file is missing', async () => {
      // ARRANGE
      const files = { [FILE]: skillMd({}) };
      // ACT
      const violations = await run(RULE, files);
      // ASSERT
      expect(violations).toEqual([]);
    });
  });
});
