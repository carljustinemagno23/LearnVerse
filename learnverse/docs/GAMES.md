# LearnVerse Mini-Games

| ID | Title | Plays |
|---|---|---|
| `pick_it` | Pick It | `mcq` items |
| `sentence_builder` | Sentence Builder | `order` items |
| `spell_it` | Spell It | `spell` items |
| `boss_battle` | Boss Battle | `combo` items |
| `star_catcher` | Star Catcher (Grade 2 only) | `catch_rhyme` rounds in `GameRouteScreen` |
| `fix_the_robot` | Fix the Robot (Grade 3 only) | `fix_sentence` rounds in `GameRouteScreen` |

One shared game screen renders every item by `type`. Grade 2 and Grade 3 keep separate questions and hints.
Grade-locked games are filtered by `getGameRegistry(grade)` and never shown to the other grade. If a
grade-locked pool is empty the game shows an error state instead of borrowing another grade's content.

## Fix the Robot (Grade 3)

- 360 rounds: 3 tiers x 10 levels x 3 stages x 4 rounds, seeded from
  `src/data/generated/fix_the_robot.json`. The 12 teacher-supplied Beginner Level 1
  rounds are used verbatim; the other 348 are generated from Grade 3 item-bank sentences.
- The robot shows a sentence with one mistake (Easy/Medium) or one or two mistakes
  (Hard). Easy rounds glow softly on a wrong word. The child taps the wrong word and
  picks the correct fix from three choices. Two wrong fixes end the round.
- Hints use the supplied Hear It (3), Spot (5), and Star Clue (7) effects. Their prices
  come from the grade's hint catalog, so cost still lives only in `src/config/hints.json`.
- The 12-segment bar, pass mark of 9, stage pill, "Level up!" banner, points, and
  streak all follow the shared progression config.
- Scene art and robot states are not in the repository yet. The screen shows the
  manifest image when present and falls back to the dataset's emoji scene marker and the
  robot emoji otherwise. Run `npm run build:media` after adding the files.
