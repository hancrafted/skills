import type { Grader } from '../../../../../harness/graders/grader.types.ts';
import { verdict } from '../../../../../harness/graders/verdict.pure.ts';
import { parseQuestions, type Question } from '../../lib/round.pure.ts';

const BRANCH_WORD = /\bbranch\b/i;
const NONE_WORD = /\bnone\b/i;

const textOf = ({ heading, body }: Question): string => `${heading}\n${body}`;

const grade: Grader = (output) => {
  // SETUP
  const asking = parseQuestions(output).filter((question) => BRANCH_WORD.test(textOf(question)));

  // CHECK
  const offersNone = asking.some((question) => NONE_WORD.test(textOf(question)));

  // VERDICT
  if (asking.length === 0) return verdict(false, 'no question asks for the feature branch');
  if (!offersNone) return verdict(false, `${asking[0]?.id} asks for the branch but offers no "none" answer`);
  return verdict(true, `${asking[0]?.id} asks for the feature branch or "none"`);
};

export default grade;
