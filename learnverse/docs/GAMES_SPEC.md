# LearnVerse games and content spec (for the coding assistant)

Read this first. It describes every game, the item bank, and how difficulty is set.
Design boards live in the Claude artifact: https://claude.ai/artifact/Lx512ZqRF1bpsAesRPrBvL

## Rules that are already decided
- Grade 2 and Grade 3 are fully separate: own games, own content, own hints, own progress.
- Each game has 3 tiers (Beginner, Intermediate, Advanced) x 10 levels x 3 stages (Easy, Medium, Hard).
- One level = 12 questions: 4 Easy, 4 Medium, 4 Hard. Progress bar has 12 segments.
  Correct = bar up, wrong = bar down. Pass at 9 of 12.
- Points: +1 per win, +2 streak bonus. Hints cost 3 / 5 / 7 stars and are bought in the Shop only,
  never inside a game. In-game hints are icon only with a count badge.
- Fully offline. Content is seeded into SQLite. Questions must not repeat until the pool is used up.

## Games (src/games/registry.ts, branch dev)
| id | Grade | Item type | What the child does |
|---|---|---|---|
| pick_it | 2 and 3 | mcq | Choose the right answer (3 choices). Includes missing-word sentences. |
| spell_it | 2 and 3 | spell | Hear the word, tap shuffled letters to spell it. |
| sentence_builder | 2 and 3 | order | Tap shuffled words into the right sentence order. |
| boss_battle | 2 and 3 | combo (mixed) | Two-step challenge. Locked until a rule is met (RULE NOT DECIDED, ask CJ). |
| star_catcher | 2 only | own data | Catch 3 falling stars whose word rhymes with the target. Data: data/source/star_catcher_*.json |
| fix_the_robot | 3 only | own data | Tap wrong words in the robot's sentence and pick the fix. Data: data/source/fix_the_robot_*.json |
Proposed, not built: Word Sort (Grade 2), Verb Time (Grade 3). Need new item types.
NOTE: registry.ts still shares 4 games between grades (grade:'all'). Split them per grade.

## Item bank (data/source/grade2_item_bank.jsonl, grade3_item_bank.jsonl)
One JSON object per line. Common fields: id, grade, tier, level, difficulty, skill, textbook_ref,
type, stem, answer, weight, features, tts_prompt, hints. Type fields:
- mcq: choices[]. spell: tokens[] (shuffled letters). order: tokens[] (shuffled words).
- combo: parts[] of {stem, choices, answer}; answer = "a + b".
Two sources in one file, told apart by id:
- Original items (ids like G2-B-L01-E-01): DepEd-textbook aligned, never edited.
- Vocabulary items (ids like G2-V-0047-S, source:"yle_vocab"): from learnverse_combined_dataset_1144.csv,
  based on the Cambridge Starters (Grade 2) and Movers (Grade 3) word lists. Suffix S=spell, M=mcq missing word,
  O=order, C=combo. Extra fields: source, topic, source_id. Need teacher validation.
Counts now: Grade 2 = 2,590 items, Grade 3 = 1,526 items. Every tier/level/difficulty cell has 25+ (G2) or 14+ (G3).

## How difficulty is set
weight = 25*task + 20*skill + 25*intrinsic + 15*text_load + 15*steps   (recovered from the original bank, exact)
- task: mcq 0.3, spell 0.6, order 0.65, combo 0.75
- skill: 0.1 + 0.08*(level-1)   (level 1 = 0.1, level 10 = 0.82)
- intrinsic: easy 0.2, medium 0.5, hard 0.8
- text_load: spell 0.05*letters, order 0.0625*words, mcq 0.05*stem words, combo stem words/24 (max 1)
- steps: 0.2, combo 0.8
Placement of vocabulary items: rank by natural difficulty per grade and type, then split into thirds
(tier), tenths (level), thirds (difficulty). Natural difficulty = word length + digraphs, vowel teams,
double letters, blends (spell); sentence length and word length (mcq, order). Advanced mcq items are paired
into combos so they match the original Advanced style. Median weight rises easy < medium < hard in every tier.
Original items keep their original tier, level and difficulty (their level matches a textbook lesson).
Full table: difficulty_map.csv (grade, tier, level, difficulty, type, source, count, median/min/max weight).

## Known limits (do not hide these)
- Grade 3 sentences are not longer than Grade 2 on average (about 9 words). Grade 3 needs harder sentences.
- Grade 2 weather/work and Grade 3 school/clothes/transport topics are thin.
- mcq distractors for vocabulary items are misspellings (shhirt), so they test spelling, not meaning.
- Hints on vocabulary items follow each grade's current text hints. Replace with per-game icon hints.
- Mixed UK/US spelling in the source CSV. Pick one for the Philippines.
- The same sentence can appear as a missing-word, an order and a combo item. Track seen ids, not stems.

## Ask CJ before deciding
Boss Battle unlock rule, final game lineup per grade, which words to cut, any change to tiers.
Ask before any GitHub write. Push to dev only. Never merge.
