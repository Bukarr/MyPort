import { ArrowLeft, Loader2, Lock, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import {
  loginAdminWithGoogle,
  logoutAdmin,
  type AdminSessionState,
} from '../../utils/cmsStorage';

interface AdminAuthGateProps {
  session: AdminSessionState;
  onAuthenticated: (nextSession: AdminSessionState) => void;
  onReturnHome: () => void;
}

export function AdminAuthGate({
  session,
  onAuthenticated,
  onReturnHome,
}: AdminAuthGateProps) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isUnauthorized = Boolean(session.isUnauthorized && session.signedInEmail);

  const handleGoogleSignIn = async () => {
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const next = await loginAdminWithGoogle();
      onAuthenticated(next);
      if (next.isUnauthorized) {
        setError(
          `Signed in as ${next.signedInEmail}, which is not authorized to edit this portfolio.`
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Google sign-in failed.';
      if (message.includes('auth/popup-closed-by-user')) {
        setError('Sign-in popup was closed before completing.');
      } else if (message.includes('auth/unauthorized-domain')) {
        setError(
          'This domain is not yet allowlisted in Firebase Authentication Authorized Domains.'
        );
      } else {
        setError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      await logoutAdmin();
      onAuthenticated({
        authenticated: false,
        needsSetup: false,
        adminEmail: session.adminEmail,
        isUnauthorized: false,
        signedInEmail: null,
        uid: null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12 text-ink">
      <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-7 md:p-8">
        <div className="flex items-center justify-between border-b border-hairline pb-4">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-canvas text-accent">
              {isUnauthorized ? (
                <ShieldAlert className="h-4 w-4 text-danger" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="font-mono text-[11px] text-accent">
                Cloud Studio Access
              </p>
              <h1 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
                {isUnauthorized ? 'Access Restricted' : 'Administrator Sign In'}
              </h1>
            </div>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-ink-secondary">
          {isUnauthorized
            ? `You are currently signed in with ${session.signedInEmail}. Only the authorized studio account (${session.adminEmail}) can manage and publish portfolio content.`
            : `Sign in with Google using ${session.adminEmail} to publish, edit, and sync portfolio items permanently across every browser and device.`}
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-danger/50 bg-danger/10 px-3.5 py-2.5 text-xs text-ink"
          >
            {error}
          </div>
        )}

        <div className="mt-6 space-y-3">
          {isUnauthorized ? (
            <button
              type="button"
              disabled={isSubmitting}
              data-testid="admin-switch-account-button"
              onClick={() => void handleSwitchAccount()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Sign Out &amp; Switch Account</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isSubmitting}
              data-testid="admin-google-signin-button"
              onClick={() => void handleGoogleSignIn()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-canvas transition-colors hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isSubmitting ? 'Signing in...' : 'Sign in with Google'}
              </span>
            </button>
          )}
        </div>

        <div className="mt-5 flex items-center gap-2 border-t border-hairline pt-4 font-mono text-[11px] text-ink-muted">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
          <span>Protected by Firebase Authentication &amp; Firestore Rules.</span>
        </div>

        <button
          type="button"
          onClick={onReturnHome}
          className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs text-ink-secondary transition-colors hover:text-accent cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Return to public portfolio</span>
        </button>
      </div>
    </div>
  );
}
