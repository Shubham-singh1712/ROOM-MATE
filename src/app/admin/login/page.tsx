
'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, KeyRound, ShieldAlert, UserPlus } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { getSupabasePublicEnv } from '@/lib/supabase/env';

type AuthMode = 'login' | 'register';

export default function AdminLoginPage() {
  const router = useRouter();
  const { isConfigured } = getSupabasePublicEnv();
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (!isConfigured) {
      setErrorMessage(
        'Supabase Auth credentials are not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.'
      );
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage('Unable to initialize Supabase browser client.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Email and password are required.');
      return;
    }

    if (mode === 'register') {
      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        const nextParam =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search).get('next')
            : null;
        const target =
          nextParam &&
          nextParam.startsWith('/admin') &&
          !nextParam.startsWith('/admin/login')
            ? nextParam
            : '/admin';
        router.push(target);
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }

        if (data.session) {
          router.push('/admin');
          router.refresh();
          return;
        }

        setInfoMessage(
          'Seller account created! Check your email to confirm your address, then sign in to create your shop.'
        );
        setMode('login');
        setPassword('');
        setConfirmPassword('');
      }
    } catch {
      setErrorMessage('Unexpected authentication error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo subtitle="Seller Portal" />
          <Badge tone={isConfigured ? 'success' : 'warning'}>
            {isConfigured ? 'Supabase Ready' : 'Auth Not Configured'}
          </Badge>
        </div>

        <Card className="space-y-5 p-6 sm:p-7">
          <div className="grid grid-cols-2 rounded-xl border border-border-subtle bg-[#1b1b1b] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-accent text-[#151515]'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMessage(null);
                setInfoMessage(null);
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-accent text-[#151515]'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Register Seller
            </button>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {mode === 'login' ? 'Seller Sign In' : 'Create Seller Account'}
            </h1>
            <p className="text-sm text-muted">
              {mode === 'login'
                ? 'Sign in to manage your ROOMMART shop, catalog, and orders.'
                : 'Register with your email to launch your hostel convenience shop.'}
            </p>
          </div>

          {!isConfigured ? (
            <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                Live authentication is not active yet because Supabase
                environment variables are blank in .env.local.
              </p>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="seller-email"
              type="email"
              label="Seller Email"
              placeholder="seller@roommart.store"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
            <Input
              id="seller-password"
              type="password"
              label="Password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              required
            />

            {mode === 'register' ? (
              <Input
                id="seller-confirm-password"
                type="password"
                label="Confirm Password"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            ) : null}

            {infoMessage ? (
              <p
                role="status"
                className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200"
              >
                {infoMessage}
              </p>
            ) : null}

            {errorMessage ? (
              <p
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200"
              >
                {errorMessage}
              </p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={isSubmitting || !isConfigured}
            >
              {mode === 'login' ? (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isSubmitting
                  ? mode === 'login'
                    ? 'Signing In...'
                    : 'Creating Account...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Register & Continue'}
              </span>
            </Button>
          </form>

          <div className="flex items-center justify-between border-t border-border-subtle pt-4 text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-muted hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Storefront
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
