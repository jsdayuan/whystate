import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import manifest from '../extension/manifest.json' with { type: 'json' };

mkdirSync('artifacts', { recursive: true });
const file = resolve('artifacts', `whystate-chrome-${manifest.version}.zip`);
const bytes = execFileSync(
  'zip',
  [
    '-X',
    '-q',
    '-',
    'manifest.json',
    manifest.background.service_worker,
    'picker.js',
    ...Object.values(manifest.icons),
  ],
  { cwd: 'extension' },
);
writeFileSync(file, bytes);
console.log(file);
