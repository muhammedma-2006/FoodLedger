import type { Expense, Meal, MealCategory } from '../types/models';
import { addInr, formatINR, fromPaise, subtractInr, toPaise } from './currency';
import { getWeekDays, getYearMonth, isDateInRange } from './dates';

export interface EstimateRange {
  min: number;
  max: number;
}

export interface WeeklyEstimateSummary extends EstimateRange {
  fourWeekMin: number;
  fourWeekMax: number;
}

export interface BudgetStatusSummary {
  limit: number;
  spent: number;
  remaining: number;
  overspent: number;
  utilizationPct: number;
  state: 'healthy' | 'warning' | 'at_limit' | 'exceeded';
}

export interface EstimateVsActualDiff {
  minDiff: number; // actual - estimatedMin
  maxDiff: number; // actual - estimatedMax
  status: 'under' | 'within' | 'over' | 'exact' | 'no_actual' | 'no_estimate';
  label: string;
}

export interface CategoryBreakdownItem {
  category: MealCategory;
  label: string;
  total: number;
  count: number;
  average: number;
  percentage: number;
}

export interface MealCompletionStats {
  completed: number;
  planned: number;
  skipped: number;
  total: number;
}

export interface DaySummary {
  date: string;
  meals: Meal[];
  expenses: Expense[];
  estimatedMin: number;
  estimatedMax: number;
  actualSpent: number;
  completedCount: number;
  plannedCount: number;
  skippedCount: number;
  totalMeals: number;
}

export interface AnalyticsInsights {
  hasActualData: boolean;
  totalActualSpending: number;
  totalEstimatedMin: number;
  totalEstimatedMax: number;
  estimatedVsActual: EstimateVsActualDiff;
  mostExpensiveDay: { date: string; amount: number } | null;
  cheapestDay: { date: string; amount: number } | null;
  mostExpensiveCategory: CategoryBreakdownItem | null;
  averageBreakfastCost: number;
  averageLunchCost: number;
  averageDinnerCost: number;
  averageDailySpending: number;
  activeDaysCount: number;
  transactionCount: number;
}

export function getDailyEstimatedRange(meals: Meal[], dateKey: string): EstimateRange {
  const dayMeals = meals.filter((m) => m.date === dateKey && m.status !== 'skipped');
  const minPaise = dayMeals.reduce((sum, m) => sum + toPaise(m.estimatedMin), 0);
  const maxPaise = dayMeals.reduce((sum, m) => sum + toPaise(m.estimatedMax), 0);
  return {
    min: fromPaise(minPaise),
    max: fromPaise(maxPaise),
  };
}

export function getWeeklyEstimatedRange(meals: Meal[], weekStartKey: string): WeeklyEstimateSummary {
  const days = new Set(getWeekDays(weekStartKey));
  const weekMeals = meals.filter((m) => days.has(m.date) && m.status !== 'skipped');
  const minPaise = weekMeals.reduce((sum, m) => sum + toPaise(m.estimatedMin), 0);
  const maxPaise = weekMeals.reduce((sum, m) => sum + toPaise(m.estimatedMax), 0);
  return {
    min: fromPaise(minPaise),
    max: fromPaise(maxPaise),
    fourWeekMin: fromPaise(minPaise * 4),
    fourWeekMax: fromPaise(maxPaise * 4),
  };
}

export function getDailyActualExpenses(expenses: Expense[], dateKey: string): number {
  const totalPaise = expenses
    .filter((e) => e.date === dateKey)
    .reduce((sum, e) => sum + toPaise(e.amount), 0);
  return fromPaise(totalPaise);
}

export function getWeeklyActualExpenses(expenses: Expense[], weekStartKey: string): number {
  const days = new Set(getWeekDays(weekStartKey));
  const totalPaise = expenses
    .filter((e) => days.has(e.date))
    .reduce((sum, e) => sum + toPaise(e.amount), 0);
  return fromPaise(totalPaise);
}

export function getMonthlyActualExpenses(expenses: Expense[], yearMonth: string): number {
  const totalPaise = expenses
    .filter((e) => getYearMonth(e.date) === yearMonth)
    .reduce((sum, e) => sum + toPaise(e.amount), 0);
  return fromPaise(totalPaise);
}

export function getRangeActualExpenses(expenses: Expense[], startKey: string, endKey: string): number {
  const totalPaise = expenses
    .filter((e) => isDateInRange(e.date, startKey, endKey))
    .reduce((sum, e) => sum + toPaise(e.amount), 0);
  return fromPaise(totalPaise);
}

export function getRemainingBudget(budgetLimit: number, actualSpending: number): number {
  return subtractInr(budgetLimit, actualSpending);
}

