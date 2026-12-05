export type Grade3GameId =
  | 'sight_word_catcher'
  | 'word_twins'
  | 'word_pattern_sort'
  | 'sentence_builder'
  | 'sentence_detective'
  | 'punctuation_patrol'
  | 'conjunction_connector'
  | 'word_class_pick'
  | 'story_order'
  | 'read_and_rescue'
  | 'polite_talk';

export interface Grade3GameRegistryEntry {
  id: Grade3GameId;
  title: string;
  icon: string;
  dataFiles: readonly string[];
  status: 'coming-soon';
  teacherInstructions?: string;
}

export const GRADE3_GAME_REGISTRY: readonly Grade3GameRegistryEntry[] = [
  { id: 'sight_word_catcher', title: 'Sight Word Catcher', icon: 'eye', dataFiles: ['sight_words.csv'], status: 'coming-soon' },
  { id: 'word_twins', title: 'Word Twins & Opposites', icon: 'swap', dataFiles: ['word_relations.csv'], status: 'coming-soon' },
  { id: 'word_pattern_sort', title: 'Word Pattern Sort', icon: 'grid', dataFiles: ['word_patterns.csv', 'root_words.csv'], status: 'coming-soon' },
  { id: 'sentence_builder', title: 'Sentence Builder', icon: 'puzzle', dataFiles: ['sentences.csv'], status: 'coming-soon' },
  { id: 'sentence_detective', title: 'Sentence Detective', icon: 'search', dataFiles: ['sentences.csv'], status: 'coming-soon' },
  { id: 'punctuation_patrol', title: 'Punctuation Patrol', icon: 'punctuation', dataFiles: ['sentences.csv'], status: 'coming-soon' },
  { id: 'conjunction_connector', title: 'Conjunction Connector', icon: 'link', dataFiles: ['conjunctions.csv'], status: 'coming-soon' },
  { id: 'word_class_pick', title: 'Word Class Pick', icon: 'class', dataFiles: ['verbs.csv', 'adjectives.csv'], status: 'coming-soon' },
  { id: 'story_order', title: 'Story Order', icon: 'story', dataFiles: ['story_order.csv'], status: 'coming-soon' },
  { id: 'read_and_rescue', title: 'Read and Rescue', icon: 'book', dataFiles: ['reading_passages.csv'], status: 'coming-soon' },
  { id: 'polite_talk', title: 'Polite Talk', icon: 'chat', dataFiles: ['polite_talk.csv'], status: 'coming-soon' },
];
