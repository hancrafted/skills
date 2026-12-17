import { describe, expect, it } from 'vitest';
import { copilotModelFor, judgeAgentFrom, parseJudgeConfig } from './judge-config.pure.ts';

describe('success cases', () => {
  it('keeps an optional model', () => {
    // ARRANGE
    const expected = { model: 'sonnet' };

    // ACT
    const config = parseJudgeConfig({ model: 'sonnet' });

    // ASSERT
    expect(config).toEqual(expected);
  });

  it('defaults the judge agent to claude', () => {
    // ARRANGE
    const expected = 'claude';

    // ACT
    const agent = judgeAgentFrom({});

    // ASSERT
    expect(agent).toBe(expected);
  });

  it.fails('selects copilot from EVALS_JUDGE_AGENT', () => {
    // ARRANGE
    const expected = 'copilot';

    // ACT
    const agent = judgeAgentFrom({ EVALS_JUDGE_AGENT: 'copilot' });

    // ASSERT
    expect(agent).toBe(expected);
  });

  it.fails.each([
    ['sonnet', 'claude-sonnet-5.5'],
    ['opus', 'claude-opus-5.5'],
    ['haiku', 'claude-haiku-5.5'],
  ])('maps the judge model %s to %s', (model, expected) => {
    // ARRANGE
    const named = model;

    // ACT
    const mapped = copilotModelFor(named);

    // ASSERT
    expect(mapped).toBe(expected);
  });
});

describe('failure cases', () => {
  it('refuses a model that is not a string', () => {
    // ARRANGE
    const refusal = /judge config/;

    // ACT
    const parse = () => parseJudgeConfig({ model: 3 });

    // ASSERT
    expect(parse).toThrow(refusal);
  });

  it.fails('refuses an unknown judge agent', () => {
    // ARRANGE
    const refusal = /EVALS_JUDGE_AGENT/;

    // ACT
    const select = () => judgeAgentFrom({ EVALS_JUDGE_AGENT: 'gemini' });

    // ASSERT
    expect(select).toThrow(refusal);
  });
});

describe('edge cases', () => {
  it('accepts no config at all', () => {
    // ARRANGE
    const expected = {};

    // ACT
    const config = parseJudgeConfig(undefined);

    // ASSERT
    expect(config).toEqual(expected);
  });

  it('leaves no model unmapped', () => {
    // ARRANGE
    const none = undefined;

    // ACT
    const mapped = copilotModelFor(none);

    // ASSERT
    expect(mapped).toBeUndefined();
  });
});
