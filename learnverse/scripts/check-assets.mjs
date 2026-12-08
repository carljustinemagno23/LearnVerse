/**
 * Reports every art or audio file the two new games expect but do not have.
 *
 * Usage: npm run check:assets
 * The manifest is data/source/game_assets.json. Paths are relative to assets/.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const manifestPath = path.join(root, 'data', 'source', 'game_assets.json');
const assetsDir = path.join(root, 'assets');

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const images = manifest.images ?? [];
const audio = manifest.audio ?? [];
const all = [
  ...images.map((file) => ({ file, kind: 'image' })),
  ...audio.map((file) => ({ file, kind: 'audio' })),
];

const missing = all.filter(({ file }) => !fs.existsSync(path.join(assetsDir, file)));

if (missing.length === 0) {
  console.log(`PASS - all ${all.length} manifest assets exist (${images.length} images, ${audio.length} audio).`);
  process.exit(0);
}

const byKind = {
  image: missing.filter((item) => item.kind === 'image'),
  audio: missing.filter((item) => item.kind === 'audio'),
};

console.error(
  `MISSING ${missing.length} of ${all.length} manifest assets ` +
  `(${byKind.image.length} images, ${byKind.audio.length} audio).`
);
for (const { file } of missing) {
  console.error(`  assets/${file}`);
}
process.exit(1);
