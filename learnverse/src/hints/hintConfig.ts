export type HintId =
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
  extra_time: { label: 'Extra Time', tier: 'weak', desc: 'Adds 10 more seconds to the timer.' },
  first_letter: { label: 'First Letter', tier: 'weak', desc: 'Shows you the first letter of the answer.' },
  extra_letter: { label: 'Extra Letter', tier: 'medium', desc: 'Puts one more correct letter in its place.' },
  highlight: { label: 'Highlight', tier: 'medium', desc: 'Makes one correct answer glow so you can find it.' },
  peek: { label: 'Peek', tier: 'medium', desc: 'Shows all the cards for 2 seconds. Remember where they are!' },
  remove_wrong: { label: 'Remove Wrong', tier: 'medium', desc: 'Takes away one wrong choice.' },
  remove_two: { label: 'Remove Two', tier: 'strong', desc: 'Takes away two wrong choices.' },
  reveal_one: { label: 'Reveal One', tier: 'strong', desc: 'Solves one part of the game for you.' },
  reveal_half: { label: 'Reveal Half', tier: 'strong', desc: 'Shows half of the answer.' },
  swap_question: { label: 'Swap Question', tier: 'strong', desc: 'Gives you a new question.' },
};

export type GameId =
  | 'alphabet_matching'
  | 'spell_word'
  | 'vowel_consonant'
  | 'word_search'
  | 'sentence_builder'
  | 'picture_word_match'
  | 'missing_letter'
  | 'alphabet_order'
  | 'memory_card'
  | 'word_scramble'
  | 'guess_picture'
  | 'english_quiz';

export const GAME_HINTS: Record<GameId, HintId[]> = {
  alphabet_matching: ['extra_time', 'highlight', 'reveal_one'],
  spell_word: ['first_letter', 'extra_letter', 'reveal_half'],
  vowel_consonant: [],
  word_search: ['first_letter', 'highlight', 'reveal_one'],
  sentence_builder: ['first_letter', 'highlight', 'reveal_half'],
  picture_word_match: ['extra_time', 'highlight', 'reveal_one'],
  missing_letter: ['extra_time', 'remove_wrong', 'reveal_one'],
  alphabet_order: ['extra_time', 'highlight', 'reveal_one'],
  memory_card: ['extra_time', 'peek', 'reveal_one'],
  word_scramble: ['first_letter', 'highlight', 'reveal_half'],
  guess_picture: ['extra_time', 'remove_wrong', 'remove_two'],
  english_quiz: ['extra_time', 'remove_wrong', 'swap_question'],
};
