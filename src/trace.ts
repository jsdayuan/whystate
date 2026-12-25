export const attribute = 'data-whystate';

export interface Position {
  line: number;
  column: number;
}

export interface Reference {
  term: number;
  definition: number;
  inverted: boolean;
}

export interface Guard extends Position {
  expression: string;
  terms: string[];
  mode: 'single' | 'any' | 'all' | 'mixed';
  references: Reference[];
}

export interface Definition extends Guard {
  name: string;
}

export interface Site extends Guard {
  file: string;
  tag: string;
  definitions: Definition[];
}

export type Status = 'true' | 'false' | 'skipped';
export interface Snapshot {
  site: Site;
  disabled: boolean;
  states: Status[];
  definitions: Status[][];
}
export interface Inspection extends Snapshot {
  nativeDisabled: boolean;
}

// Each initializer owns a probe in its original lexical block. Never retain values.
export function capture(width: number) {
  const flags = Array<string>(width).fill('-');
  function read<T>(index: number, value: T): T {
    flags[index] = value ? '1' : '0';
    return value;
  }
  return { read, flags };
}
type Capture = ReturnType<typeof capture>;
type Evaluate = <T>(
  expression: (observe: Capture['read']) => T,
  ...definitions: Capture[]
) => { disabled: T; [attribute]: string };

// Per-render values live on the committed element, never in a "latest render" map.
export function createRegistry() {
  const sites = new Map<number, Site>();
  let next = 0;
  function bind(site: Site, dispose?: (cleanup: () => void) => void): Evaluate {
    const id = ++next;
    sites.set(id, site);
    dispose?.(() => sites.delete(id));
    return (expression, ...definitions) => {
      const root = capture(site.terms.length);
      const disabled = expression(root.read);
      let token = `${id}:${disabled ? '1' : '0'}${root.flags.join('')}`;
      for (const entry of definitions) token += entry.flags.join('');
      return { disabled, [attribute]: token };
    };
  }

  function decode(token: string | null): Snapshot | undefined {
    if (!token || !/^\d+:[01][01-]+$/.test(token)) return;
    const [id, flags] = token.split(':');
    const site = sites.get(Number(id));
    if (!site || !flags) return;
    let offset = 1;
    const unpack = (guard: Guard) => {
      const start = offset;
      offset += guard.terms.length;
      return Array.from(
        flags.slice(start, offset),
        (flag): Status => (flag === '-' ? 'skipped' : flag === '1' ? 'true' : 'false'),
      );
    };
    const states = unpack(site);
    const definitions = site.definitions.map(unpack);
    if (offset !== flags.length) return;
    return { site, disabled: flags[0] === '1', states, definitions };
  }
  return { bind, decode };
}
