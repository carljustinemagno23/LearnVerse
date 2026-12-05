export type LexiMessageType = 'greeting' | 'quote' | 'tip' | 'praise';

export interface LexiMessage {
  id: string;
  type: LexiMessageType;
  gradeMin: number;
  gradeMax: number;
  text: string;
  sortOrder: number;
}

/**
 * Original, kid-friendly lines for Lexi. They are seeded into the
 * `lexi_messages` table so Phase 5 can rotate them without editing screens.
 * No line is attributed to a real person.
 */
export const LEXI_MESSAGES: LexiMessage[] = [
  { id: 'lexi-greeting-01', type: 'greeting', gradeMin: 1, gradeMax: 3, text: 'Hi, friend! Ready for a word adventure?', sortOrder: 10 },
  { id: 'lexi-greeting-02', type: 'greeting', gradeMin: 1, gradeMax: 3, text: 'Welcome back! Let us learn something new today.', sortOrder: 11 },
  { id: 'lexi-greeting-03', type: 'greeting', gradeMin: 1, gradeMax: 3, text: 'Hello! I saved a fun game for you.', sortOrder: 12 },
  { id: 'lexi-greeting-04', type: 'greeting', gradeMin: 1, gradeMax: 3, text: 'You are here! Let us play and learn together.', sortOrder: 13 },
  { id: 'lexi-greeting-05', type: 'greeting', gradeMin: 1, gradeMax: 3, text: 'Good to see you! What shall we practice?', sortOrder: 14 },

  { id: 'lexi-quote-01', type: 'quote', gradeMin: 1, gradeMax: 3, text: 'Every word you learn is a new key that opens a door.', sortOrder: 20 },
  { id: 'lexi-quote-02', type: 'quote', gradeMin: 1, gradeMax: 3, text: 'Reading takes you to places your feet cannot reach.', sortOrder: 21 },
  { id: 'lexi-quote-03', type: 'quote', gradeMin: 1, gradeMax: 3, text: 'A little practice each day grows into a big skill.', sortOrder: 22 },
  { id: 'lexi-quote-04', type: 'quote', gradeMin: 1, gradeMax: 3, text: 'Mistakes are clues that help your brain grow.', sortOrder: 23 },
  { id: 'lexi-quote-05', type: 'quote', gradeMin: 1, gradeMax: 3, text: 'Words help you share your ideas with the world.', sortOrder: 24 },
  { id: 'lexi-quote-06', type: 'quote', gradeMin: 1, gradeMax: 3, text: 'Learning is an adventure you can carry anywhere.', sortOrder: 25 },

  { id: 'lexi-tip-01', type: 'tip', gradeMin: 1, gradeMax: 3, text: 'Say the word out loud. Your ears can help your eyes.', sortOrder: 30 },
  { id: 'lexi-tip-02', type: 'tip', gradeMin: 1, gradeMax: 3, text: 'Take your time. Good readers look closely.', sortOrder: 31 },
  { id: 'lexi-tip-03', type: 'tip', gradeMin: 1, gradeMax: 3, text: 'Tap the sound button if you want to hear it again.', sortOrder: 32 },
  { id: 'lexi-tip-04', type: 'tip', gradeMin: 1, gradeMax: 3, text: 'If a question feels hard, try the easy part first.', sortOrder: 33 },

  { id: 'lexi-praise-01', type: 'praise', gradeMin: 1, gradeMax: 3, text: 'Great job! You worked that out yourself.', sortOrder: 40 },
  { id: 'lexi-praise-02', type: 'praise', gradeMin: 1, gradeMax: 3, text: 'Nice thinking! Keep going.', sortOrder: 41 },
  { id: 'lexi-praise-03', type: 'praise', gradeMin: 1, gradeMax: 3, text: 'You are getting stronger with every answer.', sortOrder: 42 },
  { id: 'lexi-praise-04', type: 'praise', gradeMin: 1, gradeMax: 3, text: 'That was a clever try!', sortOrder: 43 },
  { id: 'lexi-praise-05', type: 'praise', gradeMin: 1, gradeMax: 3, text: 'Wonderful! Your practice is paying off.', sortOrder: 44 },
];
