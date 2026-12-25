import assert from 'node:assert/strict';
import test from 'node:test';
import { context, evidence } from '../src/evidence.js';
import { attribute, createRegistry } from '../src/trace.js';
import { instrument } from '../src/transform.js';
import { component } from './fixture.js';

type Props = { disabled: unknown; [attribute]?: string };
type Render = (data: unknown) => { props: Props };
async function compile(
  expression: string,
  { enabled = true, setup = '' }: { enabled?: boolean; setup?: string } = {},
) {
  const input = `export default (data:unknown) => { ${setup} return <button disabled={${expression}} />; };`;
  const { render, decode } = await component<Render>(input, 'Form.tsx', enabled);
  return (data: unknown) => {
    const { props } = render(data);
    return { value: props.disabled, snapshot: decode(props[attribute] ?? null) };
  };
}

test('same JSX site, separate snapshots, a skipped getter cannot run', async () => {
  const render = await compile('!data.ready || !data.approved || data.blocked');
  const first = render({
    ready: true,
    approved: false,
    get blocked() {
      throw Error('must not execute');
    },
  });
  const second = render({ ready: true, approved: true, blocked: false });
  assert.equal(first.value, true);
  assert.equal(second.value, false);
  assert.deepEqual(first.snapshot?.states, ['false', 'true', 'skipped']);
  assert.deepEqual(second.snapshot?.states, ['false', 'false', 'false']);
  assert.ok(first.snapshot);
  assert.equal(evidence({ ...first.snapshot, nativeDisabled: true }).cause?.decisive, 1);
  assert.equal(first.snapshot.site.line, 2);
  assert.match(context({ ...first.snapshot, nativeDisabled: true }), /data.blocked: skipped/);
});

test('native and instrumented calls agree on order, receiver, counts and object identity', async () => {
  const expression = '(data.left() && data.middle) || data.right()';
  const plain = await compile(expression, { enabled: false });
  const traced = await compile(expression);
  const sentinel = { secret: 'not-for-the-agent' };
  for (const left of [true, false]) {
    const calls: string[] = [];
    const data = {
      left() {
        assert.equal(this, data);
        calls.push('left');
        return left;
      },
      get middle() {
        calls.push('middle');
        return 0;
      },
      right() {
        calls.push('right');
        return sentinel;
      },
    };
    const original = plain(data);
    const expected = calls.splice(0);
    const result = traced(data);
    assert.deepEqual(calls, expected);
    assert.equal(result.value, original.value);
    assert.equal(result.value, sentinel);
    assert.ok(result.snapshot);
    assert.equal(evidence({ ...result.snapshot, nativeDisabled: true }).cause, undefined);
    assert.doesNotMatch(JSON.stringify(result.snapshot), /not-for-the-agent/);
  }
});

test('nullish coalescing and ternaries keep falsy values intact', async () => {
  const render = await compile('(data.x ?? data.y) ? data.a : data.b');
  for (const x of [0, '', false, null, undefined, 1]) {
    const r = render({ x, y: true, a: 'yes', b: 0 });
    assert.equal(r.value, (x ?? true) ? 'yes' : 0);
    assert.deepEqual(r.snapshot?.states, [
      x ? 'true' : 'false',
      x == null ? 'true' : 'skipped',
      (x ?? true) ? 'true' : 'skipped',
      (x ?? true) ? 'skipped' : 'false',
    ]);
  }
});

test('short-circuiting preserves exceptions and their identity', async () => {
  const render = await compile('data.ready && data.check()');
  const reason = new Error('domain error');
  const check = () => {
    throw reason;
  };
  assert.equal(render({ ready: false, check }).value, false);
  assert.throws(
    () => render({ ready: true, check }),
    (error) => error === reason,
  );
});

test('skips unsafe and unsupported sites, preserves directives and source mappings', () => {
  for (const code of [
    '<Widget disabled={a}/>',
    '<button disabled/>',
    '<button disabled={a} {...props}/>',
    '<button disabled={await load()}/>',
    '<button disabled={eval(x)}/>',
    '<button data-whystate="custom" disabled={a}/>',
  ]) {
    assert.equal(instrument(code, 'View.tsx'), undefined);
  }
  const input = `'use client'; const __whyState0=true; const a=<input disabled={__whyState0}/>;const b=<textarea disabled={false}/>;`;
  const result = instrument(input, 'Field.jsx');
  assert.ok(result?.code.startsWith("'use client';"));
  assert.deepEqual(result?.map.sourcesContent, [input]);
  assert.equal(result?.map.sources[0], 'Field.jsx');
});

test('site disposal invalidates old tokens instead of showing stale hot reload results', () => {
  const registry = createRegistry();
  let dispose = () => {};
  const run = registry.bind(
    {
      file: 'x.tsx',
      tag: 'input',
      column: 1,
      line: 1,
      expression: 'a',
      terms: ['a'],
      mode: 'single',
      references: [],
      definitions: [],
    },
    (cleanup) => {
      dispose = cleanup;
    },
  );
  const props = run((read) => read(0, true));
  assert.equal(registry.decode(props[attribute])?.disabled, true);
  dispose();
  assert.equal(registry.decode(props[attribute]), undefined);
  assert.equal(registry.decode('0:invalid'), undefined);
});

