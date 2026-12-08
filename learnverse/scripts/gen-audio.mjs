/**
 * Generates the 12 rime audio clips (MP3) using node-edge-tts with the
 * en-US-AnaNeural kid-friendly neural voice, at the exact paths the manifest
 * expects. Falls back to reporting failure if Edge TTS is blocked.
 *
 * Run: npm run gen:audio
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { EdgeTTS } = require('node-edge-tts');

const ROOT = process.cwd();
const MANIFEST = path.join(ROOT, 'data', 'source', 'game_audio_lines.json');
const ASSETS = path.join(ROOT, 'assets');
const VOICE = 'en-US-AnaNeural';

async function main() {
  const plan = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  const clips = plan.clips ?? [];
  if (clips.length === 0) {
    console.error('No audio clips found in', MANIFEST);
    process.exit(1);
  }

  const tts = new EdgeTTS({ voice: VOICE });
  let ok = 0;
  let fail = 0;

  for (const clip of clips) {
    const { path: p, line } = clip;
    const dest = path.join(ASSETS, p);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    try {
      await tts.ttsPromise(line, dest);
      const stat = fs.statSync(dest);
      if (stat.size > 0) {
        console.log('  mp3', p, `(${stat.size} bytes)`);
        ok += 1;
      } else {
        console.error('  EMPTY', p);
        fail += 1;
      }
    } catch (error) {
      console.error('  FAIL', p, '-', error.message);
      fail += 1;
    }
  }

  console.log(`\nAudio: ${ok} generated, ${fail} failed (voice: ${VOICE}).`);
  if (fail > 0) process.exitCode = 1;
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
