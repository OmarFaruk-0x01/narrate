import { build } from 'esbuild';
import { copyFile, mkdir, readdir } from 'node:fs/promises';

const ort = 'node_modules/@huggingface/transformers/dist';

await build({
  entryPoints: ['src/tts-worker.js'],
  outfile: 'extension/tts-worker.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'chrome116',
  minify: true,
  legalComments: 'none',
  alias: { path: './src/empty.js', 'fs/promises': './src/empty.js' },
});

await mkdir('extension/ort', { recursive: true });
for (const file of await readdir(ort)) {
  if (/^ort-wasm.*\.(mjs|wasm)$/.test(file)) await copyFile(`${ort}/${file}`, `extension/ort/${file}`);
}
