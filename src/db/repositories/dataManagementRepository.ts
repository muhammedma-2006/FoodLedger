import { db, type FoodLedgerDatabase } from '../database';
import { createDefaultBudget, createDefaultSettings } from '../seed';
import { syncService } from '../../services/syncService';
import type { FoodLedgerExportData } from '../../types/models';
import { buildExportPayload, parseAndValidateImportPayload } from '../../utils/export';

const MANUAL_BACKUP_PREFIX = 'foodledger:manual-backup:v2';

export interface ManualBackupMeta {
  savedAt: string;
  mealCount: number;
  expenseCount: number;
  journalCount: number;
}

function getBackupStorageKey(userId?: string): string {
  return userId ? `${MANUAL_BACKUP_PREFIX}:${userId}` : `${MANUAL_BACKUP_PREFIX}:local`;
}

export function createDataManagementRepository(database: FoodLedgerDatabase = db) {
  const activeUserId = () => (database === db ? syncService.getActiveUserId() ?? undefined : undefined);

  return {
    async exportAll(): Promise<FoodLedgerExportData> {
      const [meals, expenses, budgets, journalEntries, settings] = await Promise.all([
        database.meals.toArray(),
        database.expenses.toArray(),
        database.budgets.toArray(),
        database.journalEntries.toArray(),
        database.settings.toArray(),
      ]);
      return buildExportPayload({ meals, expenses, budgets, journalEntries, settings });
    },

    async importPayload(payload: FoodLedgerExportData): Promise<void> {
      const userId = activeUserId();
      const [oldMeals, oldExpenses, oldJournal] = await Promise.all([
        database.meals.toArray(),
        database.expenses.toArray(),
        database.journalEntries.toArray(),
      ]);

      const scopedMeals = payload.meals.map((m) => ({ ...m, userId }));
      const scopedExpenses = payload.expenses.map((e) => ({ ...e, userId }));
      const scopedJournal = payload.journalEntries.map((j) => ({ ...j, userId }));
      const scopedBudgets =
        payload.budgets.length > 0
          ? payload.budgets.map((b) => ({ ...b, userId }))
          : [createDefaultBudget(userId, userId ? crypto.randomUUID() : undefined)];
      const scopedSettings =
        payload.settings.length > 0
          ? payload.settings.map((s) => ({ ...s, userId, seededInitialPlan: true }))
          : [{ ...createDefaultSettings(userId, userId ? crypto.randomUUID() : undefined), seededInitialPlan: true }];

      await database.transaction(
        'rw',
        [
          database.meals,
          database.expenses,
          database.budgets,
          database.journalEntries,
          database.settings,
        ],
        async () => {
          await database.meals.clear();
          await database.expenses.clear();
          await database.budgets.clear();
          await database.journalEntries.clear();
          await database.settings.clear();

          if (scopedMeals.length > 0) await database.meals.bulkPut(scopedMeals);
          if (scopedExpenses.length > 0) await database.expenses.bulkPut(scopedExpenses);
          if (scopedJournal.length > 0) await database.journalEntries.bulkPut(scopedJournal);
          await database.budgets.bulkPut(scopedBudgets);
          await database.settings.bulkPut(scopedSettings);
        }
      );

      if (database === db && userId) {
        const nextMealIds = new Set(scopedMeals.map((m) => m.id));
        const nextExpIds = new Set(scopedExpenses.map((e) => e.id));
        const nextJournalIds = new Set(scopedJournal.map((j) => j.id));

        for (const old of oldMeals) {
          if (!nextMealIds.has(old.id)) {
            await syncService.enqueueOrPushMutation({ entity: 'meals', recordId: old.id, action: 'delete', baseUpdatedAt: old.updatedAt });
          }
        }
        for (const old of oldExpenses) {
          if (!nextExpIds.has(old.id)) {
            await syncService.enqueueOrPushMutation({ entity: 'expenses', recordId: old.id, action: 'delete', baseUpdatedAt: old.updatedAt });
          }
        }
        for (const old of oldJournal) {
          if (!nextJournalIds.has(old.id)) {
            await syncService.enqueueOrPushMutation({ entity: 'journal_entries', recordId: old.id, action: 'delete', baseUpdatedAt: old.updatedAt });
          }
        }
        for (const m of scopedMeals) {
          await syncService.enqueueOrPushMutation({ entity: 'meals', recordId: m.id, action: 'upsert', payload: m as unknown as Record<string, unknown>, baseUpdatedAt: m.updatedAt });
        }
        for (const e of scopedExpenses) {
          await syncService.enqueueOrPushMutation({ entity: 'expenses', recordId: e.id, action: 'upsert', payload: e as unknown as Record<string, unknown>, baseUpdatedAt: e.updatedAt });
        }
        for (const j of scopedJournal) {
          await syncService.enqueueOrPushMutation({ entity: 'journal_entries', recordId: j.id, action: 'upsert', payload: j as unknown as Record<string, unknown>, baseUpdatedAt: j.updatedAt });
        }
        await syncService.enqueueOrPushMutation({ entity: 'budgets', recordId: scopedBudgets[0].id, action: 'upsert', payload: scopedBudgets[0] as unknown as Record<string, unknown>, baseUpdatedAt: scopedBudgets[0].updatedAt });
        await syncService.enqueueOrPushMutation({ entity: 'user_settings', recordId: scopedSettings[0].id, action: 'upsert', payload: scopedSettings[0] as unknown as Record<string, unknown>, baseUpdatedAt: scopedSettings[0].updatedAt });
      }
    },

    async importFromJsonString(rawJson: string): Promise<FoodLedgerExportData> {
      const validated = parseAndValidateImportPayload(rawJson);
      await this.importPayload(validated);
      return validated;
    },

    async createManualBackup(): Promise<ManualBackupMeta> {
      const payload = await this.exportAll();
      localStorage.setItem(getBackupStorageKey(activeUserId()), JSON.stringify(payload));
      return {
        savedAt: payload.exportedAt,
        mealCount: payload.meals.length,
        expenseCount: payload.expenses.length,
        journalCount: payload.journalEntries.length,
      };
    },

    getManualBackupMeta(): ManualBackupMeta | null {
      try {
        const raw = localStorage.getItem(getBackupStorageKey(activeUserId()));
        if (!raw) return null;
        const parsed = parseAndValidateImportPayload(raw);
        return {
          savedAt: parsed.exportedAt,
          mealCount: parsed.meals.length,
          expenseCount: parsed.expenses.length,
          journalCount: parsed.journalEntries.length,
        };
      } catch {
        return null;
      }
    },

    async restoreManualBackup(): Promise<FoodLedgerExportData> {
      const raw = localStorage.getItem(getBackupStorageKey(activeUserId()));
      if (!raw) {
        throw new Error('No manual backup found for this account.');
      }
      return this.importFromJsonString(raw);
    },

    async clearAllData(reseedDefaults = false): Promise<void> {
      const userId = activeUserId();
      const [oldMeals, oldExpenses, oldJournal, existingBudget, existingSetting] = await Promise.all([
        database.meals.toArray(),
        database.expenses.toArray(),
        database.journalEntries.toArray(),
        database.budgets.toArray(),
        database.settings.toArray(),
      ]);

      const nextBudget = createDefaultBudget(userId, existingBudget[0]?.id ?? (userId ? crypto.randomUUID() : undefined));
      const nextSettings = {
        ...createDefaultSettings(userId, existingSetting[0]?.id ?? (userId ? crypto.randomUUID() : undefined)),
        seededInitialPlan: !reseedDefaults,
      };

      await database.transaction(
        'rw',
        [
          database.meals,
          database.expenses,
          database.budgets,
          database.journalEntries,
          database.settings,
        ],
        async () => {
          await database.meals.clear();
          await database.expenses.clear();
          await database.budgets.clear();
          await database.journalEntries.clear();
          await database.settings.clear();

          await database.budgets.put(nextBudget);
          await database.settings.put(nextSettings);
        }
      );

      if (database === db && userId) {
        for (const old of oldMeals) {
          await syncService.enqueueOrPushMutation({ entity: 'meals', recordId: old.id, action: 'delete', baseUpdatedAt: old.updatedAt });
        }
        for (const old of oldExpenses) {
          await syncService.enqueueOrPushMutation({ entity: 'expenses', recordId: old.id, action: 'delete', baseUpdatedAt: old.updatedAt });
        }
        for (const old of oldJournal) {
          await syncService.enqueueOrPushMutation({ entity: 'journal_entries', recordId: old.id, action: 'delete', baseUpdatedAt: old.updatedAt });
        }
        await syncService.enqueueOrPushMutation({ entity: 'budgets', recordId: nextBudget.id, action: 'upsert', payload: nextBudget as unknown as Record<string, unknown> });
        await syncService.enqueueOrPushMutation({ entity: 'user_settings', recordId: nextSettings.id, action: 'upsert', payload: nextSettings as unknown as Record<string, unknown> });
      }
    },
  };
}

export const dataManagementRepository = createDataManagementRepository();
