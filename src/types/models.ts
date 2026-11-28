export type MealCategory = 'breakfast' | 'lunch' | 'dinner';

export type MealStatus = 'planned' | 'completed' | 'skipped';

export type ThemePreference = 'dark' | 'light';

export type WeekStartDay = 'monday' | 'sunday';

export type DateFormatOption = 'DD MMM YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';

export type PaymentMethod = 'UPI' | 'Cash' | 'Card' | 'NetBanking' | 'Other';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Meal {
  id: string;
  userId?: string;
  date: string; // Local YYYY-MM-DD
  category: MealCategory;
  name: string;
  estimatedMin: number; // INR
  estimatedMax: number; // INR
  status: MealStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  userId?: string;
  mealId?: string;
  date: string; // Local YYYY-MM-DD
  category: MealCategory;
  mealName: string;
  amount: number; // INR, strictly > 0
  paymentMethod?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  userId?: string;
  dailyLimit?: number;
  weeklyLimit: number;
  monthlyLimit?: number;
  warningThreshold: number; // Percentage 1..100, default 80
  currency: 'INR';
  createdAt?: string;
  updatedAt?: string;
}

export interface JournalEntry {
  id: string;
  userId?: string;
  mealId?: string;
  expenseId?: string;
  date: string; // Local YYYY-MM-DD
  category: MealCategory;
  foodName: string;
  actualCost?: number;
  description?: string;
  rating?: number; // 1..5
  photoDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  id: string;
  userId?: string;
  appName: string;
  profileLabel: string;
  currency: 'INR';
  weekStartDay: WeekStartDay;
  theme: ThemePreference;
  dateFormat: DateFormatOption;
  browserNotifications: boolean;
  seededInitialPlan: boolean;
  createdAt?: string;
  updatedAt: string;
}

export type SyncEntityType = 'meals' | 'expenses' | 'budgets' | 'journal_entries' | 'user_settings';
export type SyncActionType = 'upsert' | 'delete';

export interface SyncQueueItem {
  id: string; // `${entity}:${recordId}` for automatic mutation coalescing
  userId: string;
  entity: SyncEntityType;
  recordId: string;
  action: SyncActionType;
  payload?: Record<string, unknown>;
  baseUpdatedAt?: string;
  createdAt: string;
}

export interface SyncConflict {
  id: string;
  userId: string;
  entity: SyncEntityType;
  recordId: string;
  label: string;
  localUpdatedAt: string;
  cloudUpdatedAt: string;
  localPayload: Record<string, unknown>;
  cloudPayload: Record<string, unknown>;
}

export interface SyncStatusState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  conflicts: SyncConflict[];
}

export interface FoodLedgerExportData {
  version: number;
  exportedAt: string;
  appName: string;
  meals: Meal[];
  expenses: Expense[];
  budgets: Budget[];
  journalEntries: JournalEntry[];
  settings: AppSettings[];
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}
