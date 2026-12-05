# AGENTS.md: LearnVerse

Offline Grade 2 and Grade 3 English learning app. Built with Expo, React Native, TypeScript, and SQLite.

## Commands
- `npm install`
- `npm run check` must pass before every commit (typecheck, ERD checks, and tests).
- `npx expo start` or `npm run web` to look at screens.

## Rules for working here
- Read `docs/ERD.md`, `docs/learning-engine.md` and `src/progression/config.ts` before touching game rules or the database.
- Game thresholds live only in `src/progression/config.ts`. Never hard-code them in screens.
- Database changes are new, additive, data-preserving migrations in `src/db/migrations.ts`. Bump `SCHEMA_VERSION`. Never edit an old migration.
- Grade 2 and Grade 3 content comes from `data/source/` JSONL banks and is built into JSON by `scripts/build-seed.mjs`. Never hand-edit generated JSON.
- Grades are separate: keep Grade 2 and Grade 3 content, hints, and progress separate. "Medium" is the learner label; store `Normal` in the database.
- TypeScript strict. No new `any` in new code. Type navigation params.
- No new dependencies unless a task says so.
- Keep every touch target 48px or larger. Respect reduce-motion (OS setting and `settings.reduce_motion`).
- Colors come from `src/theme.ts`. No pure white fills, except the white glove hand shown in `docs/reference/glove-cursor.png`.
- If a rule is unclear, do not guess. Keep current behavior and add the question to `DECISIONS.md`.
- Small commits, one phase at a time.
