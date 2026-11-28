import {
  BarChart3,
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  ReceiptIndianRupee,
  Settings,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavItemConfig {
  path: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { path: '/', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { path: '/planner', label: 'Meal Planner', shortLabel: 'Planner', icon: CalendarDays },
  { path: '/expenses', label: 'Expenses', shortLabel: 'Expenses', icon: ReceiptIndianRupee },
  { path: '/budget', label: 'Budget', shortLabel: 'Budget', icon: Wallet },
  { path: '/analytics', label: 'Analytics', shortLabel: 'Analytics', icon: BarChart3 },
  { path: '/journal', label: 'Food Journal', shortLabel: 'Journal', icon: BookOpen },
  { path: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];
