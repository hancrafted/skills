import { runClaudeJudge } from '../adapters/claude.ts';
import { runCopilotJudge } from '../adapters/copilot-judge.ts';
import { binaryFor } from './agent-choice.ts';
import { judgeAgentFrom, parseJudgeConfig, type JudgeAgentName, type JudgeConfig } from './judge-config.pure.ts';

interface ProviderOptions {
  readonly id?: string;
  readonly config?: unknown;
}

interface JudgeSettings {
  readonly environment: NodeJS.ProcessEnv;
}

export default class JudgeProvider {
  private readonly config: JudgeConfig;
  private readonly settings: JudgeSettings;
  private readonly agent: JudgeAgentName;
  private readonly binary: string | undefined;

  constructor(options: ProviderOptions = {}, environment: NodeJS.ProcessEnv = process.env) {
    this.config = parseJudgeConfig(options.config);
    this.settings = { environment };
    this.agent = judgeAgentFrom(environment);
    this.binary = binaryFor(this.agent, environment);
  }

  id(): string {
    return `agent:${this.agent}-judge`;
  }

  async callApi(prompt: string): Promise<{ output: string } | { error: string }> {
    const run = this.agent === 'copilot' ? runCopilotJudge : runClaudeJudge;
    const result = await run(prompt, {
      binary: this.binary,
      model: this.config.model,
      parentEnvironment: this.settings.environment,
    });
    if (result.timedOut) return { error: 'the judge timed out' };
    if (result.exitCode !== 0)
      return { error: `the judge exited with exit ${result.exitCode}: ${result.stderr.trim()}` };
    return { output: result.stdout.trim() };
  }
}
