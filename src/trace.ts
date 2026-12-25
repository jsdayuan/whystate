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
  inputs?: { term: number; name: string; inverted: boolean }[];
}

export interface Definition extends Guard {
  name: string;
  file?: string;
  component?: string;
  hook?:
    | { kind: 'state'; setter: string | null; calls: Position[] }
    | { kind: 'memo'; reused?: boolean }
    | { kind: 'return'; name: string };
}

export interface Site extends Guard {
  file: string;
  tag: string;
  definitions: Definition[];
  prop?: string;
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
  return { read, flags, source: undefined as string | undefined };
}

type Capture = ReturnType<typeof capture>;
type Observation<T> = { disabled: T; [attribute]: string };
type Evaluate = <T>(
  expression: (observe: Capture['read']) => T,
  definitions?: Capture[],
  props?: unknown,
) => Observation<T>;
type Collect = <T>(name: string, observation: Observation<T>) => T;
type Entry = { site: Site; slots: string[] };
type Origin = { index: number; result: boolean };

// Only the exact props object can connect two renders. Do not mutate React
// elements, inject hidden props, or fall back to matching values or names.
const maxLinkedLength = 8192;
function createLinks() {
  const links = new WeakMap<object, Map<string, string>>();
  function pass<T extends { props: object }>(make: (collect: Collect) => T): T {
    let sources: Map<string, string> | undefined;
    const element = make((name, observation) => {
      if (typeof observation.disabled === 'boolean') {
        sources ??= new Map();
        sources.set(name, observation[attribute]);
      }
      return observation.disabled;
    });
    if (sources && element?.props && typeof element.props === 'object')
      links.set(element.props, sources);
    return element;
  }
  function attach(token: string, slots: string[], props: unknown, definitions: Capture[]) {
    if (!slots.length) return token;
    const origins = props && typeof props === 'object' ? links.get(props) : undefined;
    // One length-delimited segment per distinct input. A shared or recursive
    // component tree must not duplicate unbounded histories into a DOM attribute.
    for (const name of slots) {
      const source = name.startsWith('#')
        ? definitions[Number(name.slice(1))]?.source
        : origins?.get(name);
      if (!source || token.length + source.length > maxLinkedLength) token += ';0:';
      else token += `;${source.length}:${source}`;
    }
    return token;
  }
  return { pass, attach };
}

function unpack(flags: string, site: Site) {
  let offset = 1;
  const states = (guard: Guard) => {
    const start = offset;
    offset += guard.terms.length;
    return Array.from(
      flags.slice(start, offset),
      (flag): Status => (flag === '-' ? 'skipped' : flag === '1' ? 'true' : 'false'),
    );
  };
  const root = states(site);
  const reused = new Set<number>();
  const definitions = site.definitions.map((def, index) => {
    const bits = states(def);
    if (def.hook?.kind === 'memo' && flags[offset++] === '1') reused.add(index);
    return bits;
  });
  if (offset !== flags.length) return;
  return { root, definitions, reused };
}

// Flatten linked sites in dependency order so the inspector and agent use
// exactly the same short-circuit and blocker rules as local const definitions.
function decodeSnapshot(token: string, sites: Map<number, Entry>): Snapshot | undefined {
  const definitions: Definition[] = [];
  const values: Status[][] = [];
  function read(encoded: string, prop?: string) {
    const head = /^(\d+):([01][01-]+)(?=;|$)/.exec(encoded);
    if (!head?.[2]) return;
    const entry = sites.get(Number(head[1]));
    if (!entry || entry.site.prop !== prop) return;
    const { site, slots } = entry;
    const flags = head[2];
    const state = unpack(flags, site);
    if (!state) return;
    const origins = new Map<string, Origin>();
    let cursor = head[0].length;
    for (const name of slots) {
      const segment = /^;(\d+):/.exec(encoded.slice(cursor));
      if (!segment) return;
      cursor += segment[0].length;
      const end = cursor + Number(segment[1]);
      if (end > encoded.length) return;
      if (end > cursor) {
        const isHook = name.startsWith('#');
        const parent = read(encoded.slice(cursor, end), isHook ? '#return' : name);
        if (parent) {
          origins.set(name, { index: definitions.length, result: parent.result });
          definitions.push({
            ...parent.guard,
            name: isHook ? parent.site.tag : name,
            ...(isHook
              ? { hook: { kind: 'return' as const, name: parent.site.tag } }
              : { component: parent.site.tag }),
            file: parent.site.file,
          });
          values.push(parent.states);
        }
      }
      cursor = end;
    }
    if (cursor !== encoded.length) return;
    const base = definitions.length;
    function resolve(guard: Guard, states: Status[]): Guard {
      const references = guard.references.map((ref) => ({
        ...ref,
        definition: ref.definition + base,
      }));
      for (const input of guard.inputs ?? []) {
        const status = states[input.term];
        const origin = origins.get(input.name);
        if (
          !origin ||
          status === 'skipped' ||
          origin.result !== ((status === 'true') !== input.inverted)
        )
          continue;
        references.push({ term: input.term, definition: origin.index, inverted: input.inverted });
      }
      return { ...guard, references };
    }
    site.definitions.forEach((def, index) => {
      const states = state.definitions[index];
      if (!states) throw Error('Missing definition flags');
      if (state.reused.has(index)) {
        // The guard ran earlier. Its dependencies may be different now.
        definitions.push({
          ...def,
          file: site.file,
          hook: { kind: 'memo', reused: true },
          references: [],
        });
      } else definitions.push({ ...def, ...resolve(def, states), file: site.file });
      values.push(states);
    });
    return { site, guard: resolve(site, state.root), states: state.root, result: flags[0] === '1' };
  }
  const root = read(token);
  if (!root) return;
  return {
    site: { ...root.site, ...root.guard, definitions },
    disabled: root.result,
    states: root.states,
    definitions: values,
  };
}

// Per-render values live on the committed element, never in a "latest render" map.
export function createRegistry() {
  const sites = new Map<number, Entry>();
  const { pass, attach } = createLinks();
  let next = 0;
  function bind(site: Site, dispose?: (cleanup: () => void) => void): Evaluate {
    const id = ++next;
    const slots = Array.from(
      new Set(
        [site, ...site.definitions].flatMap(
          (guard) => guard.inputs?.map((input) => input.name) ?? [],
        ),
      ),
    );
    sites.set(id, { site, slots });
    dispose?.(() => sites.delete(id));
    return (expression, definitions = [], props) => {
      const root = capture(site.terms.length);
      const disabled = expression(root.read);
      if (site.prop && typeof disabled !== 'boolean') return { disabled, [attribute]: '' };
      let token = `${id}:${disabled ? '1' : '0'}${root.flags.join('')}`;
      for (const entry of definitions) token += entry.flags.join('');
      return { disabled, [attribute]: attach(token, slots, props, definitions) };
    };
  }
  function decode(token: string | null): Snapshot | undefined {
    return token ? decodeSnapshot(token, sites) : undefined;
  }
  return { bind, decode, pass };
}
