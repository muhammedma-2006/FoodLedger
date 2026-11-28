import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, UtensilsCrossed, X } from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { useAuth } from '../../contexts/AuthContext';
import { NAV_ITEMS } from './navItems';

interface MobileNavProps {
  drawerOpen: boolean;
  onCloseDrawer: () => void;
}

export function MobileNav({ drawerOpen, onCloseDrawer }: MobileNavProps) {
  const { settings } = useFoodLedger();
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const bottomItems = NAV_ITEMS.slice(0, 5); // Home, Planner, Expenses, Budget, Analytics

  const displayName = profile?.fullName || settings.profileLabel;

  const handleMobileLogout = async () => {
    await logout();
    onCloseDrawer();
    navigate('/login', { replace: true });
  };

  return (
    <>
      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t md:hidden"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-color)',
        }}
      >
        {bottomItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium"
              style={({ isActive }) => ({
                color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
              })}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0"
            style={{ backgroundColor: 'var(--backdrop)' }}
            onClick={onCloseDrawer}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile full navigation"
            className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r p-4 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-sidebar)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--border-color)' }}>
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--accent-muted)',
                    borderColor: 'color-mix(in srgb, var(--accent-primary) 35%, transparent)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <UtensilsCrossed className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">{displayName}</div>
                  <div className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {user?.email ?? settings.appName}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                style={{
                  borderColor: 'var(--border-color)',
                  backgroundColor: 'var(--bg-secondary)',
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === '/'}
                    onClick={onCloseDrawer}
                    className="flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium"
                    style={({ isActive }) => ({
                      backgroundColor: isActive ? 'var(--accent-muted)' : 'transparent',
                      color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
                    })}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
              <button
                type="button"
                onClick={() => void handleMobileLogout()}
                className="fl-btn fl-btn-danger w-full"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
