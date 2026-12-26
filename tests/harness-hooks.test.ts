import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO_ROOT } from './helpers/commit-gate';

const STAND_INS = {
  node: '#!/bin/sh\nprintf "node:%s\\n" "$*"\n[ "$*" != "$FAIL_COMMAND" ]\n',
  npm: '#!/bin/sh\nprintf "npm:%s stdin:%s\\n" "$*" "$(cat)"\n[ "$*" != "$FAIL_COMMAND" ]\n',
  hancrafted: '#!/bin/sh\nprintf "hancrafted:%s stdin:%s\\n" "$*" "$(cat)"\n[ "$*" != "$FAIL_COMMAND" ]\n',
  git: '#!/bin/sh\ncase "$1" in\nmerge-base) [ "$NO_BASE" != 1 ] || exit 1; echo base-sha;;\ndiff) exit "${INDEX_CHANGED:-0}";;\n*) exit 1;;\nesac\n',
};

const PUSHED_REF = 'refs/heads/topic local-sha refs/heads/topic remote-sha';
const GUARD = 'node:skills/drive/scripts/drive.ts guard';
const VERIFY_COMMIT = 'hancrafted:verify commit --from-hook stdin:';
const REFS_CHECK = 'npm:run -s refs -- --check stdin:';
const VERIFY_PUSH = `hancrafted:verify push --from-hook stdin:${PUSHED_REF}`;

function withoutGitEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([name]) => !name.startsWith('GIT_')));
}

function runHook(hook: 'pre-commit' | 'pre-push', env: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'harness-hooks-'));
  try {
    for (const [command, script] of Object.entries(STAND_INS)) {
      writeFileSync(join(dir, command), script);
      chmodSync(join(dir, command), 0o755);
    }
    const run = spawnSync('sh', [join(REPO_ROOT, '.husky', hook)], {
      cwd: dir,
      env: { ...withoutGitEnv(process.env), PATH: `${dir}:${process.env.PATH}`, ...env },
      input: hook === 'pre-push' ? `${PUSHED_REF}\n` : '',
      encoding: 'utf8',
      timeout: 60_000,
    });
    return { status: run.status, calls: run.stdout.split('\n').filter((line) => line !== '') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('success cases', () => {
  it('runs the drive guard, then the managed commit verification', () => {
    // ARRANGE
    const expected = [GUARD, VERIFY_COMMIT];
    // ACT
    const result = runHook('pre-commit');
    // ASSERT
    expect(result.status).toBe(0);
    expect(result.calls).toEqual(expected);
  });

  it('checks a changed reference index with closed stdin, then verifies the refs git pushes', () => {
    // ARRANGE
    const env = { INDEX_CHANGED: '1' };
    const expected = [REFS_CHECK, VERIFY_PUSH];
    // ACT
    const result = runHook('pre-push', env);
    // ASSERT
    expect(result.status).toBe(0);
    expect(result.calls).toEqual(expected);
  });
});

describe('failure cases', () => {
  it('blocks a commit the drive guard refuses, before verification', () => {
    // ARRANGE
    const env = { FAIL_COMMAND: 'skills/drive/scripts/drive.ts guard' };
    const expected = [GUARD];
    // ACT
    const result = runHook('pre-commit', env);
    // ASSERT
    expect(result.status).toBe(1);
    expect(result.calls).toEqual(expected);
  });

  it('blocks a commit when verification fails', () => {
    // ARRANGE
    const env = { FAIL_COMMAND: 'verify commit --from-hook' };
    // ACT
    const result = runHook('pre-commit', env);
    // ASSERT
    expect(result.status).toBe(1);
  });

  it('blocks a push on a broken reference index, before verification', () => {
    // ARRANGE
    const env = { INDEX_CHANGED: '1', FAIL_COMMAND: 'run -s refs -- --check' };
    const expected = [REFS_CHECK];
    // ACT
    const result = runHook('pre-push', env);
    // ASSERT
    expect(result.status).toBe(1);
    expect(result.calls).toEqual(expected);
  });

  it('blocks a push when verification fails', () => {
    // ARRANGE
    const env = { FAIL_COMMAND: 'verify push --from-hook' };
    // ACT
    const result = runHook('pre-push', env);
    // ASSERT
    expect(result.status).toBe(1);
  });
});

describe('edge cases', () => {
  it('skips the reference check when the index is unchanged and still verifies', () => {
    // ARRANGE
    const expected = [VERIFY_PUSH];
    // ACT
    const result = runHook('pre-push');
    // ASSERT
    expect(result.status).toBe(0);
    expect(result.calls).toEqual(expected);
  });

  it('skips the reference check without a merge base and still verifies', () => {
    // ARRANGE
    const env = { NO_BASE: '1', INDEX_CHANGED: '1' };
    const expected = [VERIFY_PUSH];
    // ACT
    const result = runHook('pre-push', env);
    // ASSERT
    expect(result.status).toBe(0);
    expect(result.calls).toEqual(expected);
  });
});
