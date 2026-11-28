import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_STYLES: Record<BadgeTone, { bg: string; color: string; border: string }> = {
  neutral: {
    bg: 'var(--bg-secondary)',
    color: 'var(--text-secondary)',
    border: 'var(--border-color)',
  },
  success: {
    bg: 'var(--accent-muted)',
    color: 'var(--accent-primary)',
    border: 'color-mix(in srgb, var(--accent-primary) 35%, transparent)',
  },
  warning: {
    bg: 'var(--warning-muted)',
    color: 'var(--warning)',
    border: 'color-mix(in srgb, var(--warning) 35%, transparent)',
  },
  danger: {
    bg: 'var(--danger-muted)',
    color: 'var(--danger)',
    border: 'color-mix(in srgb, var(--danger) 35%, transparent)',
  },
  info: {
    bg: 'rgba(96, 165, 250, 0.14)',
    color: '#60a5fa',
    border: 'rgba(96, 165, 250, 0.35)',
  },
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  const s = TONE_STYLES[tone];
  return (
    <span
      style={{
        backgroundColor: s.bg,
        color: s.color,
        borderColor: s.border,
      }}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${className}`}
    >
      {children}
    </span>
  );
}
