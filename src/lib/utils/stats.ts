import type { DashboardStats, Order, Product } from '@/types';

export function computeDashboardStats(
  orders: Order[],
  products: Product[]
): DashboardStats {
  const todayKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
  }).format(new Date());

  const todaysOrders = orders.filter((order) => {
    const orderDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
    }).format(new Date(order.createdAt));
    return orderDay === todayKey;
  });

  const todayRevenueInr = todaysOrders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalAmountInr, 0);

  const pendingOrdersCount = orders.filter(
    (o) =>
      o.status === 'pending' ||
      o.status === 'accepted' ||
      o.status === 'preparing'
  ).length;

  return {
    todayOrdersCount: todaysOrders.length,
    todayRevenueInr,
    pendingOrdersCount,
    availableProductsCount: products.filter((p) => p.isAvailable).length,
    totalProductsCount: products.length,
  };
}
