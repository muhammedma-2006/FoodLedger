import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../app/App';

describe('FoodLedger UI Integration', () => {
  it('renders Dashboard with seeded ₹7,850 budget, ₹0 actual spending, 0 / 21 meals, records an expense via UI, and navigates across all 7 pages', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    });

    expect(screen.getAllByText('₹7,850').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('₹0').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('0 / 21')).toBeInTheDocument();

    // Open Record Expense modal from quick action button and record ₹10 Biscuit & Tea
    await user.click(screen.getAllByRole('button', { name: /Record Expense/i })[0]);
    const dialog = await screen.findByRole('dialog');
    const mealInput = within(dialog).getByLabelText(/Meal \/ Item Name/i);
    await user.clear(mealInput);
    await user.type(mealInput, 'Biscuit & Tea');
    const amountInput = within(dialog).getByLabelText(/Amount Spent/i);
    await user.clear(amountInput);
    await user.type(amountInput, '10');
    await user.click(within(dialog).getByRole('button', { name: /^Record Expense$/i }));

    await waitFor(() => {
      expect(screen.getAllByText('₹7,840').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText('₹10').length).toBeGreaterThanOrEqual(1);

    // Navigate to Meal Planner
    await user.click(screen.getAllByRole('link', { name: /Meal Planner/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Weekly Meal Planner' })).toBeInTheDocument();
    });
    expect(screen.getByText('₹708–830')).toBeInTheDocument();
    expect(screen.getByText('₹2,832–3,320')).toBeInTheDocument();

    // Navigate to Expenses
    await user.click(screen.getAllByRole('link', { name: /^Expenses$/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Actual Expenses' })).toBeInTheDocument();
    });
    expect(screen.getAllByText('Biscuit & Tea').length).toBeGreaterThanOrEqual(1);

    // Navigate to Budget
    await user.click(screen.getAllByRole('link', { name: /^Budget$/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Budget Management' })).toBeInTheDocument();
    });

    // Navigate to Analytics
    await user.click(screen.getAllByRole('link', { name: /^Analytics$/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Spending Analytics' })).toBeInTheDocument();
    });

    // Navigate to Food Journal
    await user.click(screen.getAllByRole('link', { name: /Food Journal/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Food Journal' })).toBeInTheDocument();
    });

    // Navigate to Settings
    await user.click(screen.getAllByRole('link', { name: /^Settings$/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Settings & Data' })).toBeInTheDocument();
    });
  });
});
