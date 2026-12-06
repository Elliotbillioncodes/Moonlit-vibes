import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Clock, Moon, Plus, Repeat, Volume2, X } from 'lucide-react';
import { useHaptics } from '@/src/hooks/useHaptics';
import { formatRemainingCountdown } from '@/src/services/sleepTimerEngine';
import { usePlayerStore } from '@/src/stores/usePlayerStore';
import type { RepeatAfterAction } from '@/src/services/sleepTimerEngine';
import type { Track } from '@/src/types/music';

interface SleepModeSheetProps {
  open: boolean;
  onClose: () => void;
  focusTrack?: Track | null;
}

const PRESET_MINUTES = [15, 30, 45, 60, 90] as const;

export function SleepModeSheet({ open, onClose, focusTrack }: SleepModeSheetProps) {
  const { trigger } = useHaptics();
  const sleepTimer = usePlayerStore((s) => s.sleepTimer);
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const queue = usePlayerStore((s) => s.queue);
  const startDurationTimer = usePlayerStore((s) => s.startDurationTimer);
  const startTrackTimer = usePlayerStore((s) => s.startTrackTimer);
  const addSleepMinutes = usePlayerStore((s) => s.addSleepMinutes);
  const cancelSleepTimer = usePlayerStore((s) => s.cancelSleepTimer);
  const dismissSleepCompleted = usePlayerStore((s) => s.dismissSleepCompleted);
  const setTrackRepeatTarget = usePlayerStore((s) => s.setTrackRepeatTarget);
  const clearTrackRepeatTarget = usePlayerStore((s) => s.clearTrackRepeatTarget);
  const playTrack = usePlayerStore((s) => s.playTrack);

  const [activeTab, setActiveTab] = useState<'timer' | 'repeat' | 'queue'>('timer');
  const [customMinutes, setCustomMinutes] = useState('25');
  const [afterTracksCount, setAfterTracksCount] = useState('3');
  const [fadeOut, setFadeOut] = useState(true);
  const [fadeOutSec, setFadeOutSec] = useState(15);
  const [gentleVolume, setGentleVolume] = useState(false);

  const [queueDurationMin, setQueueDurationMin] = useState('45');
  const [finishCurrentSong, setFinishCurrentSong] = useState(true);

  const [repeatCountInput, setRepeatCountInput] = useState('5');
  const [repeatAfterAction, setRepeatAfterAction] = useState<RepeatAfterAction>('stop');

  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    if (!open && sleepTimer.status !== 'active' && sleepTimer.status !== 'fading') return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, sleepTimer.status]);

  useEffect(() => {
    if (focusTrack) {
      setActiveTab('repeat');
    }
  }, [focusTrack]);

  const targetTrack = focusTrack ?? currentTrack;

  const handleStartPreset = (minutes: number) => {
    trigger('success');
    startDurationTimer({
      mode: 'duration',
      durationMinutes: minutes,
      fadeOut,
      fadeOutDurationSec: fadeOutSec,
      gentleVolume,
    });
  };

  const handleStartCustomDuration = () => {
    const mins = Number.parseInt(customMinutes, 10);
    if (!Number.isFinite(mins) || mins < 1) return;
    trigger('success');
    startDurationTimer({
      mode: 'duration',
      durationMinutes: Math.min(240, mins),
      fadeOut,
      fadeOutDurationSec: fadeOutSec,
      gentleVolume,
    });
  };

  const handleStartTimedQueue = () => {
    const mins = Number.parseInt(queueDurationMin, 10);
    if (!Number.isFinite(mins) || mins < 1) return;
    trigger('success');
    startDurationTimer({
      mode: 'timed_queue',
      durationMinutes: Math.min(240, mins),
      fadeOut,
      fadeOutDurationSec: fadeOutSec,
      finishCurrentSong,
      gentleVolume,
    });
  };

  const handleApplyRepeat = async () => {
    const count = Number.parseInt(repeatCountInput, 10);
    if (!Number.isFinite(count) || count < 1) return;
    trigger('success');
    if (focusTrack && currentTrack?.id !== focusTrack.id) {
      await playTrack(focusTrack, [focusTrack, ...queue.filter((t) => t.id !== focusTrack.id)]);
    }
    setTrackRepeatTarget(count, repeatAfterAction);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Sleep Mode and Listening Timer"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 340, damping: 32 }}
            className="relative z-10 w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#171629] border border-white/10 p-5 sm:p-6 text-[#F4F1FA] shadow-2xl"
          >
            {/* Mobile grab bar */}
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4 sm:hidden" />

            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#A78BFA]/15 text-[#A78BFA] flex items-center justify-center">
                  <Moon className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold leading-tight">Sleep & Listening Timer</h2>
                  <p className="text-xs text-[#E9D5FF]/65">
                    Free for every listener · Restores volume after fade-out
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  trigger('tap');
                  onClose();
                }}
                aria-label="Close Sleep Mode"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#E9D5FF]/70 hover:text-[#F4F1FA] hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Active or Completed Timer Status Banner */}
            {(sleepTimer.status === 'active' || sleepTimer.status === 'fading') && (
              <div className="mt-4 rounded-xl bg-[#201E38] border border-[#A78BFA]/30 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#E9D5FF]/70">
                      {sleepTimer.status === 'fading'
                        ? 'Fading volume gently before pause'
                        : sleepTimer.pendingStopAfterTrack
                          ? 'Stopping after current track finishes'
                          : 'Active sleep timer'}
                    </p>
                    <p className="text-xl font-mono tabular-nums font-semibold text-[#A78BFA]">
                      {sleepTimer.endsAt
                        ? `Sleep in ${formatRemainingCountdown(sleepTimer.endsAt, nowTick)}`
                        : sleepTimer.mode === 'end_of_track'
                          ? 'End of current track'
                          : `After ${sleepTimer.tracksRemaining ?? 1} track${(sleepTimer.tracksRemaining ?? 1) === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {sleepTimer.endsAt && (
                      <button
                        type="button"
                        onClick={() => {
                          trigger('selection');
                          addSleepMinutes(5);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#A78BFA]/20 text-[#E9D5FF] text-xs font-medium hover:bg-[#A78BFA]/30 min-h-[40px]"
                      >
                        <Plus className="w-3.5 h-3.5" />5 min
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        trigger('tap');
                        cancelSleepTimer();
                      }}
                      className="px-3 py-2 rounded-lg bg-white/5 text-[#E9D5FF]/80 text-xs font-medium hover:bg-white/10 min-h-[40px]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {sleepTimer.status === 'completed' && sleepTimer.completedReason && (
              <div className="mt-4 rounded-xl bg-[#201E38] border border-white/10 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-[#E9D5FF]">
                  <CheckCircle2 className="w-5 h-5 text-[#A78BFA] shrink-0" />
                  <span>{sleepTimer.completedReason}</span>
                </div>
                <button
                  type="button"
                  onClick={dismissSleepCompleted}
                  className="text-xs text-[#A78BFA] hover:underline shrink-0 min-h-[40px] px-2"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Mode Segmented Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 mt-4 rounded-xl bg-[#090912] border border-white/5">
              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  setActiveTab('timer');
                }}
                className={`py-2.5 px-2 rounded-lg text-xs font-medium transition-colors min-h-[40px] whitespace-nowrap ${
                  activeTab === 'timer'
                    ? 'bg-[#A78BFA] text-[#090912]'
                    : 'text-[#E9D5FF]/70 hover:text-[#F4F1FA]'
                }`}
              >
                Sleep Timer
              </button>
              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  setActiveTab('repeat');
                }}
                className={`py-2.5 px-2 rounded-lg text-xs font-medium transition-colors min-h-[40px] whitespace-nowrap ${
                  activeTab === 'repeat'
                    ? 'bg-[#A78BFA] text-[#090912]'
                    : 'text-[#E9D5FF]/70 hover:text-[#F4F1FA]'
                }`}
              >
                Repeat Track
              </button>
              <button
                type="button"
                onClick={() => {
                  trigger('selection');
                  setActiveTab('queue');
                }}
                className={`py-2.5 px-2 rounded-lg text-xs font-medium transition-colors min-h-[40px] whitespace-nowrap ${
                  activeTab === 'queue'
                    ? 'bg-[#A78BFA] text-[#090912]'
                    : 'text-[#E9D5FF]/70 hover:text-[#F4F1FA]'
                }`}
              >
                Timed Queue
              </button>
            </div>

            {/* Tab 1: Sleep Timer */}
            {activeTab === 'timer' && (
              <div className="mt-5 space-y-5">
                <div>
                  <p className="text-xs font-medium text-[#E9D5FF]/70 mb-2.5">Preset durations</p>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {PRESET_MINUTES.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => handleStartPreset(mins)}
                        className="py-3 px-2 rounded-xl bg-[#090912] border border-white/10 hover:border-[#A78BFA] text-sm font-mono tabular-nums text-[#F4F1FA] transition-colors min-h-[44px]"
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label
                      htmlFor="custom-sleep-minutes"
                      className="block text-xs font-medium text-[#E9D5FF]/70 mb-1.5"
                    >
                      Custom duration (minutes)
                    </label>
                    <input
                      id="custom-sleep-minutes"
                      type="number"
                      min={1}
                      max={240}
                      value={customMinutes}
                      onChange={(e) => setCustomMinutes(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm font-mono tabular-nums text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA] min-h-[44px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleStartCustomDuration}
                    className="px-4 py-2.5 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] transition-colors min-h-[44px] whitespace-nowrap"
                  >
                    Start Timer
                  </button>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-3">
                  <p className="text-xs font-medium text-[#E9D5FF]/70">Track-based stop options</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        trigger('success');
                        startTrackTimer({ mode: 'end_of_track', trackCount: 1, fadeOut });
                      }}
                      className="px-4 py-3 rounded-xl bg-[#090912] border border-white/10 hover:border-[#A78BFA] text-left text-sm font-medium min-h-[44px]"
                    >
                      End of current track
                    </button>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        aria-label="Number of tracks before stopping"
                        value={afterTracksCount}
                        onChange={(e) => setAfterTracksCount(e.target.value)}
                        className="w-20 px-3 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm font-mono tabular-nums text-[#F4F1FA] min-h-[44px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const count = Number.parseInt(afterTracksCount, 10) || 1;
                          trigger('success');
                          startTrackTimer({ mode: 'after_tracks', trackCount: count, fadeOut });
                        }}
                        className="flex-1 px-3 py-2.5 rounded-xl bg-[#090912] border border-white/10 hover:border-[#A78BFA] text-xs font-medium min-h-[44px] whitespace-nowrap"
                      >
                        After N tracks
                      </button>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium">Fade out before pausing</p>
                      <p className="text-xs text-[#E9D5FF]/60">
                        Softens over {fadeOutSec}s, then restores original volume
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={fadeOut}
                      onClick={() => {
                        trigger('selection');
                        setFadeOut(!fadeOut);
                      }}
                      className={`w-12 h-7 rounded-full transition-colors p-1 ${
                        fadeOut ? 'bg-[#A78BFA]' : 'bg-white/15'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-[#090912] transition-transform ${
                          fadeOut ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {fadeOut && (
                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor="fade-sec" className="text-xs text-[#E9D5FF]/70">
                        Fade-out length ({fadeOutSec}s)
                      </label>
                      <input
                        id="fade-sec"
                        type="range"
                        min={10}
                        max={20}
                        value={fadeOutSec}
                        onChange={(e) => setFadeOutSec(Number(e.target.value))}
                        className="w-40 accent-[#A78BFA]"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-[#A78BFA]" />
                      <div>
                        <p className="text-sm font-medium">Gentle volume</p>
                        <p className="text-xs text-[#E9D5FF]/60">
                          Gradually lowers volume across the timer window
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={gentleVolume}
                      onClick={() => {
                        trigger('selection');
                        setGentleVolume(!gentleVolume);
                      }}
                      className={`w-12 h-7 rounded-full transition-colors p-1 ${
                        gentleVolume ? 'bg-[#A78BFA]' : 'bg-white/15'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-[#090912] transition-transform ${
                          gentleVolume ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Repeat Song X Times */}
            {activeTab === 'repeat' && (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl bg-[#090912] border border-white/10 p-3.5">
                  <p className="text-xs text-[#E9D5FF]/60">Selected track</p>
                  <p className="text-sm font-semibold mt-0.5 truncate">
                    {targetTrack ? `${targetTrack.title} · ${targetTrack.artistName}` : 'No track selected yet'}
                  </p>
                  {sleepTimer.repeatTotal > 0 && (
                    <p className="text-xs font-mono tabular-nums text-[#A78BFA] mt-1">
                      Active: Play {sleepTimer.repeatCount} of {sleepTimer.repeatTotal}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="repeat-song-count"
                    className="block text-xs font-medium text-[#E9D5FF]/70 mb-1.5"
                  >
                    Play this song X times (1–50)
                  </label>
                  <input
                    id="repeat-song-count"
                    type="number"
                    min={1}
                    max={50}
                    value={repeatCountInput}
                    onChange={(e) => setRepeatCountInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm font-mono tabular-nums text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA] min-h-[44px]"
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#E9D5FF]/70">After the final play</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        trigger('selection');
                        setRepeatAfterAction('stop');
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-medium border min-h-[44px] ${
                        repeatAfterAction === 'stop'
                          ? 'bg-[#A78BFA]/20 border-[#A78BFA] text-[#F4F1FA]'
                          : 'bg-[#090912] border-white/10 text-[#E9D5FF]/70'
                      }`}
                    >
                      Stop playback
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        trigger('selection');
                        setRepeatAfterAction('continue_queue');
                      }}
                      className={`py-2.5 px-3 rounded-xl text-xs font-medium border min-h-[44px] ${
                        repeatAfterAction === 'continue_queue'
                          ? 'bg-[#A78BFA]/20 border-[#A78BFA] text-[#F4F1FA]'
                          : 'bg-[#090912] border-white/10 text-[#E9D5FF]/70'
                      }`}
                    >
                      Continue queue
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    disabled={!targetTrack}
                    onClick={handleApplyRepeat}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] disabled:opacity-40 min-h-[44px]"
                  >
                    <Repeat className="w-4 h-4" />
                    Apply Repeat Count
                  </button>
                  {sleepTimer.repeatTotal > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        trigger('tap');
                        clearTrackRepeatTarget();
                      }}
                      className="px-4 py-3 rounded-xl bg-white/5 text-xs font-medium hover:bg-white/10 min-h-[44px]"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#E9D5FF]/55">
                  Works together with an active sleep timer — whichever finishes first stops playback.
                </p>
              </div>
            )}

            {/* Tab 3: Timed Queue */}
            {activeTab === 'queue' && (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl bg-[#090912] border border-white/10 p-3.5">
                  <p className="text-xs text-[#E9D5FF]/60">Current queue</p>
                  <p className="text-sm font-semibold mt-0.5 font-mono tabular-nums">
                    {queue.length} track{queue.length === 1 ? '' : 's'} queued
                  </p>
                  <p className="text-xs text-[#E9D5FF]/55 mt-1">
                    Loops your queue until the timer ends, then fades out and pauses.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="timed-queue-min"
                    className="block text-xs font-medium text-[#E9D5FF]/70 mb-1.5"
                  >
                    Play this queue for (minutes)
                  </label>
                  <input
                    id="timed-queue-min"
                    type="number"
                    min={1}
                    max={240}
                    value={queueDurationMin}
                    onChange={(e) => setQueueDurationMin(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090912] border border-white/10 text-sm font-mono tabular-nums text-[#F4F1FA] focus:outline-none focus:border-[#A78BFA] min-h-[44px]"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">Finish current song before stopping</p>
                    <p className="text-xs text-[#E9D5FF]/60">
                      Avoids cutting off a track mid-chorus when time expires
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={finishCurrentSong}
                    onClick={() => {
                      trigger('selection');
                      setFinishCurrentSong(!finishCurrentSong);
                    }}
                    className={`w-12 h-7 rounded-full transition-colors p-1 ${
                      finishCurrentSong ? 'bg-[#A78BFA]' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-[#090912] transition-transform ${
                        finishCurrentSong ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleStartTimedQueue}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#A78BFA] text-[#090912] text-sm font-semibold hover:bg-[#E9D5FF] min-h-[44px]"
                >
                  <Clock className="w-4 h-4" />
                  Start Timed Queue
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
