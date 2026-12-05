import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

type BadgeTone = 'neutral' | 'accent' | 'success' | 'danger' | 'warning';

interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-white/8 text-muted border-border-subtle',
  accent: 'bg-accent/15 text-accent border-accent/35',
  success: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  danger: 'bg-red-500/15 text-red-300 border-red-500/35',
  warning: 'bg-amber-500/15 text-amber-200 border-amber-500/35',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight',
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
