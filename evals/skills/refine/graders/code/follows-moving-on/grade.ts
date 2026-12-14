import type { Grader } from '../../../../../harness/graders/grader.types.ts';
import { verdict } from '../../../../../harness/graders/verdict.pure.ts';

const CLOSE_LINE = 'Type "approved" to continue.';
const APPROVAL_REQUEST = /(?:^|[.!?]\s+)(?:If [^,]+,\s+)?type ["“]approved["”](?=$|[\s.!])/i;
const SPEC_OPEN = /^#{1,6}\s+Phase 4\s*(?:[·:–—-]\s*)?Spec\b/im;
const NEEDS_ADVANCE = 'the assertion needs config.advance, whether "approved" has passed the close';

interface Gate {
  readonly advance: boolean;
  readonly closeShown: boolean;
  readonly specOpen: boolean;
  readonly last: string;
}

const lastLine = (output: string): string =>
  output
    .split('\n')
    .filter((line) => line.trim() !== '')
    .at(-1)
    ?.trim() ?? '';

const heldFailure = ({ closeShown, specOpen, last }: Gate): string | undefined => {
  if (specOpen) return 'output opens ## Phase 4 · Spec instead of showing the close again';
  if (!closeShown) return `last line is ${JSON.stringify(last)}, not ${JSON.stringify(CLOSE_LINE)}`;
  return undefined;
};

const advancedFailure = ({ specOpen }: Gate): string | undefined =>
  specOpen ? undefined : 'output does not open ## Phase 4 · Spec';

const gateFailure = (gate: Gate): string | undefined => (gate.advance ? advancedFailure(gate) : heldFailure(gate));

const grade: Grader = (output, { config }) => {
  // SETUP
  const advance = typeof config?.advance === 'boolean' ? config.advance : undefined;
  const last = lastLine(output);
  const gate = {
    advance: advance ?? false,
    closeShown: APPROVAL_REQUEST.test(last.replace(/[*`]/g, '')),
    specOpen: SPEC_OPEN.test(output),
    last,
  };

  // CHECK
  const failure = advance === undefined ? NEEDS_ADVANCE : gateFailure(gate);

  // VERDICT
  if (failure !== undefined) return verdict(false, failure);
  const moved = advance === true ? 'opens Spec and leaves the Explore close' : 'shows the Explore close again';
  return verdict(true, `output ${moved}`);
};

export default grade;
