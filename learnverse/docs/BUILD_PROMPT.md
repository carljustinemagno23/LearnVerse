# LearnVerse: build prompt (paste into Claude Code, run phase by phase)

You are working in the LearnVerse Expo + React Native + TypeScript app (offline, SQLite).
Do ONE phase at a time. After each phase run `npm run check`, make a small commit, then stop and report what changed and what you are unsure about. Do not start the next phase until I say "next".

## 0. Read first (no code changes)
Read `AGENTS.md`, `DECISIONS.md`, `docs/ERD.md`, `docs/learning-engine.md`, `docs/GAMES.md`, `docs/REDESIGN_BRAINSTORM.md`, `src/progression/*`, `src/db/migrations.ts` (schema v10), `src/data/seed.ts`, `src/games/registry.ts`, `src/components/PathMap.tsx`, `src/screens/LearningPathScreen.tsx`, and everything in `data/source/`.
Then write a short plan and list every conflict you find. Ask me before guessing. Put unresolved questions in `DECISIONS.md`.

## Decisions already made by me (these override AGENTS.md and DECISIONS.md where they conflict)
1. **Dataset:** my Grade 2 and Grade 3 item banks in `data/source/` REPLACE the old CSVs in `data/seed/grade3/`. Delete the old CSVs and the 11 old game entries only in Phase 2, after the new pipeline works.
2. **Grades are separate:** Grade 2 and Grade 3 each have their own questions, their own hints, and their own maps. The learner picks a grade; content and hints are never mixed. Never use Grade 3 content in Grade 2 or the reverse.
3. **Progression rules (replace the old 15-answer / 80% / hard-streak rules):**
   - Each level has a 12-segment bar and asks up to 4 Easy, 4 Medium, 4 Hard questions. Pass at 9 of 12 (75%). Segments 10-12 are an optional bonus for 3 stars.
   - Correct = bar +1. Wrong or timeout = bar -1, never below 0.
   - Bar 0-3 serves Easy, 4-7 Medium, 8-11 Hard. So a wrong answer on the first Medium question (bar 4) drops to bar 3 and the next question is Easy. A wrong answer on the second Medium question (bar 5) drops to bar 4, the first Medium question.
   - Each cell (grade, tier, level, difficulty) has 6 items. Draw without repeats until the 6 are used, then reshuffle.
   - Keep 1 point per correct answer, the 2-point bonus on every 5th consecutive correct answer, and hint prices 3 / 5 / 7 points.
   - All thresholds live only in `src/progression/config.ts`. Write the thresholds from `data/source/progression_spec.json`.
   - "Medium" is shown to the learner. In the database keep the existing stage value `Normal` so no migration is needed. Add one mapping function and use it everywhere.
4. **Maps:** one galaxy per tier (Beginner, Intermediate, Advanced), 10 planets per galaxy (level 1 to 10). Names are in `data/source/worlds.json`.
5. **Mini-games** (replace the old 11 Grade 3 games):
   - `pick_it` plays `mcq` items.
   - `sentence_builder` plays `order` items.
   - `spell_it` plays `spell` items (teacher voice says the word, then the learner taps letters).
   - `boss_battle` plays `combo` items (two parts, both must be right). Advanced tier uses boss battles most.
   - Every level can mix these types, because each cell contains several item types. One shared game screen renders the item by `type`.

## Phase 1: Clean and layout
- Follow the guardrails in `docs/REDESIGN_BRAINSTORM.md`: colors only from `src/theme.ts`, touch targets 48px or larger, reduce-motion respected, Lexi overlay stays behind controls.
- Merge `src/theme.ts` and `src/theme/` into one clear place. Pick one Lexi mascot component and remove the other two if unused.
- Remove dead code and unused imports. Do not delete anything that is imported.
- `src/config/hints.json` is stale: it lists old games (`alphabet_matching`, `vowel_or_consonant`, `word_search`) and prices 30/35/40. Replace it in Phase 2.
- `scripts/test-migration.ts` mentions old Grade 2 test data. Keep the test passing but remove references that no longer match.
- Finish the shared completion flow (clear Continue / Quit, duplicate-tap protection, route back to the map). Keep home as a clear launchpad with one next action.
- Update `README.md`, `AGENTS.md`, `docs/GAMES.md`, `docs/dataset-README.md` so they describe the new design. Do not leave old claims.
- Check the four viewport sizes from the brainstorm doc and reduce-motion. Report what you could not test.

