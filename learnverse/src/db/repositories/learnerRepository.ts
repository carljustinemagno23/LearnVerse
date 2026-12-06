import { getDatabase } from '../sqlite';

export interface PlayerProfile {
  id: number;
  nickname: string;
  grade_level: number;
  created_at: number;
}

/** Reads the single local learner profile. */
export async function getPlayer(): Promise<PlayerProfile | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<PlayerProfile>(
    `SELECT id, nickname, grade AS grade_level, created_at FROM learners WHERE id = 1;`
  );
  return row ?? null;
}

/** Grade always comes from the saved learner, never from UI state. */
export async function getPlayerGrade(): Promise<number> {
  const player = await getPlayer();
  return player?.grade_level ?? 3;
}

export async function savePlayer(nickname: string, gradeLevel: number): Promise<PlayerProfile> {
  const trimmed = nickname.trim().slice(0, 12);
  if (!trimmed) throw new Error('A nickname is required.');
  if (gradeLevel !== 2 && gradeLevel !== 3) throw new Error('LearnVerse supports Grade 2 and Grade 3 only.');

  const db = await getDatabase();
  const createdAt = Date.now();
  await db.runAsync(
    `INSERT INTO learners (id, nickname, grade, created_at)
     VALUES (1, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET nickname = excluded.nickname, grade = excluded.grade;`,
    [trimmed, gradeLevel, createdAt]
  );
  return { id: 1, nickname: trimmed, grade_level: gradeLevel, created_at: createdAt };
}

export async function updateNickname(nickname: string): Promise<void> {
  // UPDATE learners SET nickname = ? WHERE id = 1
  const trimmed = nickname.trim().slice(0, 12);
  if (!trimmed) throw new Error('A nickname is required.');
  const db = await getDatabase();
  await db.runAsync(`UPDATE learners SET nickname = ? WHERE id = 1;`, [trimmed]);
}
