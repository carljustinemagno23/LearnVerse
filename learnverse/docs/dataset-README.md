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
