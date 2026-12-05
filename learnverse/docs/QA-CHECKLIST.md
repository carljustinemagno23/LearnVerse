# LearnVerse QA checklist

## Automated checks

Run `npm run check` before committing. It covers TypeScript, content and dataset validation, game adapters, schema-to-ERD consistency, deck behavior, progression rules, word-search rounds, and v8-to-v9 data preservation.

The content validators currently report 2,610 questions without approved source citations and 16,200 competency mappings that need teacher input. Those are disclosed as pending review; do not label the sample content curriculum-validated.

## Device checks

- [ ] Install with an empty database, finish onboarding for each grade, and restart the app.
- [ ] Upgrade a device containing an existing learner, points, hints, attempts, and completed levels; verify each value remains after restarting.
- [ ] Play each of the 12 games in Grades 1, 2, and 3; confirm question grade, game format, feedback, and progress updates.
- [ ] Exercise DDA at 5 correct and 3 incorrect, including Easy and Hard boundaries.
- [ ] Confirm levels begin at Easy, mastery uses the last 15 answers and at least one Hard answer, and only the next level or tier unlocks.
- [ ] Earn the 5th, 10th, and 15th consecutive wins across game changes; confirm the +2 streak bonus and reset after a wrong answer.
- [ ] Confirm the daily goal resets each day and missing it causes no penalty.
- [ ] Test an empty question pool and confirm a friendly error without loading another grade.
- [ ] Test narration and effects independently, including a device without an English TTS voice.
- [ ] Buy and use hints; verify purchases are recorded in the ledger and hints are unavailable in games.
- [ ] Check layouts at 360x640, 390x844, 412x915, and 768x1024, including safe areas and large text.
- [ ] Enable OS and in-app reduced motion; confirm background drift and event motion are reduced as specified.
- [ ] Confirm the pointing glove does not block taps and the thumbs-up appears after a correct answer.

Device screenshots and interaction checks require an emulator or physical device. Do not mark them complete from static checks alone.
