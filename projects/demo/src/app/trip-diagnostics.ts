import type { MermaidRuntime } from '@daxur-studios/mermaid-runtime';

/** Synthetic checks on the submitted trip, independent until the public API join. */
export const DIAGNOSTIC_STEPS = [
  { type: 'shell', title: 'Export receipt', label: 'CLI', detail: 'Export a receipt for the captured trip number.' },
  { type: 'log', title: 'Watch trip events', label: 'Logs', detail: 'Find the saved event for DEMO-1042 in the trip service log.' },
  { type: 'verify', title: 'Verify depot', label: 'Check', detail: 'Compare the requested depot with the form submission receipt.' },
] as const;

/** Fixed outcomes can be shared in a camera link without including any output. */
export const DIAGNOSTICS = [
  { id: 'diagnostics', label: 'All checks pass', failedType: null, error: null },
  { id: 'diagnostics-cli', label: 'CLI exit code 1', failedType: 'shell', error: 'Receipt export failed with exit code 1.' },
  { id: 'diagnostics-log', label: 'Log timeout', failedType: 'log', error: 'No matching saved event within 1 second.' },
  { id: 'diagnostics-check', label: 'Depot mismatch', failedType: 'verify', error: 'The submitted depot differs from the requested depot.' },
] as const;

/** Only the final lines of command output and log context belong in the small preview. */
const TAIL_LENGTH = 3;
/** Each simulated second has four observations, one per Advance tick. */
const OBSERVATIONS = 4;

/** Derive bounded sample output from the step clock so pause, reset and replay need no timers. */
export function diagnosticEvidence(step: MermaidRuntime.Node, depot: string, scenario: string) {
  const finished = step.status === 'failed' || step.status === 'complete';
  if (!finished && step.status !== 'running') return null;
  const fails = finished ? step.status === 'failed' : DIAGNOSTICS.find(item => item.id === scenario)?.failedType === step.type;
  const count = finished ? OBSERVATIONS : Math.floor((step.progressPercent ?? 0) * OBSERVATIONS / 100);
  const elapsed = count / OBSERVATIONS;
  switch (step.type) {
    case 'shell': {
      const lines = ['Reading DEMO-1042', 'Found 1 trip leg', 'Writing receipt…', fails ? 'Write denied' : 'Receipt exported'];
      return { kind: 'shell', elapsed, lines: lines.slice(0, count).slice(-TAIL_LENGTH), exit: finished ? Number(fails) : null } as const;
    }
    case 'log': {
      const events = ['1042 received', '1041 saved', '1042 indexed', fails ? '1043 saved' : '1042 saved'];
      const lines = events.slice(0, count).map((event, i) => ({
        time: ((i + 1) / OBSERVATIONS).toFixed(2), text: 'DEMO-' + event, matched: event === '1042 saved',
      })).slice(-TAIL_LENGTH);
      return { kind: 'log', elapsed, lines, matches: lines.filter(line => line.matched).length } as const;
    }
    case 'verify': {
      const expected = depot.trim() || '(empty)';
      const mismatch = expected === 'South depot' ? 'North depot' : 'South depot';
      const actual = count < OBSERVATIONS / 2 ? null : fails ? mismatch : expected;
      return { kind: 'verify', expected, actual, result: !finished ? 'Comparing' : fails ? 'Mismatch' : 'Match' } as const;
    }
    default: return null;
  }
}
