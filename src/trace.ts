export const attribute = 'data-whystate';

export interface Site {
  file: string;
  line: number;
  column: number;
  tag: string;
  expression: string;
  terms: string[];
  mode: 'single' | 'any' | 'all' | 'mixed';
}

export type Status = 'true' | 'false' | 'skipped';
export interface Snapshot {
  site: Site;
  disabled: boolean;
  states: Status[];
}
type Probe = <T>(index: number, value: T) => T;
type Evaluate = <T>(expression: (observe: Probe) => T) => { disabled: T; [attribute]: string };

// Per-render values live on the committed element, never in a "latest render" map.
export function createRegistry() {
  const sites = new Map<number, Site>();
  let next = 0;
  function bind(site: Site, dispose?: (cleanup: () => void) => void): Evaluate {
    const id = ++next;
    sites.set(id, site);
    dispose?.(() => sites.delete(id));
    return (expression) => {
      const states = Array<string>(site.terms.length).fill('-');
      const disabled = expression((index, value) => {
        states[index] = value ? '1' : '0';
        return value;
      });
      return { disabled, [attribute]: `${id}:${disabled ? '1' : '0'}${states.join('')}` };
    };
  }
  function decode(token: string | null): Snapshot | undefined {
    if (!token || !/^\d+:[01][01-]+$/.test(token)) return;
    const [id, flags] = token.split(':');
    const site = sites.get(Number(id));
    if (!site || !flags || flags.length !== site.terms.length + 1) return;
    const states = Array.from(
      flags.slice(1),
      (flag): Status => (flag === '-' ? 'skipped' : flag === '1' ? 'true' : 'false'),
    );
    return { site, disabled: flags[0] === '1', states };
  }
  return { bind, decode };
}

export function blocker(snapshot: Snapshot): number | undefined {
  if (!snapshot.disabled) return;
  if (snapshot.site.mode === 'any' || snapshot.site.mode === 'single') {
    const index = snapshot.states.indexOf('true');
    if (index >= 0) return index;
  }
  return undefined;
}

export interface Inspection extends Snapshot {
  nativeDisabled: boolean;
}

export function context(snapshot: Inspection) {
  const { site, states, disabled } = snapshot;
  return [
    `WhyState · ${site.file}:${site.line}:${site.column}`,
    `<${site.tag}> disabled={${site.expression}}`,
    `Expression truthiness: ${disabled}`,
    `Browser :disabled: ${snapshot.nativeDisabled}`,
    'Runtime truthiness (skipped = not evaluated):',
    ...site.terms.map((term, i) => `- ${term}: ${states[i]}`),
    'Check the intended business rule before proposing a fix. Preserve valid guards.',
  ].join('\n');
}
