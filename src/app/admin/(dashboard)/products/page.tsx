'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import Image from 'next/image';
import {
  Minus,
  Package,
  Pencil,
  Plus,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  useAdminShop,
  type ProductInput,
} from '@/components/admin/AdminProvider';
import { SampleDataNotice } from '@/components/shared/SampleDataNotice';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { PRODUCT_CATEGORIES } from '@/config/site';
import { formatStockLabel, isProductOrderable } from '@/lib/orders/workflow';
import { formatInr } from '@/lib/utils/format';
import type { Product, ProductCategory } from '@/types';

const CATEGORY_OPTIONS = PRODUCT_CATEGORIES.filter((c) => c.id !== 'all') as Array<{
  id: ProductCategory;
  label: string;
}>;

const EMPTY_FORM: ProductInput = {
  name: '',
  description: '',
  price: 20,
  category: 'snacks',
  unitLabel: '1 pack',
  imageUrl: null,
  imagePath: null,
  isAvailable: true,
  stockQuantity: null,
  isPopular: false,
};

export default function AdminProductsPage() {
  const {
    products,
    source,
    isMutating,
    actionError,
    clearActionError,
    toggleProductAvailability,
    createProduct,
    updateProduct,
    deleteProduct,
    uploadProductImage,
  } = useAdminShop();

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductInput>(EMPTY_FORM);
  const [stockInput, setStockInput] = useState('');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openCreateForm = () => {
    clearActionError();
    setUploadNotice(null);
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setStockInput('');
    setFormOpen(true);
  };

  const openEditForm = (product: Product) => {
    clearActionError();
    setUploadNotice(null);
    setEditingProduct(product);
    setForm({
      name: product.name,
      description: product.description,
      price: product.priceInr,
      category: product.category,
      unitLabel: product.unitLabel,
      imageUrl: product.imageUrl,
      imagePath: product.imagePath,
      isAvailable: product.isAvailable,
      stockQuantity: product.stockQuantity,
      isPopular: Boolean(product.isPopular),
    });
    setStockInput(
      product.stockQuantity !== null && product.stockQuantity !== undefined
        ? String(product.stockQuantity)
        : ''
    );
    setFormOpen(true);
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploadNotice(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setUploadNotice('Please select a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadNotice('Image must be 2 MB or smaller.');
      return;
    }

    const uploaded = await uploadProductImage(file);
    if (uploaded) {
      setForm((prev) => ({
        ...prev,
        imageUrl: uploaded.imageUrl,
        imagePath: uploaded.imagePath,
      }));
      setUploadNotice('Image uploaded to Supabase Storage.');
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedStock = stockInput.trim();
    const parsedStock =
      trimmedStock === ''
        ? null
        : Math.max(0, Number.parseInt(trimmedStock, 10) || 0);

    const payload: ProductInput = {
      ...form,
      stockQuantity: parsedStock,
      isAvailable:
        parsedStock === 0
          ? false
          : editingProduct?.stockQuantity === 0 && parsedStock !== null && parsedStock > 0
            ? true
            : form.isAvailable,
    };

    const ok = editingProduct
      ? await updateProduct(editingProduct.id, payload)
      : await createProduct(payload);

    if (ok) {
      setFormOpen(false);
      setEditingProduct(null);
      setForm(EMPTY_FORM);
      setStockInput('');
    }
  };

  const handleStepStock = async (product: Product, delta: number) => {
    if (source === 'sample') return;
    const current = product.stockQuantity ?? 0;
    const nextStock = Math.max(0, current + delta);
    if (nextStock === current && product.stockQuantity !== null) return;

    await updateProduct(product.id, {
      stockQuantity: nextStock,
      isAvailable: nextStock > 0,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Products
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage catalog pricing, images, and real-time stock availability.
          </p>
        </div>

        <Button onClick={openCreateForm} disabled={source === 'sample'}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Product
        </Button>
      </div>

      {source === 'sample' ? (
        <SampleDataNotice
          label="Product Catalog — Sample Mode"
          description="Toggle availability locally below. Add/Edit/Delete and Supabase Storage image uploads unlock once .env.local is configured."
        />
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={clearActionError}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {formOpen ? (
        <Card className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <h2 className="text-base font-semibold text-foreground">
              {editingProduct
                ? `Edit "${editingProduct.name}"`
                : 'Add New Product'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close product form"
              className="rounded-lg p-1 text-muted hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <Input
              id="prod-name"
              label="Product Name *"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Maggi"
              required
            />
            <Input
              id="prod-price"
              type="number"
              min="0"
              step="1"
              label="Price (₹) *"
              value={String(form.price)}
              onChange={(e) =>
                setForm((p) => ({ ...p, price: Number(e.target.value) }))
              }
              required
            />

            <div className="space-y-1.5">
              <label
                htmlFor="prod-category"
                className="block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Category
              </label>
              <select
                id="prod-category"
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    category: e.target.value as ProductCategory,
                  }))
                }
                className="h-11 w-full rounded-xl border border-border-subtle bg-[#1b1b1b] px-3.5 text-sm text-foreground focus:border-accent focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <Input
              id="prod-unit"
              label="Unit Label"
              value={form.unitLabel}
              onChange={(e) =>
                setForm((p) => ({ ...p, unitLabel: e.target.value }))
              }
              placeholder="e.g. 70g single pack"
            />

            <div className="sm:col-span-2">
              <Input
                id="prod-stock"
                type="number"
                min="0"
                step="1"
                label="Available Quantity"
                value={stockInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === '') {
                    setStockInput('');
                    return;
                  }
                  const num = Number.parseInt(raw, 10);
                  setStockInput(Number.isNaN(num) ? '' : String(Math.max(0, num)));
                }}
                placeholder="e.g. 10 (or leave blank for untracked availability)"
                hint="Setting quantity to 0 automatically marks the item Sold Out. Negative quantities are blocked."
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label
                htmlFor="prod-description"
                className="block text-xs font-medium uppercase tracking-wider text-muted"
              >
                Description
              </label>
              <textarea
                id="prod-description"
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Brief item description..."
                className="w-full rounded-xl border border-border-subtle bg-[#1b1b1b] p-3 text-sm text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label className="block text-xs font-medium uppercase tracking-wider text-muted">
                Product Image (JPEG / PNG / WebP, max 2 MB)
              </label>
              <div className="flex flex-wrap items-center gap-4">
                {form.imageUrl ? (
                  <div className="relative h-16 w-16 overflow-hidden rounded-xl border border-border-subtle bg-[#1b1b1b]">
                    <Image
                      src={form.imageUrl}
                      alt="Product image preview"
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>
                ) : null}

                <label className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-[#1b1b1b] px-4 py-2.5 text-xs font-medium text-foreground hover:border-accent/60 cursor-pointer">
                  <UploadCloud className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span>{form.imageUrl ? 'Replace Image' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleFileChange(e)}
                    className="sr-only"
                    disabled={isMutating}
                  />
                </label>

                {form.imageUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        imageUrl: null,
                        imagePath: null,
                      }))
                    }
                    className="text-xs text-red-400 hover:underline cursor-pointer"
                  >
                    Remove Image
                  </button>
                ) : null}

                {uploadNotice ? (
                  <span className="text-xs text-accent">{uploadNotice}</span>
                ) : null}
              </div>
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-4">
              <label className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPopular}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, isPopular: e.target.checked }))
                  }
                  className="accent-accent"
                />
                Highlight as Popular
              </label>

              <div className="flex items-center gap-2.5">
                <Button
                  variant="ghost"
                  onClick={() => setFormOpen(false)}
                  disabled={isMutating}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isMutating}>
                  {isMutating
                    ? 'Saving...'
                    : editingProduct
                      ? 'Save Changes'
                      : 'Create Product'}
                </Button>
              </div>
            </div>
          </form>
        </Card>
      ) : null}

      {products.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" aria-hidden="true" />}
          title="No products yet"
          description="Add your first hostel snack or drink to publish it on the storefront."
          action={
            <Button onClick={openCreateForm} disabled={source === 'sample'}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add First Product
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3">
          {products.map((product) => {
            const isConfirmingDelete = confirmDeleteId === product.id;

            return (
              <Card
                key={product.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-[#1b1b1b]">
                    {product.imageUrl ? (
                      <Image
                        src={product.imageUrl}
                        alt={product.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted">
                        <Package
                          className="h-6 w-6 opacity-40"
                          aria-hidden="true"
                        />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-semibold text-foreground sm:text-base">
                        {product.name}
                      </h2>
                      <Badge tone="neutral" className="capitalize">
                        {product.category}
                      </Badge>
                      <Badge
                        tone={isProductOrderable(product) ? 'success' : 'danger'}
                      >
                        {formatStockLabel(product)}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted">
                      {product.unitLabel} •{' '}
                      <span className="font-mono font-semibold text-accent">
                        {formatInr(product.priceInr)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  {isConfirmingDelete ? (
                    <>
                      <span className="text-xs font-medium text-red-300">
                        Delete product?
                      </span>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={isMutating}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          void deleteProduct(product.id);
                        }}
                      >
                        Yes, Delete
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isMutating}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <>
                      {source !== 'sample' && product.stockQuantity !== null ? (
                        <div className="inline-flex items-center rounded-lg border border-border-subtle bg-[#1b1b1b] p-0.5">
                          <button
                            type="button"
                            disabled={isMutating || product.stockQuantity <= 0}
                            onClick={() => void handleStepStock(product, -1)}
                            aria-label={`Decrease ${product.name} available quantity`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-foreground hover:bg-white/10 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="min-w-9 px-1 text-center font-mono text-xs font-semibold text-foreground tabular-nums">
                            {product.stockQuantity}
                          </span>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => void handleStepStock(product, 1)}
                            aria-label={`Increase ${product.name} available quantity`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-accent hover:bg-white/10 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : null}
                      <Button
                        variant={product.isAvailable ? 'secondary' : 'primary'}
                        size="sm"
                        disabled={
                          isMutating ||
                          (!product.isAvailable && product.stockQuantity === 0)
                        }
                        onClick={() => void toggleProductAvailability(product)}
                      >
                        {product.isAvailable ? 'Mark Sold Out' : 'Mark Available'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={source === 'sample' || isMutating}
                        onClick={() => openEditForm(product)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={source === 'sample' || isMutating}
                        onClick={() => setConfirmDeleteId(product.id)}
                        aria-label={`Delete ${product.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
