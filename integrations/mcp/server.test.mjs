import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('stdio reads one approved trace, rejects alternate paths and sees replacements', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'whystate-'));
  const path = join(dir, 'trace.txt');
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [resolve('dist/server.js'), path],
  });
  const client = new Client({ name: 'test', version: '1.0.0' });
  t.after(async () => {
    await client.close();
    await rm(dir, { force: true, recursive: true });
  });
  await client.connect(transport);
  const call = (args = {}) => client.callTool({ name: 'read_whystate_trace', arguments: args });
  assert.equal((await call()).isError, true);
  const text =
    'WhyState · Test.tsx:4:2\nRuntime truthiness (skipped = not evaluated):\n- flag: true';
  await writeFile(path, text);
  assert.equal((await call()).content[0].text, text);
  assert.equal((await call({ path: join(dir, 'other.txt') })).isError, true);
  await writeFile(path, 'other content');
  assert.equal((await call()).isError, true);
});
