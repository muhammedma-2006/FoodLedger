import { db, type FoodLedgerDatabase } from '../database';
import { createDefaultBudget, DEFAULT_BUDGET_ID } from '../seed';
import type { Budget } from '../../types/models';

export interface UpdateBudgetInput {
  dailyLimit?: number;
  weeklyLimit: number;
  monthlyLimit?: number;
  warningThreshold: number;
  currency?: 'INR';
}

export function createBudgetRepository(database: FoodLedgerDatabase = db) {
  return {
    async getDefault(): Promise<Budget> {
      const existing = await database.budgets.get(DEFAULT_BUDGET_ID);
      if (existing) return existing;
      const fallback = createDefaultBudget();
      await database.budgets.put(fallback);
      return fallback;
    },

    async save(input: UpdateBudgetInput): Promise<Budget> {
      const current = await database.budgets.get(DEFAULT_BUDGET_ID);
      const next: Budget = {
        id: DEFAULT_BUDGET_ID,
        dailyLimit: input.dailyLimit,
        weeklyLimit: input.weeklyLimit,
        monthlyLimit: input.monthlyLimit,
        warningThreshold: input.warningThreshold,
        currency: input.currency ?? current?.currency ?? 'INR',
        updatedAt: new Date().toISOString(),
      };
      await database.budgets.put(next);
      return next;
    },
  };
}

export const budgetRepository = createBudgetRepository();
