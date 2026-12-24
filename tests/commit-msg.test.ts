import { spawnSync } from 'node:child_process';
import { cpSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { createDir, createRepo, GATE, message, runGate, runScript, SOURCE_TRAILER } from './helpers/commit-gate';

const repo = createRepo();

const gate = (msg: string, env?: Record<string, string>) => runGate(msg, { cwd: repo, env });

const TYPES = ['feat', 'fix', 'docs', 'refactor', 'chore', 'style', 'test', 'perf', 'build', 'ci', 'revert'];

const CATEGORIES = ['Added', 'Changed', 'Deprecated', 'Removed', 'Fixed', 'Security'];

const EDITOR_NOISE = (commentChar: string): string =>
  [
    `${commentChar} Please enter the commit message for your changes.`,
    `${commentChar}`,
    `${commentChar} On branch main`,
    `${commentChar} ------------------------ >8 ------------------------`,
    `${commentChar} Do not modify or remove the line above.`,
    'diff --git a/f.txt b/f.txt',
    '@@ -1 +1,2 @@',
    ' hi',
    '+more',
    '',
  ].join('\n');

describe('success cases', () => {
  describe('header', () => {
    it.each(TYPES)('accepts type %s', (type) => {
      // ARRANGE
      const commit = message(`${type}(scope): do a thing`);
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });
  });

  describe('body shape', () => {
    it.each(CATEGORIES)('accepts the %s category', (category) => {
      // ARRANGE
      const commit = message('feat: do a thing', `### ${category}\n1. Thing.`);
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });
  });

  describe('Source trailer', () => {
    it('accepts a parseable trailer', () => {
      // ARRANGE
      const commit = message('feat: do a thing');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });

    it('accepts a reference that resolves without ambient context', () => {
      // ARRANGE
      const trailer = 'Source: https://github.com/hancrafted/skills/issues/123';
      // ACT
      const result = gate(message('feat: do a thing', '### Added\n1. Thing.', trailer));
      // ASSERT
      expect(result.code).toBe(0);
    });

    it('accepts a repository-relative reference, since the form is delegated', () => {
      // ARRANGE
      const trailer = 'Source: docs/specs/0001-commit-gate.md | wire up the gate';
      // ACT
      const result = gate(message('feat: do a thing', '### Added\n1. Thing.', trailer));
      // ASSERT
      expect(result.code).toBe(0);
    });
  });

  describe('the real hook input', () => {
    it('accepts a compliant message buried in the editor template and diff', () => {
      // ARRANGE
      const commit = `${message('feat: do a thing')}\n${EDITOR_NOISE('#')}`;
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });
  });
});

describe('failure cases', () => {
  describe('header', () => {
    it('rejects an unknown type', () => {
      // ARRANGE
      // ACT
      const result = gate(message('banana(scope): do a thing'));
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖ Header');
    });

    it('shows what was actually written', () => {
      // ARRANGE
      const commit = message('banana(scope): do a thing');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.output).toContain('banana(scope): do a thing');
    });

    it('rejects an empty subject', () => {
      // ARRANGE
      const commit = message('feat(scope): ');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(1);
    });

    it('rejects a non-empty second line', () => {
      // ARRANGE
      // ACT
      const result = gate(`feat(scope): do a thing\nnot blank\n\n### Added\n1. Thing.\n\n${SOURCE_TRAILER}\n`);
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖ Header');
    });
  });

  describe('body shape', () => {
    it('rejects a heading outside the six categories', () => {
      // ARRANGE
      // ACT
      const result = gate(message('feat: do a thing', '### Unreleased\n1. Thing.'));
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖ Body');
    });

    it('rejects a category heading carrying extra words', () => {
      // ARRANGE
      const commit = message('feat: do a thing', '### Added some notes\n1. Thing.');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(1);
    });

    it('rejects an H2 category heading', () => {
      // ARRANGE
      const commit = message('feat: do a thing', '## Added\n1. Thing.');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(1);
    });

    it('rejects a body with no category heading at all', () => {
      // ARRANGE
      const commit = message('feat: do a thing', 'Just prose, no heading.');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(1);
    });

    it('rejects a category heading with no numbered item', () => {
      // ARRANGE
      // ACT
      const result = gate(message('feat: do a thing', '### Added\n- a bullet, not a numbered item'));
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖ Body');
    });

    it('rejects when a later heading has no numbered item', () => {
      // ARRANGE
      const commit = message('feat: do a thing', '### Added\n1. Thing.\n\n### Fixed\nProse only.');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(1);
    });

    it('rejects when the only category heading is quoted inside a fence', () => {
      // ARRANGE
      const body = ['Prose only.', '', '```', '### Added', '1. quoted, not real', '```'].join('\n');
      // ACT
      const result = gate(message('docs: sneak a heading', body));
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('no `### <category>` heading');
    });
  });

  describe('Source trailer', () => {
    it('rejects an absent trailer', () => {
      // ARRANGE
      // ACT
      const result = gate(`feat: do a thing\n\n### Added\n1. Thing.\n`);
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖ Source');
    });

    it('rejects a trailer followed by a prose paragraph, which contains Source: yet git log parses no trailer from it', () => {
      // ARRANGE
      // ACT
      const result = gate(`${message('feat: do a thing')}\nOne more thought.\n`);
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖ Source');
    });

    it('rejects a trailer not preceded by a blank line', () => {
      // ARRANGE
      const commit = `feat: do a thing\n\n### Added\n1. Thing.\n${SOURCE_TRAILER}\n`;
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(1);
    });

    it.each(['Source:', 'Source: ', 'Source: |', 'Source:  |  '])('rejects the empty value in %o', (trailer) => {
      // ARRANGE
      // ACT
      const result = gate(message('feat: do a thing', '### Added\n1. Thing.', trailer));
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖ Source');
    });

    it.each(['Source: #123', 'Source: #123 | wire up the gate', 'Source:  #7  '])(
      'rejects the bare issue number in %o, which resolves to nothing in a fork, a mirror, or a corpus',
      (trailer) => {
        // ARRANGE
        // ACT
        const result = gate(message('feat: do a thing', '### Added\n1. Thing.', trailer));
        // ASSERT
        expect(result.code).toBe(1);
        expect(result.output).toContain('bare issue number');
      },
    );

    it.each(['Source: 78', 'Source: 78 | wire up the gate', 'Source:  42  '])(
      'rejects the hashless bare issue number in %o, what a branch name like feature/78-commit-skill yields before expansion',
      (trailer) => {
        // ARRANGE
        // ACT
        const result = gate(message('feat: do a thing', '### Added\n1. Thing.', trailer));
        // ASSERT
        expect(result.code).toBe(1);
        expect(result.output).toContain('bare issue number');
      },
    );
  });

  describe('exemptions', () => {
    it('judges a merge-shaped message when no merge is in progress', () => {
      // ARRANGE
      // ACT
      const result = gate("Merge branch 'topic' into main\n");
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖ Header');
    });

    it('judges the message when the merge probe override points at nothing', () => {
      // ARRANGE
      const commit = 'Merge branch nonsense\n';
      // ACT
      const result = gate(commit, { COMMIT_MSG_GATE_MERGE_HEAD: '/nonexistent/MERGE_HEAD' });
      // ASSERT
      expect(result.code).toBe(1);
    });
  });

  describe('the real hook input', () => {
    it('still rejects a non-compliant message buried in the editor template and diff', () => {
      // ARRANGE
      const commit = `feat: do a thing\n\n${EDITOR_NOISE('#')}`;
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(1);
    });
  });

  describe('invocation', () => {
    it('fails with an explanation when given no argument', () => {
      // ARRANGE
      // ACT
      const result = runScript(GATE, [], { cwd: repo });
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖');
    });

    it('fails with an explanation when the message file is missing', () => {
      // ARRANGE
      // ACT
      const result = runScript(GATE, ['/nonexistent/COMMIT_EDITMSG'], { cwd: repo });
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('✖');
    });

    it('explains itself when lib/ did not come along, instead of a bare "not found" from a failed source of the entry file alone', () => {
      // ARRANGE
      const orphan = createDir();
      cpSync(GATE, join(orphan, 'commit-msg'));
      writeFileSync(join(orphan, 'msg'), message('feat: do a thing'));
      // ACT
      const result = runScript(join(orphan, 'commit-msg'), [join(orphan, 'msg')], { cwd: repo });
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).toContain('incomplete');
    });
  });
});

