import { db, type FoodLedgerDatabase } from '../database';
import { createDefaultBudget, createDefaultSettings } from '../seed';
import type { FoodLedgerExportData } from '../../types/models';
import { buildExportPayload, parseAndValidateImportPayload } from '../../utils/export';

const MANUAL_BACKUP_STORAGE_KEY = 'foodledger:manual-backup:v1';

export interface ManualBackupMeta {
  savedAt: string;
  mealCount: number;
  expenseCount: number;
  journalCount: number;
}

export function createDataManagementRepository(database: FoodLedgerDatabase = db) {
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

          if (payload.meals.length > 0) await database.meals.bulkPut(payload.meals);
          if (payload.expenses.length > 0) await database.expenses.bulkPut(payload.expenses);
          if (payload.journalEntries.length > 0) {
            await database.journalEntries.bulkPut(payload.journalEntries);
          }

          if (payload.budgets.length > 0) {
            await database.budgets.bulkPut(payload.budgets);
          } else {
            await database.budgets.put(createDefaultBudget());
          }

          if (payload.settings.length > 0) {
            await database.settings.bulkPut(
              payload.settings.map((s) => ({ ...s, seededInitialPlan: true }))
            );
          } else {
            await database.settings.put({ ...createDefaultSettings(), seededInitialPlan: true });
          }
        }
      );
    },

    async importFromJsonString(rawJson: string): Promise<FoodLedgerExportData> {
      const validated = parseAndValidateImportPayload(rawJson);
      await this.importPayload(validated);
      return validated;
    },

    async createManualBackup(): Promise<ManualBackupMeta> {
      const payload = await this.exportAll();
      localStorage.setItem(MANUAL_BACKUP_STORAGE_KEY, JSON.stringify(payload));
      return {
        savedAt: payload.exportedAt,
        mealCount: payload.meals.length,
        expenseCount: payload.expenses.length,
        journalCount: payload.journalEntries.length,
      };
    },

    getManualBackupMeta(): ManualBackupMeta | null {
      try {
        const raw = localStorage.getItem(MANUAL_BACKUP_STORAGE_KEY);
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
      const raw = localStorage.getItem(MANUAL_BACKUP_STORAGE_KEY);
      if (!raw) {
        throw new Error('No manual backup found in local storage.');
      }
      return this.importFromJsonString(raw);
    },

    async clearAllData(reseedDefaults = false): Promise<void> {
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

          await database.budgets.put(createDefaultBudget());
          await database.settings.put({
            ...createDefaultSettings(),
            seededInitialPlan: !reseedDefaults,
          });
        }
      );
    },
  };
}

export const dataManagementRepository = createDataManagementRepository();
