import type { ReactNode } from 'react';
import { CheckCircle2, Cloud, Lock, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabaseConfigError } from '../../lib/supabase';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const { isConfigured } = useAuth();

  return (
    <div
      className="min-h-dvh w-full flex flex-col lg:grid lg:grid-cols-2"
      style={{ backgroundColor: 'var(--bg-main)', color: 'var(--text-primary)' }}
    >
      {/* Left: Brand & Product Preview (Desktop split view) */}
      <aside
        className="hidden lg:flex flex-col justify-between border-r p-10 xl:p-14"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: 'var(--accent-muted)',
              borderColor: 'color-mix(in srgb, var(--accent-primary) 35%, transparent)',
              color: 'var(--accent-primary)',
            }}
          >
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <div>
            <div className="text-lg font-bold tracking-tight">FoodLedger</div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Personal Food & Expense Ledger
            </div>
          </div>
        </div>

        <div className="my-auto max-w-lg space-y-6 py-8">
          <div className="space-y-3">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-muted)',
                borderColor: 'color-mix(in srgb, var(--accent-primary) 35%, transparent)',
                color: 'var(--accent-primary)',
              }}
            >
              <Cloud className="h-3.5 w-3.5" />
              Cloud Synced & Row-Level Isolated
            </span>
            <h2 className="text-3xl font-bold tracking-tight leading-tight">
              Plan your meals. Track every rupee you actually spend.
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Keep planned meal estimates strictly separate from real transactions, monitor weekly INR budgets, and synchronize securely across all your devices.
            </p>
          </div>

          {/* Product Preview Card */}
          <div className="fl-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
              <div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Weekly Budget
                </div>
                <div className="text-xl font-bold tabular-nums">₹7,850</div>
              </div>
              <div className="text-right">
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  7-Day Plan Estimate
                </div>
                <div className="text-sm font-semibold tabular-nums" style={{ color: 'var(--accent-primary)' }}>
                  ₹708–830 / week
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { label: '7-day breakfast, lunch & dinner planner', icon: CheckCircle2 },
                { label: 'Offline-first IndexedDB cache with cloud sync', icon: Cloud },
                { label: 'Private PostgreSQL storage protected by RLS', icon: Lock },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                    <span style={{ color: 'var(--text-secondary)' }}>{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          FoodLedger · Built for private personal food budgeting in INR (₹)
        </p>
      </aside>

      {/* Right: Auth Form Container */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex items-center justify-center gap-2.5 lg:hidden">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--accent-muted)',
                borderColor: 'color-mix(in srgb, var(--accent-primary) 35%, transparent)',
                color: 'var(--accent-primary)',
              }}
            >
              <UtensilsCrossed className="h-4 w-4" />
            </span>
            <span className="text-lg font-bold tracking-tight">FoodLedger</span>
          </div>

          <div className="fl-card p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                {subtitle}
              </p>
            </div>

            {!isConfigured && (
              <div
                role="alert"
                className="rounded-xl border p-3.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--warning-muted)',
                  borderColor: 'var(--warning)',
                  color: 'var(--warning)',
                }}
              >
                {supabaseConfigError ? (
                  <span>{supabaseConfigError}</span>
                ) : (
                  <span>
                    Supabase environment variables are not configured yet. Add{' '}
                    <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
                    <code>.env</code> to enable authentication and cloud sync.
                  </span>
                )}
              </div>
            )}

            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
