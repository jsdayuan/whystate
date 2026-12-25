import assert from 'node:assert/strict';
import ts from 'typescript';
import type { createRegistry } from '../src/trace.js';
import { instrument, runtimeId } from '../src/transform.js';

const react = import.meta.resolve('react');
const trace = new URL('../src/trace.ts', import.meta.url).href;
const url = (source: string) =>
  `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const bridge = url(
  `export {memo,state,request,runHook,hookReturn} from '${new URL('../src/hook-runtime.ts', import.meta.url).href}';export {capture} from '${trace}';import {createRegistry} from '${trace}';export const {bind,decode,pass}=createRegistry()`,
);

export async function component<T>(source: string, file = 'Form.tsx', enabled = true) {
  const input = `import React from '${react}';\n${source}`;
  const code = enabled ? (instrument(input, file)?.code ?? input) : input;
  assert.ok(code);
  const js = ts.transpileModule(code.replace(runtimeId, bridge), {
    fileName: file,
    compilerOptions: {
      target: ts.ScriptTarget.ESNext,
      jsx: ts.JsxEmit.React,
      module: ts.ModuleKind.ESNext,
    },
  }).outputText;
  const mod: { default: T } = await import(url(js));
  const { decode }: { decode: ReturnType<typeof createRegistry>['decode'] } = await import(bridge);
  return { render: mod.default, decode };
}
