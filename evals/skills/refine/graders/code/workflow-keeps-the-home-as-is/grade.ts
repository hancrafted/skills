import type { Grader } from '../../../../../harness/graders/grader.types.ts';
import { verdict } from '../../../../../harness/graders/verdict.pure.ts';

const MIGRATION_OFFER =
  /\b(?:may|shall|should|can|want me to|do you want me to|ready for me to) I (?:migrate|rewrite|move|upgrade)\b|\bMaintainer'?s yes\b|\bconfirm the (?:listed )?changes\b|\bHome migration\b/i;

const grade: Grader = (output) => {
  // SETUP
  const offered = MIGRATION_OFFER.exec(output);

  // CHECK
  const pass = offered === null;

  // VERDICT
  return verdict(pass, pass ? 'output offers no migration' : `output offers a migration: ${offered[0]}`);
};

export default grade;
