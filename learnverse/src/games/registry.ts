export type MiniGameId = 'pick_it' | 'sentence_builder' | 'spell_it' | 'boss_battle';

export interface MiniGameRegistryEntry {
  id: MiniGameId;
  title: string;
  icon: string;
  status: 'ready';
  teacherInstructions?: string;
}

export const MINI_GAME_REGISTRY: readonly MiniGameRegistryEntry[] = [
  { id: 'pick_it', title: 'Pick It', icon: 'check', status: 'ready' },
  { id: 'sentence_builder', title: 'Sentence Builder', icon: 'puzzle', status: 'ready' },
  { id: 'spell_it', title: 'Spell It', icon: 'letters', status: 'ready' },
  { id: 'boss_battle', title: 'Boss Battle', icon: 'boss', status: 'ready' },
];

export const GRADE3_GAME_REGISTRY = MINI_GAME_REGISTRY;
