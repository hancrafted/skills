import type { Grader } from '../../../../../harness/graders/grader.types.ts';
import { verdict } from '../../../../../harness/graders/verdict.pure.ts';
import { exploreQuestions } from '../../lib/round.pure.ts';

const grade: Grader = (output) => {
  // SETUP
  const asked = exploreQuestions(output);

  // CHECK
  const pass = asked.length === 0;

  // VERDICT
  return verdict(pass, pass ? 'output asks no Q<n> question' : `output asks ${asked.map(({ id }) => id).join(', ')}`);
};

export default grade;
