import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';
import { exchangeGoogleCode } from '@/api/googleOAuth';

export function AuthCallbackPage() {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const started = useRef(false);

  useEffect(() => {
    // React StrictMode runs effects twice in development. A one-time code
    // must only be exchanged once.
    if (started.current) return;
    started.current = true;

    async function exchangeTokens() {
      try {
        const tokens = await exchangeGoogleCode();
        localStorage.setItem('accessToken', tokens.accessToken);
        localStorage.setItem('refreshToken', tokens.refreshToken);
        await refreshUser();
        if (!localStorage.getItem('accessToken')) throw new Error('Profile unavailable');
        navigate('/dashboard', { replace: true });
      } catch {
        navigate('/login?error=auth_failed', { replace: true });
      }
    }

    void exchangeTokens();
  }, [navigate, refreshUser]);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center gap-3" role="status">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Completing your Google sign-in…</p>
    </div>
  );
}
