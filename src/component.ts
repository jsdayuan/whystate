import type { NodePath, Scope } from '@babel/traverse';
import * as t from '@babel/types';
import type MagicString from 'magic-string';

function property(pattern: t.ObjectPattern, variable: string) {
  for (const item of pattern.properties) {
    if (
      t.isObjectProperty(item) &&
      !item.computed &&
      t.isIdentifier(item.key) &&
      t.isIdentifier(item.value, { name: variable })
    )
      return item.key.name;
  }
  return undefined;
}

function canLift(path: NodePath<t.ArrowFunctionExpression>, pattern: t.ObjectPattern) {
  if (path.node.params.length !== 1) return false;
  if (t.isBlockStatement(path.node.body) && path.node.body.directives.length) return false;
  return pattern.properties.every(
    (item) =>
      t.isObjectProperty(item) &&
      !item.computed &&
      t.isIdentifier(item.value) &&
      path.scope.getBinding(item.value.name)?.constant,
  );
}

// The prop read and the JSX use can be in different blocks. An identifier
// emitted at the latter must still point to the original parameter.
export function inputFor(owner: Scope, use: Scope, variable: string, member?: string) {
  const fn = owner.getFunctionParent()?.path;
  if (!fn?.isFunction() || fn.isObjectMethod() || fn.isClassMethod()) return;
  const binding = owner.getBinding(variable);
  if (!binding?.constant || binding.scope.getFunctionParent() !== fn.scope) return;
  const first = fn.node.params[0];
  if (t.isIdentifier(first)) {
    const param = fn.scope.getBinding(first.name);
    if (!param?.constant || use.getBinding(first.name) !== param) return;
    if (binding === param && member) return { name: member, props: first.name };
    const decl = binding.path;
    if (member || binding.kind !== 'const' || !decl.isVariableDeclarator()) return;
    const { init, id } = decl.node;
    if (
      !t.isObjectPattern(id) ||
      !t.isIdentifier(init) ||
      decl.scope.getBinding(init.name) !== param
    )
      return;
    const name = property(id, variable);
    return name ? { name, props: first.name } : undefined;
  }
  if (binding.kind !== 'param' || !t.isObjectPattern(first) || member) return;
  const name = property(first, variable);
  if (!name) return;
  if (!fn.isArrowFunctionExpression()) return { name, props: 'arguments[0]' };
  // Arrows have no arguments object. Preserve parameter semantics for
  // defaults, mutation, rest or nested patterns by leaving them untouched.
  return canLift(fn, first) ? { name, arrow: fn.node } : undefined;
}

export function exposeArrowProps(
  fn: t.ArrowFunctionExpression,
  code: string,
  output: MagicString,
  alias: string,
) {
  const param = fn.params[0];
  const body = fn.body;
  if (param?.start == null || param.end == null || body.start == null || body.end == null)
    throw Error('Missing arrow ranges');
  const declare = `const ${code.slice(param.start, param.end)}=${alias};`;
  output.overwrite(param.start, param.end, alias);
  if (t.isBlockStatement(body)) {
    output.appendLeft(body.start + 1, declare);
  } else {
    // Babel's expression range excludes parentheses around a concise body.
    const start = body.extra?.parenStart;
    output.prependRight(typeof start === 'number' ? start : body.start, `{${declare}return (`);
    if (fn.end == null) throw Error('Missing arrow end');
    output.appendLeft(fn.end, ');}');
  }
}

export function componentProps(path: NodePath<t.JSXElement>) {
  const { openingElement } = path.node;
  if (
    !t.isJSXIdentifier(openingElement.name) ||
    !/^[A-Z]/.test(openingElement.name.name) ||
    !path.scope.getFunctionParent()
  )
    return;
  const candidates = new Map<string, t.JSXAttribute>();
  for (const attr of openingElement.attributes) {
    if (t.isJSXSpreadAttribute(attr)) {
      candidates.clear();
      continue;
    }
    if (!t.isJSXIdentifier(attr.name)) continue;
    const name = attr.name.name;
    if (['key', 'ref', 'children', 'className', 'style'].includes(name) || /^on[A-Z]/.test(name))
      continue;
    candidates.delete(name);
    if (!t.isJSXExpressionContainer(attr.value)) continue;
    const expr = attr.value.expression;
    if (
      t.isIdentifier(expr) ||
      t.isMemberExpression(expr) ||
      t.isOptionalMemberExpression(expr) ||
      t.isLogicalExpression(expr) ||
      t.isConditionalExpression(expr) ||
      t.isBinaryExpression(expr) ||
      t.isUnaryExpression(expr, { operator: '!' }) ||
      t.isBooleanLiteral(expr) ||
      t.isCallExpression(expr)
    ) {
      candidates.set(name, attr);
    }
  }
  if (!candidates.size) return;
  let unsafe = false;
  t.traverseFast(path.node, (node) => {
    if (
      t.isAwaitExpression(node) ||
      t.isYieldExpression(node) ||
      (t.isCallExpression(node) && t.isIdentifier(node.callee, { name: 'eval' }))
    )
      unsafe = true;
  });
  if (unsafe) return;
  return { tag: openingElement.name.name, candidates };
}

export function wrapComponent(path: NodePath<t.JSXElement>, output: MagicString, prefix: string) {
  const { start, end } = path.node;
  if (start == null || end == null) throw Error('Missing component range');
  const braces =
    path.parentPath.isJSXElement() ||
    path.parentPath.isJSXFragment() ||
    path.parentPath.isJSXAttribute();
  output.appendRight(start, `${braces ? '{' : ''}${prefix}Pass(${prefix}Send=>(`);
  output.appendLeft(end, `))${braces ? '}' : ''}`);
}