export function getBudgetUtilization(budgetLimit: number, actualSpending: number): number {
  const limitPaise = toPaise(budgetLimit);
  if (limitPaise <= 0) return 0;
  const spentPaise = toPaise(actualSpending);
  return Math.round((spentPaise / limitPaise) * 1000) / 10; // one decimal place
}

export function getBudgetStatus(
  budgetLimit: number,
  actualSpending: number,
  warningThreshold = 80
): BudgetStatusSummary {
  const limitPaise = toPaise(budgetLimit);
  const spentPaise = toPaise(actualSpending);
  const remainingPaise = limitPaise - spentPaise;
  const utilizationPct = getBudgetUtilization(budgetLimit, actualSpending);

  let state: BudgetStatusSummary['state'] = 'healthy';
  if (limitPaise > 0) {
    if (spentPaise > limitPaise) {
      state = 'exceeded';
    } else if (spentPaise === limitPaise) {
      state = 'at_limit';
    } else if (utilizationPct >= warningThreshold) {
      state = 'warning';
    }
  }

  return {
    limit: fromPaise(limitPaise),
    spent: fromPaise(spentPaise),
    remaining: fromPaise(remainingPaise),
    overspent: remainingPaise < 0 ? fromPaise(Math.abs(remainingPaise)) : 0,
    utilizationPct,
    state,
  };
}

export function getEstimatedVsActualDifference(
  estimatedMin: number,
  estimatedMax: number,
  actual: number | null | undefined
): EstimateVsActualDiff {
  if (actual === null || actual === undefined || toPaise(actual) <= 0) {
    return {
      minDiff: 0,
      maxDiff: 0,
      status: 'no_actual',
      label: 'No actual expense recorded',
    };
  }

  const minP = toPaise(estimatedMin);
  const maxP = toPaise(estimatedMax);
  const actP = toPaise(actual);

  if (minP === 0 && maxP === 0) {
    return {
      minDiff: actual,
      maxDiff: actual,
      status: 'no_estimate',
      label: `${formatINR(actual)} (unplanned)`,
    };
  }

  const minDiff = fromPaise(actP - minP);
  const maxDiff = fromPaise(actP - maxP);

  if (actP > maxP) {
    const label =
      minP === maxP
        ? `${formatINR(maxDiff, { signed: true })} over estimate`
        : `${formatINR(maxDiff, { signed: true })} to ${formatINR(minDiff, { signed: true })}`;
    return { minDiff, maxDiff, status: 'over', label };
  }

  if (actP < minP) {
    const label =
      minP === maxP
        ? `${formatINR(minDiff, { signed: true })} under estimate`
        : `${formatINR(maxDiff, { signed: true })} to ${formatINR(minDiff, { signed: true })}`;
    return { minDiff, maxDiff, status: 'under', label };
  }

  if (minP === maxP && actP === minP) {
    return { minDiff: 0, maxDiff: 0, status: 'exact', label: 'Exact match (₹0)' };
  }

  return {
    minDiff,
    maxDiff,
    status: 'within',
    label: 'Within estimated range',
  };
}

export function getMealExpensesTotal(expenses: Expense[], mealId: string): number {
  const totalPaise = expenses
    .filter((e) => e.mealId === mealId)
    .reduce((sum, e) => sum + toPaise(e.amount), 0);
  return fromPaise(totalPaise);
}

export function getAverageMealExpense(expenses: Expense[], category?: MealCategory): number {
  const filtered = category ? expenses.filter((e) => e.category === category) : expenses;
  if (filtered.length === 0) return 0;
  const totalPaise = filtered.reduce((sum, e) => sum + toPaise(e.amount), 0);
  return fromPaise(Math.round(totalPaise / filtered.length));
}

export function getCategoryBreakdown(expenses: Expense[]): CategoryBreakdownItem[] {
  const categories: Array<{ key: MealCategory; label: string }> = [
    { key: 'breakfast', label: 'Breakfast' },
    { key: 'lunch', label: 'Lunch' },
    { key: 'dinner', label: 'Dinner' },
  ];

  const grandTotalPaise = expenses.reduce((sum, e) => sum + toPaise(e.amount), 0);

  return categories.map(({ key, label }) => {
    const items = expenses.filter((e) => e.category === key);
    const totalPaise = items.reduce((sum, e) => sum + toPaise(e.amount), 0);
    const average = items.length > 0 ? fromPaise(Math.round(totalPaise / items.length)) : 0;
    const percentage = grandTotalPaise > 0 ? Math.round((totalPaise / grandTotalPaise) * 1000) / 10 : 0;
    return {
      category: key,
      label,
      total: fromPaise(totalPaise),
      count: items.length,
      average,
      percentage,
    };
  });
}

