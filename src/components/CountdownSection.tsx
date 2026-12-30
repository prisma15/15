import { useEffect, useState } from 'react';
import { INVITATION_CONFIG } from '../config/invitation';
import { computeCountdown } from '../utils/countdown';

const TARGET_MS = new Date(INVITATION_CONFIG.targetIsoDate).getTime();

export function CountdownSection() {
  const [breakdown, setBreakdown] = useState(() =>
    computeCountdown(TARGET_MS, Date.now()),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setBreakdown(computeCountdown(TARGET_MS, Date.now()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const items = [
    { label: 'Días', value: breakdown.days },
    { label: 'Horas', value: breakdown.hours },
    { label: 'Min', value: breakdown.minutes },
    { label: 'Seg', value: breakdown.seconds },
  ];

  return (
    <section
      id="countdown-section"
      aria-labelledby="countdown-heading"
      className="mt-20 sm:mt-24 scroll-mt-20"
    >
      <div className="glass-panel glass-panel-blur rounded-3xl p-6 sm:p-10 text-center">
        <p className="text-sm sm:text-base uppercase tracking-[0.22em] text-[#dfc084] font-medium mb-1.5">
          {breakdown.isPast ? '¡Llegó el gran día!' : 'Falta muy poco'}
        </p>
        <h2
          id="countdown-heading"
          className="font-serif-elegant text-4xl sm:text-5xl text-[#f6ecde] mb-7 [text-wrap:balance]"
        >
          Cuenta regresiva para la gran noche
        </h2>

        <div className="grid grid-cols-4 gap-2.5 sm:gap-5">
          {items.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl bg-[#0e0a12]/80 border border-[#f5b7c8]/28 py-5 sm:py-7 px-1 sm:px-3"
            >
              <span
                className="block font-serif-elegant font-semibold text-[#f5b7c8] leading-none tabular-nums"
                style={{ fontSize: 'clamp(2.35rem, 8.5vw, 4.35rem)' }}
              >
                {item.value}
              </span>
              <span className="block text-xs sm:text-sm uppercase tracking-[0.14em] text-[#f6ecde]/80 mt-2.5 font-medium">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
