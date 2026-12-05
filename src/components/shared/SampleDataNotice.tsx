import { Database } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

interface SampleDataNoticeProps {
  label?: string;
  description?: string;
  className?: string;
}

export function SampleDataNotice({
  label = 'Demo Mode — Sample Data',
  description = 'Displaying local demonstration data. Connect Supabase credentials in .env.local to enable live persistence.',
  className,
}: SampleDataNoticeProps) {
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-3 rounded-xl border border-accent/55 bg-accent/18 px-3.5 py-2.5 text-xs text-foreground',
        className
      )}
    >
      <Database
        className="mt-0.5 h-4 w-4 shrink-0 text-foreground"
        aria-hidden="true"
      />
      <div className="space-y-0.5">
        <p className="font-semibold text-foreground">{label}</p>
        <p className="text-muted leading-relaxed">{description}</p>
      </div>
    </div>
  );
}
