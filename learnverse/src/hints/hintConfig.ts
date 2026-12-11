export type HintId =
  | 'hear_it'
  | 'extra_time'
  | 'first_letter'
  | 'extra_letter'
  | 'highlight'
  | 'peek'
  | 'remove_wrong'
  | 'remove_two'
  | 'reveal_one'
  | 'reveal_half'
  | 'swap_question';

export type Tier = 'weak' | 'medium' | 'strong';

// Prototype prices tuned around +1 per correct answer and a +2 fifth-win bonus.
export const TIER_PRICE: Record<Tier, number> = { weak: 3, medium: 5, strong: 7 };

export const TIER_COLORS: Record<Tier, string> = { weak: '#8FE3CF', medium: '#FFD84D', strong: '#FF9F7A' };

export const HINT_META: Record<HintId, { label: string; tier: Tier; desc: string }> = {
  hear_it: { label: 'Hear It', desc: 'Reads the question again, slowly and clearly.', tier: 'weak' },
  extra_time: { label: 'Extra Time', tier: 'weak', desc: 'Adds 10 more seconds to the timer.' },
  first_letter: { label: 'First Letter', tier: 'weak', desc: 'Shows the first letter of the answer.' },
  extra_letter: { label: 'Extra Letter', tier: 'medium', desc: 'Puts one more correct letter in its place.' },
  highlight: { label: 'Highlight', tier: 'medium', desc: 'Makes one correct answer glow so you can find it.' },
  peek: { label: 'Peek', tier: 'medium', desc: 'Freezes the board for a moment so you can look.' },
  remove_wrong: { label: 'Remove Wrong', tier: 'medium', desc: 'Crosses out one wrong answer.' },
  remove_two: { label: 'Remove Two', tier: 'strong', desc: 'Crosses out two wrong answers at once.' },
  reveal_one: { label: 'Reveal One', tier: 'strong', desc: 'Reveals one correct answer.' },
  reveal_half: { label: 'Reveal Half', tier: 'strong', desc: 'Fills in half of the correct answer.' },
  swap_question: { label: 'Swap Question', tier: 'strong', desc: 'Gives you a different question.' },
};

/**
 * Hints the shop sells. Every id here is used by at least one game, so the shop
 * never offers something that does nothing. Older ids stay in `HINT_META` so
 * hints a learner already owns are never dropped, they just stop being sold.
 */
export const SHOP_HINT_IDS: HintId[] = [
  'hear_it',
  'remove_wrong',
  'extra_letter',
  'peek',
  'reveal_one',
  'remove_two',
  'reveal_half',
];

/** The three hints a game offers, one per strength: weak, medium, strong. */
export type HintSet = readonly [HintId, HintId, HintId];
