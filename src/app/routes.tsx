import { Navigate, Route, Routes } from 'react-router-dom';
import { AnalyticsPage } from '../features/analytics/AnalyticsPage';
import { BudgetPage } from '../features/budget/BudgetPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ExpensesPage } from '../features/expenses/ExpensesPage';
import { FoodJournalPage } from '../features/food-journal/FoodJournalPage';
import { MealPlannerPage } from '../features/meal-planner/MealPlannerPage';
import { SettingsPage } from '../features/settings/SettingsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<DashboardPage />} />
      <Route path="/planner" element={<MealPlannerPage />} />
      <Route path="/expenses" element={<ExpensesPage />} />
      <Route path="/budget" element={<BudgetPage />} />
      <Route path="/analytics" element={<AnalyticsPage />} />
      <Route path="/journal" element={<FoodJournalPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
