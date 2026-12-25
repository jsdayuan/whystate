import { attribute, createRegistry } from '../trace.js';
import { icon, panel } from './panel.js';
import { styles } from './styles.js';

const registry = createRegistry();

export { hookReturn, memo, request, runHook, state } from '../hook-runtime.js';
export { capture } from '../trace.js';
export const { bind, pass } = registry;

function install() {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const host = document.createElement('whystate-inspector');
  const root = host.attachShadow({ mode: 'open' });
  const sheet = document.createElement('style');
  sheet.textContent = styles;
  const outline = document.createElement('div');
  outline.className = 'outline';
  outline.append(icon('pointer'));
  const dock = () => document.querySelector<HTMLElement>('[data-whystate-dock]');
  let session: AbortController | undefined;
  function close() {
    session?.abort();
    session = undefined;
    host.remove();
    root.replaceChildren();
  }
  function begin(parent: HTMLElement) {
    close();
    session = new AbortController();
    host.toggleAttribute('data-docked', parent !== document.body);
    root.append(sheet);
    parent.append(host);
    return session.signal;
  }
  function highlight(target: Element | null) {
    if (!target) {
      outline.remove();
      return;
    }
    if (!outline.isConnected) root.append(outline);
    const { x, y, width, height } = target.getBoundingClientRect();
    Object.assign(outline.style, {
      left: `${x - 2}px`,
      top: `${y - 2}px`,
      width: `${width + 4}px`,
      height: `${height + 4}px`,
    });
  }
  const chinese = () => document.documentElement.lang.startsWith('zh');
  function select(target: Element) {
    const scope = begin(dock() ?? document.body);
    const rect = target.getBoundingClientRect();
    host.toggleAttribute('data-left', rect.left + rect.width / 2 > window.innerWidth / 2);
    let previous = '';
    function refresh() {
      if (!target.isConnected) {
        close();
        return;
      }
      const token = target.getAttribute(attribute);
      const snapshot = registry.decode(token);
      if (!snapshot || target.localName !== snapshot.site.tag) {
        close();
        return;
      }
      const nativeDisabled = target.matches(':disabled');
      const key = [token, nativeDisabled, document.documentElement.lang].join(':');
      if (previous !== key) {
        const view = panel({ ...snapshot, nativeDisabled }, chinese(), close);
        const old = root.querySelector('aside');
        if (old) old.replaceWith(view);
        else root.append(view);
        previous = key;
      }
      highlight(target);
    }
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributeFilter: [attribute, 'lang', 'disabled'],
    });
    const resize = new ResizeObserver(() => {
      if (!scope.aborted) highlight(target);
    });
    resize.observe(target);
    window.addEventListener('scroll', () => highlight(target), { capture: true, signal: scope });
    window.addEventListener('resize', () => highlight(target), { signal: scope });
    scope.addEventListener('abort', () => {
      observer.disconnect();
      resize.disconnect();
    });
    refresh();
  }
  function pick() {
    const scope = begin(document.body);
    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.setAttribute('role', 'status');
    const prompt = chinese() ? '选择要检查的控件 · Esc 退出' : 'Select a control · Esc to cancel';
    hint.textContent = prompt;
    // Intercept the whole pointer sequence, including clicks on disabled controls.
    const shield = document.createElement('div');
    shield.style.cssText = 'position:fixed;inset:0;z-index:2147483646;cursor:crosshair;';
    root.append(shield, hint);
    function hit(event: MouseEvent) {
      shield.style.pointerEvents = 'none';
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest(`[${attribute}]`);
      shield.style.pointerEvents = 'auto';
      return target ?? null;
    }
    shield.addEventListener('pointermove', (event) => highlight(hit(event)), { signal: scope });
    shield.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
        event.stopPropagation();
        const target = hit(event);
        if (target) select(target);
        else
          hint.textContent = chinese()
            ? '此处没有可追踪的 disabled 表达式 · Esc 退出'
            : 'No traced disabled expression here · Esc to cancel';
      },
      { signal: scope },
    );
  }
  const toggle = () => {
    if (root.querySelector('.hint')) close();
    else pick();
  };
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.repeat || event.defaultPrevented || event.isComposing) return;
      if (
        event.code === 'KeyW' &&
        !(
          event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.matches('input,textarea,select'))
        ) &&
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        toggle();
      } else if (event.key === 'Escape' && session) close();
    },
    { signal },
  );
  window.addEventListener('whystate:pick', toggle, { signal });
  window.addEventListener(
    'whystate:select',
    (event) => {
      if (event.target instanceof Element && event.target.hasAttribute(attribute))
        select(event.target);
    },
    { signal },
  );
  return () => {
    close();
    lifetime.abort();
  };
}

if (typeof window !== 'undefined') {
  const cleanup = install();
  import.meta.hot?.dispose(cleanup);
}
