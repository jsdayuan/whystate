import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { build, createServer, type PluginOption } from 'vite';
import { whyState } from '../src/index.js';

const root = resolve('demo');

async function production(plugins: PluginOption[]) {
  const result = await build({
    plugins,
    root,
    configFile: false,
    logLevel: 'error',
    build: {
      write: false,
      lib: { entry: resolve(root, 'src/Deploy.tsx'), formats: ['es'] },
      rolldownOptions: { external: ['react', 'react/jsx-runtime'] },
    },
  });
  return (Array.isArray(result) ? result : [result])
    .flatMap((chunk) =>
      'output' in chunk ? chunk.output.map((file) => (file.type === 'chunk' ? file.code : '')) : [],
    )
    .join('\n');
}

test('production library output is byte-identical with and without WhyState', async () => {
  const clean = await production([]);
  assert.match(clean, /disabled/);
  assert.equal(await production([whyState()]), clean);
});

test('SSR and production mode serve uninstrumented code', async () => {
  for (const mode of ['development', 'production']) {
    const server = await createServer({
      root,
      mode,
      plugins: [whyState()],
      configFile: false,
      logLevel: 'error',
      server: { middlewareMode: true, hmr: false, watch: null },
      optimizeDeps: { noDiscovery: true },
    });
    try {
      const result = await server.transformRequest('/src/Deploy.tsx', {
        ssr: mode === 'development',
      });
      assert.ok(result);
      assert.ok(result.code.includes('disabled'));
      assert.doesNotMatch(result.code, /whyState|data-whystate|whystate\/runtime/);
    } finally {
      await server.close();
    }
  }
});
