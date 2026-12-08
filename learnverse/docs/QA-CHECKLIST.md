# LearnVerse QA checklist

## Automated checks

Run `npm run check` before committing. It covers TypeScript, ERD consistency, deck
behavior, progression rules, migrations, and the generated dataset (540 bank items per
grade plus 360 rounds for each grade-locked game).

Run `npm run check:assets` to list missing game art and audio. It is expected to fail
until the 55 images and 12 rime clips in `data/source/game_assets.json` are added.

The generated content is still `teacher_reviewed = 0`. Do not label it
curriculum-validated. The child view intentionally hides the review state.

## New games and level select (device)

- [ ] Glove follows every tap with the fingertip on the touch point, never blocks a
      button, and shows the thumbs-up after a correct answer.
- [ ] Star Catcher appears for a Grade 2 learner only; Fix the Robot appears for a
      Grade 3 learner only. Neither appears for the other grade.
- [ ] Each game reaches 3 tiers x 10 levels x 12 rounds from the level select grid.
- [ ] Beginner is open; Intermediate and Advanced show a lock until the previous tier's
      level 10 is passed. Passing level 10 unlocks the next tier and its trophy.
- [ ] Level cards show Done, PLAY, or Locked, and the three stage pips fill after the
      learner reaches Easy, Medium, and Hard in that level.
- [ ] Levels unlock in order; a completed level cannot be replayed from the grid but can
      be replayed from the Celebration screen.
- [ ] The stage pill and the 12-segment bar follow the DDA. A correct answer moves the
      stage pill up with "Level up!"; a wrong answer moves it down more gently.
- [ ] Pass at 9 of 12; the Celebration screen offers Home, Next Level, and Replay and
      the next level starts at Easy.
- [ ] Fix the Robot: Easy glows the wrong word, Medium and Hard do not. Two wrong fix
      choices end the round without a punishing animation.
- [ ] Hint row stays visible in both games. Hear It, Spot, and Star Clue charge 3, 5,
      and 7 stars from the grade's catalog and are not sold inside the game.
- [ ] Pause is top-left in every game, sound can be toggled from the pause sheet, and
      no Quit button sits in the game HUD.
- [ ] Points show +1 per win and +2 on every fifth consecutive win across games.
- [ ] With art and audio added: word pictures, scene pictures, robot poses, and rime
      clips load offline; without them, emoji and expo-speech fallbacks appear.
- [ ] Empty pools show a friendly error and never borrow the other grade's content.

## Device and layout

- [ ] Fresh install, onboarding for each grade, restart, and confirm content reseeds
      once and learner data is preserved.
- [ ] Upgrade a device that already has points, hints, attempts, and completed levels;
      confirm nothing is erased.
- [ ] Check 360x640, 390x844, 412x915, and 768x1024, including safe areas and large text.
- [ ] Enable OS and in-app reduced motion; confirm background drift, star fall, and the
      Fix the Robot shake are reduced or removed.
- [ ] Confirm every touch target is at least 48 px.
- [ ] Turn narration and effects off independently, including a device without an
      English TTS voice.
- [ ] Run with the network disabled for the whole session.

Device screenshots and interaction checks require an emulator or physical device. Do not
mark them complete from static checks alone.
