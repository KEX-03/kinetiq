import Storage from 'expo-sqlite/kv-store';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import i18n from '@/i18n';

import { playRestAlert } from './rest-alert';
import { cancelRestEnd, scheduleTimerEnd } from './rest-notifications';

export type FreeTimerMode = 'countdown' | 'stopwatch';

/**
 * The Train tab timer, usable without a workout (planks, a cycling warm-up). Separate from the
 * rest timer; both can run at once. Time always comes from timestamps, never from a ticking
 * counter, so it stays right while the app is closed.
 */
export type FreeTimer = {
  mode: FreeTimerMode;
  /** Countdown length (ms). Kept between uses, so the last length is ready next time. */
  countdownMs: number;
  /** When the current run started (ms since epoch); null while stopped or paused. */
  runningSince: number | null;
  /** Time counted before the current run, i.e. up to the last pause (ms). */
  pausedMs: number;
  /** Scheduled "timer done" notification for a running countdown. */
  notificationId: string | null;
};

export const MIN_COUNTDOWN_MS = 5_000;
export const MAX_COUNTDOWN_MS = 99 * 60_000;
/** Removing time that would leave less than this ends the countdown instead. */
const MIN_REMAINING_MS = 1000;
/** If the app only notices the countdown ended this late (it was in the background), skip the beep. */
const LATE_ALERT_MS = 2000;
/** Device-local (never synced) so a running timer survives the app being closed. */
const STORAGE_KEY = 'freeTimer';

const DEFAULT_TIMER: FreeTimer = {
  mode: 'countdown',
  countdownMs: 60_000,
  runningSince: null,
  pausedMs: 0,
  notificationId: null,
};

/** Time counted so far (ms). */
export function elapsedMs(timer: FreeTimer, now: number): number {
  return timer.pausedMs + (timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince));
}

/** When a running countdown reaches zero (ms since epoch), or null. */
function countdownEndsAt(timer: FreeTimer): number | null {
  if (timer.mode !== 'countdown' || timer.runningSince === null) return null;
  return timer.runningSince + timer.countdownMs - timer.pausedMs;
}

/** Back to the start, keeping the mode and countdown length. */
function stopped(timer: FreeTimer): FreeTimer {
  return { ...timer, runningSince: null, pausedMs: 0, notificationId: null };
}

function clampCountdown(ms: number): number {
  return Math.min(MAX_COUNTDOWN_MS, Math.max(MIN_COUNTDOWN_MS, ms));
}

function loadPersisted(): FreeTimer {
  try {
    const raw = Storage.getItemSync(STORAGE_KEY);
    if (!raw) return DEFAULT_TIMER;
    const timer = { ...DEFAULT_TIMER, ...(JSON.parse(raw) as Partial<FreeTimer>) };
    // A countdown that ended while the app was closed is simply over.
    const endsAt = countdownEndsAt(timer);
    return endsAt !== null && endsAt <= Date.now() ? stopped(timer) : timer;
  } catch {
    return DEFAULT_TIMER;
  }
}

function persist(timer: FreeTimer) {
  try {
    Storage.setItemSync(STORAGE_KEY, JSON.stringify(timer));
  } catch {
    // Losing the persisted timer only matters if the app is killed while it runs.
  }
}

type FreeTimerContextValue = {
  timer: FreeTimer;
  /** Only while stopped. */
  setMode: (mode: FreeTimerMode) => void;
  /** Only while stopped. */
  setCountdown: (ms: number) => void;
  /** Adds or removes countdown time; removing past zero ends a running countdown. */
  adjustCountdown: (deltaMs: number) => void;
  /** Starts, or resumes after a pause. */
  start: () => void;
  pause: () => void;
  reset: () => void;
};

const FreeTimerContext = createContext<FreeTimerContextValue | null>(null);

