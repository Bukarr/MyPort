import { ArrowLeft, KeyRound, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  loginAdmin,
  setupAdminPassword,
  type AdminSessionState,
} from '../../utils/cmsStorage';
import { validateAdminPasswordStrength } from '../../utils/cmsValidation';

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
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSetup = session.needsSetup;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;
    setError(null);

    if (isSetup) {
      const strengthError = validateAdminPasswordStrength(password);
      if (strengthError) {
        setError(strengthError);
        return;
      }
      if (password.trim() !== confirmPassword.trim()) {
        setError('Passwords do not match.');
        return;
      }
    } else if (!password.trim()) {
      setError('Enter your administrator password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const next = isSetup
        ? await setupAdminPassword(password.trim(), confirmPassword.trim())
        : await loginAdmin(password.trim());
      setPassword('');
      setConfirmPassword('');
      onAuthenticated(next);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Authentication failed.'
      );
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
              {isSetup ? (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="font-mono text-[11px] text-accent">
                Private Studio Access
              </p>
              <h1 className="font-display text-lg font-semibold tracking-[-0.015em] text-ink">
                {isSetup ? 'Set Admin Password' : 'Administrator Sign In'}
              </h1>
            </div>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-ink-secondary">
          {isSetup
            ? `First-time configuration for ${session.adminEmail}. Choose a private password (at least 8 characters) to protect portfolio uploads and edits.`
            : `Authenticated access required for ${session.adminEmail} to publish, update, or remove portfolio items.`}
        </p>

        {error && (
          <div
            role="alert"
            data-testid="admin-auth-error"
            className="mt-4 rounded-lg border border-danger/50 bg-danger/10 px-3.5 py-2.5 text-xs text-ink"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-5 space-y-4"
          data-testid={isSetup ? 'admin-setup-form' : 'admin-login-form'}
        >
          <div>
            <label
              htmlFor="admin-password-input"
              className="block font-mono text-xs text-ink-secondary"
            >
              {isSetup ? 'New Admin Password' : 'Admin Password'}
            </label>
            <input
              id="admin-password-input"
              data-testid="admin-password-input"
              type="password"
              autoComplete={isSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
              placeholder="Enter private passcode"
              className="mt-2 min-h-[44px] w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          {isSetup && (
            <div>
              <label
                htmlFor="admin-confirm-password-input"
                className="block font-mono text-xs text-ink-secondary"
              >
                Confirm Password
              </label>
              <input
                id="admin-confirm-password-input"
                data-testid="admin-confirm-password-input"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Re-enter password"
                className="mt-2 min-h-[44px] w-full rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            data-testid="admin-auth-submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-xs font-medium text-canvas transition-colors duration-150 hover:bg-accent hover:text-accent-ink cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Verifying...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isSetup
                    ? 'Save Password & Enter Studio'
                    : 'Sign In to Admin Dashboard'}
                </span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-hairline pt-4">
          <button
            type="button"
            onClick={onReturnHome}
            className="inline-flex items-center gap-1.5 font-mono text-xs text-ink-muted transition-colors hover:text-ink cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Return to public portfolio</span>
          </button>
        </div>
      </div>
    </div>
  );
}
