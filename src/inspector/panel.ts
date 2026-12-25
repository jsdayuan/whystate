import { cached, context, evidence, type Frame, lastRequest } from '../evidence.js';
import type { Inspection } from '../trace.js';

const shapes = {
  target: 'M12 2v3m0 14v3M2 12h3m14 0h3 M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
  close: 'M5 5l14 14M5 19 19 5',
  copy: 'M9 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h1M10 7h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z',
  pointer: 'M3 2 21 13 13 14 9 22Z',
};
export function icon(name: keyof typeof shapes) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', name === 'pointer' ? 'currentColor' : 'none');
  svg.setAttribute('stroke', name === 'pointer' ? 'white' : 'currentColor');
  svg.setAttribute('stroke-width', name === 'pointer' ? '1.5' : '2');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', shapes[name]);
  svg.append(path);
  return svg;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, style = '', text = '') {
  const item = document.createElement(tag);
  item.className = style;
  item.textContent = text;
  return item;
}

function copyAction(button: HTMLButtonElement, text: string, zh: boolean) {
  button.onclick = async () => {
    try {
      if (!navigator.clipboard) throw new DOMException('Clipboard unavailable', 'NotAllowedError');
      await navigator.clipboard.writeText(text);
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      if (!button.isConnected) return;
      const fallback = el('textarea');
      fallback.value = text;
      fallback.readOnly = true;
      fallback.setAttribute('aria-label', zh ? '手动复制' : 'Copy manually');
      button.after(fallback);
      fallback.select();
      button.disabled = true;
      button.textContent = zh ? '请手动复制' : 'Copy manually';
      return;
    }
    if (!button.isConnected) return;
    const original = Array.from(button.childNodes);
    button.disabled = true;
    button.textContent = zh ? '已复制' : 'Copied!';
    setTimeout(() => {
      button.replaceChildren(...original);
      button.disabled = false;
    }, 1300);
  };
}

function sourceCode(frame: Frame) {
  const { guard: site, decisive: active } = frame;
  const code = el('pre');
  const join = site.mode === 'any' ? ' ||' : site.mode === 'all' ? ' &&' : '';
  if (site.mode === 'mixed') code.textContent = site.expression;
  site.terms.forEach((label, i) => {
    if (site.mode !== 'mixed') {
      const line = el('span', i === active ? 'line active' : 'line');
      const bangs = /^!+/.exec(label)?.[0] ?? '';
      line.append(
        el('em', '', bangs),
        label.slice(bangs.length),
        el('em', '', i < site.terms.length - 1 ? join : ''),
      );
      code.append(line);
    }
  });
  return code;
}

function evaluation(frame: Frame, zh: boolean) {
  const { guard, states, decisive: active } = frame;
  const tree = el('div');
  guard.terms.forEach((label, i) => {
    const state = states[i];
    const row = el('div', i === active ? 'row active' : 'row');
    row.append(
      el('span', '', label),
      el('span', 'value', state === 'skipped' ? (zh ? '未执行' : 'skipped') : state),
    );
    tree.append(row);
  });
  return tree;
}

function traceView(snapshot: Inspection, frames: Frame[], zh: boolean) {
  const heading = el('h2', '', zh ? '求值过程' : 'Evaluation');
  const content = el('section');
  const { site } = snapshot;
  if (frames.length > 1) content.className = 'linked';
  if (frames.length > 3) content.classList.add('dense');
  for (const frame of frames) {
    const { guard, result } = frame;
    const tree = evaluation(frame, zh);
    if (!('name' in guard)) {
      if (frames.length === 1) content.append(sourceCode(frame), heading, tree);
      else {
        content.append(el('pre', 'root-expression', `disabled={${site.expression}}`), heading);
        if (guard.mode !== 'single') content.append(tree);
      }
      continue;
    }
    const file = guard.file ?? site.file;
    const name = guard.component ? `${guard.component}.${guard.name}` : guard.name;
    const kind = guard.hook?.kind;
    const group = el('div', 'definition');
    const label = el('div', 'binding');
    const prefix = guard.component || file !== site.file ? `${file.split('/').at(-1)}:` : 'L';
    const link = el('button', 'location', `${prefix}${guard.line}:${guard.column}`);
    link.title = `${file}:${guard.line}:${guard.column}`;
    link.setAttribute(
      'aria-label',
      (zh ? '复制定义位置 ' : 'Copy definition location for ') + name,
    );
    copyAction(link, link.title, zh);
    label.append(el('span', 'name', name), link, el('span', 'outcome', String(result)));
    group.append(label);
    if (kind === 'state') {
      const request = lastRequest(frame);
      label.insertBefore(el('span', 'hook', 'useState'), link);
      if (request) group.append(el('div', 'hook', (zh ? '最近调用 ' : 'Last request ') + request));
      content.append(group);
      continue;
    }
    if (kind === 'memo') {
      const reuse = cached(frame);
      group.append(
        el(
          'div',
          'hook',
          reuse
            ? zh
              ? 'useMemo · 以下为缓存时的判断'
              : 'useMemo · cached · values from last computation'
            : zh
              ? 'useMemo · 本轮计算'
              : 'useMemo · computed this render',
        ),
      );
    }
    if (kind === 'return')
      group.append(el('div', 'hook', zh ? '自定义 Hook 返回值' : 'Custom Hook return'));
    if (guard.mode !== 'single') group.append(el('div', 'formula', guard.expression));
    group.append(tree);
    content.append(group);
  }
  return content;
}

