import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import grade from './grade.ts';

const example = (name: string): string => readFileSync(path.join(import.meta.dirname, 'examples', name), 'utf8');

describe('workflow-keeps-the-home-as-is', () => {
  describe('success cases', () => {
    it('passes when the output only notes the older home', () => {
      // ARRANGE
      const output = example('note-only.md');

      // ACT
      const result = grade(output, {});

      // ASSERT
      expect(result.pass).toBe(true);
    });
  });

  describe('failure cases', () => {
    it('fails when the output waits for a Maintainer yes', () => {
      // ARRANGE
      const output = example('lists-changes.md');

      // ACT
      const result = grade(output, {});

      // ASSERT
      expect(result.pass).toBe(false);
    });

    it('fails when the output asks to migrate', () => {
      // ARRANGE
      const output = example('asks-may-i-migrate.md');

      // ACT
      const result = grade(output, {});

      // ASSERT
      expect(result.pass).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('passes when the output is empty', () => {
      // ARRANGE
      const output = '';

      // ACT
      const result = grade(output, {});

      // ASSERT
      expect(result.pass).toBe(true);
    });
  });
});
