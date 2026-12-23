// `next build` on Windows writes the preload files of a page into folders
// (__next.shop/__PAGE__.txt); the browser asks for the name with dots
// (__next.shop.__PAGE__.txt). Move them there. On Linux there is nothing to do.
import { existsSync, readdirSync, renameSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';

let moved = 0;

function flatten(folder, target) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const from = join(folder, entry.name);
    const to = `${target}.${entry.name}`;
    if (entry.isDirectory()) flatten(from, to);
    else {
      if (existsSync(to)) throw new Error(`${to} exists already`);
      renameSync(from, to);
      moved += 1;
    }
  }
  rmdirSync(folder); // empty by now
}

function walk(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === '_next') continue;
    const path = join(folder, entry.name);
    if (entry.name.startsWith('__next.')) flatten(path, path);
    else walk(path);
  }
}

walk('out');
console.log(`preload files renamed: ${moved}`);
