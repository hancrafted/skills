import { describe, expect, it } from 'vitest';
import JudgeProvider from './judge-provider.ts';

const standIns = { EVALS_CLAUDE_BIN: 'claude-stand-in', EVALS_COPILOT_BIN: 'copilot-stand-in' };

describe('success cases', () => {
  it('reports claude as the judge by default', () => {
    // ARRANGE
    const expected = 'agent:claude-judge';

    // ACT
    const id = new JudgeProvider({}, standIns).id();

    // ASSERT
    expect(id).toBe(expected);
  });

  it.fails('reports copilot as the judge when EVALS_JUDGE_AGENT names it', () => {
    // ARRANGE
    const expected = 'agent:copilot-judge';

    // ACT
    const id = new JudgeProvider({}, { ...standIns, EVALS_JUDGE_AGENT: 'copilot' }).id();

    // ASSERT
    expect(id).toBe(expected);
  });
});
