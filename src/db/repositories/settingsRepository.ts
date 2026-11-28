import { db, type FoodLedgerDatabase } from '../database';
import { createDefaultSettings, DEFAULT_SETTINGS_ID } from '../seed';
import { syncService } from '../../services/syncService';
import type { AppSettings } from '../../types/models';

export function createSettingsRepository(database: FoodLedgerDatabase = db) {
  const shouldSync = () => database === db && Boolean(syncService.getActiveUserId());
  const activeUserId = () => (database === db ? syncService.getActiveUserId() ?? undefined : undefined);

  return {
    async getDefault(): Promise<AppSettings> {
      const existingList = await database.settings.toArray();
      if (existingList.length > 0) return existingList[0];
      const userId = activeUserId();
      const fallback = createDefaultSettings(
        userId,
        userId ? crypto.randomUUID() : DEFAULT_SETTINGS_ID
      );
      await database.settings.put(fallback);
      return fallback;
    },

    async update(patch: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings> {
      const current = await this.getDefault();
      const userId = current.userId ?? activeUserId();
      const next: AppSettings = {
        ...current,
        ...patch,
        id: current.id,
        userId,
        updatedAt: new Date().toISOString(),
      };
      await database.settings.put(next);
      if (shouldSync()) {
        await syncService.enqueueOrPushMutation({
          entity: 'user_settings',
          recordId: next.id,
          action: 'upsert',
          payload: next as unknown as Record<string, unknown>,
          baseUpdatedAt: current.updatedAt,
        });
      }
      return next;
    },
  };
}

export const settingsRepository = createSettingsRepository();
