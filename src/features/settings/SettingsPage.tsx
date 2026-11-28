import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArchiveRestore,
  Cloud,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../contexts/AuthContext';
import { budgetRepository } from '../../db/repositories/budgetRepository';
import {
  dataManagementRepository,
  type ManualBackupMeta,
} from '../../db/repositories/dataManagementRepository';
import { settingsRepository } from '../../db/repositories/settingsRepository';
import { useToast } from '../../hooks/useToast';
import type { DateFormatOption, ThemePreference, WeekStartDay } from '../../types/models';
import { downloadTextFile, generateExpensesCsv } from '../../utils/export';
import {
  validateBudgetInput,
  validateEmail,
  validatePasswordResetInput,
} from '../../utils/validation';
import { PasswordInput } from '../auth/PasswordInput';

export function SettingsPage() {
  const { isReady, settings, budget, expenses, syncStatus, syncNow } = useFoodLedger();
  const { user, profile, updateProfile, updateEmail, updatePassword, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile state
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatarUrl ?? '');
  const [newEmail, setNewEmail] = useState(profile?.email ?? user?.email ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // General state
  const [appName, setAppName] = useState(settings.appName);
  const [profileLabel, setProfileLabel] = useState(settings.profileLabel);
  const [weekStartDay, setWeekStartDay] = useState<WeekStartDay>(settings.weekStartDay);
  const [theme, setTheme] = useState<ThemePreference>(settings.theme);
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(settings.dateFormat);

  // Budget state
  const [weeklyLimit, setWeeklyLimit] = useState(String(budget.weeklyLimit));
  const [dailyLimit, setDailyLimit] = useState(
    budget.dailyLimit !== undefined ? String(budget.dailyLimit) : ''
  );
  const [monthlyLimit, setMonthlyLimit] = useState(
    budget.monthlyLimit !== undefined ? String(budget.monthlyLimit) : ''
  );
  const [warningThreshold, setWarningThreshold] = useState(String(budget.warningThreshold));

  const [backupMeta, setBackupMeta] = useState<ManualBackupMeta | null>(() =>
    dataManagementRepository.getManualBackupMeta()
  );

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [savingGeneral, setSavingGeneral] = useState(false);
  const [savingBudget, setSavingBudget] = useState(false);
  const [busyDataAction, setBusyDataAction] = useState(false);

  useEffect(() => {
    setFullName(profile?.fullName ?? '');
    setAvatarUrl(profile?.avatarUrl ?? '');
    setNewEmail(profile?.email ?? user?.email ?? '');
  }, [profile, user?.email]);

  useEffect(() => {
    setAppName(settings.appName);
    setProfileLabel(settings.profileLabel);
    setWeekStartDay(settings.weekStartDay);
    setTheme(settings.theme);
    setDateFormat(settings.dateFormat);
  }, [settings]);

  useEffect(() => {
    setWeeklyLimit(String(budget.weeklyLimit));
    setDailyLimit(budget.dailyLimit !== undefined ? String(budget.dailyLimit) : '');
    setMonthlyLimit(budget.monthlyLimit !== undefined ? String(budget.monthlyLimit) : '');
    setWarningThreshold(String(budget.warningThreshold));
  }, [budget]);

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      showToast('Please select an avatar image under 512 KB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    if (!fullName.trim() || fullName.trim().length < 2) {
      showToast('Full name must be at least 2 characters.', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        avatarUrl: avatarUrl.trim() || undefined,
      });
      await settingsRepository.update({ profileLabel: fullName.trim() });
      showToast('Profile updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (savingEmail) return;
    const err = validateEmail(newEmail);
    if (err) {
      showToast(err, 'error');
      return;
    }
    if (newEmail.trim().toLowerCase() === (user?.email ?? '').toLowerCase()) {
      showToast('This is already your current registered email.', 'info');
      return;
    }
    setSavingEmail(true);
    try {
      await updateEmail(newEmail);
      showToast('Verification links sent to confirm your email change.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to update email.', 'error');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (savingPassword) return;
    const validation = validatePasswordResetInput({
      password: newPassword,
      confirmPassword: confirmNewPassword,
    });
    if (!validation.valid) {
      showToast(Object.values(validation.errors)[0], 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setConfirmNewPassword('');
      showToast('Password updated successfully.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to change password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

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

  const handleSaveGeneral = async (e: FormEvent) => {
    e.preventDefault();
    if (savingGeneral) return;
    setSavingGeneral(true);
    try {
      await settingsRepository.update({
        appName: appName.trim() || 'FoodLedger',
        profileLabel: profileLabel.trim() || 'My Food Account',
        weekStartDay,
        theme,
        dateFormat,
      });
      showToast('General preferences saved.');
    } finally {
      setSavingGeneral(false);
    }
  };

  const handleSaveBudget = async (e: FormEvent) => {
    e.preventDefault();
    if (savingBudget) return;

    const parsedWeekly = Number(weeklyLimit);
    const parsedDaily = dailyLimit.trim() ? Number(dailyLimit) : undefined;
    const parsedMonthly = monthlyLimit.trim() ? Number(monthlyLimit) : undefined;
    const parsedThreshold = Number(warningThreshold);

    const validation = validateBudgetInput({
      weeklyLimit: parsedWeekly,
      dailyLimit: parsedDaily,
      monthlyLimit: parsedMonthly,
      warningThreshold: parsedThreshold,
    });

    if (!validation.valid) {
      const firstMsg = Object.values(validation.errors)[0];
      showToast(firstMsg, 'error');
      return;
    }

    setSavingBudget(true);
    try {
      await budgetRepository.save({
        weeklyLimit: parsedWeekly,
        dailyLimit: parsedDaily,
        monthlyLimit: parsedMonthly,
        warningThreshold: parsedThreshold,
        currency: 'INR',
      });
      showToast('Budget limits updated.');
    } finally {
      setSavingBudget(false);
    }
  };

  const handleExportCsv = () => {
    const csv = generateExpensesCsv(expenses);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`foodledger-expenses-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8');
    showToast(`Exported ${expenses.length} expense(s) to CSV.`);
  };

  const handleExportJson = async () => {
    const payload = await dataManagementRepository.exportAll();
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `foodledger-backup-${dateStamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    showToast('Complete application backup exported as JSON.');
  };

  const handleImportJson = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyDataAction(true);
    try {
      const text = await file.text();
      const imported = await dataManagementRepository.importFromJsonString(text);
      showToast(
        `Restored ${imported.meals.length} meals and ${imported.expenses.length} expenses.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to import backup.', 'error');
    } finally {
      setBusyDataAction(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreateManualBackup = async () => {
    setBusyDataAction(true);
    try {
      const meta = await dataManagementRepository.createManualBackup();
      setBackupMeta(meta);
      showToast('Manual snapshot saved locally.');
    } finally {
      setBusyDataAction(false);
    }
  };

  const handleRestoreManualBackup = async () => {
    setBusyDataAction(true);
    try {
      const restored = await dataManagementRepository.restoreManualBackup();
      showToast(
        `Restored snapshot (${restored.meals.length} meals, ${restored.expenses.length} expenses).`
      );
      setConfirmRestoreOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to restore backup.', 'error');
    } finally {
      setBusyDataAction(false);
    }
  };

  const handleClearAllData = async () => {
    setBusyDataAction(true);
    try {
      await dataManagementRepository.clearAllData(false);
      showToast('All meals, expenses, and journal entries cleared.');
      setConfirmClearOpen(false);
    } finally {
      setBusyDataAction(false);
    }
  };

  if (!isReady) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Settings & Profile</h1>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--text-secondary)' }}>
            Manage your FoodLedger account, cloud sync, preferences, budgets, and backups.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmLogoutOpen(true)}
          className="fl-btn fl-btn-danger self-start sm:self-auto"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      {/* User Profile & Account Security */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form onSubmit={(e) => void handleSaveProfile(e)} className="fl-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
            <div className="flex items-center gap-2">
              <User className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <h2 className="text-base font-semibold">User Profile</h2>
            </div>
            <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {user?.email}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName || 'Profile avatar'}
                className="h-16 w-16 shrink-0 rounded-2xl border object-cover"
                style={{ borderColor: 'var(--border-color)' }}
              />
            ) : (
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border text-xl font-bold"
                style={{
                  backgroundColor: 'var(--accent-muted)',
                  borderColor: 'color-mix(in srgb, var(--accent-primary) 35%, transparent)',
                  color: 'var(--accent-primary)',
                }}
              >
                {(fullName || user?.email || 'F').charAt(0).toUpperCase()}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="fl-btn fl-btn-secondary cursor-pointer !min-h-[36px] text-xs">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Avatar</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="sr-only"
                />
              </label>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="fl-btn fl-btn-danger !min-h-[36px] text-xs"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="profile-full-name" className="mb-1.5 block text-sm font-medium">
              Full Name
            </label>
            <input
              id="profile-full-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="fl-input"
            />
          </div>

          <div>
            <label htmlFor="profile-avatar-url" className="mb-1.5 block text-sm font-medium">
              Profile Image URL (optional)
            </label>
            <input
              id="profile-avatar-url"
              type="url"
              placeholder="https://..."
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              className="fl-input"
            />
          </div>

          <div className="flex justify-end pt-1">
            <button type="submit" disabled={savingProfile} className="fl-btn fl-btn-primary">
              <Save className="h-4 w-4" />
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>

        <div className="fl-card p-5 space-y-5">
          <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
              <h2 className="text-base font-semibold">Account Security & Email</h2>
            </div>
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={!syncStatus.isOnline || syncStatus.isSyncing}
              className="fl-btn fl-btn-secondary !min-h-[34px] !px-2.5 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncStatus.isSyncing ? 'animate-spin' : ''}`} />
              Sync Now
            </button>
          </div>

          {/* Email Change Flow */}
          <form onSubmit={(e) => void handleUpdateEmail(e)} className="space-y-2.5">
            <label htmlFor="account-email" className="block text-sm font-medium">
              Registered Email
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="account-email"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="fl-input flex-1"
              />
              <button
                type="submit"
                disabled={savingEmail}
                className="fl-btn fl-btn-secondary shrink-0"
              >
                <Mail className="h-4 w-4" />
                {savingEmail ? 'Sending...' : 'Update Email'}
              </button>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Changing email sends a confirmation link via Supabase Auth before updating.
            </p>
          </form>

          {/* Password Change */}
          <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3 border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <PasswordInput
                id="settings-new-password"
                name="newPassword"
                label="New Password"
                value={newPassword}
                onChange={setNewPassword}
                autoComplete="new-password"
                required={false}
              />
              <PasswordInput
                id="settings-confirm-password"
                name="confirmNewPassword"
                label="Confirm Password"
                value={confirmNewPassword}
                onChange={setConfirmNewPassword}
                autoComplete="new-password"
                required={false}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                <Cloud className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} />
                {syncStatus.lastSyncedAt
                  ? `Last synced: ${new Date(syncStatus.lastSyncedAt).toLocaleTimeString()}`
                  : syncStatus.isOnline
                    ? 'Cloud connected'
                    : `Offline (${syncStatus.pendingCount} pending)`}
              </span>
              <button type="submit" disabled={savingPassword} className="fl-btn fl-btn-secondary">
                <KeyRound className="h-4 w-4" />
                {savingPassword ? 'Updating...' : 'Change Password'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* General Settings */}
        <form onSubmit={(e) => void handleSaveGeneral(e)} className="fl-card p-5 space-y-4">
          <h2 className="border-b pb-3 text-base font-semibold" style={{ borderColor: 'var(--border-color)' }}>
            General
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-app-name" className="mb-1.5 block text-sm font-medium">
                Application Name
              </label>
              <input
                id="set-app-name"
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="fl-input"
              />
            </div>

            <div>
              <label htmlFor="set-profile" className="mb-1.5 block text-sm font-medium">
                Profile Label
              </label>
              <input
                id="set-profile"
                type="text"
                value={profileLabel}
                onChange={(e) => setProfileLabel(e.target.value)}
                className="fl-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-currency" className="mb-1.5 block text-sm font-medium">
                Currency
              </label>
              <input
                id="set-currency"
                type="text"
                value="INR (₹)"
                disabled
                className="fl-input opacity-75"
              />
            </div>

            <div>
              <label htmlFor="set-week-start" className="mb-1.5 block text-sm font-medium">
                Week Start Day
              </label>
              <select
                id="set-week-start"
                value={weekStartDay}
                onChange={(e) => setWeekStartDay(e.target.value as WeekStartDay)}
                className="fl-input"
              >
                <option value="monday">Monday</option>
                <option value="sunday">Sunday</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-theme" className="mb-1.5 block text-sm font-medium">
                Theme Preference
              </label>
              <select
                id="set-theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemePreference)}
                className="fl-input"
              >
                <option value="dark">Dark Mode (Default)</option>
                <option value="light">Light Mode</option>
              </select>
            </div>

            <div>
              <label htmlFor="set-date-format" className="mb-1.5 block text-sm font-medium">
                Date Format
              </label>
              <select
                id="set-date-format"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
                className="fl-input"
              >
                <option value="DD MMM YYYY">28 Nov 2026</option>
                <option value="DD/MM/YYYY">28/11/2026</option>
                <option value="YYYY-MM-DD">2026-11-28</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={savingGeneral} className="fl-btn fl-btn-primary">
              <Save className="h-4 w-4" />
              {savingGeneral ? 'Saving...' : 'Save General Settings'}
            </button>
          </div>
        </form>

        {/* Budget Settings */}
        <form onSubmit={(e) => void handleSaveBudget(e)} className="fl-card p-5 space-y-4">
          <h2 className="border-b pb-3 text-base font-semibold" style={{ borderColor: 'var(--border-color)' }}>
            Budget Limits
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-weekly-budget" className="mb-1.5 block text-sm font-medium">
                Weekly Budget (₹)
              </label>
              <input
                id="set-weekly-budget"
                type="number"
                min="1"
                value={weeklyLimit}
                onChange={(e) => setWeeklyLimit(e.target.value)}
                className="fl-input tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="set-threshold" className="mb-1.5 block text-sm font-medium">
                Warning Threshold (%)
              </label>
              <input
                id="set-threshold"
                type="number"
                min="1"
                max="100"
                value={warningThreshold}
                onChange={(e) => setWarningThreshold(e.target.value)}
                className="fl-input tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-daily-budget" className="mb-1.5 block text-sm font-medium">
                Daily Budget (₹, optional)
              </label>
              <input
                id="set-daily-budget"
                type="number"
                min="1"
                placeholder="Optional"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
                className="fl-input tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="set-monthly-budget" className="mb-1.5 block text-sm font-medium">
                Monthly Budget (₹, optional)
              </label>
              <input
                id="set-monthly-budget"
                type="number"
                min="1"
                placeholder="Optional"
                value={monthlyLimit}
                onChange={(e) => setMonthlyLimit(e.target.value)}
                className="fl-input tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={savingBudget} className="fl-btn fl-btn-primary">
              <Save className="h-4 w-4" />
              {savingBudget ? 'Saving...' : 'Save Budget Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* Data Management */}
      <section className="fl-card p-5 space-y-5">
        <div className="border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
          <h2 className="text-base font-semibold">Data Management & Offline Backups</h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Export CSV/JSON files or manage account-scoped snapshots anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button type="button" onClick={handleExportCsv} className="fl-btn fl-btn-secondary justify-start">
            <FileSpreadsheet className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            Export Expenses as CSV
          </button>

          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="fl-btn fl-btn-secondary justify-start"
          >
            <Download className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            Export Complete JSON
          </button>

          <label className="fl-btn fl-btn-secondary cursor-pointer justify-start">
            <Upload className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            <span>Import JSON Backup</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportJson(e)}
              disabled={busyDataAction}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            disabled={busyDataAction}
            onClick={() => void handleCreateManualBackup()}
            className="fl-btn fl-btn-secondary justify-start"
          >
            <DatabaseBackup className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
            Create Manual Backup
          </button>

          <button
            type="button"
            disabled={busyDataAction || !backupMeta}
            onClick={() => setConfirmRestoreOpen(true)}
            className="fl-btn fl-btn-secondary justify-start"
          >
            <ArchiveRestore className="h-4 w-4" style={{ color: 'var(--warning)' }} />
            Restore from Backup
          </button>

          <button
            type="button"
            disabled={busyDataAction}
            onClick={() => setConfirmClearOpen(true)}
            className="fl-btn fl-btn-danger justify-start"
          >
            <Trash2 className="h-4 w-4" />
            Clear All Data
          </button>
        </div>

        {backupMeta && (
          <div
            className="rounded-xl border px-4 py-3 text-xs"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-secondary)',
            }}
          >
            Last manual snapshot: <strong style={{ color: 'var(--text-primary)' }}>{new Date(backupMeta.savedAt).toLocaleString()}</strong> ·{' '}
            {backupMeta.mealCount} meals, {backupMeta.expenseCount} expenses, {backupMeta.journalCount} journal entries.
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmLogoutOpen}
        onClose={() => setConfirmLogoutOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Sign Out of FoodLedger"
        description="Your cloud data stays safely stored in Supabase. Signing out clears your local browser cache until you sign back in."
        confirmLabel="Sign Out"
        destructive={false}
        loading={loggingOut}
      />

      <ConfirmDialog
        open={confirmRestoreOpen}
        onClose={() => setConfirmRestoreOpen(false)}
        onConfirm={handleRestoreManualBackup}
        title="Restore Manual Backup"
        description="Restoring from your saved snapshot will replace current meals, expenses, budgets, and journal entries with the snapshot contents."
        confirmLabel="Restore Snapshot"
        destructive={false}
        loading={busyDataAction}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={handleClearAllData}
        title="Clear All FoodLedger Data"
        description="This permanently deletes all planned meals, recorded expenses, and food journal entries from your account."
        confirmLabel="Clear All Data"
        loading={busyDataAction}
      />
    </div>
  );
}
