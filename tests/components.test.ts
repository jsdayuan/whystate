import assert from 'node:assert/strict';
import test from 'node:test';
import { context, evidence } from '../src/evidence.js';
import { attribute, type Snapshot } from '../src/trace.js';
import { component } from './fixture.js';

type Render = (data: unknown) => { props: Record<string, unknown> };
type Decode = (token: string | null) => Snapshot | undefined;
function inspect(element: ReturnType<Render>, decode: Decode) {
  const token = element.props[attribute];
  assert.equal(typeof token, 'string');
  const snap = decode(String(token));
  assert.ok(snap);
  return { ...snap, nativeDisabled: Boolean(element.props.disabled) };
}

test('three files, renamed props and negation retain the correct instance and source line', async () => {
  const page = await component<Render>(
    `
 function Gate(){}
 export default function Form(data){
   const allowed=data.valid && data.approved;
   return <Gate allowed={allowed} />;
 }`,
    'Form.tsx',
  );
  const gate = await component<Render>(
    `
 function Action(){}
 export default ({allowed:ok}:Props) => (<Action locked={!ok} />);`,
    'Gate.tsx',
  );
  const action = await component<Render>(
    `
 export default function Action(props){
  const blocked=props.locked || false;
  return <button disabled={blocked}/>;
 }`,
    'Action.tsx',
  );
  const first = page.render({ valid: false, approved: true });
  const second = page.render({ valid: true, approved: false });
  const ready = page.render({ valid: true, approved: true });
  function run(el: ReturnType<Render>) {
    return inspect(action.render(gate.render(el.props).props), action.decode);
  }
  const r = run(second);
  const l = run(first);
  assert.equal(l.disabled, true);
  assert.equal(r.disabled, true);
  const left = context(l),
    right = context(r);
  assert.match(left, /data.valid: false ← decisive/);
  assert.match(left, /data.approved: skipped/);
  assert.match(right, /data.approved: false ← decisive/);
  assert.match(right, /Form.tsx:5:10 · const allowed/);
  assert.match(right, /Gate.tsx:4:\d+ · <Action locked=\{!ok\}/);
  assert.match(right, /Form.tsx:6:\d+ · <Gate allowed=\{allowed\}/);
  assert.equal(evidence(run(ready)).cause, undefined);
  assert.equal(context(l), left);
});

test('no new prop keys, double evaluation or changed receiver on mixed JSX attributes', async () => {
  const source = `
 function Action(){}
 export default function Form(data) {
  return <Action title={data.title} locked={data.check() || data.late} payload={data.payload} key="test" />;
 }`;
  const original = await component<Render>(source, 'Form.tsx', false);
  const actual = await component<Render>(source);
  const calls: string[] = [];
  const input = {
    get title() {
      calls.push('title');
      return 'example';
    },
    check() {
      assert.equal(this, input);
      calls.push('check');
      return true;
    },
    get late() {
      throw Error('skipped');
    },
    get payload() {
      calls.push('payload');
      return sentinel;
    },
  };
  const sentinel = { secret: 'private data' };
  const before = original.render(input);
  const order = calls.splice(0);
  const after = actual.render(input);
  assert.deepEqual(calls, order);
  assert.deepEqual(Reflect.ownKeys(after.props), Reflect.ownKeys(before.props));
  assert.equal(after.props.payload, sentinel);
  const leaf = await component<Render>(
    'export default ({locked}) => <button disabled={locked}/>;',
    'Action.tsx',
  );
  const copy = context(inspect(leaf.render(after.props), leaf.decode));
  assert.match(copy, /data.check\(\): true ← decisive/);
  assert.doesNotMatch(copy, /private data|payload|title/);
});

test('later spreads, skipped branches, non-booleans and cloned props do not supply evidence', async () => {
  const page = await component<Render>(`
 function Button(){}
 export default function Form(d) {
  if(d.override)return <Button disabled={d.a} {...d.override} />;
  return <Button disabled={d.a} />;
 }`);
  const leaf = await component<Render>(
    'export default function Button({disabled:off}){return <button disabled={off}/>}',
    'Button.tsx',
  );
  const explain = (props: unknown) => context(inspect(leaf.render(props), leaf.decode));
  const props = page.render({ a: true }).props;
  assert.match(explain(props), /Form.tsx/);
  assert.doesNotMatch(explain({ ...props }), /Form.tsx/);
  assert.doesNotMatch(
    explain(page.render({ a: true, override: { disabled: true } }).props),
    /Form.tsx/,
  );
  assert.doesNotMatch(explain(page.render({ a: 1 }).props), /Form.tsx/);
  const skipped = await component<Render>(
    'export default props => <button disabled={true || props.disabled}/>;',
    'Skipped.tsx',
  );
  assert.doesNotMatch(context(inspect(skipped.render(props), skipped.decode)), /Form.tsx/);
});

test('a shadowing declaration at the JSX site must not introduce a temporal dead zone read', async () => {
  const leaf = await component<Render>(
    `
 export default function Child(props) {
  const blocked=props.disabled;
  {
   const element=<button disabled={blocked}/>;
   const props={disabled:false};
   return element;
  }
 }`,
    'Child.tsx',
  );
  assert.equal(leaf.render({ disabled: true }).props.disabled, true);
});

test('body destructuring links aliases without rewriting mutable arrow parameters', async () => {
  const page = await component<Render>(
    `
 function Button(){}
 export default function Form(d) {return <Button disabled={d.locked} label={d.title} />;}
 `,
    'Form.tsx',
  );
  const { props } = page.render({ locked: true, title: 'original' });
  const body = await component<Render>(
    `
 export default function Button(props){const {disabled:flag}=props;return <button disabled={flag}/>;}
 `,
    'Button.tsx',
  );
  assert.match(context(inspect(body.render(props), body.decode)), /Form.tsx/);
  const mutable = await component<Render>(
    `
 export default ({disabled,label})=>{label="changed";return <button title={label} disabled={disabled}/>;}
 `,
    'Mutable.tsx',
  );
  assert.equal(mutable.render(props).props.title, 'changed');
});
