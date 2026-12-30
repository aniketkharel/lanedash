import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, relative, resolve } from 'node:path';

async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? files(path) : path;
  }))).flat();
}

export async function generateOfflineCache(directory) {
  const paths = (await files(directory))
    .map(path => relative(directory, path).replaceAll('\\', '/'))
    .filter(path => path !== 'sw.js' && !path.endsWith('.map'))
    .sort();
  if (!paths.includes('index.html') || !paths.includes('manifest.webmanifest')) {
    throw new Error('Build the PWA before generating its offline cache.');
  }
  const template = await readFile(new URL('./sw-template.js', import.meta.url), 'utf8');
  const hash = createHash('sha256').update(template);
  for (const path of paths) hash.update(path).update(await readFile(join(directory, path)));
  const version = hash.digest('hex').slice(0, 16);
  const worker = template.replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(paths, null, 2));
  await writeFile(join(directory, 'sw.js'), worker);
  console.log(`Offline cache ${version}: ${paths.length} assets`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await generateOfflineCache(fileURLToPath(new URL('../dist/', import.meta.url)));
}
