import { attribute, capture } from './trace.js';

const requests = new WeakMap<object, number>();

export function request<T>(setter: object, index: number, result: T) {
  requests.set(setter, index);
  return result;
}

export function state(setter: object | undefined, count: number) {
  const probe = capture(count);
  const index = setter && requests.get(setter);
  if (index !== undefined && index < count) probe.flags[index] = '1';
  return probe;
}

interface Boundary {
  fn: unknown;
  probe: ReturnType<typeof capture>;
}

let active: Boundary | undefined;

export function runHook<T>(probe: Boundary['probe'], fn: unknown, run: () => T): T {
  const previous = active;
  active = { fn, probe };
  try {
    return run();
  } finally {
    active = previous;
  }
}

export function hookReturn<T>(fn: unknown, record: { disabled: T; [attribute]: string }): T {
  if (active && active.fn === fn && typeof record.disabled === 'boolean')
    active.probe.source = record[attribute];
  return record.disabled;
}

// React owns the value and the corresponding operand flags in the same memo.
// A cache hit must not run the factory or borrow flags from another render.
export function memo(width: number) {
  const probe = capture(width);
  let computed = false;
  function evaluate<T>(run: () => T) {
    computed = true;
    probe.flags.fill('-');
    const value = run();
    return { value, flags: probe.flags.slice() };
  }
  function unwrap<T>(record: { value: T; flags: string[] }) {
    probe.flags.splice(0, probe.flags.length, ...record.flags, computed ? '0' : '1');
    return record.value;
  }
  return { ...probe, evaluate, unwrap };
}
