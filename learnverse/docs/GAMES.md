# LearnVerse Mini-Games

| ID | Title | Plays |
|---|---|---|
| `pick_it` | Pick It | `mcq` items |
| `sentence_builder` | Sentence Builder | `order` items |
| `spell_it` | Spell It | `spell` items |
| `boss_battle` | Boss Battle | `combo` items |
| `star_catcher` | Star Catcher (Grade 2 only) | `catch_rhyme` rounds in `GameRouteScreen` |
| `fix_the_robot` | Fix the Robot (Grade 3 only, content pending) | proofreading rounds |

One shared game screen renders every item by `type`. Grade 2 and Grade 3 keep separate questions and hints.
Grade-locked games are filtered by `getGameRegistry(grade)` and never shown to the other grade. If a
grade-locked pool is empty the game shows an error state instead of borrowing another grade's content.
