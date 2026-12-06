import { useState } from 'react';
import { MailCheck, Moon, RefreshCw } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/src/contexts/AuthContext';
import { useHaptics } from '@/src/hooks/useHaptics';

type AuthMode = 'signin' | 'signup' | 'reset';

export function AuthPage() {
  const {
    authReady,
    firebaseUser,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
  } = useAuth();
  const { trigger } = useHaptics();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#090912] flex items-center justify-center p-6">
        <div className="w-10 h-10 rounded-full border-2 border-[#A78BFA] border-t-transparent animate-spin" />
      </div>
    );
  }

  // Signed in & verified -> proceed to app
  if (firebaseUser && firebaseUser.emailVerified) {
    return <Navigate to="/" replace />;
  }

  // Signed in with unverified email/password -> friendly verification gate
  if (firebaseUser && !firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-[#090912] text-[#F4F1FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#171629] border border-white/10 p-6 sm:p-8 space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#A78BFA]/20 text-[#A78BFA] flex items-center justify-center">
            <MailCheck className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-semibold">Verify your email address</h1>
            <p className="text-sm text-[#E9D5FF]/75 leading-relaxed">
              We sent a verification link to <span className="text-[#F4F1FA] font-medium">{firebaseUser.email}</span>. Click the link in your inbox, then tap refresh below.
            </p>
          </div>
          {statusMessage && <p className="text-xs text-[#A78BFA]">{statusMessage}</p>}
          {authError && <p className="text-xs text-rose-300">{authError}</p>}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={async () => {
                trigger('selection');
                const ok = await refreshVerificationStatus();
                if (!ok) {
                  setStatusMessage('Not verified yet — please check your inbox and spam folder.');
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              I verified my email
            </button>
            <button
              type="button"
              onClick={async () => {
                trigger('tap');
                await resendVerificationEmail();
                setStatusMessage('Verification email resent.');
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-white/5 text-xs font-medium text-[#E9D5FF] hover:bg-white/10 min-h-[44px]"
            >
              Resend verification email
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full py-2 text-xs text-[#E9D5FF]/60 hover:text-[#F4F1FA]"
            >
              Sign out and use another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setStatusMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signInWithEmail(email, password);
      } else if (mode === 'signup') {
        await signUpWithEmail(email, password, displayName);
      } else {
        await sendPasswordReset(email);
        setStatusMessage('Password reset email sent. Check your inbox.');
      }
      trigger('success');
    } catch {
      trigger('error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090912] text-[#F4F1FA] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full rounded-2xl bg-[#171629] border border-white/10 p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#A78BFA]/20 text-[#A78BFA] flex items-center justify-center">
            <Moon className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-display">Moonlit Vibes</h1>
            <p className="text-xs text-[#E9D5FF]/65">100% free music discovery & local listening</p>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            trigger('selection');
            clearAuthError();
            setSubmitting(true);
            try {
              await signInWithGoogle();
              trigger('success');
            } catch {
              trigger('error');
            } finally {
              setSubmitting(false);
            }
          }}
          disabled={submitting}
          className="w-full py-3 px-4 rounded-xl bg-[#F4F1FA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] transition-colors flex items-center justify-center gap-2.5 min-h-[44px] disabled:opacity-50"
        >
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-[#E9D5FF]/45">
          <div className="h-px flex-1 bg-white/10" />
          <span>or with email</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs text-[#E9D5FF]/75 mb-1.5">
                Display name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA] min-h-[44px]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs text-[#E9D5FF]/75 mb-1.5">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA] min-h-[44px]"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs text-[#E9D5FF]/75 mb-1.5">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA] min-h-[44px]"
              />
            </div>
          )}

          {authError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 p-3 text-xs text-rose-200 leading-relaxed">
              {authError}
            </div>
          )}

          {statusMessage && (
            <div className="rounded-xl bg-[#A78BFA]/15 border border-[#A78BFA]/30 p-3 text-xs text-[#E9D5FF]">
              {statusMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] transition-colors min-h-[44px] disabled:opacity-50"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign in'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Send reset link'}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#E9D5FF]/70 pt-2 border-t border-white/5">
          {mode === 'signin' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  setMode('signup');
                }}
                className="hover:text-[#F4F1FA]"
              >
                Create an account
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  setMode('reset');
                }}
                className="hover:text-[#F4F1FA]"
              >
                Forgot password?
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setMode('signin');
              }}
              className="hover:text-[#F4F1FA]"
            >
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
