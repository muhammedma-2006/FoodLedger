export type MealCategory = 'breakfast' | 'lunch' | 'dinner';

export type MealStatus = 'planned' | 'completed' | 'skipped';

export type ThemePreference = 'dark' | 'light';

export type WeekStartDay = 'monday' | 'sunday';

export type DateFormatOption = 'DD MMM YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';

export type PaymentMethod = 'UPI' | 'Cash' | 'Card' | 'NetBanking' | 'Other';

export interface Meal {
  id: string;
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
  dailyLimit?: number;
  weeklyLimit: number;
  monthlyLimit?: number;
  warningThreshold: number; // Percentage 1..100, default 80
  currency: 'INR';
  updatedAt?: string;
}

export interface JournalEntry {
  id: string;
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
  appName: string;
  profileLabel: string;
  currency: 'INR';
  weekStartDay: WeekStartDay;
  theme: ThemePreference;
  dateFormat: DateFormatOption;
  browserNotifications: boolean;
  seededInitialPlan: boolean;
  updatedAt: string;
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
