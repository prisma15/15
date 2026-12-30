import { forwardRef, useEffect, useRef, useState } from 'react';
import { INVITATION_CONFIG } from '../config/invitation';

interface Petal {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  angle: number;
  spin: number;
  alpha: number;
  color: string;
}

interface Firefly {
  x: number;
  y: number;
  r: number;
  speedY: number;
  drift: number;
  phase: number;
}

export interface BackgroundStageProps {
  onVideoReady?: () => void;
}

export const BackgroundStage = forwardRef<HTMLVideoElement, BackgroundStageProps>(
  function BackgroundStage({ onVideoReady }, forwardedRef) {
    const localVideoRef = useRef<HTMLVideoElement | null>(null);
    const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const particlesCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const [videoReady, setVideoReady] = useState(false);
    const videoReadyRef = useRef(false);
    videoReadyRef.current = videoReady;

    const onVideoReadyRef = useRef(onVideoReady);
    onVideoReadyRef.current = onVideoReady;

    const assignVideoRef = (el: HTMLVideoElement | null) => {
      localVideoRef.current = el;
      if (typeof forwardedRef === 'function') {
        forwardedRef(el);
      } else if (forwardedRef) {
        forwardedRef.current = el;
      }
    };

    useEffect(() => {
      const videoEl = localVideoRef.current;
      if (!videoEl) return;

      let notified = false;
      const tryPlay = () => {
        videoEl.play().catch(() => {});
      };

      const markReady = () => {
        setVideoReady(true);
        tryPlay();
        if (!notified) {
          notified = true;
          onVideoReadyRef.current?.();
        }
      };

      videoEl.addEventListener('loadeddata', markReady);
      videoEl.addEventListener('canplay', markReady);
      videoEl.addEventListener('canplaythrough', markReady);

      if (videoEl.readyState >= 2) {
        markReady();
      } else {
        tryPlay();
      }

      // Resume video on first touch/pointer if iOS Low Power paused autoplay
      const onFirstInteraction = () => {
        tryPlay();
      };
      window.addEventListener('pointerdown', onFirstInteraction, { once: true, passive: true });

      return () => {
        videoEl.removeEventListener('loadeddata', markReady);
        videoEl.removeEventListener('canplay', markReady);
        videoEl.removeEventListener('canplaythrough', markReady);
        window.removeEventListener('pointerdown', onFirstInteraction);
      };
    }, []);

    useEffect(() => {
      const fbCanvas = fallbackCanvasRef.current;
      const ptCanvas = particlesCanvasRef.current;
      if (!fbCanvas || !ptCanvas) return;

      const fbCtx = fbCanvas.getContext('2d');
      const ptCtx = ptCanvas.getContext('2d');
      if (!fbCtx || !ptCtx) return;

      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;

      let fbW = 320;
      let fbH = 320;
      let ptW = window.innerWidth;
      let ptH = window.innerHeight;
      const petals: Petal[] = [];
      const fireflies: Firefly[] = [];

      const resize = () => {
        fbW = fbCanvas.width = Math.max(320, Math.floor(window.innerWidth * 0.45));
        fbH = fbCanvas.height = Math.max(320, Math.floor(window.innerHeight * 0.45));
        ptW = ptCanvas.width = window.innerWidth;
        ptH = ptCanvas.height = window.innerHeight;

        petals.length = 0;
        fireflies.length = 0;
        const pCount = ptW < 640 ? 12 : 20;
        const fCount = ptW < 640 ? 14 : 24;

        for (let i = 0; i < pCount; i++) {
          petals.push({
            x: Math.random() * ptW,
            y: Math.random() * ptH,
            size: 4 + Math.random() * 5.5,
            speedY: 0.3 + Math.random() * 0.5,
            speedX: (Math.random() - 0.5) * 0.3,
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 0.015,
            alpha: 0.3 + Math.random() * 0.4,
            color: i % 3 === 0 ? '#ff7fa3' : '#f5b7c8',
          });
        }

        for (let i = 0; i < fCount; i++) {
          fireflies.push({
            x: Math.random() * ptW,
            y: Math.random() * ptH,
            r: 1.4 + Math.random() * 2.1,
            speedY: -0.12 - Math.random() * 0.22,
            drift: Math.random() * Math.PI * 2,
            phase: Math.random() * Math.PI * 2,
          });
        }
      };

      resize();
      window.addEventListener('resize', resize);

      let rafId = 0;

      const drawBackdrop = (t: number) => {
        fbCtx.fillStyle = '#0b090e';
        fbCtx.fillRect(0, 0, fbW, fbH);

        const orbs = [
          {
            x: fbW * (0.28 + Math.sin(t * 0.42) * 0.16),
            y: fbH * (0.3 + Math.cos(t * 0.34) * 0.15),
            r: Math.max(fbW, fbH) * 0.54,
            c1: 'rgba(255, 127, 163, 0.26)',
            c2: 'rgba(255, 127, 163, 0)',
          },
          {
            x: fbW * (0.72 + Math.cos(t * 0.36) * 0.15),
            y: fbH * (0.68 + Math.sin(t * 0.4) * 0.15),
            r: Math.max(fbW, fbH) * 0.58,
            c1: 'rgba(223, 192, 132, 0.20)',
            c2: 'rgba(223, 192, 132, 0)',
          },
          {
            x: fbW * (0.5 + Math.sin(t * 0.26 + 1.5) * 0.2),
            y: fbH * (0.48 + Math.cos(t * 0.3 + 1) * 0.18),
            r: Math.max(fbW, fbH) * 0.46,
            c1: 'rgba(148, 56, 110, 0.22)',
            c2: 'rgba(148, 56, 110, 0)',
          },
        ];

        for (const o of orbs) {
          const g = fbCtx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
          g.addColorStop(0, o.c1);
          g.addColorStop(1, o.c2);
          fbCtx.fillStyle = g;
          fbCtx.fillRect(0, 0, fbW, fbH);
        }
      };

      const renderFrame = (now: number) => {
        if (document.hidden) {
          rafId = requestAnimationFrame(renderFrame);
          return;
        }

        if (!videoReadyRef.current) {
          drawBackdrop(prefersReducedMotion ? 0 : now * 0.001);
        }

        if (!prefersReducedMotion) {
          ptCtx.clearRect(0, 0, ptW, ptH);

          for (const p of petals) {
            p.y += p.speedY;
            p.x += p.speedX + Math.sin(p.angle) * 0.22;
            p.angle += p.spin;
            if (p.y > ptH + 20) {
              p.y = -15;
              p.x = Math.random() * ptW;
            }
            if (p.x > ptW + 20) p.x = -15;
            if (p.x < -20) p.x = ptW + 15;

            ptCtx.save();
            ptCtx.translate(p.x, p.y);
            ptCtx.rotate(p.angle);
            ptCtx.globalAlpha = p.alpha;
            ptCtx.fillStyle = p.color;
            ptCtx.beginPath();
            ptCtx.ellipse(0, 0, p.size, p.size * 0.54, 0, 0, Math.PI * 2);
            ptCtx.fill();
            ptCtx.restore();
          }

          for (const f of fireflies) {
            f.y += f.speedY;
            f.phase += 0.024;
            f.x += Math.sin(f.phase + f.drift) * 0.25;
            if (f.y < -10) {
              f.y = ptH + 10;
              f.x = Math.random() * ptW;
            }
            const glowAlpha = 0.2 + (Math.sin(f.phase) + 1) * 0.34;
            ptCtx.save();
            ptCtx.globalAlpha = glowAlpha;
            const grad = ptCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 4.2);
            grad.addColorStop(0, 'rgba(255, 224, 150, 0.92)');
            grad.addColorStop(1, 'rgba(255, 200, 110, 0)');
            ptCtx.fillStyle = grad;
            ptCtx.beginPath();
            ptCtx.arc(f.x, f.y, f.r * 4.2, 0, Math.PI * 2);
            ptCtx.fill();
            ptCtx.restore();
          }

          rafId = requestAnimationFrame(renderFrame);
        }
      };

      rafId = requestAnimationFrame(renderFrame);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
      };
    }, []);

    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 overflow-hidden bg-gradient-to-b from-[#160e1d] via-[#0b090e] to-[#1a1022] pointer-events-none [contain:strict] [transform:translate3d(0,0,0)]"
      >
        <canvas
          ref={fallbackCanvasRef}
          className={`absolute inset-0 w-full h-full block ${
            videoReady ? 'hidden' : 'block'
          }`}
        />
        <video
          ref={assignVideoRef}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          className={`absolute inset-0 w-full h-full object-cover [transform:translate3d(0,0,0)] transition-opacity duration-500 ${
            videoReady ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {INVITATION_CONFIG.assets.videoPaths.map((src) => (
            <source
              key={src}
              src={src}
              type={src.endsWith('.webm') ? 'video/webm' : 'video/mp4'}
            />
          ))}
        </video>
        <canvas
          ref={particlesCanvasRef}
          className="absolute inset-0 w-full h-full block [transform:translate3d(0,0,0)]"
        />
      </div>
    );
  },
);
