import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FoodLedgerDatabase } from '../db/database';
import { createBudgetRepository } from '../db/repositories/budgetRepository';
import { createDataManagementRepository } from '../db/repositories/dataManagementRepository';
import { createExpenseRepository } from '../db/repositories/expenseRepository';
import { createMealRepository } from '../db/repositories/mealRepository';
import { ensureDatabaseSeeded } from '../db/seed';
import {
  getEstimatedVsActualDifference,
  getRemainingBudget,
  getWeeklyActualExpenses,
  getWeeklyEstimatedRange,
} from '../utils/calculations';

describe('FoodLedger End-to-End Repository Workflows (IndexedDB)', () => {
  let testDb: FoodLedgerDatabase;
  const referenceToday = '2026-11-28'; // Saturday of Mon 2026-11-23..Sun 2026-11-29
  const weekStart = '2026-11-23';

  beforeEach(async () => {
    testDb = new FoodLedgerDatabase(`FoodLedgerTest-${crypto.randomUUID()}`);
    await ensureDatabaseSeeded(testDb, referenceToday);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('Scenario 1: Fresh installation seeds ₹7,850 budget, 21 meals (₹708–830), and ₹0 actual spending', async () => {
    const mealRepo = createMealRepository(testDb);
    const expenseRepo = createExpenseRepository(testDb);
    const budgetRepo = createBudgetRepository(testDb);

    const [meals, expenses, budget] = await Promise.all([
      mealRepo.getAll(),
      expenseRepo.getAll(),
      budgetRepo.getDefault(),
    ]);

    expect(budget.weeklyLimit).toBe(7850);
    expect(meals).toHaveLength(21);
    expect(meals.every((m) => m.status === 'planned')).toBe(true);
    expect(expenses).toHaveLength(0);
    expect(getWeeklyActualExpenses(expenses, weekStart)).toBe(0);
    expect(getWeeklyEstimatedRange(meals, weekStart)).toEqual({
      min: 708,
      max: 830,
      fourWeekMin: 2832,
      fourWeekMax: 3320,
    });
  });

  it('Scenario 2 & 3: Recording Tuesday breakfast ₹10 and Noodles ₹35 updates spending without modifying estimates or auto-completing meals', async () => {
    const mealRepo = createMealRepository(testDb);
    const expenseRepo = createExpenseRepository(testDb);

    const tuesdayMeals = await mealRepo.getByDateRange('2026-11-24', '2026-11-24');
    const tuesdayBreakfast = tuesdayMeals.find((m) => m.category === 'breakfast')!;
    const tuesdayDinner = tuesdayMeals.find((m) => m.category === 'dinner')!;

    await expenseRepo.create({
      mealId: tuesdayBreakfast.id,
      date: '2026-11-24',
      category: 'breakfast',
      mealName: tuesdayBreakfast.name,
      amount: 10,
    });

    let allExpenses = await expenseRepo.getAll();
    expect(getWeeklyActualExpenses(allExpenses, weekStart)).toBe(10);
    expect(getRemainingBudget(7850, 10)).toBe(7840);

    // Meal remains pending ('planned') without explicit completion
    const reloadedBreakfast = await mealRepo.getById(tuesdayBreakfast.id);
    expect(reloadedBreakfast?.status).toBe('planned');

    // Scenario 3: Noodles ₹35 vs ₹25–30 estimate
    await expenseRepo.create({
      mealId: tuesdayDinner.id,
      date: '2026-11-24',
      category: 'dinner',
      mealName: tuesdayDinner.name,
      amount: 35,
    });

    allExpenses = await expenseRepo.getAll();
    expect(getWeeklyActualExpenses(allExpenses, weekStart)).toBe(45);
    const reloadedDinner = await mealRepo.getById(tuesdayDinner.id);
    expect(reloadedDinner?.estimatedMin).toBe(25);
    expect(reloadedDinner?.estimatedMax).toBe(30);
    expect(getEstimatedVsActualDifference(25, 30, 35).label).toBe('+₹5 to +₹10');
  });

  it('Scenario 4 & 5: Editing a meal preserves historical expenses; deleting expense recalculates spending', async () => {
    const mealRepo = createMealRepository(testDb);
    const expenseRepo = createExpenseRepository(testDb);

    const tuesdayMeals = await mealRepo.getByDateRange('2026-11-24', '2026-11-24');
    const dinner = tuesdayMeals.find((m) => m.category === 'dinner')!;

    const createdExpense = await expenseRepo.create({
      mealId: dinner.id,
      date: '2026-11-24',
      category: 'dinner',
      mealName: dinner.name,
      amount: 35,
    });

    await mealRepo.update(dinner.id, {
      name: 'Fried Rice',
      estimatedMin: 60,
      estimatedMax: 70,
    });

    const expensesAfterMealEdit = await expenseRepo.getAll();
    expect(expensesAfterMealEdit[0].mealName).toBe('Noodles');
    expect(expensesAfterMealEdit[0].amount).toBe(35);

    await expenseRepo.remove(createdExpense.id);
    const expensesAfterDelete = await expenseRepo.getAll();
    expect(getWeeklyActualExpenses(expensesAfterDelete, weekStart)).toBe(0);
    expect(getRemainingBudget(7850, 0)).toBe(7850);
  });

  it('Scenario 6 & 8: Seeding is idempotent and JSON export/import restores without duplicates', async () => {
    const mealRepo = createMealRepository(testDb);
    const expenseRepo = createExpenseRepository(testDb);
    const dataRepo = createDataManagementRepository(testDb);

    await expenseRepo.create({
      date: '2026-11-24',
      category: 'breakfast',
      mealName: 'Biscuit & Tea',
      amount: 10,
    });

    // Re-running seed must not duplicate meals
    await ensureDatabaseSeeded(testDb, referenceToday);
    expect(await mealRepo.getAll()).toHaveLength(21);

    const exported = await dataRepo.exportAll();
    const jsonString = JSON.stringify(exported);

    await dataRepo.clearAllData(false);
    expect(await mealRepo.getAll()).toHaveLength(0);
    expect(await expenseRepo.getAll()).toHaveLength(0);

    await dataRepo.importFromJsonString(jsonString);
    expect(await mealRepo.getAll()).toHaveLength(21);
    expect(await expenseRepo.getAll()).toHaveLength(1);

    // Importing again replaces cleanly with zero duplicate records
    await dataRepo.importFromJsonString(jsonString);
    expect(await mealRepo.getAll()).toHaveLength(21);
    expect(await expenseRepo.getAll()).toHaveLength(1);
  });
});
