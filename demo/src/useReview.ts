import { useMemo } from 'react';

export function useReview(signedIn: boolean, canWrite: boolean) {
  const allowed = useMemo(() => signedIn && canWrite, [signedIn, canWrite]);
  return allowed;
}