export function getDailyAverageSpending(expenses: Expense[], fixedDayCount?: number): number {
  if (expenses.length === 0) return 0;
  const totalPaise = expenses.reduce((sum, e) => sum + toPaise(e.amount), 0);
  const divisor =
    fixedDayCount && fixedDayCount > 0
      ? fixedDayCount
      : new Set(expenses.map((e) => e.date)).size;
  if (divisor <= 0) return 0;
  return fromPaise(Math.round(totalPaise / divisor));
}

export function getMealCompletionStats(meals: Meal[]): MealCompletionStats {
  let completed = 0;
  let planned = 0;
  let skipped = 0;
  for (const meal of meals) {
    if (meal.status === 'completed') completed += 1;
    else if (meal.status === 'skipped') skipped += 1;
    else planned += 1;
  }
  return {
    completed,
    planned,
    skipped,
    total: meals.length,
  };
}

export function buildWeekDaySummaries(
  meals: Meal[],
  expenses: Expense[],
  weekStartKey: string
): DaySummary[] {
  const days = getWeekDays(weekStartKey);
  const categoryOrder: Record<MealCategory, number> = { breakfast: 0, lunch: 1, dinner: 2 };

  return days.map((date) => {
    const dayMeals = meals
      .filter((m) => m.date === date)
      .sort((a, b) => categoryOrder[a.category] - categoryOrder[b.category]);
    const dayExpenses = expenses.filter((e) => e.date === date);
    const { min, max } = getDailyEstimatedRange(dayMeals, date);
    const actualSpent = getDailyActualExpenses(dayExpenses, date);
    const stats = getMealCompletionStats(dayMeals);

    return {
      date,
      meals: dayMeals,
      expenses: dayExpenses,
      estimatedMin: min,
      estimatedMax: max,
      actualSpent,
      completedCount: stats.completed,
      plannedCount: stats.planned,
      skippedCount: stats.skipped,
      totalMeals: stats.total,
    };
  });
}

export function getAnalyticsInsights(
  meals: Meal[],
  expenses: Expense[],
  startKey: string,
  endKey: string
): AnalyticsInsights {
  const rangeMeals = meals.filter((m) => isDateInRange(m.date, startKey, endKey) && m.status !== 'skipped');
  const rangeExpenses = expenses.filter((e) => isDateInRange(e.date, startKey, endKey));

  const totalActualSpending = addInr(...rangeExpenses.map((e) => e.amount));
  const totalEstimatedMin = addInr(...rangeMeals.map((m) => m.estimatedMin));
  const totalEstimatedMax = addInr(...rangeMeals.map((m) => m.estimatedMax));

  const byDay = new Map<string, number>();
  for (const exp of rangeExpenses) {
    const current = byDay.get(exp.date) ?? 0;
    byDay.set(exp.date, addInr(current, exp.amount));
  }

  let mostExpensiveDay: { date: string; amount: number } | null = null;
  let cheapestDay: { date: string; amount: number } | null = null;

  for (const [date, amount] of byDay.entries()) {
    if (!mostExpensiveDay || toPaise(amount) > toPaise(mostExpensiveDay.amount)) {
      mostExpensiveDay = { date, amount };
    }
    if (!cheapestDay || toPaise(amount) < toPaise(cheapestDay.amount)) {
      cheapestDay = { date, amount };
    }
  }

  const breakdown = getCategoryBreakdown(rangeExpenses);
  const nonZeroCategories = breakdown.filter((c) => c.total > 0);
  const mostExpensiveCategory =
    nonZeroCategories.length > 0
      ? nonZeroCategories.reduce((max, item) => (toPaise(item.total) > toPaise(max.total) ? item : max))
      : null;

  const avgBreakfast = breakdown.find((c) => c.category === 'breakfast')?.average ?? 0;
  const avgLunch = breakdown.find((c) => c.category === 'lunch')?.average ?? 0;
  const avgDinner = breakdown.find((c) => c.category === 'dinner')?.average ?? 0;

  return {
    hasActualData: rangeExpenses.length > 0,
    totalActualSpending,
    totalEstimatedMin,
    totalEstimatedMax,
    estimatedVsActual: getEstimatedVsActualDifference(
      totalEstimatedMin,
      totalEstimatedMax,
      rangeExpenses.length > 0 ? totalActualSpending : null
    ),
    mostExpensiveDay,
    cheapestDay,
    mostExpensiveCategory,
    averageBreakfastCost: avgBreakfast,
    averageLunchCost: avgLunch,
    averageDinnerCost: avgDinner,
    averageDailySpending: getDailyAverageSpending(rangeExpenses),
    activeDaysCount: byDay.size,
    transactionCount: rangeExpenses.length,
  };
}
