import type {
  AppSettings,
  Budget,
  DateFormatOption,
  Expense,
  JournalEntry,
  Meal,
  MealCategory,
  MealStatus,
  ThemePreference,
  UserProfile,
  WeekStartDay,
} from '../types/models';

export interface DbProfileRow {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbMealRow {
  id: string;
  user_id: string;
  date: string;
  category: MealCategory;
  name: string;
  estimated_min: number | string;
  estimated_max: number | string;
  status: MealStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbExpenseRow {
  id: string;
  user_id: string;
  meal_id: string | null;
  date: string;
  category: MealCategory;
  meal_name: string;
  amount: number | string;
  payment_method: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbBudgetRow {
  id: string;
  user_id: string;
  daily_limit: number | string | null;
  weekly_limit: number | string;
  monthly_limit: number | string | null;
  warning_threshold: number;
  currency: 'INR';
  created_at: string;
  updated_at: string;
}

export interface DbJournalRow {
  id: string;
  user_id: string;
  meal_id: string | null;
  expense_id: string | null;
  date: string;
  category: MealCategory;
  food_name: string;
  actual_cost: number | string | null;
  description: string | null;
  rating: number | null;
  photo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbSettingsRow {
  id: string;
  user_id: string;
  app_name: string;
  profile_label: string;
  theme: ThemePreference;
  currency: 'INR';
  week_start_day: WeekStartDay;
  date_format: DateFormatOption;
  browser_notifications: boolean;
  seeded_initial_plan: boolean;
  created_at: string;
  updated_at: string;
}

export function mapProfileFromDb(row: DbProfileRow): UserProfile {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    avatarUrl: row.avatar_url ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapMealFromDb(row: DbMealRow): Meal {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.date,
    category: row.category,
    name: row.name,
    estimatedMin: Number(row.estimated_min),
    estimatedMax: Number(row.estimated_max),
    status: row.status,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapMealToDb(meal: Meal, userId: string): DbMealRow {
  return {
    id: meal.id,
    user_id: userId,
    date: meal.date,
    category: meal.category,
    name: meal.name,
    estimated_min: meal.estimatedMin,
    estimated_max: meal.estimatedMax,
    status: meal.status,
    notes: meal.notes ?? null,
    created_at: meal.createdAt,
    updated_at: meal.updatedAt,
  };
}

export function mapExpenseFromDb(row: DbExpenseRow): Expense {
  return {
    id: row.id,
    userId: row.user_id,
    mealId: row.meal_id ?? undefined,
    date: row.date,
    category: row.category,
    mealName: row.meal_name,
    amount: Number(row.amount),
    paymentMethod: row.payment_method ?? undefined,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapExpenseToDb(expense: Expense, userId: string): DbExpenseRow {
  return {
    id: expense.id,
    user_id: userId,
    meal_id: expense.mealId ?? null,
    date: expense.date,
    category: expense.category,
    meal_name: expense.mealName,
    amount: expense.amount,
    payment_method: expense.paymentMethod ?? null,
    notes: expense.notes ?? null,
    created_at: expense.createdAt,
    updated_at: expense.updatedAt,
  };
}

export function mapBudgetFromDb(row: DbBudgetRow): Budget {
  return {
    id: row.id,
    userId: row.user_id,
    dailyLimit: row.daily_limit !== null ? Number(row.daily_limit) : undefined,
    weeklyLimit: Number(row.weekly_limit),
    monthlyLimit: row.monthly_limit !== null ? Number(row.monthly_limit) : undefined,
    warningThreshold: row.warning_threshold,
    currency: row.currency,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapBudgetToDb(budget: Budget, userId: string): DbBudgetRow {
  return {
    id: budget.id,
    user_id: userId,
    daily_limit: budget.dailyLimit ?? null,
    weekly_limit: budget.weeklyLimit,
    monthly_limit: budget.monthlyLimit ?? null,
    warning_threshold: budget.warningThreshold,
    currency: budget.currency,
    created_at: budget.createdAt ?? new Date().toISOString(),
    updated_at: budget.updatedAt ?? new Date().toISOString(),
  };
}

export function mapJournalFromDb(row: DbJournalRow): JournalEntry {
  return {
    id: row.id,
    userId: row.user_id,
    mealId: row.meal_id ?? undefined,
    expenseId: row.expense_id ?? undefined,
    date: row.date,
    category: row.category,
    foodName: row.food_name,
    actualCost: row.actual_cost !== null ? Number(row.actual_cost) : undefined,
    description: row.description ?? undefined,
    rating: row.rating ?? undefined,
    photoDataUrl: row.photo_url ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapJournalToDb(entry: JournalEntry, userId: string): DbJournalRow {
  return {
    id: entry.id,
    user_id: userId,
    meal_id: entry.mealId ?? null,
    expense_id: entry.expenseId ?? null,
    date: entry.date,
    category: entry.category,
    food_name: entry.foodName,
    actual_cost: entry.actualCost ?? null,
    description: entry.description ?? null,
    rating: entry.rating ?? null,
    photo_url: entry.photoDataUrl ?? null,
    created_at: entry.createdAt,
    updated_at: entry.updatedAt,
  };
}

export function mapSettingsFromDb(row: DbSettingsRow): AppSettings {
  return {
    id: row.id,
    userId: row.user_id,
    appName: row.app_name,
    profileLabel: row.profile_label,
    theme: row.theme,
    currency: row.currency,
    weekStartDay: row.week_start_day,
    dateFormat: row.date_format,
    browserNotifications: row.browser_notifications,
    seededInitialPlan: row.seeded_initial_plan,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapSettingsToDb(settings: AppSettings, userId: string): DbSettingsRow {
  return {
    id: settings.id,
    user_id: userId,
    app_name: settings.appName,
    profile_label: settings.profileLabel,
    theme: settings.theme,
    currency: settings.currency,
    week_start_day: settings.weekStartDay,
    date_format: settings.dateFormat,
    browser_notifications: settings.browserNotifications,
    seeded_initial_plan: settings.seededInitialPlan,
    created_at: settings.createdAt ?? new Date().toISOString(),
    updated_at: settings.updatedAt,
  };
}
