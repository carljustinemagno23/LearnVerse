# LearnVerse codebase flow

## Starting a game level

`WelcomeScreen` routes a returning learner to Home and a new learner to
Onboarding. Home opens `GameSelectScreen`; selecting one of the 12 games opens
its `LearningPathScreen`. Only the next unlocked level is playable. The learner
continues through `InstructionScreen`, which replaces itself with that game's
screen.

Each game screen claims the single active-game slot, loads the learner and
wallet state, and starts the saved tier and level at Easy with fresh DDA
counters. Content is loaded for the selected grade, game, tier, level, and
current difficulty stage. Timed games also load the configured timer for that
stage.

## Processing an answer

`GameScreen`, `SpellWordScreen`, and `EnglishQuizScreen` evaluate answers using
their deterministic game rules, then call `recordAnswer` in
`src/progression/engine.ts`. The engine reads the current progress, applies
`dda.applyAnswer` to update the difficulty stage and streak counters, records
the attempt, saves progress, and awards any points through the wallet
repository. Points streaks come from consecutive learner-wide correct answers
in the attempt history and are separate from DDA streaks.

After the answer is stored, the engine evaluates mastery from the latest 15
answers for that game, tier, and level. A level is eligible for mastery only
when the 12-segment bar reaches 9.
Fewer than 15 answers cannot pass. Mastering a level records its completion;
levels 1–9 advance to the next level at Easy, level 10 completes the tier and
unlocks the next tier at level 1 Easy, and Advanced level 10 completes the
game.

## Session exit and persistence

Leaving a game releases `active_game_session`. Attempts, DDA state, level
completion, wallet entries, and hint inventory are stored in SQLite. A new
entry into the current level resets its stage and DDA streaks to Easy/zero;
the attempt history used for mastery and points remains available.

## Flow summary

```text
Launch → Welcome → (Onboarding for a new learner) → Home → GameSelect
  → LearningPath → Instruction → Mini-game
  → answer → recordAnswer → DDA + attempt + points + mastery
  → next level / next tier / game complete → LearningPath or GameSelect
```
