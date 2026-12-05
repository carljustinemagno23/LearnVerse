/**
 * Tests for the per-session deck picker.
 *
 * The deck is what makes rounds feel random without repeating the same word
 * twice in a row, so these assertions guard that contract.
 *
 * Run from `react-native-app/` with:  npm run test:deck
 */

import { createDeckPicker } from '../src/games/deckPicker';

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const failures: string[] = [];

function check(condition: boolean, message: string) {
  if (!condition) failures.push(message);
}

// 1. Every item appears exactly once per deck, and every deck is exhausted
//    before anything repeats.
{
  const SIZE = 7;
  const DECKS = 200;
  const random = createSeededRandom(1234);
  const pick = createDeckPicker(random);
  const counts = new Array(SIZE).fill(0);

  for (let deck = 0; deck < DECKS; deck += 1) {
    const drawn: number[] = [];
    for (let index = 0; index < SIZE; index += 1) {
      const value = pick('coverage', SIZE);
      drawn.push(value);
      counts[value] += 1;
    }
    const unique = new Set(drawn);
    check(unique.size === SIZE, `deck ${deck}: repeated value in ${drawn.join(',')}`);
    check(
      drawn.every((value) => value >= 0 && value < SIZE),
      `deck ${deck}: value out of range in ${drawn.join(',')}`
    );
  }

  check(
    counts.every((count) => count === DECKS),
    `coverage: expected ${DECKS} of each index, got ${counts.join(',')}`
  );
}

// 2. Different keys keep independent decks.
{
  const random = createSeededRandom(77);
  const pick = createDeckPicker(random);
  const first: number[] = [];
  const second: number[] = [];
  for (let index = 0; index < 5; index += 1) {
    first.push(pick('games|Beginner', 5));
    second.push(pick('quiz|Beginner', 5));
  }
  check(new Set(first).size === 5, `key isolation: first deck repeated (${first.join(',')})`);
  check(new Set(second).size === 5, `key isolation: second deck repeated (${second.join(',')})`);
}

// 3. A reshuffled deck still serves valid indices.
{
  const random = createSeededRandom(9);
  const pick = createDeckPicker(random);
  for (let draw = 0; draw < 500; draw += 1) {
    const value = pick('long', 10);
    check(value >= 0 && value < 10, `reshuffle: out-of-range value ${value}`);
  }
}

// 4. Edge sizes.
{
  const pick = createDeckPicker(() => 0.5);
  check(pick('zero', 0) === 0, 'size 0 should return 0');
  check(pick('one', 1) === 0, 'size 1 should return 0');
}

if (failures.length > 0) {
  console.error(`FAIL - ${failures.length} deck problem(s)`);
  failures.slice(0, 10).forEach((message) => console.error('  ' + message));
  process.exit(1);
}

console.log('PASS - decks cover every item before repeating, keys stay independent');
