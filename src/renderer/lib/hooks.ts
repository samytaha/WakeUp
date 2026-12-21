import { useEffect, useState } from 'react';
import type { AppState } from '../../shared/types';

/** Current time, re-rendered every `ms`. */
export function useNow(ms = 15_000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Live app state pushed from the main process. */
export function useAppState(): AppState | null {
  const [state, setState] = useState<AppState | null>(null);
  useEffect(() => {
    void window.api.getState().then(setState);
    return window.api.onState(setState);
  }, []);
  return state;
}
