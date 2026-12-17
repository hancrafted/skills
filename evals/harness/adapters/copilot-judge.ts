export const copilotJudgeArgs = (prompt: string, model: string | undefined): string[] =>
  prompt === model ? [prompt] : [];
