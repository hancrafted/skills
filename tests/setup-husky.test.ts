import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { createDir, createRepo, gitConfig, message, REPO_ROOT, runScript, SETUP_HUSKY } from './helpers/commit-gate';

const SPAWNING_TEST_TIMEOUT_MILLISECONDS = 30_000;

vi.setConfig({ testTimeout: SPAWNING_TEST_TIMEOUT_MILLISECONDS });

function copySkill(dir: string): void {
  cpSync(join(REPO_ROOT, 'skills', 'commit'), join(dir, '.agents', 'skills', 'commit'), { recursive: true });
}

function repoWithSkill(config: Record<string, string> = {}): string {
  const dir = createRepo(config);
  writeFileSync(join(dir, 'package.json'), '{\n  "name": "fixture",\n  "private": true\n}\n');
  mkdirSync(join(dir, '.husky', '_'), { recursive: true });
  writeFileSync(join(dir, '.husky', '_', 'h'), '# husky shim\n');
  copySkill(dir);
  return dir;
}

const setup = (cwd: string) => runScript(SETUP_HUSKY, [], { cwd });

const hookPath = (dir: string) => join(dir, '.husky', 'commit-msg');

describe('success cases', () => {
  describe('wiring the hook', () => {
    it('writes .husky/commit-msg and reports it', () => {
      // ARRANGE
      const dir = repoWithSkill();
      // ACT
      const result = setup(dir);
      // ASSERT
      expect(result.code).toBe(0);
      expect(readFileSync(hookPath(dir), 'utf8')).toContain('.agents/skills/commit/scripts/commit-msg');
      expect(result.output).toContain('.husky/commit-msg');
    });

    it('sets core.commentChar so the body headings survive git cleanup', () => {
      // ARRANGE
      const dir = repoWithSkill();
      // ACT
      const result = setup(dir);
      // ASSERT
      expect(gitConfig(dir, 'core.commentChar')).toBe(';');
      expect(result.output).toContain('core.commentChar');
    });
  });

  describe('the hook it writes', () => {
    it('accepts a compliant message end to end', () => {
      // ARRANGE
      const dir = repoWithSkill();
      setup(dir);
      const good = join(dir, 'good-msg');
      writeFileSync(good, message('feat(gate): wire the commit-msg hook'));
      // ACT
      const result = runScript(hookPath(dir), [good], { cwd: dir });
      // ASSERT
      expect(result.code).toBe(0);
    });
  });
});

describe('failure cases', () => {
  describe('refusing to run', () => {
    it('aborts outside a git repository', () => {
      // ARRANGE
      // ACT
      const result = setup(createDir());
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('git repository');
    });

    it('aborts with an explanation, not a shell error, when the gate cannot be located', () => {
      // ARRANGE
      const dir = createRepo();
      writeFileSync(join(dir, 'package.json'), '{}\n');
      // ACT
      const result = setup(dir);
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('--copy');
    });

    it('aborts when the repository has no package.json, pointing at the manual wiring', () => {
      // ARRANGE
      const dir = createRepo();
      copySkill(dir);
      // ACT
      const result = setup(dir);
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('package.json');
      expect(result.output).toContain('core.hooksPath');
    });
  });

  describe('the hook it writes', () => {
    it('rejects a non-compliant message end to end', () => {
      // ARRANGE
      const dir = repoWithSkill();
      setup(dir);
      const bad = join(dir, 'bad-msg');
      writeFileSync(bad, 'nope, not a conventional commit\n');
      // ACT
      const result = runScript(hookPath(dir), [bad], { cwd: dir });
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖ Header');
    });

    it('explains itself when the skill is absent from the path it expects', () => {
      // ARRANGE
      const source = repoWithSkill();
      setup(source);
      const bare = createRepo();
      cpSync(hookPath(source), join(bare, 'hook'));
      writeFileSync(join(bare, 'msg'), message('feat: x'));
      // ACT
      const result = runScript(join(bare, 'hook'), [join(bare, 'msg')], { cwd: bare });
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('npx skills add');
    });
  });
});

describe('edge cases', () => {
  describe('wiring the hook', () => {
    it('is safe to run twice and says nothing changed', () => {
      // ARRANGE
      const dir = repoWithSkill();
      setup(dir);
      const first = readFileSync(hookPath(dir), 'utf8');
      // ACT
      const second = setup(dir);
      // ASSERT
      expect(second.code).toBe(0);
      expect(readFileSync(hookPath(dir), 'utf8')).toBe(first);
      expect(second.output).toContain('unchanged');
    });

    it('overwrites a stale hook body', () => {
      // ARRANGE
      const dir = repoWithSkill();
      writeFileSync(hookPath(dir), 'echo something else\n');
      // ACT
      const result = setup(dir);
      // ASSERT
      expect(result.code).toBe(0);
      expect(readFileSync(hookPath(dir), 'utf8')).toContain('.agents/skills/commit/scripts/commit-msg');
    });

    it('warns when an existing prepare script never runs husky, and leaves it alone', () => {
      // ARRANGE
      const dir = repoWithSkill();
      writeFileSync(
        join(dir, 'package.json'),
        '{\n  "name": "fixture",\n  "private": true,\n  "scripts": { "prepare": "npm run build" }\n}\n',
      );
      // ACT
      const result = setup(dir);
      // ASSERT
      expect(result.code).toBe(0);
      expect(result.output).toContain('never runs husky');
      const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { scripts: { prepare: string } };
      expect(pkg.scripts.prepare).toBe('npm run build');
    });

    it('leaves an already-safe core.commentChar alone', () => {
      // ARRANGE
      const dir = repoWithSkill({ 'core.commentChar': '%' });
      // ACT
      setup(dir);
      // ASSERT
      expect(gitConfig(dir, 'core.commentChar')).toBe('%');
    });
  });
});
