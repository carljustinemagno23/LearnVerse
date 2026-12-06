import grade2Data from './generated/grade2.json';
import grade3Data from './generated/grade3.json';

export type QuestionRow = [
  string,
  string,
  number,
  'Beginner' | 'Intermediate' | 'Advanced',
  number,
  'Easy' | 'Normal' | 'Hard',
  string | null,
  string,
  string | null,
  string | null,
  number,
];

interface GeneratedQuestion {
  id: string;
  grade: number;
  gameId: string;
  competencyId: string | null;
  tier: 'Beginner' | 'Intermediate' | 'Advanced';
  level: number;
  difficulty: 'Easy' | 'Normal' | 'Hard';
  lesson: string | null;
  payload: Record<string, unknown>;
  source: string | null;
  teacherReviewed: boolean;
}

const GENERATED_DATA: Readonly<Record<2 | 3, readonly GeneratedQuestion[]>> = {
  2: grade2Data as unknown as readonly GeneratedQuestion[],
  3: grade3Data as unknown as readonly GeneratedQuestion[],
};

export function buildQuestionRows(grade: 2 | 3): QuestionRow[] {
  return GENERATED_DATA[grade].map((question) => [
    question.id,
    question.gameId,
    question.grade,
    question.tier,
    question.level,
    question.difficulty,
    question.lesson,
    JSON.stringify(question.payload),
    question.competencyId,
    question.source,
    question.teacherReviewed ? 1 : 0,
  ]);
}
