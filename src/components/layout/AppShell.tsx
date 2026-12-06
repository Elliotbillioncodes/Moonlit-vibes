import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Cast,
  ChevronDown,
  Compass,
  HardDrive,
  Heart,
  Home,
  Library,
  Moon,
  Plus,
  Search,
  User,
} from 'lucide-react';
import { PlayerShell } from '@/src/components/player/PlayerShell';
import { RightNowPlayingPanel } from '@/src/components/player/RightNowPlayingPanel';
import { useAuth } from '@/src/contexts/AuthContext';
import { useHaptics } from '@/src/hooks/useHaptics';
import { usePlayerStore } from '@/src/stores/usePlayerStore';
import { usePreferencesStore } from '@/src/stores/usePreferencesStore';

const MOBILE_NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/profile', label: 'Profile', icon: User },
] as const;

export function AppShell() {
  const { userProfile, firebaseUser } = useAuth();
  const { trigger } = useHaptics();
  const navigate = useNavigate();

  const likedTrackIds = usePreferencesStore((s) => s.likedTrackIds);
  const localLikedTrackIds = usePreferencesStore((s) => s.localLikedTrackIds);
  const sleepTimer = usePlayerStore((s) => s.sleepTimer);
  const setSleepSheetOpen = usePlayerStore((s) => s.setSleepSheetOpen);

  const [quickSearch, setQuickSearch] = useState('');

  const initial = (userProfile?.displayName || firebaseUser?.email || 'E')
    .charAt(0)
    .toUpperCase();

  const totalLikes = likedTrackIds.length + localLikedTrackIds.length;
  const isSleepActive = sleepTimer.status === 'active' || sleepTimer.status === 'fading';

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    trigger('selection');
    navigate(`/search${quickSearch.trim() ? `?q=${encodeURIComponent(quickSearch.trim())}` : ''}`);
  };

  return (
    <div className="min-h-screen bg-[#090912] text-[#F4F1FA] flex flex-col md:flex-row relative overflow-x-hidden">
      {/* Subtle Top-Right Moon Glow Aura matching template */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-36 right-64 w-[420px] h-[420px] rounded-full bg-[#A855F7]/15 blur-3xl z-0"
      />

      {/* Left Sidebar (Desktop & Tablet) */}
      <aside className="hidden md:flex md:w-[216px] lg:w-[232px] shrink-0 flex-col bg-[#0B0A16] border-r border-white/10 px-3.5 py-5 pb-28 z-10">
        <button
          type="button"
          onClick={() => {
            trigger('tap');
            navigate('/');
          }}
          className="flex items-center gap-2.5 px-2.5 mb-7 text-left shrink-0"
        >
          <div className="w-9 h-9 rounded-full bg-[#A855F7]/20 text-[#C084FC] flex items-center justify-center">
            <Moon className="w-5 h-5 fill-current" />
          </div>
          <div className="leading-tight">
            <span className="block text-base font-bold font-display text-[#F4F1FA]">Moonlit</span>
            <span className="block text-xs font-semibold font-display text-[#E9D5FF]/85">
              Vibes
            </span>
          </div>
        </button>

        <nav aria-label="Primary navigation" className="space-y-1">
          <NavLink
            to="/"
            end
            onClick={() => trigger('selection')}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-[#6D28D9]/75 to-[#4C1D95]/35 text-[#F4F1FA] border border-[#A78BFA]/30 shadow-sm'
                  : 'text-[#E9D5FF]/70 hover:text-[#F4F1FA] hover:bg-white/5 border border-transparent'
              }`
            }
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Home</span>
          </NavLink>

          <NavLink
            to="/search"
            onClick={() => trigger('selection')}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-[#6D28D9]/75 to-[#4C1D95]/35 text-[#F4F1FA] border border-[#A78BFA]/30'
                  : 'text-[#E9D5FF]/70 hover:text-[#F4F1FA] hover:bg-white/5 border border-transparent'
              }`
            }
          >
            <Search className="w-4 h-4 shrink-0" />
            <span>Search</span>
          </NavLink>

          <NavLink
            to="/library"
            onClick={() => trigger('selection')}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-[#6D28D9]/75 to-[#4C1D95]/35 text-[#F4F1FA] border border-[#A78BFA]/30'
                  : 'text-[#E9D5FF]/70 hover:text-[#F4F1FA] hover:bg-white/5 border border-transparent'
              }`
            }
          >
            <Library className="w-4 h-4 shrink-0" />
            <span>Your Library</span>
          </NavLink>

          <button
            type="button"
            onClick={() => {
              trigger('selection');
              navigate('/library?tab=albums');
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#E9D5FF]/70 hover:text-[#F4F1FA] hover:bg-white/5 transition-all text-left"
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Explore</span>
          </button>
        </nav>

        {/* Sidebar Playlists / Quick Collections */}
        <div className="mt-7 pt-5 border-t border-white/10 space-y-3">
          <div className="flex items-center justify-between px-2">
            <span className="text-xs font-semibold text-[#E9D5FF]/75">Playlists</span>
            <button
              type="button"
              onClick={() => {
                trigger('selection');
                navigate('/library?tab=playlists');
              }}
              aria-label="Open playlists"
              title="Playlists (Phase 3)"
              className="p-1 rounded-lg text-[#E9D5FF]/60 hover:text-[#F4F1FA] hover:bg-white/5"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                trigger('selection');
                navigate('/library?tab=liked');
              }}
              className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-white/5 text-left transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#6D28D9] to-[#A855F7] flex items-center justify-center shrink-0">
                <Heart className="w-4 h-4 text-white fill-current" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4F1FA] truncate">Liked Songs</p>
                <p className="text-[11px] text-[#E9D5FF]/55 font-mono tabular-nums">
                  {totalLikes} {totalLikes === 1 ? 'song' : 'songs'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                trigger('selection');
                navigate('/library?tab=device');
              }}
              className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-white/5 text-left transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#312E81] to-[#1E1B4B] border border-white/10 flex items-center justify-center shrink-0">
                <HardDrive className="w-4 h-4 text-[#A78BFA]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4F1FA] truncate">On This Device</p>
                <p className="text-[11px] text-[#E9D5FF]/55">Local private files</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                trigger('selection');
                setSleepSheetOpen(true);
              }}
              className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-white/5 text-left transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#1E1B4B] to-[#0F172A] border border-white/10 flex items-center justify-center shrink-0">
                <Moon className="w-4 h-4 text-[#A78BFA]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4F1FA] truncate">Late Night Sleep</p>
                <p className="text-[11px] text-[#E9D5FF]/55">Sleep Mode timer</p>
              </div>
            </button>
          </div>
        </div>
      </aside>

      {/* Center Column (Top Header + Scrollable Route Content) */}
      <div className="flex-1 flex flex-col min-w-0 z-10">
        <header className="sticky top-0 z-20 h-16 bg-[#090912]/80 backdrop-blur-md px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 md:hidden">
            <Moon className="w-5 h-5 text-[#A855F7] fill-current" />
            <span className="text-base font-bold font-display">Moonlit Vibes</span>
          </div>

          <form onSubmit={handleHeaderSearch} className="hidden md:block flex-1 max-w-md">
            <div className="relative">
              <Search className="w-4 h-4 text-[#E9D5FF]/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search songs, artists, albums, playlists..."
                className="w-full pl-10 pr-4 py-2 rounded-full bg-[#17152B] border border-white/10 text-xs text-[#F4F1FA] placeholder:text-[#E9D5FF]/45 focus:outline-none focus:border-[#A78BFA]"
              />
            </div>
          </form>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                trigger('selection');
                navigate('/library?tab=device');
              }}
              title="Local device playback"
              aria-label="Open local device library"
              className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center text-[#E9D5FF]/75 hover:text-[#F4F1FA] hover:bg-white/5 transition-colors"
            >
              <Cast className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                trigger('selection');
                setSleepSheetOpen(true);
              }}
              title="Sleep Mode & Timer Status"
              aria-label="Open Sleep Mode status"
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-[#E9D5FF]/75 hover:text-[#F4F1FA] hover:bg-white/5 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {isSleepActive && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#A855F7]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                trigger('selection');
                navigate('/profile');
              }}
              aria-label="Open profile and settings"
              className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full hover:bg-white/5 transition-colors"
            >
              <span className="w-8 h-8 rounded-full bg-[#7C3AED] text-xs font-semibold text-white flex items-center justify-center">
                {initial}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[#E9D5FF]/65 hidden sm:block" />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 md:px-6 py-4 pb-40 md:pb-28 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Right Column: Docked Now Playing & Queue Panel matching template */}
      <RightNowPlayingPanel />

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-[#0B0A16]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-4 items-center pb-safe"
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => trigger('selection')}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[#A78BFA]' : 'text-[#E9D5FF]/60'
                }`
              }
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Full-Width Bottom Player Bar */}
      <PlayerShell />
    </div>
  );
}
