import { db, type FoodLedgerDatabase } from '../database';
import type { Expense, MealCategory } from '../../types/models';

export interface CreateExpenseInput {
  mealId?: string;
  date: string;
  category: MealCategory;
  mealName: string;
  amount: number;
  paymentMethod?: string;
  notes?: string;
}

export interface UpdateExpenseInput {
  mealId?: string;
  date?: string;
  category?: MealCategory;
  mealName?: string;
  amount?: number;
  paymentMethod?: string;
  notes?: string;
}

export function createExpenseRepository(database: FoodLedgerDatabase = db) {
  return {
    async getAll(): Promise<Expense[]> {
      return database.expenses.toArray();
    },

    async getByDateRange(startDate: string, endDate: string): Promise<Expense[]> {
      return database.expenses.where('date').between(startDate, endDate, true, true).toArray();
    },

    async getByMealId(mealId: string): Promise<Expense[]> {
      return database.expenses.where('mealId').equals(mealId).toArray();
    },

    async create(input: CreateExpenseInput): Promise<Expense> {
      const now = new Date().toISOString();
      const expense: Expense = {
        id: crypto.randomUUID(),
        mealId: input.mealId || undefined,
        date: input.date,
        category: input.category,
        mealName: input.mealName.trim(),
        amount: Math.round(input.amount * 100) / 100,
        paymentMethod: input.paymentMethod?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      await database.expenses.add(expense);
      return expense;
    },

    async update(id: string, input: UpdateExpenseInput): Promise<Expense> {
      const existing = await database.expenses.get(id);
      if (!existing) {
        throw new Error('Expense not found.');
      }
      const updated: Expense = {
        ...existing,
        ...input,
        mealName: input.mealName !== undefined ? input.mealName.trim() : existing.mealName,
        amount:
          input.amount !== undefined ? Math.round(input.amount * 100) / 100 : existing.amount,
        paymentMethod:
          input.paymentMethod !== undefined
            ? input.paymentMethod.trim() || undefined
            : existing.paymentMethod,
        notes: input.notes !== undefined ? input.notes.trim() || undefined : existing.notes,
        updatedAt: new Date().toISOString(),
      };
      await database.expenses.put(updated);
      return updated;
    },

    async remove(id: string): Promise<void> {
      await database.expenses.delete(id);
    },
  };
}

export const expenseRepository = createExpenseRepository();
