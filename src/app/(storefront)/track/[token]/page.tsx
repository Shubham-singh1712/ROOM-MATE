import { Suspense } from 'react';
import { connection } from 'next/server';
import { OrderTrackView } from '@/components/storefront/OrderTrackView';
import { getPublicOrderByTrackingToken } from '@/lib/data/orders';
import { hashTrackingToken } from '@/lib/utils/tracking';

async function TrackContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();

  const { token } = await params;
  const result = await getPublicOrderByTrackingToken(token);
  const channelKey = hashTrackingToken(token);

  return (
    <OrderTrackView
      token={token}
      channelKey={channelKey}
      initialOrder={result.data}
      source={result.source}
      initialError={result.error}
    />
  );
}

export default function TrackOrderPage(props: PageProps<'/track/[token]'>) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-subtle bg-surface p-8 text-sm text-muted">
          Loading order tracking status...
        </div>
      }
    >
      <TrackContent params={props.params} />
    </Suspense>
  );
}
