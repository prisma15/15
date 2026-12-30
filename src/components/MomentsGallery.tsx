import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GalleryPhotoConfig, INVITATION_CONFIG } from '../config/invitation';
import { createTrimmedImageUrl } from '../utils/imageTrim';

function ResilientGalleryImage({
  photo,
  isActive,
  shouldLoad,
  onUnavailable,
}: {
  photo: GalleryPhotoConfig;
  isActive: boolean;
  shouldLoad: boolean;
  onUnavailable: (id: string) => void;
}) {
  const candidates = [photo.src, ...(photo.fallbackSrcs ?? [])];
  const [attemptIndex, setAttemptIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [allFailed, setAllFailed] = useState(false);
  const [trimmedSrc, setTrimmedSrc] = useState<string | null>(null);
  const trimmedForAttemptRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  const rawSrc = candidates[attemptIndex];
  const displaySrc = trimmedSrc ?? rawSrc;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (trimmedSrc) {
        URL.revokeObjectURL(trimmedSrc);
      }
    };
  }, [trimmedSrc]);

  useEffect(() => {
    if (allFailed) {
      onUnavailable(photo.id);
    }
  }, [allFailed, onUnavailable, photo.id]);

  if (allFailed || !rawSrc) {
    return (
      <div className="w-72 h-[420px] sm:w-96 sm:h-[520px] rounded-[32px] border border-[#dfc084]/35 bg-gradient-to-b from-[#2a1935]/80 via-[#181022]/85 to-[#110a18]/90 flex flex-col items-center justify-center px-6 text-center shadow-2xl">
        <span className="font-script text-6xl text-[#f5b7c8] text-glow-pink mb-3">
          {photo.monogram}
        </span>
        <span className="font-serif-elegant italic text-xl text-[#f6ecde]">
          {photo.caption ?? INVITATION_CONFIG.honoreeFirstName}
        </span>
        <span className="text-xs text-[#dfc084]/80 mt-2 tracking-wide">
          {INVITATION_CONFIG.honoreeName}
        </span>
      </div>
    );
  }

  return (
    <>
      {!loaded && (
        <div className="w-72 h-[420px] sm:w-96 sm:h-[520px] rounded-[32px] border border-[#dfc084]/30 bg-gradient-to-b from-[#2a1935]/70 via-[#181022]/75 to-[#110a18]/80 flex flex-col items-center justify-center px-6 text-center shadow-2xl">
          <span className="font-script text-6xl text-[#f5b7c8] text-glow-pink mb-3">
            {photo.monogram}
          </span>
          <span className="font-serif-elegant italic text-xl text-[#f6ecde]">
            {photo.caption ?? INVITATION_CONFIG.honoreeFirstName}
          </span>
          <span className="text-xs text-[#dfc084]/80 mt-2 tracking-wide">
            {INVITATION_CONFIG.honoreeName}
          </span>
        </div>
      )}
      {shouldLoad && (
        <img
          src={displaySrc}
          alt={photo.alt}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => {
            const imgEl = e.currentTarget;
            if (imgEl.naturalWidth > 0) {
              setLoaded(true);
              if (trimmedForAttemptRef.current !== attemptIndex && !trimmedSrc) {
                trimmedForAttemptRef.current = attemptIndex;
                void createTrimmedImageUrl(imgEl, 1024).then((blobUrl) => {
                  if (!blobUrl) return;
                  if (!mountedRef.current) {
                    URL.revokeObjectURL(blobUrl);
                    return;
                  }
                  setTrimmedSrc(blobUrl);
                });
              }
            } else if (attemptIndex + 1 < candidates.length) {
              setAttemptIndex((i) => i + 1);
            } else {
              setAllFailed(true);
            }
          }}
          onError={() => {
            if (trimmedSrc) {
              setTrimmedSrc(null);
              return;
            }
            setLoaded(false);
            if (attemptIndex + 1 < candidates.length) {
              setAttemptIndex((i) => i + 1);
            } else {
              setAllFailed(true);
            }
          }}
          className={`relative z-10 w-full h-full max-h-[580px] sm:max-h-[750px] object-contain animate-float-gentle drop-shadow-[0_14px_22px_rgba(0,0,0,0.58)] [transform:translate3d(0,0,0)] ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </>
  );
}

export interface MomentsGalleryProps {
  preloadEnabled?: boolean;
}

export function MomentsGallery({ preloadEnabled = true }: MomentsGalleryProps) {
  const allPhotos = INVITATION_CONFIG.assets.galleryPhotos;
  const [unavailableIds, setUnavailableIds] = useState<Record<string, true>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [unlockedCount, setUnlockedCount] = useState(0);

  // Stagger background photo decoding one by one after critical boot completes
  // so 18MB of PNGs never compete with the video, audio, or 3D envelope intro.
  useEffect(() => {
    if (!preloadEnabled) return;
    if (unlockedCount >= allPhotos.length) return;
    const delayMs = unlockedCount === 0 ? 0 : 180;
    const timer = window.setTimeout(() => {
      setUnlockedCount((c) => Math.min(allPhotos.length, Math.max(2, c + 1)));
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [preloadEnabled, unlockedCount, allPhotos.length]);

  const handleUnavailable = useCallback((id: string) => {
    setUnavailableIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);

  const availablePhotos = allPhotos.filter((p) => !unavailableIds[p.id]);
  const photos = availablePhotos.length > 0 ? availablePhotos : allPhotos;
  const safeIndex = activeIndex % photos.length;

  useEffect(() => {
    if (activeIndex >= photos.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, photos.length]);

  useEffect(() => {
    if (!autoPlay || photos.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % photos.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, [autoPlay, photos.length]);

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % photos.length);
  };

  return (
    <section
      aria-labelledby="moments-heading"
      className="mt-20 sm:mt-24 -mx-3 sm:mx-0 lg:-mx-20"
      data-testid="moments-gallery"
    >
      {/* Open, airy gallery frame with zero expensive blur filters so fast scrolling stays locked at 60fps */}
      <div
        className="rounded-3xl overflow-hidden px-1 sm:px-4 py-6 sm:py-8 text-center border border-[#f5b7c8]/22 shadow-[0_18px_46px_rgba(0,0,0,0.34)] [contain:layout_style_paint] [transform:translate3d(0,0,0)]"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, rgba(36, 20, 44, 0.56) 0%, rgba(16, 10, 22, 0.68) 68%, rgba(12, 8, 18, 0.76) 100%)',
        }}
      >
        <p className="text-sm sm:text-base uppercase tracking-[0.22em] text-[#dfc084] hero-text-shadow font-medium mb-1">
          Momentos especiales
        </p>
        <h2
          id="moments-heading"
          className="font-script text-6xl sm:text-7xl text-[#f5b7c8] text-glow-pink mb-3"
        >
          {INVITATION_CONFIG.honoreeFirstName}
        </h2>

        <div className="relative w-full h-[580px] sm:h-[750px] flex items-center justify-center overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute w-80 h-80 sm:w-[34rem] sm:h-[34rem] rounded-full animate-halo-pulse pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(255, 127, 163, 0.34) 0%, rgba(223, 192, 132, 0.18) 38%, rgba(255, 127, 163, 0) 72%)',
            }}
          />

          {photos.map((photo, index) => {
            const isActive = index === safeIndex;
            return (
              <div
                key={photo.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 flex flex-col items-center justify-center px-0.5 py-1 sm:px-2 sm:py-2 transition-all duration-700 ease-out ${
                  isActive
                    ? 'opacity-100 scale-100 translate-y-0'
                    : 'opacity-0 scale-95 translate-y-3 pointer-events-none'
                }`}
              >
                <ResilientGalleryImage
                  photo={photo}
                  isActive={isActive}
                  shouldLoad={preloadEnabled && (index < unlockedCount || isActive)}
                  onUnavailable={handleUnavailable}
                />
              </div>
            );
          })}
        </div>

        {/* Clean single-row gallery controls (>=44px touch targets, responsive for up to 8 slides) */}
        <div className="mt-4 px-2 sm:px-3 flex items-center justify-between gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Foto anterior"
            className="min-h-[44px] min-w-[44px] shrink-0 rounded-full border border-[#dfc084]/40 bg-[#160f1d]/82 text-[#f6ecde] hover:border-[#dfc084] flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div
            className="flex items-center justify-center gap-0.5 sm:gap-1.5 flex-1 min-w-0"
            role="tablist"
            aria-label="Seleccionar foto"
          >
            {photos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                role="tab"
                aria-selected={idx === safeIndex}
                aria-label={`Ver foto ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className="min-h-[44px] min-w-[16px] sm:min-w-[24px] flex items-center justify-center cursor-pointer"
              >
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    idx === safeIndex
                      ? 'w-5 sm:w-7 h-2 bg-[#ff7fa3]'
                      : 'w-2 h-2 bg-[#f6ecde]/40 hover:bg-[#f6ecde]/75'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setAutoPlay((v) => !v)}
              aria-label={autoPlay ? 'Pausar galería' : 'Reproducir galería'}
              aria-pressed={autoPlay}
              className="min-h-[44px] min-w-[44px] rounded-full border border-[#f5b7c8]/30 bg-[#160f1d]/82 text-[#f5b7c8] hover:border-[#f5b7c8]/65 flex items-center justify-center transition-colors cursor-pointer"
            >
              {autoPlay ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Foto siguiente"
              className="min-h-[44px] min-w-[44px] rounded-full border border-[#dfc084]/40 bg-[#160f1d]/82 text-[#f6ecde] hover:border-[#dfc084] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
