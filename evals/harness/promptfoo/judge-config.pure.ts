import { isRecord } from '../guards.pure.ts';

export interface JudgeConfig {
  readonly model?: string;
}

export function parseJudgeConfig(value: unknown): JudgeConfig {
  if (value === undefined) return {};
  if (isRecord(value) && (value.model === undefined || typeof value.model === 'string')) {
    return typeof value.model === 'string' ? { model: value.model } : {};
  }
  throw new Error('judge config takes an optional model, a string');
}

export type JudgeAgentName = 'claude' | 'copilot';

export const judgeAgentFrom = (environment: NodeJS.ProcessEnv): JudgeAgentName =>
  environment.EVALS_JUDGE_AGENT === undefined ? 'claude' : 'claude';

export const copilotModelFor = (model: string | undefined): string | undefined => model;
