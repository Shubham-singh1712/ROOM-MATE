import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function Card({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-border-subtle bg-card shadow-[0_1px_2px_rgba(0,0,0,0.2)]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
