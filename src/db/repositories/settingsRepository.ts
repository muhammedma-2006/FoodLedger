import { db, type FoodLedgerDatabase } from '../database';
import { createDefaultSettings, DEFAULT_SETTINGS_ID } from '../seed';
import type { AppSettings } from '../../types/models';

export function createSettingsRepository(database: FoodLedgerDatabase = db) {
  return {
    async getDefault(): Promise<AppSettings> {
      const existing = await database.settings.get(DEFAULT_SETTINGS_ID);
      if (existing) return existing;
      const fallback = createDefaultSettings();
      await database.settings.put(fallback);
      return fallback;
    },

    async update(patch: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings> {
      const current = await this.getDefault();
      const next: AppSettings = {
        ...current,
        ...patch,
        id: DEFAULT_SETTINGS_ID,
        updatedAt: new Date().toISOString(),
      };
      await database.settings.put(next);
      return next;
    },
  };
}

export const settingsRepository = createSettingsRepository();
