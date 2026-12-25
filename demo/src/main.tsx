import '@fontsource-variable/inter/index.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Deploy } from './Deploy.js';
import { Icon } from './Icon.js';
import { Review } from './Review.js';
import './style.css';

const settings = [
  ['testsPassing', 'flask', 'Tests passing', '测试通过'],
  ['approved', 'lock', 'Approval granted', '审批通过'],
  ['deploying', 'activity', 'Deploy in progress', '正在部署'],
] as const;

function Playground() {
  const [zh, setZh] = useState(false);
  const [testsPassing, setTestsPassing] = useState(true);
  const [approved, setApproved] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const state = { testsPassing, approved, deploying };
  function toggle(key: keyof typeof state) {
    if (key === 'approved') setApproved((v) => !v);
    if (key === 'testsPassing') setTestsPassing((v) => !v);
    if (key === 'deploying') setDeploying((v) => !v);
  }
  const [review, setReview] = useState(false);
  const [version, reset] = useState(0);
  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
  }, [zh]);
  useEffect(() => {
    const control = document.querySelector(`[data-example="${version}"] .deploy`);
    control?.dispatchEvent(new Event('whystate:select', { bubbles: true }));
  }, [version]);
  return (
    <>
      <header>
        <a
          className="identity"
          href="https://github.com/jsdayuan/whystate"
          target="_blank"
          rel="noreferrer"
        >
          <span className="brand">
            <Icon name="branch" />
          </span>
          WhyState
          <span className="label">GitHub ↗</span>
        </a>
        <nav>
          <button
            type="button"
            aria-pressed={review}
            onClick={() => {
              reset((v) => v + 1);
              setReview((v) => !v);
            }}
          >
            {review ? (zh ? '部署示例' : 'Release') : zh ? '缓存示例' : 'Hooks'}
          </button>
          <button type="button" onClick={() => window.dispatchEvent(new Event('whystate:pick'))}>
            <kbd>Alt + W</kbd>
            {zh ? '检查' : 'Inspect'}
          </button>
          <button type="button" onClick={() => setZh(!zh)}>
            {zh ? 'EN' : '中文'}
          </button>
        </nav>
      </header>
      <main>
        <div className="stage">
          <section>
            <h1>{zh ? '为什么点不了？' : 'Why is this disabled?'}</h1>
            <p>
              {zh
                ? '切换条件，观察判断过程实时更新。'
                : 'Change the conditions. Watch the trace update.'}
            </p>
            {review ? (
              <Review zh={zh} version={version} key={version} />
            ) : (
              <div className="card" data-example={version}>
                <h2>
                  <Icon name="box" />
                  {zh ? '部署版本' : 'Deploy release'}
                  <code>v1.4.0</code>
                </h2>
                {settings.map(([key, icon, en, cn]) => (
                  <button
                    key={key}
                    type="button"
                    role="switch"
                    aria-checked={state[key]}
                    className="flag"
                    onClick={() => toggle(key)}
                  >
                    <Icon name={icon} />
                    {zh ? cn : en}
                    <span />
                  </button>
                ))}
                <Deploy
                  key={version}
                  zh={zh}
                  checksFailed={!testsPassing || !approved}
                  deploying={deploying}
                />
              </div>
            )}
            <button
              className="reset"
              type="button"
              onClick={() => {
                setTestsPassing(true);
                setApproved(false);
                setDeploying(false);
                reset((v) => v + 1);
              }}
            >
              <Icon name="reset" />
              {zh ? '重置示例' : 'Reset example'}
            </button>
          </section>
        </div>
        <div data-whystate-dock="" />
      </main>
    </>
  );
}
const root = document.getElementById('root');
if (!root) throw Error('Playground root missing');
createRoot(root).render(
  <StrictMode>
    <Playground />
  </StrictMode>,
);
