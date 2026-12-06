import { getDatabase } from '../sqlite';

export interface PlayerProfile {
  id: number;
  nickname: string;
  grade_level: number;
  avatar: string;
  created_at: number;
}

/** Reads the single local learner profile. */
export async function getPlayer(): Promise<PlayerProfile | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<PlayerProfile>(
    `SELECT id, nickname, grade AS grade_level, avatar, created_at FROM learners WHERE id = 1;`
  );
  return row ?? null;
}

/** Grade always comes from the saved learner, never from UI state. */
export async function getPlayerGrade(): Promise<number> {
  const player = await getPlayer();
  return player?.grade_level ?? 3;
}

export async function savePlayer(nickname: string, gradeLevel: number, avatar?: string): Promise<PlayerProfile> {
  const trimmed = nickname.trim().slice(0, 12);
  if (!trimmed) throw new Error('A nickname is required.');
  if (gradeLevel !== 2 && gradeLevel !== 3) throw new Error('LearnVerse supports Grade 2 and Grade 3 only.');

  const db = await getDatabase();
  const createdAt = Date.now();
  await db.runAsync(
    `INSERT INTO learners (id, nickname, grade, avatar, created_at)
     VALUES (1, ?, ?, COALESCE(?, '🦊'), ?)
     ON CONFLICT(id) DO UPDATE SET nickname = excluded.nickname, grade = excluded.grade,
       avatar = COALESCE(?, learners.avatar);`,
    [trimmed, gradeLevel, avatar ?? null, createdAt, avatar ?? null]
  );
  const player = await getPlayer();
  if (!player) throw new Error('Learner profile could not be saved.');
  return player;
}

export async function updateNickname(nickname: string): Promise<void> {
  // UPDATE learners SET nickname = ? WHERE id = 1
  const trimmed = nickname.trim().slice(0, 12);
  if (!trimmed) throw new Error('A nickname is required.');
  const db = await getDatabase();
  await db.runAsync(`UPDATE learners SET nickname = ? WHERE id = 1;`, [trimmed]);
}
