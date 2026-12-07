export type MiniGameId =
  | 'pick_it'
  | 'sentence_builder'
  | 'spell_it'
  | 'boss_battle'
  | 'star_catcher'
  | 'fix_the_robot';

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

/** The four games every learner sees. Their content differs by grade. */
export const SHARED_GAME_REGISTRY: readonly MiniGameRegistryEntry[] = [
  { id: 'pick_it', title: 'Pick It', icon: 'check', status: 'ready', grade: 'all' },
  { id: 'sentence_builder', title: 'Sentence Builder', icon: 'puzzle', status: 'ready', grade: 'all' },
  { id: 'spell_it', title: 'Spell It', icon: 'letters', status: 'ready', grade: 'all' },
  { id: 'boss_battle', title: 'Boss Battle', icon: 'boss', status: 'ready', grade: 'all' },
];

/**
 * Grade-locked fifth game. Star Catcher is Grade 2 phonics, Fix the Robot is
 * Grade 3 proofreading. They are never shown to the other grade.
 */
export const GRADE_GAME_REGISTRY: readonly MiniGameRegistryEntry[] = [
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
    id: 'fix_the_robot',
    title: 'Fix the Robot',
    icon: 'robot',
    status: 'coming_soon',
    grade: 3,
    teacherInstructions:
      'The robot typed a sentence with mistakes. Tap each wrong word and choose the right fix.',
  },
];

/** Every registered game, used for reference data and route lookups. */
export const MINI_GAME_REGISTRY: readonly MiniGameRegistryEntry[] = [
  ...SHARED_GAME_REGISTRY,
  ...GRADE_GAME_REGISTRY,
];

/** The cards to show on Choose a Game for one learner grade. */
export function getGameRegistry(grade: 2 | 3): readonly MiniGameRegistryEntry[] {
  return MINI_GAME_REGISTRY.filter(
    (game) => game.status === 'ready' && (game.grade === 'all' || game.grade === grade)
  );
}

/** Route lookup that ignores grade, used once a game has already been chosen. */
export function findGame(gameId: string | undefined): MiniGameRegistryEntry {
  return MINI_GAME_REGISTRY.find((game) => game.id === gameId) ?? MINI_GAME_REGISTRY[0];
}

/** Backwards-compatible alias kept for existing imports. */
export const GRADE3_GAME_REGISTRY = SHARED_GAME_REGISTRY;

export const GAME_IDS: readonly string[] = MINI_GAME_REGISTRY.map((game) => game.id);
