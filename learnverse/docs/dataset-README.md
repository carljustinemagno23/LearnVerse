# LearnVerse Dataset

The source banks are:

- `data/source/grade2_item_bank.jsonl`
- `data/source/grade3_item_bank.jsonl`
- `data/source/grade2_hints.json`
- `data/source/grade3_hints.json`
- `data/source/progression_spec.json`
- `data/source/worlds.json`

Each grade contains 540 items: 3 tiers x 10 levels x 3 difficulties x 6 items per cell. Grade 2 and Grade 3 never mix.

The build pipeline writes `src/data/generated/grade2.json` and `grade3.json`. Generated JSON is not edited by hand. All AI-created answers are marked `teacher_reviewed = false` and must not be described as curriculum-validated.

## Game art and audio

`data/source/game_assets.json` lists every file the two grade-locked games expect under `assets/` (55 images and 12 rime clips). `data/source/game_art_prompts.json` holds the exact style prompt and subject for each image, and `data/source/game_audio_lines.json` holds the spoken line for each rime. Check what is present:

```bash
npm run check:assets
```

The script prints every missing path and exits non-zero. The app bundles only files that exist: after adding art or audio, run

```bash
npm run build:media
```

to regenerate `src/assets/gameMedia.ts`. Screens fall back to the dataset emoji and expo-speech when a file is missing, so a partial asset drop-in never breaks the bundle. The current manifest is fully missing; the project still needs approved art for both games.
