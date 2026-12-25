import { parse } from '@babel/parser';
import * as t from '@babel/types';
import MagicString from 'magic-string';
import type { Site } from './trace.js';

export const runtimeId = 'virtual:whystate/runtime';
const controls = new Set([
  'button',
  'input',
  'select',
  'textarea',
  'fieldset',
  'optgroup',
  'option',
]);

function isSafe(expr: t.Expression) {
  let safe = true;
  t.traverseFast(expr, (node) => {
    // A callback cannot transparently host these or a nested JSX transform.
    if (
      t.isAwaitExpression(node) ||
      t.isYieldExpression(node) ||
      t.isJSXElement(node) ||
      t.isJSXFragment(node) ||
      (t.isCallExpression(node) && t.isIdentifier(node.callee, { name: 'eval' }))
    )
      safe = false;
  });
  return safe;
}

function disabledProp(tag: t.JSXOpeningElement) {
  let target: t.JSXAttribute | undefined;
  for (const prop of tag.attributes) {
    if (t.isJSXSpreadAttribute(prop)) {
      if (target) return;
      continue;
    }
    if (!t.isJSXIdentifier(prop.name)) continue;
    if (prop.name.name === 'data-whystate') return;
    if (prop.name.name === 'disabled') {
      if (target) return;
      target = prop;
    }
  }
  return target;
}

function operands(expr: t.Expression) {
  const terms: t.Expression[] = [];
  const operators = new Set<string>();
  function visit(node: t.Expression) {
    if (t.isLogicalExpression(node)) {
      operators.add(node.operator);
      visit(node.left);
      visit(node.right);
    } else if (t.isConditionalExpression(node)) {
      operators.add('?:');
      visit(node.test);
      visit(node.consequent);
      visit(node.alternate);
    } else terms.push(node);
  }
  visit(expr);
  const mode: Site['mode'] = !operators.size
    ? 'single'
    : operators.size > 1
      ? 'mixed'
      : operators.has('||')
        ? 'any'
        : operators.has('&&')
          ? 'all'
          : 'mixed';
  return { terms, mode };
}

export function instrument(code: string, file: string) {
  if (!code.includes('disabled')) return;
  const ast = parse(code, {
    sourceType: 'module',
    plugins: file.endsWith('.tsx') ? ['jsx', 'typescript'] : ['jsx'],
  });
  const output = new MagicString(code);
  const sites: Site[] = [];
  let prefix = '__whyState';
  const identifiers = new Set<string>();
  t.traverseFast(ast, (node) => {
    if (t.isIdentifier(node)) identifiers.add(node.name);
  });
  while (code.includes(prefix) || Array.from(identifiers).some((n) => n.startsWith(prefix)))
    prefix += '_';
  const observe = `${prefix}Probe`;
  t.traverseFast(ast, (node) => {
    if (
      !t.isJSXOpeningElement(node) ||
      !t.isJSXIdentifier(node.name) ||
      !controls.has(node.name.name)
    )
      return;
    const prop = disabledProp(node);
    if (
      !prop?.loc ||
      prop.start == null ||
      prop.end == null ||
      !t.isJSXExpressionContainer(prop.value)
    )
      return;
    const expr = prop.value.expression;
    if (!t.isExpression(expr) || !isSafe(expr) || expr.start == null || expr.end == null) return;
    const { terms, mode } = operands(expr);
    const name = prefix + sites.length;
    const source = (term: t.Expression) => {
      if (term.start == null || term.end == null)
        throw Error('WhyState requires AST source ranges');
      return code.slice(term.start, term.end);
    };
    sites.push({
      file,
      line: prop.loc.start.line,
      column: prop.loc.start.column + 1,
      tag: node.name.name,
      expression: source(expr),
      terms: terms.map(source),
      mode,
    });
    // Replace only the JSX delimiters. Native JS still owns evaluation order,
    // short-circuiting, receiver binding and the exact return value.
    output.overwrite(prop.start, expr.start, `{...${name}((${observe})=>(`);
    output.overwrite(expr.end, prop.end, '))}');
    terms.forEach((term, i) => {
      if (term.start == null || term.end == null) throw Error('Missing operand range');
      output.appendRight(term.start, `${observe}(${i},(`);
      output.appendLeft(term.end, '))');
    });
  });
  if (!sites.length) return;
  const declarations = [
    `import {bind as ${prefix}Bind} from '${runtimeId}';`,
    ...sites.map(
      (site, i) =>
        `const ${prefix}${i}=${prefix}Bind(${JSON.stringify(site)},fn=>import.meta.hot?.dispose(fn));`,
    ),
  ];
  const at = ast.program.directives.at(-1)?.end ?? ast.program.interpreter?.end ?? 0;
  output.appendLeft(at, `\n${declarations.join('\n')}\n`);
  return {
    code: output.toString(),
    map: output.generateMap({ source: file, hires: true, includeContent: true }),
  };
}
