import { Music } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { INVITATION_CONFIG } from '../config/invitation';
import { EnvelopeStage3D } from './EnvelopeStage3D';

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  decay: number;
  color: string;
}

export interface EnvelopeIntroOverlayProps {
  visible: boolean;
  entranceActive: boolean;
  isOpening: boolean;
  resetSignal: number;
  videoElement: HTMLVideoElement | null;
  preloadedTexture: HTMLImageElement | null;
  onEnterWithMusic: () => void;
  onEnterWithoutMusic: () => void;
  onOpenAnimationComplete: () => void;
}

export function EnvelopeIntroOverlay({
  visible,
  entranceActive,
  isOpening,
  resetSignal,
  videoElement,
  preloadedTexture,
  onEnterWithMusic,
  onEnterWithoutMusic,
  onOpenAnimationComplete,
}: EnvelopeIntroOverlayProps) {
  const magicCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparklesRef = useRef<Sparkle[]>([]);

  useEffect(() => {
    if (!visible || !entranceActive) return;
    const canvas = magicCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (prefersReducedMotion) return;

    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    let frame = 0;
    let rafId = 0;

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const spawn = (x: number, y: number, burst: boolean) => {
      const angle = Math.random() * Math.PI * 2;
      const speed = burst
        ? 2.0 + Math.random() * 4.8
        : 0.25 + Math.random() * 0.85;
      sparklesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (burst ? 0.45 : 0.22),
        size: burst ? 2.0 + Math.random() * 3.4 : 1.1 + Math.random() * 2.1,
        life: 1,
        decay: burst
          ? 0.016 + Math.random() * 0.014
          : 0.009 + Math.random() * 0.01,
        color: Math.random() > 0.42 ? '#ffe5a8' : '#ff9ec0',
      });
    };

    const drawStar = (
      x: number,
      y: number,
      r: number,
      alpha: number,
      color: string,
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * r * 2.0, Math.sin(a) * r * 2.0);
        ctx.lineTo(
          Math.cos(a + Math.PI / 4) * r * 0.52,
          Math.sin(a + Math.PI / 4) * r * 0.52,
        );
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const loop = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(loop);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      frame += 1;

      if (frame < 100 && frame % 3 === 0) {
        const p = frame / 100;
        const tx = w * (0.2 + p * 0.3) + (Math.random() - 0.5) * 80;
        const ty = h * (0.18 + p * 0.3) + (Math.random() - 0.5) * 60;
        spawn(tx, ty, false);
      } else if (frame % 6 === 0) {
        spawn(
          w / 2 + (Math.random() - 0.5) * 300,
          h * 0.48 + (Math.random() - 0.5) * 200,
          false,
        );
      }

      const arr = sparklesRef.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const s = arr[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= s.decay;
        if (s.life <= 0) {
          arr.splice(i, 1);
          continue;
        }
        drawStar(s.x, s.y, s.size, s.life, s.color);
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      sparklesRef.current = [];
    };
  }, [visible, entranceActive, resetSignal]);

  useEffect(() => {
    if (!isOpening) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = 0; i < 48; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.0 + Math.random() * 5.0;
      sparklesRef.current.push({
        x: w / 2,
        y: h * 0.48,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.4,
        size: 2.0 + Math.random() * 3.4,
        life: 1,
        decay: 0.016 + Math.random() * 0.014,
        color: Math.random() > 0.42 ? '#ffe5a8' : '#ff9ec0',
      });
    }
  }, [isOpening]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="envelope-intro-title"
      data-testid="envelope-overlay"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between px-5 safe-top safe-bottom overflow-hidden transition-opacity duration-700 ${
        isOpening ? 'pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 45%, rgba(255, 127, 163, 0.12) 0%, rgba(11, 9, 14, 0.46) 62%, rgba(8, 6, 11, 0.72) 100%)',
      }}
    >
      <div className="absolute inset-0 z-[2] flex items-center justify-center">
        <EnvelopeStage3D
          isOpen={isOpening}
          entranceActive={entranceActive}
          resetSignal={resetSignal}
          videoElement={videoElement}
          preloadedTexture={preloadedTexture}
          onTapEnvelope={onEnterWithMusic}
          onOpenAnimationComplete={onOpenAnimationComplete}
        />
      </div>

      <canvas
        ref={magicCanvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none z-[3]"
      />

      <div
        className={`relative z-[4] w-full max-w-xl text-center pt-2 transition-all duration-500 ${
          isOpening ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0'
        }`}
      >
        <p
          id="envelope-intro-title"
          className="text-xs sm:text-sm uppercase tracking-[0.24em] text-[#dfc084] text-glow-gold font-medium [text-wrap:balance]"
        >
          Has recibido una invitación especial — {INVITATION_CONFIG.eventTitle}
        </p>
      </div>

      <div
        className={`relative z-[4] w-full max-w-[460px] sm:max-w-[540px] text-center pb-10 sm:pb-14 transition-all duration-500 ${
          isOpening ? 'opacity-0 translate-y-3' : 'opacity-100 translate-y-0'
        }`}
      >
        <div className="flex flex-col sm:flex-row gap-3.5 w-full justify-center items-stretch sm:items-center">
          <button
            type="button"
            disabled={isOpening}
            onClick={onEnterWithMusic}
            className="min-h-[56px] sm:min-h-[60px] sm:flex-1 px-7 py-3.5 rounded-full text-base sm:text-[17px] font-semibold tracking-wide text-white bg-gradient-to-br from-[#f69cb8] to-[#e05686] shadow-[0_12px_30px_rgba(224,86,134,0.48)] hover:shadow-[0_16px_34px_rgba(255,127,163,0.62)] active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5b7c8]"
          >
            <Music className="w-5 h-5 shrink-0" />
            <span>Ingresar con música</span>
          </button>

          <button
            type="button"
            disabled={isOpening}
            onClick={onEnterWithoutMusic}
            className="min-h-[56px] sm:min-h-[60px] sm:flex-1 px-7 py-3.5 rounded-full text-base sm:text-[17px] font-medium tracking-wide text-[#f6ecde] bg-[#140f18]/88 border border-[#dfc084]/65 hover:bg-[#dfc084]/18 hover:border-[#dfc084] active:scale-[0.98] transition-all flex items-center justify-center whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#dfc084]"
          >
            <span>Ingresar sin música</span>
          </button>
        </div>

        <p className="text-xs sm:text-sm text-[#f6ecde]/82 mt-3.5 tracking-wide">
          Elegí una opción o tocá el sobre para abrir tu invitación
        </p>
      </div>
    </div>
  );
}