## Phase 2: Dataset insertion
- Write `scripts/build-seed.mjs`: read `data/source/grade2_item_bank.jsonl` and `grade3_item_bank.jsonl`, validate, and write `src/data/generated/grade2.json` and `grade3.json`. Never hand-edit the generated files.
- Validation must fail the build if: an `mcq` answer is not in its choices, choices repeat, `order` or `spell` tokens do not rebuild the answer, an id repeats, any cell has other than 6 items, or counts are not 540 per grade (3 tiers x 10 levels x 3 difficulties x 6).
- Change `seedGradeContent` so it accepts grades 2 and 3 (it throws for anything but 3 today). Keep upserts by stable id. Never touch learner progress, attempts or points when reseeding. Bump `DATASET_VERSION`.
- Store each item in `questions.payload` (type, stem, choices or tokens, answer, parts, tts_prompt, weight, hints). Map `easy/medium/hard` to `Easy/Normal/Hard` and `beginner/intermediate/advanced` to the existing tier values. Add an additive migration only if the schema truly needs it, and bump `SCHEMA_VERSION`. Never edit an old migration.
- Support the learner choosing Grade 2 or 3 (on onboarding and in settings). Decide, and write in `DECISIONS.md`, what happens to progress when the grade changes (my preference: progress is kept separately per grade).
- Hints: build `src/config/hints.json` from `data/source/grade2_hints.json` and `grade3_hints.json`. Grade 2 hints: Hear It (3), Reading Note (5), Star Clue (7). Grade 3 hints: Skill Reminder (3), Clue Riddle (5), Word Bank (7). Each item already carries its hint payload. The learner only sees the hints of the chosen grade.
- Mark every question `teacher_reviewed = false`. The answers were written by AI from scanned textbooks with no answer key. Show "needs teacher review" where adults can see it. Never claim curriculum validation.
- Add tests: dataset counts and cell sizes, no cross-grade content, seeding is idempotent, progress survives a reseed.

## Phase 3: Progression engine and mini-games
- Rewrite the DDA in `src/progression/dda.ts` and `config.ts` to the 12-segment bar rules above. Update `scripts/test-progression.ts` with these cases: start at 0, four correct then Medium, wrong on first Medium goes to Easy, wrong on second Medium goes back to first Medium, floor at 0, pass at 9, bonus to 12, no repeats within a cell, reshuffle after 6.
- Replace the old registry in `src/games/registry.ts` with the four games, each with a status of `ready`.
- Build one game screen that renders by item `type` (`mcq`, `order`, `spell`, `combo`), with: a compact HUD, the 12-segment bar with the pass line at 9, large answer targets, a hint button showing the grade's three hints and prices, Lexi feedback in reserved space, timeout handling, and the completion flow.
- `docs/legacy/GameScreen.reference.tsx` is old reference code. Use it for ideas only. Do not copy it wholesale.
- Spelling uses `expo-speech` through `src/services/speech.ts` and the item's `tts_prompt`.

## Phase 4: Maps and worlds
- Extend `PathMap` / `LearningPathScreen` into three galaxy screens per grade: Spark (Beginner), Comet (Intermediate), Nova (Advanced). Each galaxy has 10 planets from `worlds.json`.
- Each planet shows its state (done, current, open, locked), its stars (1 to 3), and its mini bar progress. Keep the current planet and a pinned Play button visible after scrolling.
- Unlock rules: a planet unlocks when the previous one is passed (bar at 9). A new galaxy unlocks when planet 10 of the previous galaxy is passed. Keep the current "each new entry starts at Easy" behavior.
- Use the existing space look (SpaceBackground, StarBackground, Lexi). Give each galaxy its own color and background from `src/theme.ts`. No new dependencies.

## Rules for every phase
- TypeScript strict. No new `any`. Type all navigation params.
- No new dependencies unless I say so.
- Database changes are additive, data-preserving migrations only.
- If a rule is unclear, keep current behavior and add the question to `DECISIONS.md`.
- Do not invent data, percentile comparisons or curriculum claims.
- Keep my AGENTS.md rules except where this prompt overrides them; update AGENTS.md at the end of Phase 1 so it matches.

## After each phase, report
1. Files changed and why. 2. `npm run check` result. 3. What you could not test. 4. Questions for me.
