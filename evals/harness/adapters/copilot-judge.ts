import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { launchCli } from '../launcher.ts';
import type { ProcessResult } from '../process.ts';
import { copilotModelFor } from '../promptfoo/judge-config.pure.ts';
import { JUDGE_TIMEOUT_MILLISECONDS, type JudgeOptions } from './claude.ts';
import { copilotSpec } from './copilot.ts';

export const copilotJudgeArgs = (prompt: string, model: string | undefined): string[] => {
  const copilotModel = copilotModelFor(model);
  return ['-p', prompt, '--silent', '--no-ask-user', ...(copilotModel === undefined ? [] : ['--model', copilotModel])];
};

export async function runCopilotJudge(prompt: string, options: JudgeOptions): Promise<ProcessResult> {
  const folder = await mkdtemp(path.join(tmpdir(), 'evals-judge-'));
  try {
    return await launchCli({
      command: options.binary ?? copilotSpec.binaryName,
      args: copilotJudgeArgs(prompt, options.model),
      cwd: folder,
      parentEnvironment: options.parentEnvironment,
      timeoutMilliseconds: options.timeoutMilliseconds ?? JUDGE_TIMEOUT_MILLISECONDS,
    });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
