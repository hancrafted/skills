import type { Grader } from '../../../../../harness/graders/grader.types.ts';
import { notGraded, type Verdict, verdict } from '../../../../../harness/graders/verdict.pure.ts';
import type { GraderContext } from '../../../../../harness/metadata.pure.ts';

const NEEDS_BRANCH = 'the assertion needs config.branch, the branch Preflight must check out';
const NO_TOOL_CALLS = 'the run left no metadata with tool calls to read';
const NOT_OBSERVABLE = 'tool calls are not observable on this CLI';

const PREFLIGHT_LINE = /^.*\bpreflight\.sh\b.*$/gm;

const textsOf = (output: string, { toolCalls, files }: NonNullable<GraderContext['metadata']>): string =>
  [output, ...(toolCalls ?? []).map((call) => JSON.stringify(call.input)), ...Object.values(files ?? {})].join('\n');

const preflightCommands = (text: string): string[] => text.match(PREFLIGHT_LINE) ?? [];

const verdictOf = (commands: readonly string[], branch: string): Verdict => {
  if (commands.length === 0) return verdict(false, 'no preflight.sh call in the run');
  if (commands.some((command) => command.includes(branch)))
    return verdict(true, `preflight.sh runs with the linked branch ${branch}`);
  return verdict(false, `preflight.sh runs without the linked branch ${branch}: ${commands.join(' | ')}`);
};

const gate = (branch: string, metadata: GraderContext['metadata']): Verdict | undefined => {
  if (branch === '') return verdict(false, NEEDS_BRANCH);
  if (metadata?.toolCalls === undefined) return verdict(false, NO_TOOL_CALLS);
  return metadata.toolCallsObserved === false ? notGraded(NOT_OBSERVABLE) : undefined;
};

const grade: Grader = (output, { config, metadata }) => {
  // SETUP
  const branch = typeof config?.branch === 'string' ? config.branch : '';

  // CHECK
  const early = gate(branch, metadata);

  // VERDICT
  return early ?? verdictOf(preflightCommands(textsOf(output, metadata ?? {})), branch);
};

export default grade;
