import { Suspense } from 'react';
import { ProductDetailView } from '@/components/storefront/ProductDetailView';

async function ProductContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductDetailView productId={id} />;
}

export default function ProductPage(props: PageProps<'/product/[id]'>) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-subtle bg-surface p-8 text-sm text-muted">
          Loading product details...
        </div>
      }
    >
      <ProductContent params={props.params} />
    </Suspense>
  );
}
