import type { Definition, Guard, Inspection, Site, Status } from './trace.js';

export interface Frame {
  guard: Site | Definition;
  states: Status[];
  result: boolean;
  decisive: number | undefined;
}

// A true OR or a false AND has one decisive operand. The opposite outcomes
// require every operand and must not be attributed to one arbitrarily.
function decisiveTerm(guard: Guard, result: boolean, states: Status[]) {
  if (states.every((state) => state === 'skipped')) return undefined;
  if (guard.mode === 'single') return 0;
  if ((guard.mode === 'any' && result) || (guard.mode === 'all' && !result)) {
    const index = states.indexOf(result ? 'true' : 'false');
    if (index !== -1) return index;
  }
  return undefined;
}

export function evidence(snapshot: Inspection) {
  const { site, disabled, nativeDisabled } = snapshot;
  const frames: Frame[] = [];
  const used = new Map<number, boolean>();
  let onPath = disabled && nativeDisabled;
  let next: number | undefined;
  let cause: Frame | undefined;
  function add(guard: Site | Definition, states: Status[], result: boolean) {
    const decisive = onPath ? decisiveTerm(guard, result, states) : undefined;
    const frame = { guard, states, result, decisive };
    frames.push(frame);
    if (decisive !== undefined) {
      cause = frame;
      next = undefined;
    }
    for (const ref of guard.references) {
      const status = states[ref.term];
      if (status === 'skipped') continue;
      used.set(ref.definition, (status === 'true') !== ref.inverted);
      if (decisive === ref.term) next = ref.definition;
    }
  }
  add(site, snapshot.states, disabled);
  // The compiler stores dependencies before their consumers. Walking backward
  // visits shared bindings once, only if a read actually happened.
  for (let i = site.definitions.length - 1; i >= 0; i--) {
    const result = used.get(i);
    const def = site.definitions[i];
    const states = snapshot.definitions[i];
    if (result === undefined || !def || !states) continue;
    onPath = next === i;
    add(def, states, result);
  }
  return { frames, cause };
}

export function cached(frame: Frame) {
  return (
    'name' in frame.guard && frame.guard.hook?.kind === 'memo' && frame.guard.hook.reused === true
  );
}

export function lastRequest(frame: Frame) {
  const guard = frame.guard;
  if (!('name' in guard) || guard.hook?.kind !== 'state') return;
  const call = guard.hook.calls[frame.states.indexOf('true')];
  return call ? `${guard.hook.setter} · ${call.line}:${call.column}` : undefined;
}

export function context(snapshot: Inspection) {
  const { site, disabled } = snapshot;
  const { frames } = evidence(snapshot);
  const lines = [
    `WhyState · ${site.file}:${site.line}:${site.column}`,
    `<${site.tag}> disabled={${site.expression}}`,
    `Expression truthiness: ${disabled}`,
    `Browser :disabled: ${snapshot.nativeDisabled}`,
    'Runtime truthiness (skipped = not evaluated):',
  ];
  for (const frame of frames) {
    const { guard, states, result, decisive } = frame;
    if ('name' in guard) {
      const location = `${guard.file ?? site.file}:${guard.line}:${guard.column}`;
      if (guard.hook?.kind === 'state') {
        lines.push(`${location} · useState ${guard.name} (truthiness: ${result})`);
        const request = lastRequest(frame);
        if (request)
          lines.push(
            `Last directly observed setter request before render: ${request}. This is not proof of a commit.`,
          );
        continue;
      }
      const code =
        guard.hook?.kind === 'memo'
          ? `${guard.name} · useMemo ${cached(frame) ? 'reused (flags from cached computation)' : 'computed'}: ${guard.expression}`
          : guard.hook?.kind === 'return'
            ? `${guard.hook.name} returned ${guard.expression}`
            : guard.component
              ? `<${guard.component} ${guard.name}={${guard.expression}} />`
              : `const ${guard.name} = ${guard.expression}`;
      lines.push(`${location} · ${code} (truthiness: ${result})`);
    }
    guard.terms.forEach((term, i) => {
      lines.push(`- ${term}: ${states[i]}${i === decisive ? ' ← decisive' : ''}`);
    });
  }
  lines.push('Check the intended business rule before proposing a fix. Preserve valid guards.');
  return lines.join('\n');
}
