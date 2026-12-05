import { Badge } from '@/components/ui/Badge';

interface ShopStatusBadgeProps {
  isOpen: boolean;
  openingHours?: string;
  compact?: boolean;
}

export function ShopStatusBadge({
  isOpen,
  openingHours,
  compact = false,
}: ShopStatusBadgeProps) {
  return (
    <Badge tone={isOpen ? 'success' : 'danger'}>
      <span
        className={`h-2 w-2 rounded-full ${
          isOpen ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'
        }`}
        aria-hidden="true"
      />
      <span>{isOpen ? 'Open Now' : 'Closed'}</span>
      {!compact && openingHours ? (
        <span className="hidden sm:inline text-xs opacity-80">
          • {openingHours}
        </span>
      ) : null}
    </Badge>
  );
}
