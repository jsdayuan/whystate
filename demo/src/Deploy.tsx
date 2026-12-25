import { useState } from 'react';
import { Icon } from './Icon.js';

interface Props {
  zh: boolean;
  testsPassing: boolean;
  approved: boolean;
  deploying: boolean;
}

export function Deploy({ zh, testsPassing, approved, deploying }: Props) {
  const [count, setCount] = useState(0);
  return (
    <button
      type="button"
      className="deploy"
      disabled={!testsPassing || !approved || deploying}
      onClick={() => setCount((n) => n + 1)}
    >
      <Icon name="rocket" />
      {count
        ? zh
          ? `模拟部署完成 × ${count}`
          : `Simulated deploy × ${count}`
        : zh
          ? '部署到生产环境'
          : 'Deploy to production'}
    </button>
  );
}
