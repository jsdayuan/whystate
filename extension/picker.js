// This script runs once in Chrome's isolated world after a toolbar click.
(() => {
  if (globalThis.whyStateClose) {
    globalThis.whyStateClose();
    return;
  }
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const host = document.createElement('whystate-picker');
  const root = host.attachShadow({ mode: 'closed' });
  const make = (tag, text = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  const zh = document.documentElement.lang.toLowerCase().startsWith('zh');
  const tr = (en, cn) => (zh ? cn : en);
  const style = make(
    'style',
    `
   :host{all:initial}
   .shade,.tip,.ring,aside{position:fixed;z-index:2147483647;box-sizing:border-box}
   .shade{inset:0;cursor:crosshair}
   .tip,.ring{pointer-events:none}
   .tip,aside{font:15px/1.5 system-ui,sans-serif;background:#18191d;color:white;border-radius:12px;box-shadow:0 6px 36px #0003}
   .tip{top:18px;left:50%;transform:translateX(-50%);padding:10px 16px;color:#d1fb54}
   .ring{border:3px solid #842eff;border-radius:6px;box-shadow:0 0 0 1px white}
   aside{top:18px;right:18px;width:min(360px,calc(100vw - 36px));padding:18px}
   strong{color:#d1fb54;font-size:18px}
   h2{font-size:19px;margin:16px 0 8px}
   button{float:right;color:white;background:none;font:22px/1 system-ui;border:0;cursor:pointer}
   p{margin:0 0 12px;color:#dedde6}
   a{color:#95ddff;text-decoration:underline}
  `,
  );
  const shield = make('div');
  shield.className = 'shade';
  const hint = make(
    'div',
    tr('WhyState · Select a control · Esc to exit', 'WhyState · 选择控件 · Esc 退出'),
  );
  hint.className = 'tip';
  const ring = make('div');
  ring.className = 'ring';
  root.append(style, shield, hint);
  document.documentElement.append(host);
  function close() {
    lifetime.abort();
    host.remove();
    delete globalThis.whyStateClose;
  }
  globalThis.whyStateClose = close;
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') close();
    },
    { signal },
  );
  function hit(event) {
    shield.style.pointerEvents = 'none';
    const el = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest(
        'button,input,textarea,select,fieldset,option,optgroup,[role="button"],[aria-disabled]',
      );
    shield.style.pointerEvents = 'auto';
    return el;
  }
  function draw(el) {
    if (!el) {
      ring.remove();
      return;
    }
    const rect = el.getBoundingClientRect();
    Object.assign(ring.style, {
      left: `${rect.left - 2}px`,
      top: `${rect.top - 2}px`,
      width: `${rect.width + 4}px`,
      height: `${rect.height + 4}px`,
    });
    if (!ring.isConnected) root.append(ring);
  }
  shield.addEventListener('pointermove', (e) => draw(hit(e)), { signal });
  shield.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      const el = hit(event);
      if (!el) return;
      if (el.hasAttribute('data-whystate')) {
        el.dispatchEvent(new Event('whystate:select', { bubbles: true }));
        if (document.querySelector('whystate-inspector')) {
          close();
          return;
        }
      }
      shield.remove();
      hint.remove();
      const panel = make('aside');
      const exit = make('button', '×');
      exit.setAttribute('aria-label', tr('Close', '关闭'));
      exit.onclick = close;
      const title = make('h2');
      const detail = make('p');
      const guide = make('a', tr('Trace React source with Vite ↗', '使用 Vite 追踪 React 源码 ↗'));
      guide.href = 'https://github.com/jsdayuan/whystate#install';
      guide.target = '_blank';
      guide.rel = 'noreferrer noopener';
      panel.append(
        exit,
        make('strong', tr('WhyState · Native', 'WhyState · 原生控件')),
        title,
        detail,
        guide,
      );
      root.append(panel);
      function refresh() {
        if (!el.isConnected) {
          close();
          return;
        }
        draw(el);
        const native = el.matches(':disabled');
        const reasons = [];
        if (native)
          reasons.push(
            el.hasAttribute('disabled')
              ? 'disabled'
              : el.closest('fieldset[disabled]')
                ? 'fieldset[disabled]'
                : tr('Inherited disabled state', '继承的禁用状态'),
          );
        if (el.closest('[inert]')) reasons.push('inert');
        if (el.closest('[aria-disabled="true"]'))
          reasons.push(tr('aria-disabled (semantic only)', 'aria-disabled（仅语义）'));
        title.textContent = `<${el.localName}> · ${native ? tr('Disabled', '已禁用') : tr('No native disabled state', '没有原生禁用状态')}`;
        detail.textContent =
          reasons.join(' · ') ||
          tr('Check app logic, CSS or an overlay.', '请检查应用逻辑、CSS 或遮挡层。');
        const bounds = el.getBoundingClientRect();
        panel.style.left = bounds.right > window.innerWidth - 390 ? '18px' : 'auto';
        panel.style.top =
          bounds.top < 180 && bounds.bottom < window.innerHeight - 208
            ? `${Math.max(18, bounds.bottom + 14)}px`
            : '18px';
      }
      const observer = new MutationObserver(refresh);
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributeFilter: ['disabled', 'aria-disabled', 'inert'],
      });
      signal.addEventListener('abort', () => observer.disconnect());
      window.addEventListener('resize', refresh, { signal });
      window.addEventListener('scroll', refresh, { signal, capture: true });
      refresh();
    },
    { signal },
  );
})();
