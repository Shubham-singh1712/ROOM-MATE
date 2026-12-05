'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Home,
  PackageSearch,
  RefreshCw,
  Store,
} from 'lucide-react';
import { SampleDataNotice } from '@/components/shared/SampleDataNotice';
import { useStorefront } from '@/components/storefront/StorefrontProvider';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { isProductOrderable } from '@/lib/orders/workflow';
import type { ProductCategory } from '@/types';
import { CategoryFilter } from './CategoryFilter';
import { HeroSection } from './HeroSection';
import { ProductCard } from './ProductCard';
import { ProductSearch } from './ProductSearch';

export function StorefrontCatalog() {
  const {
    shops,
    shop,
    selectedShopId,
    setSelectedShopId,
    products,
    source,
    error,
    isRefreshing,
    refreshStorefront,
  } = useStorefront();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<
    ProductCategory | 'all'
  >('all');

  const shopMap = useMemo(
    () => new Map(shops.map((entry) => [entry.id, entry])),
    [shops]
  );

  const availableProducts = useMemo(
    () => products.filter((item) => isProductOrderable(item)),
    [products]
  );

  const scopedProducts = useMemo(() => {
    const base =
      selectedShopId === 'all'
        ? products
        : products.filter((p) => p.shopId === selectedShopId);

    // Keep available items first while preserving Sold Out cards in the catalog
    return [...base].sort((a, b) => {
      const aOk = isProductOrderable(a) ? 0 : 1;
      const bOk = isProductOrderable(b) ? 0 : 1;
      return aOk - bOk;
    });
  }, [products, selectedShopId]);

  const scopedAvailableCount = useMemo(() => {
    if (selectedShopId === 'all') return availableProducts.length;
    return availableProducts.filter((p) => p.shopId === selectedShopId).length;
  }, [availableProducts, selectedShopId]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return scopedProducts.filter((product) => {
      const matchesCategory =
        selectedCategory === 'all' || product.category === selectedCategory;
      const matchesQuery =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [scopedProducts, searchQuery, selectedCategory]);

  if (error) {
    return (
      <EmptyState
        icon={<AlertTriangle className="h-6 w-6" aria-hidden="true" />}
        title="Unable to load storefront"
        description={error}
        action={
          <Button
            variant="secondary"
            onClick={() => void refreshStorefront()}
            disabled={isRefreshing}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {isRefreshing ? 'Retrying...' : 'Try Again'}
          </Button>
        }
      />
    );
  }

  if (!shop || shops.length === 0) {
    return (
      <EmptyState
        icon={<Store className="h-6 w-6" aria-hidden="true" />}
        title="No stores open yet"
        description="No hostel convenience stores are active right now. Check back soon once stores open for the night."
      />
    );
  }

  return (
    <div className="space-y-6">
      <HeroSection shop={shop} availableCount={scopedAvailableCount} />

      <div className="flex flex-col gap-1.5 rounded-2xl border border-border-subtle bg-surface px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-foreground">
          <Home className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span className="font-semibold">
            Room delivery available on orders above ₹80.
          </span>
        </div>
        <span className="text-muted">
          Orders of ₹80 or less are available for self pickup.
        </span>
      </div>

      {source === 'sample' ? (
        <SampleDataNotice
          label="Demonstration Storefront — Sample Products"
          description="Supabase environment variables are not configured yet. Showing local sample products until .env.local is populated."
        />
      ) : null}

      {shops.length > 1 ? (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setSelectedShopId('all')}
            className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${selectedShopId === 'all'
              ? 'border-accent bg-accent text-[#202020]'
              : 'border-border-subtle bg-card text-muted hover:text-foreground'
              }`}
          >
            All Stores ({shops.length})
          </button>
          {shops.map((entry) => {
            const active = selectedShopId === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelectedShopId(entry.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${active
                  ? 'border-accent bg-accent text-[#202020]'
                  : 'border-border-subtle bg-card text-muted hover:text-foreground'
                  }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${entry.isOpen ? 'bg-emerald-400' : 'bg-red-400'
                    }`}
                  aria-hidden="true"
                />
                <span>{entry.name}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <section id="catalog" className="space-y-5 scroll-mt-20">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Night Catalog
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              {filteredProducts.length}{' '}
              {filteredProducts.length === 1 ? 'item' : 'items'} available
            </p>
          </div>
          <ProductSearch value={searchQuery} onChange={setSearchQuery} />
        </div>

        <CategoryFilter
          selected={selectedCategory}
          onSelect={setSelectedCategory}
        />

        {scopedProducts.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="h-6 w-6" aria-hidden="true" />}
            title="No available products yet"
            description="The seller hasn't published any available items yet. Check back soon!"
          />
        ) : filteredProducts.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="h-6 w-6" aria-hidden="true" />}
            title="No matching snacks found"
            description="Try clearing your search or switching back to All Items."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 sm:gap-5">
            {filteredProducts.map((product) => {
              const owningShop = shopMap.get(product.shopId) ?? shop;
              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  shopIsOpen={owningShop.isOpen}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
