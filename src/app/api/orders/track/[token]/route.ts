import { NextResponse, type NextRequest } from 'next/server';
import { getPublicOrderByTrackingToken } from '@/lib/data/orders';

export async function GET(
  _request: NextRequest,
  context: RouteContext<'/api/orders/track/[token]'>
) {
  const { token } = await context.params;
  if (!token || token.trim().length < 6) {
    return NextResponse.json(
      { error: 'Invalid tracking token.' },
      { status: 400 }
    );
  }

  const result = await getPublicOrderByTrackingToken(token);
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  if (!result.data) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  return NextResponse.json({
    order: result.data,
    source: result.source,
  });
}
