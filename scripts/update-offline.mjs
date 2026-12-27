import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = await Promise.all(entries.map((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? files(path) : path;
  }));
  return paths.flat();
}

const paths = ['index.html', 'manifest.webmanifest', ...(
  await Promise.all(['src', 'styles', 'assets', 'vendor'].map((directory) => files(join(root, directory))))
).flat().map((path) => relative(root, path).replaceAll('\\', '/'))]
  .filter((path) => path !== 'src/net/public-config.env.js')
  .sort();
const template = await readFile(new URL('./sw-template.js', import.meta.url), 'utf8');
const hash = createHash('sha256').update(template);
for (const path of paths) hash.update(path).update(await readFile(join(root, path)));
const version = hash.digest('hex').slice(0, 16);
const worker = template.replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(paths, null, 2));
await writeFile(join(root, 'sw.js'), worker);
console.log(`Offline cache ${version}: ${paths.length} assets`);
