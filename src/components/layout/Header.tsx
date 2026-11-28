import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Menu,
  Moon,
  Sun,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { formatINR } from '../../utils/currency';
import { formatDateKey, formatWeekRangeLabel, getWeekStart } from '../../utils/dates';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const {
    todayKey,
    selectedWeekStart,
    goToPreviousWeek,
    goToNextWeek,
    goToCurrentWeek,
    weeklyBudgetStatus,
    settings,
    toggleTheme,
  } = useFoodLedger();

  const [alertsOpen, setAlertsOpen] = useState(false);

  const currentWeekStart = getWeekStart(todayKey, settings.weekStartDay);
  const isCurrentWeek = selectedWeekStart === currentWeekStart;

  const hasWarning =
    weeklyBudgetStatus.state === 'warning' ||
    weeklyBudgetStatus.state === 'at_limit' ||
    weeklyBudgetStatus.state === 'exceeded';

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-sidebar) 88%, transparent)',
        borderColor: 'var(--border-color)',
      }}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
        {/* Left: mobile menu + logo + current date */}
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl border md:hidden"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-secondary)',
            }}
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/" className="flex items-center gap-2 md:hidden">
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
            <span className="font-bold tracking-tight">{settings.appName}</span>
          </Link>

          <div className="hidden sm:flex flex-col">
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Today
            </span>
            <span className="text-sm font-semibold">
              {formatDateKey(todayKey, settings.dateFormat)}
            </span>
          </div>
        </div>

        {/* Center: Week selector */}
        <div
          className="order-3 flex w-full items-center justify-between gap-1 rounded-xl border px-1.5 py-1 sm:order-2 sm:w-auto sm:justify-center"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-color)',
          }}
        >
          <button
            type="button"
            onClick={goToPreviousWeek}
            aria-label="Previous week"
            className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-secondary)' }}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2 px-2 text-center">
            <span className="text-xs font-semibold sm:text-sm whitespace-nowrap">
              {formatWeekRangeLabel(selectedWeekStart)}
            </span>
            {!isCurrentWeek && (
              <button
                type="button"
                onClick={goToCurrentWeek}
                className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--accent-muted)',
                  color: 'var(--accent-primary)',
                }}
              >
                Current
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={goToNextWeek}
            aria-label="Next week"
            className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-secondary)' }}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Right: Notification indicator, theme toggle, user profile label */}
        <div className="order-2 flex items-center gap-2 sm:order-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setAlertsOpen((v) => !v)}
              aria-label="Budget alerts"
              aria-expanded={alertsOpen}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border transition-colors"
              style={{
                borderColor: hasWarning
                  ? weeklyBudgetStatus.state === 'warning'
                    ? 'var(--warning)'
                    : 'var(--danger)'
                  : 'var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
              }}
            >
              <Bell
                className="h-4 w-4"
                style={{
                  color: hasWarning
                    ? weeklyBudgetStatus.state === 'warning'
                      ? 'var(--warning)'
                      : 'var(--danger)'
                    : 'var(--text-secondary)',
                }}
              />
              {hasWarning && (
                <span
                  aria-hidden="true"
                  className="absolute right-2 top-2 h-2 w-2 rounded-full"
                  style={{
                    backgroundColor:
                      weeklyBudgetStatus.state === 'warning' ? 'var(--warning)' : 'var(--danger)',
                  }}
                />
              )}
            </button>

            {alertsOpen && (
              <div
                role="region"
                aria-label="Budget status notification"
                className="fl-card absolute right-0 top-12 z-40 w-72 p-4 shadow-xl"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Budget Alerts</h2>
                  <button
                    type="button"
                    onClick={() => setAlertsOpen(false)}
                    className="text-xs underline"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Close
                  </button>
                </div>
                <div className="mt-3 text-xs leading-relaxed">
                  {weeklyBudgetStatus.state === 'exceeded' ? (
                    <p style={{ color: 'var(--danger)' }}>
                      Weekly budget exceeded by {formatINR(weeklyBudgetStatus.overspent)} (
                      {weeklyBudgetStatus.utilizationPct}% used).
                    </p>
                  ) : weeklyBudgetStatus.state === 'at_limit' ? (
                    <p style={{ color: 'var(--danger)' }}>
                      You have reached 100% of your weekly budget (
                      {formatINR(weeklyBudgetStatus.limit)}).
                    </p>
                  ) : weeklyBudgetStatus.state === 'warning' ? (
                    <p style={{ color: 'var(--warning)' }}>
                      Heads up: {weeklyBudgetStatus.utilizationPct}% of your weekly budget is used.
                      Remaining: {formatINR(weeklyBudgetStatus.remaining)}.
                    </p>
                  ) : (
                    <p style={{ color: 'var(--text-secondary)' }}>
                      No warnings. You have used {weeklyBudgetStatus.utilizationPct}% of your{' '}
                      {formatINR(weeklyBudgetStatus.limit)} weekly budget.
                    </p>
                  )}
                </div>
                <Link
                  to="/budget"
                  onClick={() => setAlertsOpen(false)}
                  className="mt-3 inline-block text-xs font-semibold"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  Manage Budget →
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void toggleTheme()}
            aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            className="flex h-10 w-10 items-center justify-center rounded-xl border transition-colors"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
            }}
          >
            {settings.theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <Link
            to="/settings"
            className="hidden lg:flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-secondary)',
            }}
          >
            <User className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span>{settings.profileLabel}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
