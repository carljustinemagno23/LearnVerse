import { advanceAfterMastery, applyAnswer, evaluateMastery, MASTERY_WINDOW, startLevelState } from '../src/progression/dda';
import { ProgressState, StageStat, STAGES, TIERS } from '../src/progression/types';
import { pointsAwardForAnswer } from '../src/progression/points';

const failures: string[] = [];

function check(condition: boolean, message: string) {
  if (!condition) failures.push(message);
}

function state(overrides: Partial<ProgressState> = {}): ProgressState {
  return {
    tier: 'Beginner',
    level: 1,
    stage: 'Easy',
    consecutiveCorrect: 0,
    consecutiveIncorrect: 0,
    ...overrides,
  };
}

let current = state();
for (let answer = 1; answer <= 4; answer += 1) {
  const outcome = applyAnswer(current, true);
  check(outcome.state.stage === 'Easy', `Easy raised before five correct answers (${answer}).`);
  current = outcome.state;
}
const fifthCorrect = applyAnswer(current, true);
check(fifthCorrect.state.stage === 'Normal', 'Five consecutive correct answers should raise Easy to Normal.');
check(fifthCorrect.state.consecutiveCorrect === 0, 'Correct streak should reset at the raise threshold.');
check(fifthCorrect.state.consecutiveIncorrect === 0, 'Correct answer should reset the incorrect streak.');
check(fifthCorrect.stageChange === 'up', 'Threshold answer should report an upward stage change.');
check(fifthCorrect.state.level === 1 && fifthCorrect.state.tier === 'Beginner', 'DDA difficulty changes must not unlock a level or tier.');

const interruptedCorrectStreak = applyAnswer(state({ consecutiveCorrect: 4, consecutiveIncorrect: 0 }), false);
check(interruptedCorrectStreak.state.consecutiveCorrect === 0, 'Incorrect answer should reset the correct streak.');
check(interruptedCorrectStreak.state.consecutiveIncorrect === 1, 'Incorrect answer should start the incorrect streak.');

current = state({ stage: 'Hard' });
for (let answer = 0; answer < 5; answer += 1) current = applyAnswer(current, true).state;
check(current.stage === 'Hard', 'Repeated correct answers should remain bounded at Hard.');
check(current.consecutiveCorrect === 0, 'Hard boundary should reset the completed correct streak.');

current = state({ stage: 'Normal' });
for (let answer = 0; answer < 2; answer += 1) current = applyAnswer(current, false).state;
check(current.stage === 'Normal', 'Normal should not lower before three consecutive incorrect answers.');
const thirdIncorrect = applyAnswer(current, false);
check(thirdIncorrect.state.stage === 'Easy', 'Three consecutive incorrect answers should lower Normal to Easy.');
check(thirdIncorrect.state.consecutiveIncorrect === 0, 'Incorrect streak should reset at the lower threshold.');
check(thirdIncorrect.reshuffle, 'Third incorrect answer should request supportive review/reshuffle.');

current = state({ stage: 'Easy' });
for (let answer = 0; answer < 3; answer += 1) current = applyAnswer(current, false).state;
check(current.stage === 'Easy', 'Repeated errors should remain bounded at Easy.');
check(current.consecutiveIncorrect === 0, 'Easy boundary should reset the completed incorrect streak.');

const stats: StageStat[] = STAGES.map((stage) => ({
  stage,
  attempted: stage === 'Hard' ? 1 : 0,
  correct: 0,
}));
const passingWindow = Array.from({ length: MASTERY_WINDOW }, (_, index) => index < 12);
check(evaluateMastery(stats, passingWindow).mastered, 'One Hard answer and exactly 80% across the full window should pass mastery.');
check(!evaluateMastery(stats, passingWindow.slice(0, MASTERY_WINDOW - 1)).mastered, 'Fourteen answers should not pass mastery.');
check(!evaluateMastery(stats, Array.from({ length: MASTERY_WINDOW }, (_, index) => index < 11)).mastered, 'Below 80% accuracy should not pass mastery.');
check(!evaluateMastery(stats.map((item) => ({ ...item, attempted: item.stage === 'Hard' ? 0 : item.attempted })), passingWindow).mastered, 'A level without a Hard-stage answer should not pass mastery.');

for (const tier of TIERS) {
  for (let level = 1; level <= 10; level += 1) {
    const reset = startLevelState(state({ tier, level, stage: 'Hard', consecutiveCorrect: 4, consecutiveIncorrect: 2 }));
    check(reset.tier === tier && reset.level === level, `Starting ${tier} level ${level} should preserve its location.`);
    check(reset.stage === 'Easy', `Starting ${tier} level ${level} should begin at Easy.`);
    check(reset.consecutiveCorrect === 0 && reset.consecutiveIncorrect === 0, `Starting ${tier} level ${level} should clear DDA streaks.`);
  }
}

const intermediate = advanceAfterMastery(state({ tier: 'Beginner', level: 10, stage: 'Hard' }));
check(intermediate.unlockedTier === 'Intermediate', 'Mastering Beginner level 10 should unlock Intermediate.');
check(intermediate.state.tier === 'Intermediate' && intermediate.state.level === 1 && intermediate.state.stage === 'Easy', 'A newly unlocked tier should begin at level 1 Easy.');
const advanced = advanceAfterMastery(state({ tier: 'Intermediate', level: 10, stage: 'Hard' }));
check(advanced.unlockedTier === 'Advanced' && advanced.state.level === 1, 'Mastering Intermediate level 10 should unlock Advanced level 1.');
const finalGameLevel = advanceAfterMastery(state({ tier: 'Advanced', level: 10, stage: 'Hard' }));
check(finalGameLevel.gameCompleted && finalGameLevel.unlockedTier === null, 'Mastering Advanced level 10 should complete the game.');

for (const streak of [5, 10, 15]) {
  check(pointsAwardForAnswer(true, streak - 1) === 3, `The ${streak}th consecutive win should earn 1 point plus a 2-point bonus.`);
}
check(pointsAwardForAnswer(true, 4) === 3, 'The fifth win should earn the configured bonus.');
check(pointsAwardForAnswer(true, 5) === 1, 'The sixth win should continue its uncapped streak without another bonus.');
check(pointsAwardForAnswer(false, 4) === 0, 'An incorrect answer should not award points.');
check(pointsAwardForAnswer(true, 0) === 1, 'A correct answer after a miss should start a new points streak.');

if (failures.length > 0) {
  console.error(`FAIL - ${failures.length} progression problem(s)`);
  failures.forEach((message) => console.error(`  ${message}`));
  process.exit(1);
}

console.log('PASS - DDA thresholds, mastery, and independent points streak rewards (5, 10, 15)');
