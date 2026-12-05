# LearnVerse redesign brainstorm

## Direction

Make the app feel like one playful space adventure from launch through learning, while keeping the learning rules calm and predictable. The periwinkle ground, yellow outlined text, chunky controls, and map navigation already establish a strong visual language. New work should reuse those parts instead of introducing another panel or button style.

## Product ideas, in priority order

1. **Home as a clear launchpad:** greet the learner, show one obvious next action, make progress visible at a glance, and keep Shop, Scores, Progress, and Credits secondary. Daily goal dots are easier for younger learners to scan than a sentence alone.
2. **Make the learning journey legible:** maps should show where the learner is, what is finished, and what unlocks next. Keep the current node and the pinned Play action visible after scrolling.
3. **Make feedback supportive:** Lexi celebrates correct answers and encourages after mistakes. Level completion should explain the reward and make Continue and Quit choices obvious.
4. **Keep gameplay focused:** use a compact HUD, large answer targets, and reserve space for character feedback so it never covers a question or answer.
5. **Treat trust as part of the interface:** show curriculum sources and review status where adults can find them; never imply curriculum validation or peer rankings without real evidence.

## Implementation sequence

- **Now:** refine Home with a progress-aware Continue card and visual daily-goal dots. Continue leads to the existing game map, so it does not promise resuming a specific saved game.
- **Next:** finish the shared completion flow across all three game screens, including a clear route back to the map and duplicate-tap protection.
- **Then:** update remaining adult-facing screens and remove inconsistent white or purple surfaces.
- **After that:** complete touch feedback and Lexi's reaction system, then do a device pass at the four supplied viewport sizes and with reduced motion enabled.

## Guardrails

- Keep the established DDA, mastery, point, and hint rules unchanged during visual work.
- Do not fabricate percentile comparisons or curriculum credentials.
- Keep touch targets at least 48 px and preserve reduced-motion behavior.
- Check that the Lexi overlay stays behind controls and does not compete with game content.
