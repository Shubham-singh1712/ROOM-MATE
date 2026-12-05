import { SITE_CONFIG } from '@/config/site';

export function formatInr(amount: number): string {
  return `${SITE_CONFIG.currencySymbol}${amount.toLocaleString('en-IN')}`;
}

export function formatTimeShort(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }

  return new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);
}