describe('edge cases', () => {
  describe('header', () => {
    it('accepts an absent scope', () => {
      // ARRANGE
      const commit = message('feat: do a thing');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });

    it('accepts a freeform scope', () => {
      // ARRANGE
      const commit = message('feat(deep/nested path 2): do a thing');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });

    it.each(['feat!: do a thing', 'feat(scope)!: do a thing'])('accepts the bang in %s', (header) => {
      // ARRANGE
      const commit = message(header);
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });
  });

  describe('body shape', () => {
    it('accepts mis-ordered numbering — shape, never sequence', () => {
      // ARRANGE
      const commit = message('feat: do a thing', '### Added\n1. One.\n3. Three.\n2. Two.');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });

    it('accepts prose before, between, and after sections', () => {
      // ARRANGE
      const body = [
        'Why this change happened.',
        '',
        '### Added',
        '1. Thing.',
        '',
        'A note between sections.',
        '',
        '### Fixed',
        '1. Other thing.',
        '',
        'A closing note.',
      ].join('\n');
      // ACT
      const result = gate(message('feat: do a thing', body));
      // ASSERT
      expect(result.code).toBe(0);
    });

    it.each(['```', '~~~'])(
      'accepts a quoted heading inside a %s fence, quotation that is neither judged nor counted',
      (fence) => {
        // ARRANGE
        const body = ['### Changed', '1. Quote the doc heading:', '', fence, '### Warnings', fence].join('\n');
        // ACT
        const result = gate(message('docs: quote a heading', body));
        // ASSERT
        expect(result.code).toBe(0);
      },
    );
  });

  describe('Source trailer', () => {
    it('accepts a reference with no prompt summary', () => {
      // ARRANGE
      const commit = message('feat: do a thing', '### Added\n1. Thing.', 'Source: https://example.com/1');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });

    it('accepts a prompt summary with no reference', () => {
      // ARRANGE
      const commit = message('feat: do a thing', '### Added\n1. Thing.', 'Source: | wire up the gate');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });

    it('accepts repeated trailers', () => {
      // ARRANGE
      const trailers = `${SOURCE_TRAILER}\nSource: https://example.com/2 | a second cause`;
      // ACT
      const result = gate(message('feat: do a thing', '### Added\n1. Thing.', trailers));
      // ASSERT
      expect(result.code).toBe(0);
    });

    it('accepts Co-Authored-By after Source', () => {
      // ARRANGE
      const trailers = `${SOURCE_TRAILER}\nCo-Authored-By: Someone <someone@example.com>`;
      // ACT
      const result = gate(message('feat: do a thing', '### Added\n1. Thing.', trailers));
      // ASSERT
      expect(result.code).toBe(0);
    });
  });

  describe('exemptions', () => {
    it('bypasses the gate during an in-progress merge', () => {
      // ARRANGE
      const merging = createRepo();
      writeFileSync(join(merging, '.git', 'MERGE_HEAD'), 'deadbeef\n');
      // ACT
      const result = runGate("Merge branch 'topic' into main\n", { cwd: merging });
      // ASSERT
      expect(result.code).toBe(0);
    });

    it('judges a legitimate commit that merely describes merge logic', () => {
      // ARRANGE
      // ACT
      const result1 = gate(message('feat: merge two resolvers'));
      const result2 = gate(`feat: merge two resolvers\n`);
      // ASSERT
      expect(result1.code).toBe(0);
      expect(result2.code).toBe(1);
    });

    it.each(['fixup! feat: do a thing', 'squash! feat: do a thing'])('bypasses the gate for %s', (header) => {
      // ARRANGE
      const commit = `${header}\n`;
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });

    it('honours the merge probe override when it points at an existing file', () => {
      // ARRANGE
      const merging = createRepo();
      const probe = join(merging, 'pretend-merge-head');
      writeFileSync(probe, 'deadbeef\n');
      // ACT
      const result = gate('Merge branch nonsense\n', { COMMIT_MSG_GATE_MERGE_HEAD: probe });
      // ASSERT
      expect(result.code).toBe(0);
    });
  });

  describe('the real hook input', () => {
    it('warns that default core.commentChar will strip the H3 headings after the hook passes', () => {
      // ARRANGE
      // ACT
      const result = gate(`${message('feat: do a thing')}\n${EDITOR_NOISE('#')}`);
      // ASSERT
      expect(result.code).toBe(0);
      expect(result.output).toContain('core.commentChar');
    });

    it('stays quiet when core.commentChar keeps the H3 headings intact', () => {
      // ARRANGE
      const configured = createRepo({ 'core.commentChar': ';' });
      // ACT
      const result = runGate(`${message('feat: do a thing')}\n${EDITOR_NOISE(';')}`, { cwd: configured });
      // ASSERT
      expect(result.code).toBe(0);
      expect(result.output).not.toContain('core.commentChar');
    });

    it('does not warn on the -m path, where no comment template is present', () => {
      // ARRANGE
      const commit = message('feat: do a thing');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.output).not.toContain('core.commentChar');
    });

    it('does not drown its explanation in the comment template it was handed', () => {
      // ARRANGE
      // ACT
      const result = gate(`feat: do a thing\n\n### Unreleased\n1. Thing.\n\n${EDITOR_NOISE('#')}`);
      // ASSERT
      expect(result.code).toBe(1);
      expect(result.output).not.toContain('Please enter the commit message');
      expect(result.output).toContain('### Unreleased');
    });

    it('judges a CRLF message on its content', () => {
      // ARRANGE
      const commit = message('feat: do a thing').replace(/\n/g, '\r\n');
      // ACT
      const result = gate(commit);
      // ASSERT
      expect(result.code).toBe(0);
    });
  });

  describe('invocation', () => {
    it('is directly executable, not only sourceable', () => {
      // ARRANGE
      // ACT
      const result = spawnSync(GATE, ['/nonexistent/COMMIT_EDITMSG'], { cwd: repo, encoding: 'utf8' });
      // ASSERT
      expect(result.error).toBeUndefined();
      expect(result.status).toBe(1);
    });
  });
});
