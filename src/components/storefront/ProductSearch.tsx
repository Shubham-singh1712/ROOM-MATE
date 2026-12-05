'use client';

import { Search, X } from 'lucide-react';

interface ProductSearchProps {
  value: string;
  onChange: (nextValue: string) => void;
}

export function ProductSearch({ value, onChange }: ProductSearchProps) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <label htmlFor="product-search" className="sr-only">
        Search products
      </label>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <input
        id="product-search"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search Maggi, Lays, Cola..."
        className="h-11 w-full rounded-xl border border-border-subtle bg-card pl-10 pr-9 text-sm text-foreground placeholder:text-muted/80 shadow-[0_1px_2px_rgba(36,36,36,0.04)] transition-colors focus:border-foreground/40 focus:outline-none focus:ring-2 focus:ring-accent/35"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-foreground cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
