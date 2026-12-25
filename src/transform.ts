import { parse } from '@babel/parser';
import traverse, { type NodePath, type Scope } from '@babel/traverse';
import * as t from '@babel/types';
import MagicString from 'magic-string';
import { componentProps, exposeArrowProps, inputFor, wrapComponent } from './component.js';
import { customCall, hookName, memoResult, stateTracker } from './hooks.js';
import type { Definition, Guard, Position, Site } from './trace.js';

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
  function visit(term: t.Expression) {
    const node = unwrap(term);
    if (t.isLogicalExpression(node)) {
      operators.add(node.operator);
      visit(node.left);
      visit(node.right);
    } else if (t.isConditionalExpression(node)) {
      operators.add('?:');
      visit(node.test);
      visit(node.consequent);
      visit(node.alternate);
    } else terms.push(term);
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

function unwrap(node: t.Expression): t.Expression {
  while (
    t.isTSAsExpression(node) ||
    t.isTSNonNullExpression(node) ||
    t.isTSSatisfiesExpression(node)
  ) {
    node = node.expression;
  }
  return node;
}

function reference(term: t.Expression) {
  let node = unwrap(term);
  let inverted = false;
  while (t.isUnaryExpression(node, { operator: '!' })) {
    node = unwrap(node.argument);
    inverted = !inverted;
  }
  if (t.isIdentifier(node)) return { name: node.name, inverted };
  if (
    t.isMemberExpression(node) &&
    !node.computed &&
    t.isIdentifier(node.object) &&
    t.isIdentifier(node.property)
  )
    return { name: node.object.name, member: node.property.name, inverted };
  return undefined;
}

function localInitializer(scope: Scope, name: string, before: number) {
  const binding = scope.getBinding(name);
  const owner = scope.getFunctionParent();
  if (
    !owner ||
    !binding?.constant ||
    binding.kind !== 'const' ||
    binding.scope.getFunctionParent() !== owner
  )
    return;
  const path = binding.path;
  if (
    !path.isVariableDeclarator() ||
    !path.parentPath.isVariableDeclaration() ||
    !path.parentPath.parentPath.isBlockStatement()
  )
    return;
  const { id, init } = path.node;
  const start = path.parentPath.node.start;
  // Requiring an earlier local binding also keeps the dependency graph acyclic.
  if (
    !t.isIdentifier(id) ||
    !id.loc ||
    !init ||
    init.end == null ||
    init.end > before ||
    start == null
  )
    return;
  // Wrapping an anonymous function or class changes inferred names.
  const value = unwrap(init);
  if (t.isFunction(value) || t.isClassExpression(value) || !isSafe(init)) return;
  return { init, start, position: id.loc.start, scope: path.scope };
}

function wrapTerms(output: MagicString, terms: t.Expression[], observe: string) {
  terms.forEach((term, i) => {
    if (term.start == null || term.end == null) throw Error('WhyState requires operand ranges');
    output.appendRight(term.start, `${observe}(${i},(`);
    output.appendLeft(term.end, '))');
  });
}

function planSite(
  code: string,
  expr: t.Expression,
  position: Position,
  scope: Scope,
  capture: (
    init: t.Expression,
    start: number,
    terms: t.Expression[],
    custom?: string,
    memo?: t.Expression,
  ) => string,
  states: ReturnType<typeof stateTracker>,
) {
  let props: string | undefined;
  let arrow: t.ArrowFunctionExpression | undefined;
  const definitions: Definition[] = [];
  const captures: string[] = [];
  const indices = new Map<t.Node, number>();
  function source(term: t.Expression) {
    if (term.start == null || term.end == null) throw Error('WhyState requires expression ranges');
    return code.slice(term.start, term.end);
  }
  function describe(
    node: t.Expression,
    loc: Position,
    owner: Scope,
  ): { guard: Guard; terms: t.Expression[] } {
    const { terms, mode } = operands(node);
    const references: Guard['references'] = [];
    const inputs: NonNullable<Guard['inputs']> = [];
    terms.forEach((term, i) => {
      const ref = reference(term);
      if (!ref || term.start == null) return;
      const input = inputFor(owner, scope, ref.name, ref.member);
      if (input) {
        props = input.props;
        arrow = input.arrow;
        inputs.push({ term: i, name: input.name, inverted: ref.inverted });
        return;
      }
      if (ref.member) return;
      const state = states.find(owner, scope, ref.name, term.start);
      if (state) {
        let index = indices.get(state.key);
        if (index === undefined) {
          index = definitions.length;
          indices.set(state.key, index);
          definitions.push(state.definition);
          captures.push(state.probe);
        }
        references.push({ term: i, definition: index, inverted: ref.inverted });
        return;
      }
      const local = localInitializer(owner, ref.name, term.start);
      if (!local) return;
      let index = indices.get(local.init);
      if (index === undefined) {
        const call = t.isCallExpression(local.init) ? local.init : undefined;
        const memo = call && memoResult(local.scope, call);
        const custom = call && customCall(local.scope, call);
        const child = describe(memo ?? local.init, local.position, local.scope);
        index = definitions.length;
        indices.set(local.init, index);
        const def: Definition = { ...child.guard, name: ref.name };
        if (memo) def.hook = { kind: 'memo' };
        if (custom) def.inputs = [{ name: `#${index}`, term: 0, inverted: false }];
        definitions.push(def);
        captures.push(capture(local.init, local.start, child.terms, custom, memo));
      }
      references.push({ term: i, definition: index, inverted: ref.inverted });
    });
    return {
      terms,
      guard: {
        line: loc.line,
        column: loc.column + 1,
        expression: source(node),
        terms: terms.map(source),
        mode,
        references,
        ...(inputs.length ? { inputs } : {}),
      },
    };
  }
  const plan = describe(expr, position, scope);
  return { ...plan, definitions, captures, props, arrow };
}

export function instrument(code: string, file: string) {
  const jsx = file.endsWith('x');
  if (!(jsx && (code.includes('disabled') || /<[A-Z]/.test(code))) && !/\buse[A-Z0-9]/.test(code))
    return;
  const ast = parse(code, {
    sourceType: 'module',
    plugins: file.endsWith('.tsx')
      ? ['jsx', 'typescript']
      : file.endsWith('.ts')
        ? ['typescript']
        : ['jsx'],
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
  const probes = new Map<t.Expression, string>();
  const states = stateTracker(output, prefix);
  let usesMemo = false;
  let usesRun = false;
  let usesReturn = false;
  function capture(
    init: t.Expression,
    start: number,
    terms: t.Expression[],
    custom?: string,
    memo?: t.Expression,
  ) {
    const existing = probes.get(init);
    if (existing) return existing;
    const probe = `${prefix}Local${probes.size}`;
    probes.set(init, probe);
    if (memo && init.start != null && init.end != null && memo.start != null && memo.end != null) {
      usesMemo = true;
      output.appendLeft(start, `const ${probe}=${prefix}Memo(${terms.length});`);
      output.appendRight(init.start, `${probe}.unwrap(`);
      output.appendLeft(init.end, ')');
      output.appendRight(memo.start, `${probe}.evaluate(()=>(`);
      wrapTerms(output, terms, `${probe}.read`);
      output.appendLeft(memo.end, '))');
      return probe;
    }
    output.appendLeft(start, `const ${probe}=${prefix}Capture(${terms.length});`);
    wrapTerms(output, terms, `${probe}.read`);
    if (custom && init.start != null && init.end != null) {
      usesRun = true;
      output.appendRight(init.start, `${prefix}Run(${probe},${custom},()=>(`);
      output.prependLeft(init.end, '))');
    }
    return probe;
  }

  const arrows = new Set<t.ArrowFunctionExpression>();
  let usesPass = false;
  function observation(
    expr: t.Expression,
    tag: string,
    scope: Scope,
    position: Position,
    componentProp?: string,
  ) {
    const { guard, terms, definitions, captures, props, arrow } = planSite(
      code,
      expr,
      position,
      scope,
      capture,
      states,
    );
    const name = prefix + sites.length;
    sites.push({
      ...guard,
      definitions,
      file,
      tag,
      ...(componentProp ? { prop: componentProp } : {}),
    });
    if (arrow) arrows.add(arrow);
    const input = arrow ? `${prefix}Props` : props;
    const args =
      captures.length || input ? `,[${captures.join(',')}]${input ? `,${input}` : ''}` : '';
    return { terms, open: `${name}((${observe})=>(`, close: `)${args})` };
  }

  function traceReturn(fn: NodePath<t.Function>, expr: t.Expression, scope: Scope) {
    const hook = hookName(fn, scope);
    if (
      !hook ||
      expr.start == null ||
      expr.end == null ||
      !expr.loc ||
      !isSafe(expr) ||
      t.isArrayExpression(expr) ||
      t.isObjectExpression(expr) ||
      t.isFunction(expr)
    )
      return;
    const { open, close, terms } = observation(expr, hook, scope, expr.loc.start, '#return');
    usesReturn = true;
    output.appendRight(expr.start, `${prefix}Return(${hook},${open}`);
    wrapTerms(output, terms, observe);
    output.appendLeft(expr.end, `${close})`);
  }

  function instrumentProp(prop: t.JSXAttribute, tag: string, scope: Scope, componentProp?: string) {
    if (
      !prop.loc ||
      prop.start == null ||
      prop.end == null ||
      !t.isJSXExpressionContainer(prop.value)
    )
      return false;
    const expr = prop.value.expression;
    if (!t.isExpression(expr) || !isSafe(expr) || expr.start == null || expr.end == null)
      return false;
    const { open, close, terms } = observation(expr, tag, scope, prop.loc.start, componentProp);
    const start = componentProp
      ? `${componentProp}={${prefix}Send(${JSON.stringify(componentProp)},`
      : '{...';
    output.overwrite(prop.start, expr.start, start + open);
    output.overwrite(expr.end, prop.end, close + (componentProp ? ')}' : '}'));
    wrapTerms(output, terms, observe);
    return true;
  }

  traverse.default(ast, {
    ReturnStatement(path) {
      const fn = path.getFunctionParent();
      if (fn && path.node.argument) traceReturn(fn, path.node.argument, path.scope);
    },
    ArrowFunctionExpression(path) {
      const body = path.node.body;
      if (!t.isBlockStatement(body)) traceReturn(path, body, path.scope);
    },
    JSXElement(path) {
      const node = path.node.openingElement;
      if (t.isJSXIdentifier(node.name) && controls.has(node.name.name)) {
        const prop = disabledProp(node);
        if (prop) instrumentProp(prop, node.name.name, path.scope);
        return;
      }
      const target = componentProps(path);
      if (!target) return;
      let linked = false;
      for (const [name, prop] of target.candidates) {
        if (instrumentProp(prop, target.tag, path.scope, name)) linked = true;
      }
      if (linked) {
        wrapComponent(path, output, prefix);
        usesPass = true;
      }
    },
  });
  for (const arrow of arrows) exposeArrowProps(arrow, code, output, `${prefix}Props`);
  if (!sites.length) return;
  const helpers = [`bind as ${prefix}Bind`];
  if (states.used()) helpers.push(`state as ${prefix}State`, `request as ${prefix}Request`);
  if (usesMemo) helpers.push(`memo as ${prefix}Memo`);
  if (usesRun) helpers.push(`runHook as ${prefix}Run`);
  if (usesReturn) helpers.push(`hookReturn as ${prefix}Return`);
  if (usesPass) helpers.push(`pass as ${prefix}Pass`);
  if (probes.size) helpers.push(`capture as ${prefix}Capture`);
  const declarations = [
    `import {${helpers.join(',')}} from '${runtimeId}';`,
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
