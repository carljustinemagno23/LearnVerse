import { applyAnswer, difficultyForBar, isLevelPassed, startLevelState } from '../src/progression/dda';
import { advanceAfterMastery } from '../src/progression/dda';
import { ProgressState, TIERS } from '../src/progression/types';
import { pointsAwardForAnswer } from '../src/progression/points';
import { createDeckPicker } from '../src/games/deckPicker';

const failures: string[] = [];
function check(condition: boolean, message: string) {
  if (!condition) failures.push(message);
}
function state(overrides: Partial<ProgressState> = {}): ProgressState {
  return {
    tier: 'Beginner',
    level: 1,
    stage: 'Easy',
    barSegments: 0,
    consecutiveCorrect: 0,
    consecutiveIncorrect: 0,
    ...overrides,
  };
}

check(applyAnswer(state(), true).state.barSegments === 1, 'Start at 0, first correct should reach 1.');
let current = state();
for (let index = 0; index < 4; index += 1) current = applyAnswer(current, true).state;
check(current.stage === 'Normal', 'Four correct answers should reach Medium at bar 4.');

const firstMediumWrong = applyAnswer(state({ barSegments: 4, stage: 'Normal' }), false);
check(firstMediumWrong.state.barSegments === 3 && firstMediumWrong.state.stage === 'Easy',
  'Wrong on the first Medium question should return to Easy.');

const secondMediumWrong = applyAnswer(state({ barSegments: 5, stage: 'Normal' }), false);
check(secondMediumWrong.state.barSegments === 4 && secondMediumWrong.state.stage === 'Normal',
  'Wrong on the second Medium question should return to the first Medium bar.');

check(applyAnswer(state({ barSegments: 0 }), false).state.barSegments === 0, 'Bar should remain at 0 at the floor.');
check(isLevelPassed(8) === false, 'Bar 8 should not pass.');
check(isLevelPassed(9) === true, 'Bar 9 should pass.');
check(applyAnswer(state({ barSegments: 12 }), true).state.barSegments === 12, 'Bar should remain at 12 at the maximum.');

for (const [bar, expected] of [[0, 'Easy'], [3, 'Easy'], [4, 'Normal'], [7, 'Normal'], [8, 'Hard'], [11, 'Hard']] as const) {
  check(difficultyForBar(bar) === expected, `Bar ${bar} should serve ${expected}.`);
}

const reset = startLevelState(state({ stage: 'Hard', barSegments: 11, consecutiveCorrect: 4, consecutiveIncorrect: 2 }));
check(reset.stage === 'Easy' && reset.barSegments === 0, 'Each new entry should start at Easy with a zero bar.');

for (const tier of TIERS) {
  for (let level = 1; level <= 10; level += 1) {
    const start = startLevelState(state({ tier, level, stage: 'Hard', barSegments: 12 }));
    check(start.tier === tier && start.level === level, `Starting ${tier} level ${level} should preserve location.`);
  }
}

const intermediate = advanceAfterMastery(state({ tier: 'Beginner', level: 10, stage: 'Hard', barSegments: 12 }));
check(intermediate.unlockedTier === 'Intermediate', 'Beginner level 10 should unlock Intermediate.');
const advanced = advanceAfterMastery(state({ tier: 'Intermediate', level: 10, stage: 'Hard', barSegments: 12 }));
check(advanced.unlockedTier === 'Advanced', 'Intermediate level 10 should unlock Advanced.');
const complete = advanceAfterMastery(state({ tier: 'Advanced', level: 10, stage: 'Hard', barSegments: 12 }));
check(complete.gameCompleted, 'Advanced level 10 should complete the game.');

for (const streak of [5, 10, 15]) {
  check(pointsAwardForAnswer(true, streak - 1) === 3, `${streak}th consecutive win should include the 2-point bonus.`);
}
check(pointsAwardForAnswer(false, 4) === 0, 'Wrong answers should earn no points.');

const picker = createDeckPicker(() => 0);
const firstSix = Array.from({ length: 6 }, () => picker('G2-B-L01-E', 6));
check(new Set(firstSix).size === 6, 'A cell should not repeat before all 6 items are used.');
const nextSix = Array.from({ length: 6 }, () => picker('G2-B-L01-E', 6));
check(new Set(nextSix).size === 6, 'The deck should reshuffle after all 6 items are used.');

if (failures.length > 0) {
  console.error(`FAIL - ${failures.length} progression problem(s)`);
  failures.forEach((message) => console.error(`  ${message}`));
  process.exit(1);
}

console.log('PASS - 12-segment DDA, pass/bonus rules, independent points, no-repeat decks');
