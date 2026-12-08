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

// The generation plans must stay in step with the manifest.
const prompts = JSON.parse(fs.readFileSync(path.join(root, 'data', 'source', 'game_art_prompts.json'), 'utf8'));
const promptPaths = new Set((prompts.images ?? []).map((item) => item.path));
const missingPrompts = images.filter((file) => !promptPaths.has(file));
const extraPrompts = [...promptPaths].filter((file) => !images.includes(file));
const audioPlan = JSON.parse(fs.readFileSync(path.join(root, 'data', 'source', 'game_audio_lines.json'), 'utf8'));
const audioPaths = new Set((audioPlan.clips ?? []).map((item) => item.path));
const missingLines = audio.filter((file) => !audioPaths.has(file));
const extraLines = [...audioPaths].filter((file) => !audio.includes(file));

if (missingPrompts.length || extraPrompts.length || missingLines.length || extraLines.length) {
  console.error('Asset generation plan does not match data/source/game_assets.json.');
  for (const file of missingPrompts) console.error(`  no image prompt: ${file}`);
  for (const file of extraPrompts) console.error(`  prompt without manifest entry: ${file}`);
  for (const file of missingLines) console.error(`  no audio line: ${file}`);
  for (const file of extraLines) console.error(`  audio line without manifest entry: ${file}`);
  process.exit(1);
}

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
