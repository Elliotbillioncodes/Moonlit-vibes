import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Moon, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/src/contexts/AuthContext';
import {
  DEV_ARTISTS,
  ONBOARDING_GENRES,
  ONBOARDING_LANGUAGES,
} from '@/src/dev-fixtures/catalogue';
import { useHaptics } from '@/src/hooks/useHaptics';
import { saveOnboardingPreferences, skipOnboarding } from '@/src/services/firebase/userService';

export function OnboardingPage() {
  const { firebaseUser, preferences, refreshUserData } = useAuth();
  const { trigger } = useHaptics();
  const navigate = useNavigate();

  const [selectedGenres, setSelectedGenres] = useState<string[]>(
    preferences?.favoriteGenres ?? [],
  );
  const [selectedArtists, setSelectedArtists] = useState<string[]>(
    preferences?.favoriteArtists ?? [],
  );
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(
    preferences?.preferredLanguages ?? ['English'],
  );
  const [customArtist, setCustomArtist] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleItem = (list: string[], item: string, max: number, setter: (v: string[]) => void) => {
    trigger('selection');
    if (list.includes(item)) {
      setter(list.filter((i) => i !== item));
    } else if (list.length < max) {
      setter([...list, item]);
    }
  };

  const handleAddCustomArtist = () => {
    const trimmed = customArtist.trim();
    if (!trimmed || selectedArtists.includes(trimmed) || selectedArtists.length >= 20) return;
    trigger('selection');
    setSelectedArtists([...selectedArtists, trimmed]);
    setCustomArtist('');
  };

  const handleSave = async () => {
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await saveOnboardingPreferences(firebaseUser.uid, {
        favoriteGenres: selectedGenres,
        favoriteArtists: selectedArtists,
        preferredLanguages: selectedLanguages,
      });
      await refreshUserData();
      trigger('success');
      navigate('/');
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await skipOnboarding(firebaseUser.uid);
      await refreshUserData();
      trigger('tap');
      navigate('/');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090912] text-[#F4F1FA] py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#A78BFA]/20 text-[#A78BFA] flex items-center justify-center">
              <Moon className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold font-display">Shape Your Sound</h1>
              <p className="text-xs text-[#E9D5FF]/65">
                Saved as your initial taste profile in Firestore · You can update this anytime
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSkip()}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[#E9D5FF]/70 hover:text-[#F4F1FA] hover:bg-white/5 min-h-[44px]"
          >
            Skip for now
          </button>
        </div>

        {/* Step 1: Genres */}
        <section className="rounded-2xl bg-[#171629] border border-white/10 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold">1. Favourite genres</h2>
            <p className="text-xs text-[#E9D5FF]/65 mt-0.5">Select up to 14 genres you gravitate toward</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {ONBOARDING_GENRES.map((genre) => {
              const active = selectedGenres.includes(genre);
              return (
                <motion.button
                  key={genre}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => toggleItem(selectedGenres, genre, 14, setSelectedGenres)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors min-h-[40px] ${
                    active
                      ? 'bg-[#A78BFA] text-[#090912] border-[#A78BFA]'
                      : 'bg-[#090912] text-[#E9D5FF]/80 border-white/10 hover:border-white/25'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                  <span>{genre}</span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Artists */}
        <section className="rounded-2xl bg-[#171629] border border-white/10 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold">2. Favourite artists</h2>
            <p className="text-xs text-[#E9D5FF]/65 mt-0.5">
              Add your favourite artists or pick from our development fixtures
            </p>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={customArtist}
              onChange={(e) => setCustomArtist(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomArtist();
                }
              }}
              placeholder="Type an artist name (e.g. Wizkid, Sade, Burna Boy)..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA] min-h-[44px]"
            />
            <button
              type="button"
              onClick={handleAddCustomArtist}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 text-xs font-medium text-[#F4F1FA] hover:bg-white/15 min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {Array.from(new Set([...DEV_ARTISTS.map((a) => a.name), ...selectedArtists])).map(
              (name) => {
                const active = selectedArtists.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => toggleItem(selectedArtists, name, 20, setSelectedArtists)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors min-h-[40px] ${
                      active
                        ? 'bg-[#A78BFA] text-[#090912] border-[#A78BFA]'
                        : 'bg-[#090912] text-[#E9D5FF]/80 border-white/10 hover:border-white/25'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    <span>{name}</span>
                  </button>
                );
              },
            )}
          </div>
        </section>

        {/* Step 3: Preferred Languages */}
        <section className="rounded-2xl bg-[#171629] border border-white/10 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold">3. Preferred languages</h2>
            <p className="text-xs text-[#E9D5FF]/65 mt-0.5">Select up to 10 languages</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {ONBOARDING_LANGUAGES.map((lang) => {
              const active = selectedLanguages.includes(lang);
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => toggleItem(selectedLanguages, lang, 10, setSelectedLanguages)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors min-h-[40px] ${
                    active
                      ? 'bg-[#A78BFA] text-[#090912] border-[#A78BFA]'
                      : 'bg-[#090912] text-[#E9D5FF]/80 border-white/10 hover:border-white/25'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5" />}
                  <span>{lang}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="px-6 py-3 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] transition-colors min-h-[44px] disabled:opacity-50"
          >
            {saving ? 'Saving profile...' : 'Save Taste Profile'}
          </button>
        </div>
      </div>
    </div>
  );
}
