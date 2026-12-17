export type MiniGameId =
  | 'pick_it'
  | 'sentence_builder'
  | 'spell_it'
  | 'boss_battle'
  | 'star_catcher'
  | 'fix_the_robot'
  | 'word_twins'
  | 'punctuation_patrol'
  | 'letter_sound_match'
  | 'picture_pick';

export interface MiniGameRegistryEntry {
  id: MiniGameId;
  title: string;
  icon: string;
  /** Content is seeded and the game screen can run it. */
  status: 'ready' | 'coming_soon';
  /** Grade-locked games only appear for that grade; shared games appear for both. */
  grade: 2 | 3 | 'all';
  teacherInstructions?: string;
}

/** Shared entries kept for reference data and route lookups. Board visibility is set by BOARD_GAME_IDS. */
export const SHARED_GAME_REGISTRY: readonly MiniGameRegistryEntry[] = [
  { id: 'pick_it', title: 'Pick It', icon: 'check', status: 'ready', grade: 'all' },
  { id: 'sentence_builder', title: 'Sentence Builder', icon: 'puzzle', status: 'ready', grade: 'all' },
  { id: 'spell_it', title: 'Spell It', icon: 'letters', status: 'ready', grade: 'all' },
  { id: 'boss_battle', title: 'Boss Battle', icon: 'boss', status: 'ready', grade: 'all' },
];

/**
 * Grade-locked games. Grade 2 adds Letter Sound Match, Star Catcher, and
 * Picture Pick; Grade 3 adds Fix the Robot, Word Twins, and Punctuation Patrol.
 * They are never shown to the other grade.
 */
export const GRADE_GAME_REGISTRY: readonly MiniGameRegistryEntry[] = [
  {
    id: 'letter_sound_match',
    title: 'Letter Sound Match',
    icon: 'sound',
    status: 'ready',
    grade: 2,
    teacherInstructions:
      'Listen for the sound at the start or the end of a word. Tap the word that has the matching sound.',
  },
  {
    id: 'star_catcher',
    title: 'Star Catcher',
    icon: 'star',
    status: 'ready',
    grade: 2,
    teacherInstructions:
      'Catch the stars whose word ends with the same sound as the target. Tap all three rhyming stars before they fall.',
  },
  {
    id: 'picture_pick',
    title: 'Picture Pick',
    icon: 'picture',
    status: 'ready',
    grade: 2,
    teacherInstructions:
      'Look at the picture. Tap the word that names what you see.',
  },
  {
    id: 'fix_the_robot',
    title: 'Fix the Robot',
    icon: 'robot',
    status: 'ready',
    grade: 3,
    teacherInstructions:
      'The robot typed a sentence with mistakes. Tap each wrong word and choose the right fix.',
  },
  {
    id: 'word_twins',
    title: 'Word Twins',
    icon: 'twins',
    status: 'ready',
    grade: 3,
    teacherInstructions:
      'Two words can mean the same thing or the opposite. Read the clue and tap the word that is the twin.',
  },
  {
    id: 'punctuation_patrol',
    title: 'Punctuation Patrol',
    icon: 'punctuation',
    status: 'ready',
    grade: 3,
    teacherInstructions:
      'Check the capitals and the ending marks. Tap the sentence that is written correctly.',
  },
];

/** Every registered game, used for reference data and route lookups. */
export const MINI_GAME_REGISTRY: readonly MiniGameRegistryEntry[] = [
  ...SHARED_GAME_REGISTRY,
  ...GRADE_GAME_REGISTRY,
];

/** The cards on Choose a Game for each grade, matching the design boards. Boss Battle is last. */
export const BOARD_GAME_IDS: Readonly<Record<2 | 3, readonly MiniGameId[]>> = {
  2: ['star_catcher', 'letter_sound_match', 'spell_it', 'picture_pick', 'boss_battle'],
  3: ['fix_the_robot', 'sentence_builder', 'word_twins', 'punctuation_patrol', 'boss_battle'],
};

/** The cards to show on Choose a Game for one learner grade, in board order. */
export function getGameRegistry(grade: 2 | 3): readonly MiniGameRegistryEntry[] {
  return BOARD_GAME_IDS[grade]
    .map((id) => MINI_GAME_REGISTRY.find((game) => game.id === id))
    .filter((game): game is MiniGameRegistryEntry => Boolean(game));
}

/** Route lookup that ignores grade, used once a game has already been chosen. */
export function findGame(gameId: string | undefined): MiniGameRegistryEntry {
  return MINI_GAME_REGISTRY.find((game) => game.id === gameId) ?? MINI_GAME_REGISTRY[0];
}

/** Backwards-compatible alias kept for existing imports. */
export const GRADE3_GAME_REGISTRY = SHARED_GAME_REGISTRY;

export const GAME_IDS: readonly string[] = MINI_GAME_REGISTRY.map((game) => game.id);