function diagnosis(snapshot: Inspection, cause: Frame | undefined, zh: boolean) {
  const { disabled, nativeDisabled } = snapshot;
  const tr = (en: string, cn: string) => (zh ? cn : en);
  if (nativeDisabled !== disabled) {
    return nativeDisabled
      ? ([
          tr('Disabled outside this guard', '禁用来自当前条件之外'),
          tr(
            'The prop is falsy. Check an ancestor fieldset or a DOM override.',
            '当前表达式为假，请检查上级 fieldset 或 DOM 覆盖。',
          ),
        ] as const)
      : ([
          tr('DOM and guard disagree', 'DOM 与表达式不一致'),
          tr(
            'The prop is truthy, but the browser reports an enabled control.',
            '当前表达式为真，但浏览器报告控件可用。',
          ),
        ] as const);
  }
  if (cause && cause.decisive !== undefined) {
    const term = cause.guard.terms[cause.decisive];
    const result = cause.result ? '' : ' = false';
    const reason = tr('Blocked by ', '拦截条件 ') + term + result;
    if (cause.decisive < cause.states.length - 1) {
      const detail = cause.result
        ? tr(
            'The first truthy condition stopped evaluation.',
            '首个真值触发了短路，后续条件未执行。',
          )
        : tr(
            'The first falsy condition stopped evaluation.',
            '首个假值触发了短路，后续条件未执行。',
          );
      return [reason, detail] as const;
    }
    return [reason, tr('This condition determined the result.', '该条件决定了最终结果。')] as const;
  }
  const reason = disabled
    ? tr('Expression is truthy', '表达式为真')
    : tr('Guard cleared', '禁用条件未触发');
  const detail = tr(
    'Values show truthiness. Skipped operands did not run.',
    '显示实际求值的真假，跳过的条件没有执行。',
  );
  return [reason, detail] as const;
}

export function panel(snapshot: Inspection, zh: boolean, close: () => void) {
  const { site, nativeDisabled } = snapshot;
  const tr = (en: string, cn: string) => (zh ? cn : en);
  const { frames, cause } = evidence(snapshot);
  const aside = el('aside');
  aside.setAttribute('aria-label', tr('WhyState inspector', 'WhyState 检查器'));
  aside.style.setProperty('--accent', nativeDisabled ? 'var(--amber)' : 'var(--lime)');
  const header = el('header');
  const title = el('span', '', tr('Inspector', '检查器'));
  title.prepend(icon('target'));
  const exit = el('button');
  exit.setAttribute('aria-label', tr('Close inspector', '关闭检查器'));
  exit.append(icon('close'));
  exit.onclick = close;
  header.append(title, exit);
  const info = el('div', 'flex');
  info.append(
    el('code', '', `<${site.tag}>`),
    el('span', 'status', nativeDisabled ? tr('Disabled', '已禁用') : tr('Enabled', '可用')),
  );
  const source = el('button', 'source', `${site.file}:${site.line}:${site.column}`);
  source.title = tr('Copy source location', '复制源码位置');
  copyAction(source, source.textContent ?? '', zh);
  const summary = el('div', 'summary');
  const message = el('div', 'message');
  const [reason, detail] = diagnosis(snapshot, cause, zh);
  message.append(el('strong', '', reason), el('p', '', detail));
  summary.append(message);
  const copy = el('button', 'copy', tr('Copy for AI', '复制给 AI'));
  copy.prepend(icon('copy'));
  const text = context(snapshot);
  copyAction(copy, text, zh);
  const save = el('button', 'save', tr('Export', '导出'));
  save.title = tr(
    'Download this trace as text for local review or MCP',
    '下载文本，用于本地查看或 MCP',
  );
  save.onclick = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = el('a');
    link.href = url;
    link.download = 'whystate-trace.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const actions = el('footer');
  actions.append(copy, save);
  aside.append(header, info, source, traceView(snapshot, frames, zh), summary, actions);
  return aside;
}
