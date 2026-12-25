import type { NodePath, Scope } from '@babel/traverse';
import * as t from '@babel/types';
import type MagicString from 'magic-string';
import type { Definition, Position } from './trace.js';

export function reactHook(scope: Scope, call: t.CallExpression, hook: 'useState' | 'useMemo') {
  const callee = call.callee;
  const local = t.isIdentifier(callee)
    ? callee
    : t.isMemberExpression(callee) &&
        !callee.computed &&
        t.isIdentifier(callee.object) &&
        t.isIdentifier(callee.property, { name: hook })
      ? callee.object
      : undefined;
  if (!local) return false;
  const path = scope.getBinding(local.name)?.path;
  if (!path?.parentPath?.isImportDeclaration() || path.parentPath.node.source.value !== 'react')
    return false;
  return local === callee
    ? path.isImportSpecifier() && t.isIdentifier(path.node.imported, { name: hook })
    : path.isImportNamespaceSpecifier() || path.isImportDefaultSpecifier();
}

export function memoResult(scope: Scope, call: t.CallExpression) {
  if (!reactHook(scope, call, 'useMemo')) return;
  const cb = call.arguments[0];
  if (
    !(t.isArrowFunctionExpression(cb) || t.isFunctionExpression(cb)) ||
    cb.async ||
    cb.generator ||
    cb.params.length
  )
    return;
  if (!t.isBlockStatement(cb.body)) return cb.body;
  const [only] = cb.body.body;
  if (cb.body.body.length === 1 && t.isReturnStatement(only)) return only.argument ?? undefined;
  return undefined;
}

export function customCall(scope: Scope, call: t.CallExpression) {
  const id = call.callee;
  if (!t.isIdentifier(id) || !/^use[A-Z0-9]/.test(id.name) || call.optional) return;
  const binding = scope.getBinding(id.name);
  if (
    !binding ||
    (!binding.constant && binding.kind !== 'module') ||
    (binding.path.parentPath?.isImportDeclaration() &&
      binding.path.parentPath.node.source.value === 'react')
  )
    return;
  return id.name;
}

// Register a return only when the lexical name still denotes this function.
// The browser also checks the callee by identity, including across modules.
export function hookName(fn: NodePath<t.Function>, scope: Scope) {
  const id = fn.isFunctionDeclaration()
    ? fn.node.id
    : fn.parentPath.isVariableDeclarator()
      ? fn.parentPath.node.id
      : null;
  if (!t.isIdentifier(id) || !/^use[A-Z0-9]/.test(id.name) || fn.node.async || fn.node.generator)
    return;
  const binding = scope.getBinding(id.name);
  if (!binding?.constant || (binding.path !== fn && binding.path !== fn.parentPath)) return;
  return id.name;
}

interface StateCapture {
  definition: Definition;
  probe: string;
  key: t.Identifier;
}

export function stateTracker(output: MagicString, prefix: string) {
  const cache = new Map<t.Identifier, StateCapture>();
  function find(scope: Scope, use: Scope, name: string, before: number): StateCapture | undefined {
    const binding = scope.getBinding(name);
    const path = binding?.path;
    if (
      binding?.kind !== 'const' ||
      !binding.constant ||
      !path?.isVariableDeclarator() ||
      binding.scope.getFunctionParent() !== use.getFunctionParent() ||
      !use.getFunctionParent()
    )
      return;
    const { id, init } = path.node;
    if (
      !t.isArrayPattern(id) ||
      !t.isCallExpression(init) ||
      init.end == null ||
      init.end > before ||
      !reactHook(path.scope, init, 'useState')
    )
      return;
    const [key, setter] = id.elements;
    if (!t.isIdentifier(key, { name }) || !key.loc) return;
    const previous = cache.get(key);
    if (previous) {
      if (
        t.isIdentifier(setter) &&
        use.getBinding(setter.name) !== path.scope.getBinding(setter.name)
      )
        return;
      return previous;
    }
    const calls: Position[] = [];
    let setterName: string | undefined;
    if (t.isIdentifier(setter)) {
      const dispatch = path.scope.getBinding(setter.name);
      if (
        dispatch?.constant &&
        dispatch.identifier === setter &&
        use.getBinding(setter.name) === dispatch
      ) {
        setterName = setter.name;
        for (const ref of dispatch.referencePaths) {
          const parent = ref.parentPath;
          if (
            !parent?.isCallExpression() ||
            parent.node.callee !== ref.node ||
            parent.node.optional
          )
            continue;
          const { loc, start, end } = parent.node;
          if (!loc || start == null || end == null) continue;
          const index = calls.push({ line: loc.start.line, column: loc.start.column + 1 }) - 1;
          // Leave the original dispatch and updater intact. A failed call never records a request.
          output.appendRight(start, `${prefix}Request(${setterName},${index},`);
          output.appendLeft(end, ')');
        }
      }
    }
    const position = key.loc.start;
    const record: StateCapture = {
      key,
      definition: {
        name,
        line: position.line,
        column: position.column + 1,
        expression: 'useState',
        terms: calls.map((c) => `${setterName} @ ${c.line}:${c.column}`),
        mode: 'mixed',
        references: [],
        hook: { kind: 'state', setter: setterName ?? null, calls },
      },
      probe: `${prefix}State(${setterName ?? 'undefined'},${calls.length})`,
    };
    cache.set(key, record);
    return record;
  }
  return { find, used: () => cache.size > 0 };
}
