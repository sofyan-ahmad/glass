import type { ReactNode } from 'react';

/** Whether React renders anything for `node`: not null, undefined, a boolean or ''. */
export const renders = (node: ReactNode): boolean =>
  node !== null && node !== undefined && typeof node !== 'boolean' && node !== '';
