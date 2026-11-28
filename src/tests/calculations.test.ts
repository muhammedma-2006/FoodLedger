import { describe, expect, it } from 'vitest';
import { buildMealsForWeekFromTemplate } from '../db/seed';
import type { Expense, Meal } from '../types/models';
import {
  getAnalyticsInsights,
  getBudgetStatus,
  getCategoryBreakdown,
  getDailyActualExpenses,
  getDailyEstimatedRange,
  getEstimatedVsActualDifference,
  getMealCompletionStats,
  getRemainingBudget,
  getWeeklyActualExpenses,
  getWeeklyEstimatedRange,
} from '../utils/calculations';
import { addInr, formatEstimateRange, formatINR, subtractInr } from '../utils/currency';
import { getWeekDays } from '../utils/dates';

describe('Currency & Paise Arithmetic', () => {
  it('avoids floating point drift when adding and subtracting INR values', () => {
    expect(addInr(0.1, 0.2, 10.7)).toBe(11);
    expect(subtractInr(7850, 10.25)).toBe(7839.75);
    expect(formatINR(7850)).toBe('₹7,850');
    expect(formatEstimateRange(48, 60)).toBe('₹48–60');
  });
});

describe('Initial 7-Day Meal Plan Calculations', () => {
  const weekStart = '2026-11-23'; // Monday
  const seededMeals = buildMealsForWeekFromTemplate(weekStart, true);
  const days = getWeekDays(weekStart);

  it('calculates exact daily estimates for Monday through Sunday', () => {
    expect(seededMeals).toHaveLength(21);
    // Monday: 10 + (48..60) + 30 = 88..100
    expect(getDailyEstimatedRange(seededMeals, days[0])).toEqual({ min: 88, max: 100 });
    // Tuesday: 10 + (48..60) + (25..30) = 83..100
    expect(getDailyEstimatedRange(seededMeals, days[1])).toEqual({ min: 83, max: 100 });
    // Wednesday: 10 + (48..60) + 100 = 158..170
    expect(getDailyEstimatedRange(seededMeals, days[2])).toEqual({ min: 158, max: 170 });
    // Thursday: 83..100
    expect(getDailyEstimatedRange(seededMeals, days[3])).toEqual({ min: 83, max: 100 });
    // Friday: 10 + (85..120) + 30 = 125..160
    expect(getDailyEstimatedRange(seededMeals, days[4])).toEqual({ min: 125, max: 160 });
    // Saturday: 88..100
    expect(getDailyEstimatedRange(seededMeals, days[5])).toEqual({ min: 88, max: 100 });
    // Sunday: 83..100
    expect(getDailyEstimatedRange(seededMeals, days[6])).toEqual({ min: 83, max: 100 });
  });

  it('calculates exact weekly ₹708–830 and 4-week ₹2,832–3,320 totals dynamically', () => {
    const weekly = getWeeklyEstimatedRange(seededMeals, weekStart);
    expect(weekly).toEqual({
      min: 708,
      max: 830,
      fourWeekMin: 2832,
      fourWeekMax: 3320,
    });
  });

  it('excludes skipped meals from completed count and planned estimate', () => {
    const modified: Meal[] = seededMeals.map((m, idx) =>
      idx === 0 ? { ...m, status: 'skipped' } : idx === 1 ? { ...m, status: 'completed' } : m
    );
    const stats = getMealCompletionStats(modified);
    expect(stats).toEqual({ completed: 1, planned: 19, skipped: 1, total: 21 });
    // Monday skipped ₹10 breakfast -> 78..90
    expect(getDailyEstimatedRange(modified, days[0])).toEqual({ min: 78, max: 90 });
  });
});

describe('Actual Expense, Budget & Variance Rules', () => {
  const weekStart = '2026-11-23';
  const expenses: Expense[] = [
    {
      id: 'e1',
      mealId: 'seed-2026-11-24-breakfast',
      date: '2026-11-24',
      category: 'breakfast',
      mealName: 'Biscuit & Tea',
      amount: 10,
      createdAt: '2026-11-24T08:00:00Z',
      updatedAt: '2026-11-24T08:00:00Z',
    },
    {
      id: 'e2',
      mealId: 'seed-2026-11-24-dinner',
      date: '2026-11-24',
      category: 'dinner',
      mealName: 'Noodles',
      amount: 35,
      createdAt: '2026-11-24T20:00:00Z',
      updatedAt: '2026-11-24T20:00:00Z',
    },
  ];

  it('calculates daily, weekly, and remaining budget without mixing planned estimates', () => {
    expect(getDailyActualExpenses(expenses, '2026-11-24')).toBe(45);
    const weeklyActual = getWeeklyActualExpenses(expenses, weekStart);
    expect(weeklyActual).toBe(45);
    expect(getRemainingBudget(7850, weeklyActual)).toBe(7805);
  });

  it('computes estimated vs actual difference for Noodles example (₹25–30 vs ₹35)', () => {
    const diff = getEstimatedVsActualDifference(25, 30, 35);
    expect(diff.status).toBe('over');
    expect(diff.minDiff).toBe(10);
    expect(diff.maxDiff).toBe(5);
    expect(diff.label).toBe('+₹5 to +₹10');
  });

  it('detects healthy, warning (>=80%), at_limit (100%), and exceeded states', () => {
    expect(getBudgetStatus(7850, 0, 80).state).toBe('healthy');
    expect(getBudgetStatus(7850, 6280, 80).state).toBe('warning');
    expect(getBudgetStatus(7850, 7850, 80).state).toBe('at_limit');
    const over = getBudgetStatus(7850, 8000, 80);
    expect(over.state).toBe('exceeded');
    expect(over.overspent).toBe(150);
  });

  it('computes category breakdown and analytics insights accurately', () => {
    const meals = buildMealsForWeekFromTemplate(weekStart, true);
    const breakdown = getCategoryBreakdown(expenses);
    expect(breakdown.find((b) => b.category === 'breakfast')?.total).toBe(10);
    expect(breakdown.find((b) => b.category === 'dinner')?.total).toBe(35);

    const insights = getAnalyticsInsights(meals, expenses, '2026-11-23', '2026-11-29');
    expect(insights.hasActualData).toBe(true);
    expect(insights.totalActualSpending).toBe(45);
    expect(insights.totalEstimatedMin).toBe(708);
    expect(insights.totalEstimatedMax).toBe(830);
    expect(insights.mostExpensiveCategory?.category).toBe('dinner');
  });
});
