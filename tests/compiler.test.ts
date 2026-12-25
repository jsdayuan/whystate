import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { attribute, blocker, context, createRegistry } from '../src/trace.js';
import { instrument, runtimeId } from '../src/transform.js';

type Props = { disabled: unknown; [attribute]?: string };
type Render = (data: unknown) => { props: Props };
const react = import.meta.resolve('react');
const trace = new URL('../src/trace.ts', import.meta.url).href;
const url = (source: string) =>
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const bridge = url(
  `import {createRegistry} from '${trace}';export const {bind,decode}=createRegistry()`,
);

async function compile(expression: string, enabled = true) {
  const input = `import React from '${react}';
 export default (data:unknown) => <button disabled={${expression}} />;`;
  const code = enabled ? instrument(input, 'Form.tsx')?.code : input;
  assert.ok(code);
  const js = ts.transpileModule(code.replace(runtimeId, bridge), {
    fileName: 'Form.tsx',
    compilerOptions: {
      target: ts.ScriptTarget.ESNext,
      jsx: ts.JsxEmit.React,
      module: ts.ModuleKind.ESNext,
    },
  }).outputText;
  const mod: { default: Render } = await import(url(js));
  const { decode }: { decode: ReturnType<typeof createRegistry>['decode'] } = await import(bridge);
  return (data: unknown) => {
    const { props } = mod.default(data);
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
  assert.equal(blocker(first.snapshot), 1);
  assert.equal(first.snapshot.site.line, 2);
  assert.match(context({ ...first.snapshot, nativeDisabled: true }), /data.blocked: skipped/);
});

test('native and instrumented calls agree on order, receiver, counts and object identity', async () => {
  const expression = '(data.left() && data.middle) || data.right()';
  const plain = await compile(expression, false);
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
    assert.equal(blocker(result.snapshot), undefined);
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
