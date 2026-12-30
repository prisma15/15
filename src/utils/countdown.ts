export interface CountdownBreakdown {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  isPast: boolean;
}

export function computeCountdown(
  targetTimeMs: number,
  nowMs: number = Date.now(),
): CountdownBreakdown {
  const diff = targetTimeMs - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) {
    return {
      days: '00',
      hours: '00',
      minutes: '00',
      seconds: '00',
      isPast: true,
    };
  }

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    isPast: false,
  };
}
