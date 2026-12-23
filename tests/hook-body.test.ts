import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { canonicalHookBody, REPO_ROOT } from './helpers/commit-gate';

const ASSET_DOC = join(REPO_ROOT, 'skills/commit/assets/setup-husky.md');
const WIRED_HOOK = join(REPO_ROOT, '.husky/commit-msg');

function firstShellBlockAfter(markdown: string, heading: string): string {
  const headingAt = markdown.indexOf(heading);
  if (headingAt === -1) throw new Error(`heading not found: ${heading}`);
  const match = /```sh\n([\s\S]*?)```/.exec(markdown.slice(headingAt));
  if (!match) throw new Error(`no \`\`\`sh block after: ${heading}`);
  return match[1];
}

const canonical = canonicalHookBody().trimEnd();

describe('success cases', () => {
  it('is produced by lib/hook.sh and delegates to the installed gate path', () => {
    // ARRANGE
    const installed = '.agents/skills/commit/scripts/commit-msg';
    const inRepository = 'skills/commit/scripts/commit-msg';
    // ACT
    const body = canonical;
    // ASSERT
    expect(body).not.toBe('');
    expect(body).toContain(installed);
    expect(body).toContain(inRepository);
  });
});

describe('failure cases', () => {
  it('matches the hook this repository has wired up for itself', () => {
    // ARRANGE
    const path = WIRED_HOOK;
    // ACT
    const wired = readFileSync(path, 'utf8').trimEnd();
    // ASSERT
    expect(wired).toBe(canonical);
  });
});

describe('edge cases', () => {
  it('matches the body reproduced verbatim in assets/setup-husky.md', () => {
    // ARRANGE
    const markdown = readFileSync(ASSET_DOC, 'utf8');
    // ACT
    const documented = firstShellBlockAfter(markdown, '## The canonical hook body');
    // ASSERT
    expect(documented.trimEnd()).toBe(canonical);
  });
});
