import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { useAuth } from '../../contexts/AuthContext';
import { formatINR } from '../../utils/currency';
import { formatDateKey, formatWeekRangeLabel, getWeekStart } from '../../utils/dates';
import { ConfirmDialog } from '../ui/ConfirmDialog';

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
    syncStatus,
    syncNow,
    toggleTheme,
  } = useFoodLedger();

  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const currentWeekStart = getWeekStart(todayKey, settings.weekStartDay);
  const isCurrentWeek = selectedWeekStart === currentWeekStart;

  const hasWarning =
    weeklyBudgetStatus.state === 'warning' ||
    weeklyBudgetStatus.state === 'at_limit' ||
    weeklyBudgetStatus.state === 'exceeded';

  const displayName = profile?.fullName || settings.profileLabel || 'My Food Account';
  const displayEmail = profile?.email || user?.email || '';

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setConfirmLogoutOpen(false);
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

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

        {/* Right: Sync indicator, budget alerts, theme toggle, user profile menu */}
        <div className="order-2 flex items-center gap-2 sm:order-3">
          {/* Cloud Sync Status */}
          <button
            type="button"
            onClick={() => void syncNow()}
            disabled={!syncStatus.isOnline || syncStatus.isSyncing}
            title={
              !syncStatus.isOnline
                ? `Offline (${syncStatus.pendingCount} pending)`
                : syncStatus.isSyncing
                  ? 'Synchronizing with Supabase...'
                  : syncStatus.pendingCount > 0
                    ? `${syncStatus.pendingCount} pending change(s) — click to sync`
                    : 'Cloud synced — click to refresh'
            }
            aria-label="Cloud synchronization status"
            className="hidden sm:flex h-10 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors"
            style={{
              borderColor:
                syncStatus.conflicts.length > 0 || !syncStatus.isOnline
                  ? 'var(--warning)'
                  : 'var(--border-color)',
              backgroundColor: 'var(--bg-secondary)',
              color: !syncStatus.isOnline ? 'var(--warning)' : 'var(--text-secondary)',
            }}
          >
            {!syncStatus.isOnline ? (
              <CloudOff className="h-3.5 w-3.5" style={{ color: 'var(--warning)' }} />
            ) : syncStatus.isSyncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--accent-primary)' }} />
            ) : (
              <Cloud className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
            )}
            <span className="hidden xl:inline">
              {!syncStatus.isOnline
                ? `Offline${syncStatus.pendingCount > 0 ? ` (${syncStatus.pendingCount})` : ''}`
                : syncStatus.isSyncing
                  ? 'Syncing'
                  : syncStatus.pendingCount > 0
                    ? `${syncStatus.pendingCount} pending`
                    : 'Synced'}
            </span>
          </button>

          {/* Budget Alerts */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setAlertsOpen((v) => !v);
                setProfileMenuOpen(false);
              }}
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

          {/* User Profile Menu with Logout */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen((v) => !v);
                setAlertsOpen(false);
              }}
              aria-label="User profile menu"
              aria-expanded={profileMenuOpen}
              className="flex h-10 items-center gap-2 rounded-xl border px-2.5 text-xs font-medium transition-colors"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
              }}
            >
              {profile?.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt=""
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-muted)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  {displayName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="hidden lg:inline max-w-[130px] truncate">{displayName}</span>
              <ChevronDown className="h-3.5 w-3.5 hidden sm:inline" style={{ color: 'var(--text-secondary)' }} />
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                aria-label="Account options"
                className="fl-card absolute right-0 top-12 z-40 w-64 p-2 shadow-xl"
              >
                <div className="border-b px-3 py-2.5" style={{ borderColor: 'var(--border-color)' }}>
                  <div className="truncate text-sm font-semibold">{displayName}</div>
                  {displayEmail && (
                    <div className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {displayEmail}
                    </div>
                  )}
                </div>

                <div className="py-1 space-y-0.5">
                  <Link
                    to="/settings"
                    role="menuitem"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium hover:bg-[var(--bg-secondary)]"
                  >
                    <User className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                    <span>Profile & Account</span>
                  </Link>
                  <Link
                    to="/settings"
                    role="menuitem"
                    onClick={() => setProfileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium hover:bg-[var(--bg-secondary)]"
                  >
                    <Settings className="h-4 w-4" style={{ color: 'var(--text-secondary)' }} />
                    <span>Preferences & Backups</span>
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void syncNow();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium hover:bg-[var(--bg-secondary)]"
                  >
                    <RefreshCw className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
                    <span>Sync Cloud Data Now</span>
                  </button>
                </div>

                <div className="border-t pt-1" style={{ borderColor: 'var(--border-color)' }}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setConfirmLogoutOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-[var(--danger-muted)]"
                    style={{ color: 'var(--danger)' }}
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign Out of FoodLedger"
        description="Your cloud data stays safely stored in your account. Signing out clears your local browser cache until you sign back in."
        confirmLabel="Sign Out"
        destructive={false}
        loading={loggingOut}
      />
    </header>
  );
}
