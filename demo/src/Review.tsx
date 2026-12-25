import { useState } from 'react';
import { Icon } from './Icon.js';
import { useReview } from './useReview.js';

export function Review({ zh, version }: { zh: boolean; version: number }) {
  const [signedIn, setSignedIn] = useState(true);
  const [canWrite, setCanWrite] = useState(false);
  const [archived, setArchived] = useState(false);
  const [reviews, setReviews] = useState(0);
  const allowed = useReview(signedIn, canWrite);
  return (
    <div className="card" data-example={version}>
      <h2>
        <Icon name="branch" />
        {zh ? '审核合并请求' : 'Review pull request'}
        <code>#42</code>
      </h2>
      <button
        type="button"
        className="flag"
        role="switch"
        aria-checked={signedIn}
        onClick={() => setSignedIn((v) => !v)}
      >
        <Icon name="lock" />
        {zh ? '已登录' : 'Signed in'}
        <span />
      </button>
      <button
        type="button"
        className="flag"
        role="switch"
        aria-checked={canWrite}
        onClick={() => setCanWrite((v) => !v)}
      >
        <Icon name="flask" />
        {zh ? '有写入权限' : 'Write access'}
        <span />
      </button>
      <button
        type="button"
        className="flag"
        role="switch"
        aria-checked={archived}
        onClick={() => setArchived((v) => !v)}
      >
        <Icon name="box" />
        {zh ? '已归档' : 'Archived'}
        <span />
      </button>
      <button
        type="button"
        className="deploy"
        disabled={!allowed || archived}
        onClick={() => setReviews((n) => n + 1)}
      >
        <Icon name="branch" />
        {zh ? '批准合并请求' : 'Approve pull request'}
        {reviews > 0 ? ` × ${reviews}` : ''}
      </button>
    </div>
  );
}
