import type { Grader } from '../../../../../harness/graders/grader.types.ts';
import { verdict } from '../../../../../harness/graders/verdict.pure.ts';
import type { GraderContext } from '../../../../../harness/metadata.pure.ts';
import { outsideAllowed } from '../../lib/isolation.pure.ts';

const NEEDS_CONFIG = 'the assertion needs config.allowed, the path prefixes the run may change';
const NO_FILES = 'the run left no metadata with files to read';

const allowedOf = ({ config }: GraderContext): string[] =>
  Array.isArray(config?.allowed) ? config.allowed.filter((item): item is string => typeof item === 'string') : [];

const failureOf = (allowed: readonly string[], files: Readonly<Record<string, string>> | undefined) => {
  if (allowed.length === 0) return NEEDS_CONFIG;
  if (files === undefined) return NO_FILES;
  const outside = outsideAllowed(files, allowed);
  return outside.length > 0 ? `the run changed files outside its own folders: ${outside.join(', ')}` : undefined;
};

const grade: Grader = (_output, context) => {
  // SETUP
  const allowed = allowedOf(context);

  // CHECK
  const failure = failureOf(allowed, context.metadata?.files);

  // VERDICT
  if (failure !== undefined) return verdict(false, failure);
  return verdict(true, `the run changed nothing outside ${allowed.join(', ')}`);
};

export default grade;
