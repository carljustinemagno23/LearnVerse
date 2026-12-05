/**
 * Per-key shuffled deck.
 *
 * Games used to pick their content with `dataset[roundIndex % length]`, which
 * meant every playthrough walked the words, sentences and questions in file
 * order. A deck shuffles once and hands out each item exactly once before it
 * reshuffles, so a session feels random without repeating a word immediately.
 *
 * Pure and dependency-free so it can be unit tested in plain Node.
 */

export type RandomSource = () => number;
export type DeckPicker = (key: string, size: number) => number;

export function createDeckPicker(random: RandomSource = Math.random): DeckPicker {
  const decks: Record<string, number[]> = {};

  return (key, size) => {
    if (size <= 0) return 0;

    let deck = decks[key];
    if (!deck) {
      deck = [];
      decks[key] = deck;
    }

    if (deck.length === 0) {
      for (let index = 0; index < size; index += 1) deck.push(index);
      for (let index = deck.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(random() * (index + 1));
        [deck[index], deck[swap]] = [deck[swap], deck[index]];
      }
    }

    const drawn = deck.pop() as number;
    return Math.min(drawn, size - 1);
  };
}
