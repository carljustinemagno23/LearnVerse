# LearnVerse

Offline Grade 2 and Grade 3 English learning app built with Expo, React Native, TypeScript, and SQLite.

## Start

```bash
npm install
npx expo start
npm run web
```

## Learning content

Grade 2 and Grade 3 use separate item banks in `data/source/`. Generated question JSON is created by `scripts/build-seed.mjs`; it must not be hand-edited.

The app uses four shared item modes: `pick_it`, `sentence_builder`, `spell_it`, and `boss_battle`. Each mode renders content from a shared question payload.

## Database

SQLite is managed in `src/db/sqlite.ts`. Database changes must be additive migrations in `src/db/migrations.ts`. The authoritative schema is documented in `docs/ERD.md`.

## Validation

```bash
npm run check
```

This runs TypeScript, ERD validation, deck, progression, migration, and dataset tests.

Asset manifest check (reports missing art and audio):

```bash
npm run check:assets
```
