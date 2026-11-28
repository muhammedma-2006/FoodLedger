import { db, type FoodLedgerDatabase } from '../database';
import { syncService } from '../../services/syncService';
import type { JournalEntry, MealCategory } from '../../types/models';

export interface CreateJournalEntryInput {
  mealId?: string;
  expenseId?: string;
  date: string;
  category: MealCategory;
  foodName: string;
  actualCost?: number;
  description?: string;
  rating?: number;
  photoDataUrl?: string;
}

export interface UpdateJournalEntryInput {
  date?: string;
  category?: MealCategory;
  foodName?: string;
  actualCost?: number;
  description?: string;
  rating?: number;
  photoDataUrl?: string;
}

export function createJournalRepository(database: FoodLedgerDatabase = db) {
  const shouldSync = () => database === db && Boolean(syncService.getActiveUserId());
  const activeUserId = () => (database === db ? syncService.getActiveUserId() ?? undefined : undefined);

  return {
    async getAll(): Promise<JournalEntry[]> {
      return database.journalEntries.toArray();
    },

    async create(input: CreateJournalEntryInput): Promise<JournalEntry> {
      const now = new Date().toISOString();
      const entry: JournalEntry = {
        id: crypto.randomUUID(),
        userId: activeUserId(),
        mealId: input.mealId,
        expenseId: input.expenseId,
        date: input.date,
        category: input.category,
        foodName: input.foodName.trim(),
        actualCost: input.actualCost,
        description: input.description?.trim() || undefined,
        rating: input.rating,
        photoDataUrl: input.photoDataUrl || undefined,
        createdAt: now,
        updatedAt: now,
      };
      await database.journalEntries.add(entry);
      if (shouldSync()) {
        await syncService.enqueueOrPushMutation({
          entity: 'journal_entries',
          recordId: entry.id,
          action: 'upsert',
          payload: entry as unknown as Record<string, unknown>,
          baseUpdatedAt: entry.updatedAt,
        });
      }
      return entry;
    },

    async update(id: string, input: UpdateJournalEntryInput): Promise<JournalEntry> {
      const existing = await database.journalEntries.get(id);
      if (!existing) throw new Error('Journal entry not found.');
      const updated: JournalEntry = {
        ...existing,
        ...input,
        userId: existing.userId ?? activeUserId(),
        foodName: input.foodName !== undefined ? input.foodName.trim() : existing.foodName,
        description:
          input.description !== undefined
            ? input.description.trim() || undefined
            : existing.description,
        updatedAt: new Date().toISOString(),
      };
      await database.journalEntries.put(updated);
      if (shouldSync()) {
        await syncService.enqueueOrPushMutation({
          entity: 'journal_entries',
          recordId: updated.id,
          action: 'upsert',
          payload: updated as unknown as Record<string, unknown>,
          baseUpdatedAt: existing.updatedAt,
        });
      }
      return updated;
    },

    async remove(id: string): Promise<void> {
      const existing = await database.journalEntries.get(id);
      await database.journalEntries.delete(id);
      if (shouldSync()) {
        await syncService.enqueueOrPushMutation({
          entity: 'journal_entries',
          recordId: id,
          action: 'delete',
          baseUpdatedAt: existing?.updatedAt,
        });
      }
    },
  };
}

export const journalRepository = createJournalRepository();
