// npm run unlock: makes unlock.js, the same as unlocked.html?world (the open world alone) but in one piece, to paste into the browser's console on the
// live site (or any other copy of the game). Copies it to the clipboard on a Mac.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'),
  page = readFileSync(join(root, 'unlocked.html'), 'utf8'),
  code = page.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
if (!code) throw new Error('unlocked.html has no script in it');
const outfile = join(root, 'unlock.js');
await build({
  stdin: { contents: code.replaceAll("from '/src/", "from './src/"), resolveDir: root, loader: 'js' },
  bundle: true,
  define: { 'globalThis.__WORLD_ONLY__': 'true' },
  minify: true,
  format: 'iife',
  target: 'es2022',
  charset: 'ascii',
  legalComments: 'none',
  loader: { '.css': 'empty' },
  outfile,
});
console.log(`${outfile} (${Math.round(statSync(outfile).size / 1024)} kB)`);
if (process.platform === 'darwin') {
  execFileSync('pbcopy', { input: readFileSync(outfile) });
  console.log('Copied. Open the game, stay on its first screen, open the console (Cmd+Option+J), paste, Enter.');
}
