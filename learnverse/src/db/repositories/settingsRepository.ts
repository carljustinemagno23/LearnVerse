import { getDatabase } from '../sqlite';
import { setSettingsReduceMotion } from '../../services/reduceMotionPreference';
import { setSettingsShowGlove } from '../../services/glovePreference';

export interface AppSettings {
  music_volume: number;
  sfx_volume: number;
  voice_enabled: number; // 0 or 1
  voice_volume: number;
  lexi_voice_enabled: number; // 0 or 1
  reduce_motion: number; // 0 or 1
  show_glove: number; // 0 or 1
}

export const DEFAULT_SETTINGS: AppSettings = {
  music_volume: 0.5,
  sfx_volume: 0.8,
  voice_enabled: 1,
  voice_volume: 1.0,
  lexi_voice_enabled: 1,
  reduce_motion: 0,
  show_glove: 1,
};

export interface ContentMeta {
  grade: number | null;
  content_version: string | null;
  seeded_at: number | null;
}

export async function getSettings(): Promise<AppSettings> {
  // SELECT music_volume, sfx_volume, voice_enabled, voice_volume, lexi_voice_enabled, reduce_motion, show_glove FROM settings WHERE id = 1
  const db = await getDatabase();
  const row = await db.getFirstAsync<AppSettings>(
    `SELECT music_volume, sfx_volume, voice_enabled, voice_volume, lexi_voice_enabled, reduce_motion, show_glove
     FROM settings WHERE id = 1;`
  );
  return {
    music_volume: row?.music_volume ?? DEFAULT_SETTINGS.music_volume,
    sfx_volume: row?.sfx_volume ?? DEFAULT_SETTINGS.sfx_volume,
    voice_enabled: row?.voice_enabled ?? DEFAULT_SETTINGS.voice_enabled,
    voice_volume: row?.voice_volume ?? DEFAULT_SETTINGS.voice_volume,
    lexi_voice_enabled: row?.lexi_voice_enabled ?? DEFAULT_SETTINGS.lexi_voice_enabled,
    reduce_motion: row?.reduce_motion ?? DEFAULT_SETTINGS.reduce_motion,
    show_glove: row?.show_glove ?? DEFAULT_SETTINGS.show_glove,
  };
}

export async function saveSettings(settings: Partial<AppSettings>): Promise<void> {
  // UPDATE settings SET music_volume=?, sfx_volume=?, voice_enabled=?, voice_volume=?, lexi_voice_enabled=?, reduce_motion=?, show_glove=? WHERE id = 1
  const db = await getDatabase();
  const current = await getSettings();
  const updated = { ...current, ...settings };
  await db.runAsync(
    `UPDATE settings
     SET music_volume = ?, sfx_volume = ?, voice_enabled = ?, voice_volume = ?,
         lexi_voice_enabled = ?, reduce_motion = ?, show_glove = ?
     WHERE id = 1;`,
    [
      updated.music_volume,
      updated.sfx_volume,
      updated.voice_enabled,
      updated.voice_volume,
      updated.lexi_voice_enabled,
      updated.reduce_motion,
      updated.show_glove,
    ]
  );
  if (settings.reduce_motion !== undefined) {
    setSettingsReduceMotion(updated.reduce_motion === 1);
  }
  if (settings.show_glove !== undefined) {
    setSettingsShowGlove(updated.show_glove === 1);
  }
}

export async function getContentMeta(): Promise<ContentMeta> {
  // SELECT content_grade, content_version, content_seeded_at FROM settings WHERE id = 1
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    content_grade: number | null;
    content_version: string | null;
    content_seeded_at: number | null;
  }>(
    `SELECT content_grade, content_version, content_seeded_at FROM settings WHERE id = 1;`
  );
  return {
    grade: row?.content_grade ?? null,
    content_version: row?.content_version ?? null,
    seeded_at: row?.content_seeded_at ?? null,
  };
}

export async function setContentMeta(
  grade: number,
  contentVersion: string,
  seededAt = Date.now()
): Promise<void> {
  // UPDATE settings SET content_grade=?, content_version=?, content_seeded_at=? WHERE id = 1
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE settings
     SET content_grade = ?, content_version = ?, content_seeded_at = ?
     WHERE id = 1;`,
    [grade, contentVersion, seededAt]
  );
}

/**
 * Removes all learner data but keeps reference content (games, levels, shop
 * items, Lexi lines) and the current settings. Child tables are deleted first
 * so the foreign keys stay satisfied.
 */
export async function resetAllData(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync(`DELETE FROM active_game_session;`);
    await db.runAsync(`DELETE FROM attempts;`);
    await db.runAsync(`DELETE FROM progress;`);
    await db.runAsync(`DELETE FROM dda_state;`);
    await db.runAsync(`DELETE FROM points_ledger;`);
    await db.runAsync(`DELETE FROM purchases;`);
    await db.runAsync(`DELETE FROM hint_inventory;`);
    await db.runAsync(`DELETE FROM daily_activity;`);
    await db.runAsync(`DELETE FROM questions;`);
    await db.runAsync(`DELETE FROM learners;`);
    await db.runAsync(
      `UPDATE settings
       SET content_grade = NULL, content_version = NULL, content_seeded_at = NULL
       WHERE id = 1;`
    );
  });
}