export function FreeTimerProvider({ children }: { children: ReactNode }) {
  const [timer, setTimer] = useState<FreeTimer>(loadPersisted);
  const timerRef = useRef(timer);
  // Notification calls are async; running them one at a time keeps ids from getting mixed up.
  const queue = useRef<Promise<void>>(Promise.resolve());

  function commit(next: FreeTimer) {
    timerRef.current = next;
    setTimer(next);
    persist(next);
  }

  function enqueue(task: () => Promise<void>) {
    queue.current = queue.current.then(task).catch((error: unknown) => {
      console.warn('Timer update failed', error);
    });
  }

  /** Shows the change right away, then (re)schedules the notification for a running countdown. */
  async function apply(next: FreeTimer) {
    await cancelRestEnd(timerRef.current.notificationId);
    commit({ ...next, notificationId: null });
    const endsAt = countdownEndsAt(next);
    if (endsAt === null) return;
    const notificationId = await scheduleTimerEnd(
      endsAt,
      i18n.t('timer.free.notificationTitle'),
      i18n.t('timer.free.notificationBody'),
    );
    if (countdownEndsAt(timerRef.current) === endsAt) {
      commit({ ...timerRef.current, notificationId });
    } else {
      await cancelRestEnd(notificationId); // changed again while scheduling
    }
  }

  const isStopped = (t: FreeTimer) => t.runningSince === null && t.pausedMs === 0;

  function setMode(mode: FreeTimerMode) {
    enqueue(async () => {
      if (isStopped(timerRef.current)) commit({ ...timerRef.current, mode });
    });
  }

  function setCountdown(ms: number) {
    enqueue(async () => {
      if (isStopped(timerRef.current)) commit({ ...timerRef.current, countdownMs: clampCountdown(ms) });
    });
  }

  function adjustCountdown(deltaMs: number) {
    enqueue(async () => {
      const current = timerRef.current;
      if (current.mode !== 'countdown') return;
      if (isStopped(current)) {
        commit({ ...current, countdownMs: clampCountdown(current.countdownMs + deltaMs) });
        return;
      }
      const remaining = current.countdownMs + deltaMs - elapsedMs(current, Date.now());
      if (remaining < MIN_REMAINING_MS) {
        await apply(stopped(current));
        return;
      }
      await apply({ ...current, countdownMs: Math.min(MAX_COUNTDOWN_MS, current.countdownMs + deltaMs) });
    });
  }

  function start() {
    enqueue(async () => {
      const current = timerRef.current;
      if (current.runningSince !== null) return;
      await apply({ ...current, runningSince: Date.now() });
    });
  }

  function pause() {
    enqueue(async () => {
      const current = timerRef.current;
      if (current.runningSince === null) return;
      await apply({ ...current, runningSince: null, pausedMs: elapsedMs(current, Date.now()) });
    });
  }

  function reset() {
    enqueue(() => apply(stopped(timerRef.current)));
  }

  // When a countdown reaches zero: beep in the app (the notification covers a locked phone), then
  // back to the start with the same length ready.
  const endsAt = countdownEndsAt(timer);
  useEffect(() => {
    if (endsAt === null) return;
    const timeout = setTimeout(
      () => {
        const onTime = Date.now() - endsAt < LATE_ALERT_MS;
        if (onTime && AppState.currentState === 'active') playRestAlert();
        enqueue(async () => {
          if (countdownEndsAt(timerRef.current) === endsAt) commit(stopped(timerRef.current));
        });
      },
      Math.max(0, endsAt - Date.now()),
    );
    return () => clearTimeout(timeout);
  }, [endsAt]);

  return (
    <FreeTimerContext value={{ timer, setMode, setCountdown, adjustCountdown, start, pause, reset }}>
      {children}
    </FreeTimerContext>
  );
}

export function useFreeTimer(): FreeTimerContextValue {
  const value = use(FreeTimerContext);
  if (!value) throw new Error('useFreeTimer must be used inside FreeTimerProvider');
  return value;
}
