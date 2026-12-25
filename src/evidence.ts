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
  for (const { guard, states, result, decisive } of frames) {
    if ('name' in guard) {
      const code = guard.component
        ? `<${guard.component} ${guard.name}={${guard.expression}} />`
        : `const ${guard.name} = ${guard.expression}`;
      lines.push(
        `${guard.file ?? site.file}:${guard.line}:${guard.column} · ${code} (truthiness: ${result})`,
      );
    }
    guard.terms.forEach((term, i) => {
      lines.push(`- ${term}: ${states[i]}${i === decisive ? ' ← decisive' : ''}`);
    });
  }
  lines.push('Check the intended business rule before proposing a fix. Preserve valid guards.');
  return lines.join('\n');
}
