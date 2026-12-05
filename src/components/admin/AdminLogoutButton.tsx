'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export function AdminLogoutButton() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleLogout = async () => {
    setIsSigningOut(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.push('/admin/login');
      router.refresh();
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void handleLogout()}
      disabled={isSigningOut}
    >
      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{isSigningOut ? 'Signing Out...' : 'Sign Out'}</span>
    </Button>
  );
}
