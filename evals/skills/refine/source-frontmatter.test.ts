import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SKILL = path.join(import.meta.dirname, '../../../skills/refine/SKILL.md');
const HINT_LINE = /^argument-hint: (.+)$/m;

const hintOf = (text: string): string => HINT_LINE.exec(text)?.[1]?.replace(/^['"]|['"]$/g, '') ?? '';

const argumentHint = (): string => hintOf(readFileSync(SKILL, 'utf8'));

describe('success cases', () => {
  it.fails('refine argument-hint names a ticket key or idea, a focus and ticket keys to fold in', () => {
    // ARRANGE
    const parts = ['ticket', 'idea', 'focus', 'fold'];

    // ACT
    const hint = argumentHint().toLowerCase();

    // ASSERT
    expect(parts.filter((part) => !hint.includes(part))).toEqual([]);
  });
});

describe('failure cases', () => {
  it('refine argument-hint is empty when the frontmatter has no argument-hint line', () => {
    // ARRANGE
    const absent = 'name: refine\n';

    // ACT
    const hint = hintOf(absent);

    // ASSERT
    expect(hint).toBe('');
  });
});

describe('edge cases', () => {
  it('refine argument-hint drops the quotes around a quoted value', () => {
    // ARRANGE
    const quoted = "argument-hint: '<ticket>'\n";

    // ACT
    const hint = hintOf(quoted);

    // ASSERT
    expect(hint).toBe('<ticket>');
  });
});
