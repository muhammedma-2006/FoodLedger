import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUser = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  email: 'tester@foodledger.in',
  user_metadata: { full_name: 'Test User' },
  created_at: '2026-11-28T00:00:00Z',
};

let authState: {
  user: typeof mockUser | null;
  session: { user: typeof mockUser } | null;
};

vi.mock('../contexts/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({
    user: authState.user,
    session: authState.session,
    profile: authState.user
      ? {
          id: authState.user.id,
          fullName: 'Test User',
          email: authState.user.email,
          createdAt: authState.user.created_at,
          updatedAt: authState.user.created_at,
        }
      : null,
    loading: false,
    isConfigured: true,
    isRecoveryMode: false,
    authError: null,
    login: vi.fn(async (email: string, password: string) => {
      if (password !== 'Password1' || email !== 'tester@foodledger.in') {
        throw new Error('Incorrect email or password.');
      }
      authState = { user: mockUser, session: { user: mockUser } };
    }),
    signup: vi.fn(async () => ({
      user: mockUser,
      session: null,
      requiresEmailVerification: true,
    })),
    loginWithGoogle: vi.fn(async () => undefined),
    logout: vi.fn(async () => {
      authState = { user: null, session: null };
    }),
    sendPasswordReset: vi.fn(async () => undefined),
    updatePassword: vi.fn(async () => undefined),
    updateEmail: vi.fn(async () => undefined),
    resendVerification: vi.fn(async () => undefined),
    updateProfile: vi.fn(async (patch: { fullName: string }) => ({
      id: mockUser.id,
      fullName: patch.fullName,
      email: mockUser.email,
      createdAt: mockUser.created_at,
      updatedAt: mockUser.created_at,
    })),
    refreshProfile: vi.fn(async () => undefined),
    clearAuthError: vi.fn(),
  }),
}));

vi.mock('../services/syncService', async () => {
  const { buildMealsForWeekFromTemplate, createDefaultBudget, createDefaultSettings } = await import('../db/seed');
  const { getWeekStart, toLocalDateKey } = await import('../utils/dates');
  let activeUid: string | null = null;
  const listeners = new Set<(s: unknown) => void>();
  const status = {
    isOnline: true,
    isSyncing: false,
    pendingCount: 0,
    lastSyncedAt: new Date().toISOString(),
    lastError: null,
    conflicts: [],
  };

  return {
    syncService: {
      getActiveUserId: () => activeUid,
      setActiveUserId: (uid: string | null) => {
        activeUid = uid;
      },
      getStatus: () => status,
      subscribe: (fn: (s: unknown) => void) => {
        listeners.add(fn);
        fn(status);
        return () => listeners.delete(fn);
      },
      enqueueOrPushMutation: vi.fn(async () => undefined),
      hydrateAndSync: vi.fn(async (params: { userId: string }, database?: { meals: { count: () => Promise<number>; bulkPut: (x: unknown[]) => Promise<unknown> }; budgets: { put: (x: unknown) => Promise<unknown> }; settings: { put: (x: unknown) => Promise<unknown> } }) => {
        activeUid = params.userId;
        const { db } = await import('../db/database');
        const target = database ?? db;
        const count = await target.meals.count();
        if (count === 0) {
          const weekStart = getWeekStart(toLocalDateKey(), 'monday');
          const meals = buildMealsForWeekFromTemplate(weekStart, true, params.userId);
          await target.meals.bulkPut(meals);
          await target.budgets.put(createDefaultBudget(params.userId, crypto.randomUUID()));
          await target.settings.put({
            ...createDefaultSettings(params.userId, crypto.randomUUID(), 'Test User'),
            seededInitialPlan: true,
          });
        }
      }),
      syncNow: vi.fn(async () => undefined),
      resolveConflict: vi.fn(async () => undefined),
    },
  };
});

import { App } from '../app/App';
import { clearUserLocalCache, db } from '../db/database';

describe('FoodLedger Protected Routes & Authenticated UI Integration', () => {
  beforeEach(async () => {
    await clearUserLocalCache(db);
    window.history.pushState({}, '', '/');
  });

  it('redirects unauthenticated users to Login and handles invalid credentials error', async () => {
    authState = { user: null, session: null };
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Email Address/i), 'tester@foodledger.in');
    await user.type(screen.getByLabelText(/^Password/i), 'WrongPass1');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Incorrect email or password/i)).toBeInTheDocument();
    });
  });

  it('renders Dashboard for authenticated user with ₹7,850 budget, ₹0 actual spending, 0 / 21 meals, records an expense, and navigates all 7 protected pages', async () => {
    authState = { user: mockUser, session: { user: mockUser } };
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    });

    expect(screen.getAllByText('₹7,850').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('₹0').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('0 / 21')).toBeInTheDocument();

    // Record ₹10 expense via UI modal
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

    // Navigate across all 7 protected modules
    await user.click(screen.getAllByRole('link', { name: /Meal Planner/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Weekly Meal Planner' })).toBeInTheDocument();
    });
    expect(screen.getByText('₹708–830')).toBeInTheDocument();
    expect(screen.getByText('₹2,832–3,320')).toBeInTheDocument();

    await user.click(screen.getAllByRole('link', { name: /^Expenses$/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Actual Expenses' })).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole('link', { name: /^Budget$/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Budget Management' })).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole('link', { name: /^Analytics$/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Spending Analytics' })).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole('link', { name: /Food Journal/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Food Journal' })).toBeInTheDocument();
    });

    await user.click(screen.getAllByRole('link', { name: /^Settings$/i })[0]);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Settings & Profile' })).toBeInTheDocument();
    });

    // Sign out from Settings with confirmation dialog
    await user.click(screen.getByRole('button', { name: /^Sign Out$/i }));
    const signOutDialog = await screen.findByRole('dialog');
    await user.click(within(signOutDialog).getByRole('button', { name: /^Sign Out$/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    });
  });

  it('supports Signup -> Email Verification screen and Forgot Password recovery flow', async () => {
    authState = { user: null, session: null };
    const user = userEvent.setup();
    render(<App />);

    // Navigate to Signup
    await user.click(await screen.findByRole('link', { name: /Create one/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Full Name/i), 'New User');
    await user.type(screen.getByLabelText(/Email Address/i), 'new@foodledger.in');
    await user.type(screen.getByLabelText(/^Password/i), 'Password1');
    await user.type(screen.getByLabelText(/^Confirm Password/i), 'Password1');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
    });

    // Navigate to Login -> Forgot Password
    await user.click(screen.getByRole('link', { name: /Sign in/i }));
    await user.click(await screen.findByRole('link', { name: /Forgot password\?/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Email Address/i), 'tester@foodledger.in');
    await user.click(screen.getByRole('button', { name: /Send Reset Link/i }));

    await waitFor(() => {
      expect(screen.getByText(/Recovery email sent/i)).toBeInTheDocument();
    });
  });
});
