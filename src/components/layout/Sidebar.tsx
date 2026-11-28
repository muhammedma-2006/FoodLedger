import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, UtensilsCrossed } from 'lucide-react';
import { useFoodLedger } from '../../app/providers';
import { NAV_ITEMS } from './navItems';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const { settings, openExpenseModal, todayKey } = useFoodLedger();

  return (
    <aside
      aria-label="Primary navigation"
      className={`hidden md:flex md:flex-col md:shrink-0 border-r transition-all duration-200 ${
        collapsed ? 'md:w-[76px]' : 'md:w-64'
      }`}
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderColor: 'var(--border-color)',
      }}
    >
      <div
        className="flex h-16 items-center justify-between border-b px-4"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <NavLink
          to="/"
          className="flex min-w-0 items-center gap-2.5 font-semibold tracking-tight"
        >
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
          {!collapsed && (
            <span className="truncate text-base font-bold">{settings.appName}</span>
          )}
        </NavLink>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors hover:opacity-80"
          style={{
            borderColor: 'var(--border-color)',
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-secondary)',
          }}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  collapsed ? 'justify-center px-0' : ''
                } ${isActive ? 'fl-nav-active' : ''}`
              }
              style={({ isActive }) => ({
                backgroundColor: isActive ? 'var(--accent-muted)' : 'transparent',
                color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
                border: isActive
                  ? '1px solid color-mix(in srgb, var(--accent-primary) 32%, transparent)'
                  : '1px solid transparent',
              })}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t p-3" style={{ borderColor: 'var(--border-color)' }}>
        <button
          type="button"
          onClick={() => openExpenseModal({ defaultDate: todayKey })}
          title="Quick Record Expense (Alt+E)"
          className={`fl-btn fl-btn-primary w-full ${collapsed ? '!px-0' : ''}`}
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Record Expense</span>}
        </button>
      </div>
    </aside>
  );
}
