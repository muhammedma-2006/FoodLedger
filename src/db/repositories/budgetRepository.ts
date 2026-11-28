import { db, type FoodLedgerDatabase } from '../database';
import { createDefaultBudget, DEFAULT_BUDGET_ID } from '../seed';
import { syncService } from '../../services/syncService';
import type { Budget } from '../../types/models';

export interface UpdateBudgetInput {
  dailyLimit?: number;
  weeklyLimit: number;
  monthlyLimit?: number;
  warningThreshold: number;
  currency?: 'INR';
}

export function createBudgetRepository(database: FoodLedgerDatabase = db) {
  const shouldSync = () => database === db && Boolean(syncService.getActiveUserId());
  const activeUserId = () => (database === db ? syncService.getActiveUserId() ?? undefined : undefined);

  return {
    async getDefault(): Promise<Budget> {
      const existingList = await database.budgets.toArray();
      if (existingList.length > 0) return existingList[0];
      const userId = activeUserId();
      const fallback = createDefaultBudget(
        userId,
        userId ? crypto.randomUUID() : DEFAULT_BUDGET_ID
      );
      await database.budgets.put(fallback);
      return fallback;
    },

    async save(input: UpdateBudgetInput): Promise<Budget> {
      const existingList = await database.budgets.toArray();
      const current = existingList[0];
      const userId = current?.userId ?? activeUserId();
      const id = current?.id ?? (userId ? crypto.randomUUID() : DEFAULT_BUDGET_ID);

      const next: Budget = {
        id,
        userId,
        dailyLimit: input.dailyLimit,
        weeklyLimit: input.weeklyLimit,
        monthlyLimit: input.monthlyLimit,
        warningThreshold: input.warningThreshold,
        currency: input.currency ?? current?.currency ?? 'INR',
        createdAt: current?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await database.budgets.put(next);
      if (shouldSync()) {
        await syncService.enqueueOrPushMutation({
          entity: 'budgets',
          recordId: next.id,
          action: 'upsert',
          payload: next as unknown as Record<string, unknown>,
          baseUpdatedAt: current?.updatedAt,
        });
      }
      return next;
    },
  };
}

export const budgetRepository = createBudgetRepository();
