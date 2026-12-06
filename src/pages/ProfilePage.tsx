import { useState } from 'react';
import { Check, LogOut, Smartphone, Sparkles, Volume2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/src/contexts/AuthContext';
import { useHaptics } from '@/src/hooks/useHaptics';
import {
  updateHapticsPreference,
  updateUserDisplayName,
} from '@/src/services/firebase/userService';
import { listProviderCapabilities } from '@/src/services/music-providers';
import { usePreferencesStore } from '@/src/stores/usePreferencesStore';

export function ProfilePage() {
  const { firebaseUser, userProfile, preferences, logout, refreshUserData } = useAuth();
  const { hapticsEnabled, supported, trigger } = useHaptics();
  const setHapticsEnabled = usePreferencesStore((s) => s.setHapticsEnabled);
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(userProfile?.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);

  const providers = listProviderCapabilities();

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !displayName.trim()) return;
    setSavingName(true);
    try {
      await updateUserDisplayName(firebaseUser.uid, displayName);
      await refreshUserData();
      setNameSaved(true);
      trigger('success');
      window.setTimeout(() => setNameSaved(false), 2500);
    } finally {
      setSavingName(false);
    }
  };

  const handleToggleHaptics = async () => {
    const next = !hapticsEnabled;
    setHapticsEnabled(next);
    if (next) {
      // Trigger direct pattern when turning on
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([12, 24, 18]);
      }
    }
    if (firebaseUser) {
      await updateHapticsPreference(firebaseUser.uid, next);
    }
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold">Profile &amp; Settings</h1>
        <p className="text-xs text-[#E9D5FF]/65 mt-1">
          100% free · Every feature is unlocked for your account
        </p>
      </div>

      {/* Account Identity */}
      <section className="rounded-2xl bg-[#171629] border border-white/10 p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Account</h2>
            <p className="text-xs text-[#E9D5FF]/65">{firebaseUser?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              trigger('tap');
              void logout();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-[#E9D5FF] min-h-[42px]"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>

        <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <input
            type="text"
            maxLength={80}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Display name"
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA] min-h-[44px]"
          />
          <button
            type="submit"
            disabled={savingName}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#A78BFA] text-[#090912] text-xs font-semibold hover:bg-[#E9D5FF] min-h-[44px]"
          >
            {nameSaved && <Check className="w-4 h-4" />}
            {savingName ? 'Saving...' : nameSaved ? 'Saved' : 'Save Name'}
          </button>
        </form>
      </section>

      {/* Haptic Feedback Setting */}
      <section className="rounded-2xl bg-[#171629] border border-white/10 p-6 flex items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#A78BFA]/15 text-[#A78BFA] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Haptic Feedback</h2>
            <p className="text-xs text-[#E9D5FF]/70 mt-0.5 leading-relaxed">
              Subtle tactile vibration responses on play/pause, track likes, and album navigation.
            </p>
            <p className="text-[11px] text-[#E9D5FF]/50 mt-1">
              {supported
                ? 'Web Vibration API detected on this device.'
                : 'Vibration hardware unavailable on this browser; spring tactile animations stay active.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={hapticsEnabled}
          aria-label="Toggle haptic feedback"
          onClick={() => void handleToggleHaptics()}
          className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 ${
            hapticsEnabled ? 'bg-[#A78BFA]' : 'bg-white/15'
          }`}
        >
          <span
            className={`block w-5 h-5 rounded-full bg-[#090912] transition-transform ${
              hapticsEnabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </section>

      {/* Taste Profile */}
      <section className="rounded-2xl bg-[#171629] border border-white/10 p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#A78BFA]" />
            <h2 className="text-base font-semibold">Taste Profile</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              trigger('selection');
              navigate('/onboarding');
            }}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-medium text-[#E9D5FF] min-h-[40px]"
          >
            Edit Taste Profile
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <p className="text-[#E9D5FF]/55 mb-1">Genres</p>
            <p className="text-[#F4F1FA]">
              {preferences?.favoriteGenres.length
                ? preferences.favoriteGenres.join(' · ')
                : 'None selected'}
            </p>
          </div>
          <div>
            <p className="text-[#E9D5FF]/55 mb-1">Artists</p>
            <p className="text-[#F4F1FA]">
              {preferences?.favoriteArtists.length
                ? preferences.favoriteArtists.join(' · ')
                : 'None selected'}
            </p>
          </div>
          <div>
            <p className="text-[#E9D5FF]/55 mb-1">Languages</p>
            <p className="text-[#F4F1FA]">
              {preferences?.preferredLanguages.length
                ? preferences.preferredLanguages.join(' · ')
                : 'None selected'}
            </p>
          </div>
        </div>
      </section>

      {/* Music Providers Overview */}
      <section className="rounded-2xl bg-[#171629] border border-white/10 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Volume2 className="w-4 h-4 text-[#A78BFA]" />
          <h2 className="text-base font-semibold">Music Catalogue Providers</h2>
        </div>

        <div className="space-y-3">
          {providers.map((cap) => (
            <div
              key={cap.providerId}
              className="rounded-xl bg-[#090912]/70 border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="text-sm font-semibold text-[#F4F1FA]">{cap.displayName}</p>
                <p className="text-xs text-[#E9D5FF]/65">{cap.attribution}</p>
              </div>
              <div className="text-xs font-mono tabular-nums text-[#E9D5FF]/60">
                Stream: {cap.canStream ? 'Yes' : 'No'} · Offline: {cap.canDownloadOffline ? 'Yes' : 'No'}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
