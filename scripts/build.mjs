// Builds the one-file script-tag version and the playground page.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const common = { entryPoints: ['src/index.ts'], bundle: true, target: 'es2021', write: false };

const min = await build({ ...common, format: 'iife', globalName: 'Kerthunk', minify: true });
const script = min.outputFiles[0].contents;
await writeFile('dist/kerthunk.min.js', script);

// The page carries a readable copy, so "view source" shows the real library.
const plain = await build({ ...common, format: 'iife', globalName: 'Kerthunk' });
const page = await readFile('site/index.html', 'utf8');
const marker = '/* KERTHUNK */';
if (!page.includes(marker)) throw new Error(`site/index.html has no ${marker} marker`);
await mkdir('site/dist', { recursive: true });
await writeFile('site/dist/index.html', page.replace(marker, () => plain.outputFiles[0].text));

console.log(`dist/kerthunk.min.js: ${script.length} bytes, ${gzipSync(script).length} gzipped`);
