'use client';

import { PRODUCT_CATEGORIES } from '@/config/site';
import type { ProductCategory } from '@/types';
import { cn } from '@/lib/utils/cn';

interface CategoryFilterProps {
  selected: ProductCategory | 'all';
  onSelect: (category: ProductCategory | 'all') => void;
}

export function CategoryFilter({ selected, onSelect }: CategoryFilterProps) {
  return (
    <div
      role="tablist"
      aria-label="Product categories"
      className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
    >
      {PRODUCT_CATEGORIES.map((category) => {
        const isActive = selected === category.id;
        return (
          <button
            key={category.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onSelect(category.id)}
            className={cn(
              'shrink-0 rounded-full border px-4 py-2 text-xs font-semibold tracking-wide transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70',
              isActive
                ? 'border-accent bg-accent text-[#242424]'
                : 'border-border-subtle bg-card text-muted hover:border-foreground/25 hover:text-foreground'
            )}
          >
            {category.label}
          </button>
        );
      })}
    </div>
  );
}
