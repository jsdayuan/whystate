import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizePath, type Plugin } from 'vite';
import { instrument, runtimeId } from './transform.js';

export function whyState(): Plugin {
  let root: string;
  return {
    name: 'whystate',
    enforce: 'pre',
    apply: (_, env) => env.command === 'serve' && !env.isPreview && env.mode !== 'production',
    configResolved(config) {
      root = config.root;
    },
    resolveId(id) {
      if (id === runtimeId)
        return normalizePath(fileURLToPath(new URL('./inspector/runtime.js', import.meta.url)));
      return null;
    },
    transform(code, id, options) {
      if (options?.ssr || !/\.[jt]sx?(?:\?v=[^&]+)?$/.test(id) || id.startsWith('\0')) return;
      const file = normalizePath(relative(root, resolve(id.split('?')[0] ?? id)));
      if (
        file.startsWith('../') ||
        file.includes('/node_modules/') ||
        file.startsWith('node_modules/')
      )
        return;
      return instrument(code, file);
    },
  };
}
