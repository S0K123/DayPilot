import { useEffect, useState } from 'react';

function readClockSnapshot() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local';
  const time12 = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dateLabel = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  let tzShort = '';
  try {
    const parts = new Intl.DateTimeFormat([], { timeZoneName: 'short' }).formatToParts(now);
    tzShort = parts.find((p) => p.type === 'timeZoneName')?.value || '';
  } catch {
    tzShort = '';
  }

  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return {
    now,
    dateStr: `${y}-${m}-${d}`,
    time24: `${hh}:${mm}`,
    time12,
    dateLabel,
    timezone,
    tzShort,
    greeting,
  };
}

/**
 * Live hook synced to the user's computer clock and local timezone.
 * Aligns updates to the top of every minute.
 */
export function useLocalClock() {
  const [clock, setClock] = useState(readClockSnapshot);

  useEffect(() => {
    let intervalId = null;
    const tick = () => setClock(readClockSnapshot());

    const msUntilNextMinute = (60 - new Date().getSeconds()) * 1000 + 50;
    const alignTimer = setTimeout(() => {
      tick();
      intervalId = setInterval(tick, 60000);
    }, msUntilNextMinute);

    return () => {
      clearTimeout(alignTimer);
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  return clock;
}
