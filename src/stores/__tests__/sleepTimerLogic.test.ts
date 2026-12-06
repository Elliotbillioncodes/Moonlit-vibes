import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addMinutesToSleepTimer,
  configureTrackRepeat,
  evaluateSleepTimerTick,
  evaluateTrackEnded,
  formatRemainingCountdown,
  INITIAL_SLEEP_TIMER_STATE,
  reconcilePersistedSleepTimer,
  startDurationSleepTimer,
  startTrackCountSleepTimer,
} from '../../services/sleepTimerEngine';

test('timestamp expiry fires pause and restores original volume', () => {
  const start = 1_000_000;
  const timer = startDurationSleepTimer(
    INITIAL_SLEEP_TIMER_STATE,
    {
      mode: 'duration',
      durationMinutes: 15,
      originalVolume: 0.75,
      fadeOut: true,
      fadeOutDurationSec: 15,
    },
    start,
  );

  // Mid-timer check: still active
  const mid = evaluateSleepTimerTick(timer, start + 5 * 60 * 1000);
  assert.equal(mid.shouldPauseAndRestore, false);
  assert.equal(mid.nextState.status, 'active');

  // Inside final 15s fade-out window (7.5s left -> ~50% volume)
  const fadePoint = evaluateSleepTimerTick(timer, start + 15 * 60 * 1000 - 7500);
  assert.equal(fadePoint.nextState.status, 'fading');
  assert.ok(fadePoint.targetVolume !== null && fadePoint.targetVolume < 0.75 && fadePoint.targetVolume > 0);

  // Expired timestamp -> stops playback and restores originalVolume (0.75)
  const expired = evaluateSleepTimerTick(timer, start + 15 * 60 * 1000 + 100);
  assert.equal(expired.shouldPauseAndRestore, true);
  assert.equal(expired.targetVolume, 0.75);
  assert.equal(expired.nextState.status, 'completed');
});

test('tracks-remaining countdown stops playback on final track end', () => {
  let timer = startTrackCountSleepTimer(INITIAL_SLEEP_TIMER_STATE, {
    mode: 'after_tracks',
    trackCount: 2,
    originalVolume: 0.8,
  });

  const firstEnd = evaluateTrackEnded(timer);
  assert.equal(firstEnd.action, 'advance_queue');
  assert.equal(firstEnd.nextState.tracksRemaining, 1);

  timer = firstEnd.nextState;
  const secondEnd = evaluateTrackEnded(timer);
  assert.equal(secondEnd.action, 'stop_playback');
  assert.equal(secondEnd.restoreVolume, 0.8);
  assert.equal(secondEnd.nextState.status, 'completed');
});

test('repeat track X times counts plays and stops or continues queue as configured', () => {
  let state = configureTrackRepeat(INITIAL_SLEEP_TIMER_STATE, 3, 'stop');
  assert.equal(state.repeatCount, 1);
  assert.equal(state.repeatTotal, 3);

  const play1 = evaluateTrackEnded(state);
  assert.equal(play1.action, 'replay_same');
  assert.equal(play1.nextState.repeatCount, 2);

  const play2 = evaluateTrackEnded(play1.nextState);
  assert.equal(play2.action, 'replay_same');
  assert.equal(play2.nextState.repeatCount, 3);

  const play3 = evaluateTrackEnded(play2.nextState);
  assert.equal(play3.action, 'stop_playback');
  assert.equal(play3.nextState.status, 'completed');

  // With continue_queue
  const continueState = configureTrackRepeat(INITIAL_SLEEP_TIMER_STATE, 2, 'continue_queue');
  const first = evaluateTrackEnded(continueState);
  assert.equal(first.action, 'replay_same');
  const second = evaluateTrackEnded(first.nextState);
  assert.equal(second.action, 'advance_queue');
  assert.equal(second.nextState.repeatTotal, 0);
});

test('timed queue with finishCurrentSong sets pendingStopAfterTrack and stops cleanly at song end', () => {
  const start = 2_000_000;
  const timer = startDurationSleepTimer(
    INITIAL_SLEEP_TIMER_STATE,
    {
      mode: 'timed_queue',
      durationMinutes: 30,
      originalVolume: 0.9,
      finishCurrentSong: true,
    },
    start,
  );

  const expired = evaluateSleepTimerTick(timer, start + 30 * 60 * 1000 + 50);
  assert.equal(expired.shouldPauseAndRestore, false);
  assert.equal(expired.nextState.pendingStopAfterTrack, true);

  const onTrackEnd = evaluateTrackEnded(expired.nextState);
  assert.equal(onTrackEnd.action, 'stop_playback');
  assert.equal(onTrackEnd.restoreVolume, 0.9);
});

test('addMinutesToSleepTimer extends active timer and gentle volume gradually lowers volume', () => {
  const start = 5_000_000;
  let timer = startDurationSleepTimer(
    INITIAL_SLEEP_TIMER_STATE,
    {
      mode: 'sleep_mood',
      durationMinutes: 20,
      originalVolume: 0.8,
      gentleVolume: true,
      fadeOut: true,
      fadeOutDurationSec: 15,
    },
    start,
  );

  const halfway = evaluateSleepTimerTick(timer, start + 10 * 60 * 1000);
  assert.ok(halfway.targetVolume !== null && halfway.targetVolume < 0.8 && halfway.targetVolume > 0.25);

  timer = addMinutesToSleepTimer(timer, 5, start);
  assert.equal(timer.endsAt, start + 25 * 60 * 1000);
  assert.equal(formatRemainingCountdown(timer.endsAt!, start), '25:00');
});

test('reconcilePersistedSleepTimer clears expired timers on page reload', () => {
  const expiredSaved = startDurationSleepTimer(
    INITIAL_SLEEP_TIMER_STATE,
    { mode: 'duration', durationMinutes: 15, originalVolume: 0.7 },
    1000,
  );
  const reconciled = reconcilePersistedSleepTimer(expiredSaved, 1000 + 20 * 60 * 1000);
  assert.equal(reconciled.status, 'idle');
  assert.equal(reconciled.endsAt, null);
});