test('traces inverted AND through two aliases and never replays a getter or method', async () => {
  const setup = `
    const ready:boolean=(data.hasAccess() && data.valid) as boolean;
    const invalid=!ready!;
    const stop=invalid || data.busy;
  `;
  const native = await compile('stop', { setup, enabled: false });
  const transformed = await compile('stop', { setup });
  for (const allowed of [false, true]) {
    const calls: string[] = [];
    const input = {
      hasAccess() {
        assert.equal(this, input);
        calls.push('access');
        return allowed;
      },
      get valid() {
        calls.push('valid');
        return true;
      },
      get busy() {
        calls.push('busy');
        return false;
      },
    };
    const baseline = native(input);
    const expected = calls.splice(0);
    const { value, snapshot } = transformed(input);
    assert.ok(snapshot);
    assert.equal(value, baseline.value);
    const inspection = { ...snapshot, nativeDisabled: !!value };
    const { frames, cause } = evidence(inspection);
    assert.deepEqual(
      frames.map((f) => f.guard.expression),
      ['stop', 'invalid || data.busy', '!ready!', '(data.hasAccess() && data.valid) as boolean'],
    );
    assert.deepEqual(
      frames.map((f) => f.result),
      [!allowed, !allowed, !allowed, allowed],
    );
    if (!allowed) {
      assert.equal(cause?.guard.expression, '(data.hasAccess() && data.valid) as boolean');
      assert.equal(cause?.decisive, 0);
      assert.match(context(inspection), /data.valid: skipped/);
      assert.match(context(inspection), /data.hasAccess\(\): false ← decisive/);
    } else assert.equal(cause, undefined);
    assert.deepEqual(calls, expected);
  }
});

test('the selected block owns its const, while a mutable binding terminates the trace', async () => {
  const setup = `
    const stop=data.outer;
    if(data.inner) {
      const stop=data.inside || data.pending;
      return <button disabled={stop}/>;
    }
    return <button disabled={stop}/>;
  `;
  const render = await compile('stop', { setup });
  const inner = render({ inner: true, inside: false, pending: true }).snapshot;
  const outer = render({ inner: false, outer: false }).snapshot;
  assert.equal(inner?.site.definitions[0]?.expression, 'data.inside || data.pending');
  assert.equal(outer?.site.definitions[0]?.expression, 'data.outer');
  assert.equal(inner?.disabled, true);
  assert.equal(outer?.disabled, false);
  const mutable = await compile('stop', { setup: 'let stop = data.outer; stop = false;' });
  assert.deepEqual(mutable({ outer: true }).snapshot?.site.definitions, []);
});

test('a skipped reference stays out of the explanation even if the const was computed', async () => {
  const render = await compile('data.stop || other', {
    setup: 'const other=data.first || data.second;',
  });
  const skipped = render({ stop: true, first: true }).snapshot;
  const used = render({ stop: false, first: false, second: true }).snapshot;
  assert.ok(skipped && used);
  assert.doesNotMatch(context({ ...skipped, nativeDisabled: true }), /data.first|data.second/);
  assert.match(context({ ...used, nativeDisabled: true }), /data.second: true ← decisive/);
  assert.equal(evidence({ ...skipped, nativeDisabled: true }).frames.length, 1);
});

test('two JSX sites and a shared dependency use one initializer and preserve object identity', async () => {
  const setup = `
    const shared=data.load();
    const a=shared && data.enabled;
    const b=shared || data.pending;
    if (data.first) return <input disabled={a || b}/>;
  `;
  const render = await compile('b', { setup });
  let calls = 0;
  const secret = { key: 'private-value' };
  for (const first of [true, false]) {
    const r = render({
      first,
      enabled: false,
      load() {
        calls++;
        return secret;
      },
    });
    assert.equal(r.value, secret);
    assert.ok(r.snapshot);
    const message = context({ ...r.snapshot, nativeDisabled: true });
    assert.equal(message.split('const shared =').length - 1, 1);
    assert.doesNotMatch(message, /private-value/);
  }
  assert.equal(calls, 2);
});

test('compound conditions and DOM overrides never blame a single nested operand', async () => {
  const render = await compile('stop', { setup: 'const stop=data.a && data.b;' });
  const snapshot = render({ a: true, b: true }).snapshot;
  assert.ok(snapshot);
  assert.equal(evidence({ ...snapshot, nativeDisabled: true }).cause?.guard.expression, 'stop');
  assert.equal(evidence({ ...snapshot, nativeDisabled: false }).cause, undefined);
});

test('a boolean hook can throw and recover without leaving a stale call frame', async () => {
  const render = await compile('!allowed', {
    setup: `
    function useAccess(){ if(data.error) throw data.error;return data.check() && data.ready; }
    const allowed=useAccess();
 `,
  });
  const reason = Error('unavailable');
  assert.throws(
    () => render({ error: reason }),
    (e) => e === reason,
  );
  let count = 0;
  const { snapshot } = render({
    check() {
      count++;
      return false;
    },
    get ready() {
      throw Error('skipped');
    },
  });
  assert.ok(snapshot);
  assert.equal(count, 1);
  const text = context({ ...snapshot, nativeDisabled: true });
  assert.match(text, /useAccess returned/);
  assert.match(text, /data.ready: skipped/);
});

test('memo cache retains object identity and previous flags without invoking the computation again', async () => {
  const { memo } = await import('../src/hook-runtime.js');
  const value = { id: 1 };
  const first = memo(2);
  const stored = first.evaluate(() => first.read(0, value) || first.read(1, undefined));
  assert.equal(first.unwrap(stored), value);
  const second = memo(2);
  assert.equal(second.unwrap(stored), value);
  assert.deepEqual(first.flags, ['1', '-', '0']);
  assert.deepEqual(second.flags, ['1', '-', '1']);
});
