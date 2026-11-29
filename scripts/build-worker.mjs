import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

const directory = process.argv[2] ?? 'dist';
const worker = await readFile(new URL('./worker.js', import.meta.url), 'utf8');
const files = (await readdir(directory, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name !== 'version.json' && !/^sw-[a-f0-9]{64}\.js$/.test(entry.name))
  .map((entry) => relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();

const assets = [];
for (const file of files) {
  const digest = createHash('sha256').update(await readFile(join(directory, file))).digest('hex');
  assets.push({ path: '/' + file, digest });
}

const version = createHash('sha256').update(worker).update(JSON.stringify(assets)).digest('hex');
const bundledWorker = `const BUILD = ${JSON.stringify({ version, assets })};\n${worker}`;
await writeFile(join(directory, `sw-${version}.js`), bundledWorker);

// These URLs were registered by the two latest releases before automatic updates.
for (const predecessor of [
  '058dcec55d4e8d47811fd2010aa6c48d7e4e3a973f62cc858fda97e6a10df7e6',
  '2f281d7da4c2c3a74e31ef462ff7f70bd3a663907e0eb92fa6aacc3549c536bb',
]) {
  await writeFile(join(directory, `sw-${predecessor}.js`), bundledWorker);
}
await writeFile(join(directory, 'version.json'), JSON.stringify({ version }) + '\n');
