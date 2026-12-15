import { useEffect, useState } from 'react';
import { getRealtimeLocalDate } from '../utils/ews';

export interface RealtimeClockState {
  now: Date;
  realtimeDate: string; // YYYY-MM-DD (local time)
  realtimeTime: string; // HH:mm:ss (local time)
}

function formatRealtimeClockString(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function useRealtimeClock(intervalMs = 1000): RealtimeClockState {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, intervalMs);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [intervalMs]);

  return {
    now,
    realtimeDate: getRealtimeLocalDate(now),
    realtimeTime: formatRealtimeClockString(now),
  };
}
