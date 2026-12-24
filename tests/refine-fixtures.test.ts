import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const REFINE = path.join(import.meta.dirname, '../skills/refine');
const FIXTURES = path.join(import.meta.dirname, '../evals/skills/refine/fixtures');
const SKILL_HOME = 'docs/agents/skill-home/refine';
const CONTRACT = 'docs/agents/issue-tracker.md';

const homeOf = (fixture: string): string => path.join(FIXTURES, fixture, SKILL_HOME);
const profileOf = (fixture: string): string => path.join(homeOf(fixture), 'local/calibration.md');

const run = (script: string, ...args: string[]) =>
  spawnSync('bash', [path.join(REFINE, 'scripts', script), ...args], { encoding: 'utf8' });

const profileChange = (fixture: string) =>
  run('profile.sh', 'changed', path.join(REFINE, 'references/mental-model.md'), profileOf(fixture));

const contractFixtures = readdirSync(FIXTURES).filter((fixture) => existsSync(path.join(FIXTURES, fixture, CONTRACT)));

describe('success cases', () => {
  it.each(contractFixtures)('%s: its skill home passes paths.sh', (fixture) => {
    // ARRANGE
    const expected = 'Paths: ok';

    // ACT
    const { status, stdout } = run('paths.sh', homeOf(fixture));

    // ASSERT
    expect(stdout.trim()).toBe(expected);
    expect(status).toBe(0);
  });

  it.each(['saved-profile-in-date', 'saved-profile-with-local-rule'])('%s: its profile is current', (fixture) => {
    // ARRANGE
    const expected = 'Profile: current';

    // ACT
    const { stdout } = profileChange(fixture);

    // ASSERT
    expect(stdout.trim()).toBe(expected);
  });
});

describe('failure cases', () => {
  it('workflow-unusable-home: its skill home fails paths.sh', () => {
    // ARRANGE
    const fixture = 'workflow-unusable-home';

    // ACT
    const { status } = run('paths.sh', homeOf(fixture));

    // ASSERT
    expect(status).not.toBe(0);
  });
});

describe('edge cases', () => {
  it('calibration-question-changed: its profile answers a question that changed since', () => {
    // ARRANGE
    const current = 'Profile: current';

    // ACT
    const { stdout } = profileChange('calibration-question-changed');

    // ASSERT
    expect(stdout.trim()).not.toBe(current);
  });
});
