import {
  Calendar,
  CalendarPlus,
  ChevronDown,
  MapPin,
  Navigation,
  RotateCcw,
  Shirt,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { BackgroundStage } from './components/BackgroundStage';
import { CountdownSection } from './components/CountdownSection';
import { EnvelopeIntroOverlay } from './components/EnvelopeIntroOverlay';
import { MomentsGallery } from './components/MomentsGallery';
import { RsvpSection } from './components/RsvpSection';
import { INVITATION_CONFIG } from './config/invitation';
import { useInvitationAudio } from './hooks/useInvitationAudio';
import {
  buildGoogleCalendarUrl,
  downloadIcsCalendarFile,
} from './utils/calendar';
import {
  getPreloadedEnvelopeTexture,
  waitForCriticalBootAssets,
} from './utils/preloader';

// Kick off custom envelope texture download & decode immediately at module boot
if (typeof window !== 'undefined') {
  void getPreloadedEnvelopeTexture(INVITATION_CONFIG.assets.envelopeTexturePaths);
}

type AppViewState = 'envelope' | 'opening' | 'main';

function isAutostartMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const [viewState, setViewState] = useState<AppViewState>(() =>
    isAutostartMode() ? 'main' : 'envelope',
  );
  const [resetSignal, setResetSignal] = useState(0);
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const [bootReady, setBootReady] = useState(() => isAutostartMode());
  const [envelopeTexture, setEnvelopeTexture] = useState<HTMLImageElement | null>(null);
  const [galleryPreloadEnabled, setGalleryPreloadEnabled] = useState(() =>
    isAutostartMode(),
  );

  const { isPlaying, startMusicFromGesture, stopMusic, toggleMusic } =
    useInvitationAudio();

  useEffect(() => {
    const locked = viewState !== 'main' || !bootReady;
    document.body.classList.toggle('scroll-locked', locked);
    document.body.setAttribute('data-state', bootReady ? viewState : 'loading');
    return () => {
      document.body.classList.remove('scroll-locked');
    };
  }, [viewState, bootReady]);

  // Wait for critical envelope texture + background video to buffer before revealing the 3D envelope
  useEffect(() => {
    if (bootReady) return;
    if (!videoEl) return;

    let cancelled = false;
    void waitForCriticalBootAssets({
      envelopeTexturePaths: INVITATION_CONFIG.assets.envelopeTexturePaths,
      videoElement: videoEl,
      maxWaitMs: 2400,
    }).then((result) => {
      if (cancelled) return;
      if (result.envelopeTexture) {
        setEnvelopeTexture(result.envelopeTexture);
      }
      setBootReady(true);
    });

    return () => {
      cancelled = true;
    };
  }, [bootReady, videoEl]);

  // Keep texture ref updated even in autostart mode if user replays envelope later
  useEffect(() => {
    if (envelopeTexture) return;
    let cancelled = false;
    void getPreloadedEnvelopeTexture(
      INVITATION_CONFIG.assets.envelopeTexturePaths,
    ).then((img) => {
      if (!cancelled && img) {
        setEnvelopeTexture(img);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [envelopeTexture]);

  // Start silent background preloading of gallery photos right after envelope fly-in settles
  useEffect(() => {
    if (!bootReady || galleryPreloadEnabled) return;
    const delay = viewState === 'main' ? 0 : 900;
    const timer = window.setTimeout(() => {
      setGalleryPreloadEnabled(true);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [bootReady, galleryPreloadEnabled, viewState]);

  const handleEnterWithMusic = useCallback(() => {
    if (viewState !== 'envelope') return;
    // Trigger synchronously inside gesture handler for iOS & Android autoplay rules
    startMusicFromGesture();
    if (videoEl) {
      videoEl.play().catch(() => {});
    }
    setViewState('opening');
  }, [startMusicFromGesture, videoEl, viewState]);

  const handleEnterWithoutMusic = useCallback(() => {
    if (viewState !== 'envelope') return;
    stopMusic();
    if (videoEl) {
      videoEl.play().catch(() => {});
    }
    setViewState('opening');
  }, [stopMusic, videoEl, viewState]);

  const handleOpenComplete = useCallback(() => {
    setFlashActive(true);
    window.setTimeout(() => {
      setViewState('main');
      window.setTimeout(() => setFlashActive(false), 260);
    }, 140);
  }, []);

  const handleReplayEnvelope = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setResetSignal((s) => s + 1);
    setViewState('envelope');
  }, []);

  const mapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
    INVITATION_CONFIG.mapsQuery,
  )}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

  const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    INVITATION_CONFIG.mapsQuery,
  )}`;

  const calendarEvent = {
    title: `${INVITATION_CONFIG.eventTitle} — ${INVITATION_CONFIG.honoreeName}`,
    description: `¡Te invito a festejar mis 15 años! Vestimenta: ${INVITATION_CONFIG.dressCode}. Lugar: ${INVITATION_CONFIG.venueName}, ${INVITATION_CONFIG.venueCity}.`,
    location: `${INVITATION_CONFIG.venueName}, ${INVITATION_CONFIG.venueCity}`,
    startIso: INVITATION_CONFIG.targetIsoDate,
    endIso: INVITATION_CONFIG.endIsoDate,
    timezone: INVITATION_CONFIG.eventTimezone,
  };

  const googleCalendarUrl = buildGoogleCalendarUrl(calendarEvent);

  return (
    <div className="relative min-h-[100dvh]" data-state={viewState}>
      <BackgroundStage ref={setVideoEl} />

      {/* Soft luminous crossfade flash at end of envelope zoom */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[55] pointer-events-none transition-opacity duration-300 ${
          flashActive ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at center, rgba(246, 236, 222, 0.72) 0%, rgba(245, 183, 200, 0.34) 48%, rgba(11, 9, 14, 0.55) 100%)',
        }}
      />

      {/* Top floating controls in main view (compact, <= 15% viewport cap) */}
      {viewState === 'main' && (
        <div className="fixed top-0 inset-x-0 z-40 pointer-events-none flex items-center justify-between px-4 pt-[max(0.85rem,env(safe-area-inset-top))]">
          <button
            type="button"
            onClick={handleReplayEnvelope}
            aria-label="Repetir animación del sobre"
            className="pointer-events-auto min-h-[44px] px-3.5 rounded-full glass-panel hud-pill-blur text-[11px] uppercase tracking-[0.14em] text-[#dfc084] hover:text-[#f6ecde] hover:border-[#dfc084]/60 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">Repetir sobre</span>
          </button>

          <button
            type="button"
            onClick={toggleMusic}
            aria-label={isPlaying ? 'Pausar música' : 'Reproducir música'}
            aria-pressed={isPlaying}
            className="pointer-events-auto min-h-[44px] min-w-[44px] rounded-full glass-panel hud-pill-blur text-[#f6ecde] hover:text-[#f5b7c8] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5" />
            )}
          </button>
        </div>
      )}

      {/* Minimal luxury monogram veil while critical video & envelope texture preload */}
      <div
        aria-hidden={bootReady}
        data-testid="preload-curtain"
        className={`fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#0b090e] transition-opacity duration-250 ${
          bootReady ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="w-24 h-24 rounded-full border border-[#dfc084]/45 animate-ping absolute opacity-35"
          />
          <div className="w-24 h-24 rounded-full border border-[#dfc084]/55 bg-[#181022]/85 flex items-center justify-center shadow-[0_0_36px_rgba(245,183,200,0.22)]">
            <span className="font-script text-5xl text-[#f5b7c8] text-glow-pink translate-y-1">
              {INVITATION_CONFIG.monogram}
            </span>
          </div>
        </div>
      </div>

      {/* Pre-mounted underneath the veil so WebGL shaders compile before fly-in begins */}
      <EnvelopeIntroOverlay
        visible={viewState !== 'main'}
        entranceActive={bootReady}
        isOpening={viewState === 'opening'}
        resetSignal={resetSignal}
        videoElement={videoEl}
        preloadedTexture={envelopeTexture}
        onEnterWithMusic={handleEnterWithMusic}
        onEnterWithoutMusic={handleEnterWithoutMusic}
        onOpenAnimationComplete={handleOpenComplete}
      />

      {/* Main Invitation Content */}
      <main
        id="main-content"
        aria-hidden={viewState !== 'main'}
        className={`relative z-10 w-full max-w-3xl mx-auto px-5 sm:px-6 pb-20 pt-20 sm:pt-24 transition-opacity duration-500 ${
          viewState === 'main' ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* SECTION 1: HERO */}
        <section
          id="hero-section"
          className="text-center min-h-[78dvh] flex flex-col justify-center items-center"
        >
          <p className="inline-flex items-center justify-center gap-2 text-sm sm:text-base uppercase tracking-[0.22em] text-[#dfc084] hero-text-shadow font-medium mb-5">
            <Sparkles className="w-4 h-4 text-[#ff7fa3] shrink-0" aria-hidden="true" />
            <span>{INVITATION_CONFIG.heroKicker}</span>
          </p>

          <h1
            className="font-script text-[#f6ecde] text-glow-pink leading-[1.04] mt-1 mb-4 px-1"
            style={{
              fontSize: 'clamp(4.1rem, 13.5vw, 7.2rem)',
              textWrap: 'balance',
            }}
          >
            {INVITATION_CONFIG.honoreeLine1}
            <br />
            {INVITATION_CONFIG.honoreeLine2}
          </h1>

          <div className="ornament-divider my-4" aria-hidden="true">
            <span className="text-[#dfc084] text-base hero-text-shadow">✦</span>
          </div>

          <p className="font-serif-elegant italic text-2xl sm:text-3xl text-[#f6ecde] hero-text-shadow max-w-xl leading-relaxed mt-1">
            {INVITATION_CONFIG.heroQuote}
          </p>

          <p className="mt-6 text-base sm:text-lg uppercase tracking-[0.22em] text-[#dfc084] hero-text-shadow font-semibold">
            {INVITATION_CONFIG.dateDisplay}
          </p>

          <div className="mt-6 flex flex-col items-center gap-4">
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById('rsvp-section')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="min-h-[44px] px-6 py-2 rounded-full text-xs sm:text-sm uppercase tracking-[0.18em] font-medium text-[#f6ecde]/90 bg-[#140f18]/55 border border-[#dfc084]/40 hover:border-[#dfc084]/80 hover:bg-[#dfc084]/14 hover:text-white active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              Asistiré
            </button>

            <a
              href="#details-section"
              className="min-h-[44px] px-4 inline-flex flex-col items-center gap-1.5 text-[#f6ecde]/75 hover:text-[#f5b7c8] transition-colors"
            >
              <span className="text-xs uppercase tracking-[0.2em]">
                Deslizá hacia abajo
              </span>
              <ChevronDown className="w-5 h-5 text-[#ff7fa3]" />
            </a>
          </div>
        </section>

        {/* SECTION 2: WHEN & ADD TO CALENDAR */}
        <section
          id="details-section"
          aria-labelledby="when-heading"
          className="mt-20 sm:mt-24 scroll-mt-20"
        >
          <div className="glass-panel glass-panel-blur rounded-3xl p-7 sm:p-10 text-center flex flex-col items-center justify-center">
            <div className="w-24 h-24 rounded-full bg-[#f5b7c8]/15 border border-[#f5b7c8]/40 flex items-center justify-center text-[#f5b7c8] mb-5 shadow-[0_0_28px_rgba(245,183,200,0.18)]">
              <Calendar className="w-10 h-10" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <h2
              id="when-heading"
              className="text-sm sm:text-base uppercase tracking-[0.22em] text-[#dfc084] font-medium mb-2"
            >
              ¿Cuándo?
            </h2>
            <p className="font-serif-elegant text-4xl sm:text-5xl text-[#f6ecde] leading-snug [text-wrap:balance]">
              {INVITATION_CONFIG.dateLong}
            </p>
            <p className="text-lg sm:text-xl text-[#f5b7c8] mt-2 font-medium">
              {INVITATION_CONFIG.timeRange}
            </p>

            <div className="mt-6 w-full max-w-md flex flex-col sm:flex-row items-center justify-center gap-3">
              <a
                href={googleCalendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium text-[#f6ecde] bg-[#140f18]/80 border border-[#dfc084]/55 hover:bg-[#dfc084]/16 hover:border-[#dfc084] transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4 text-[#dfc084] shrink-0" aria-hidden="true" />
                <span>Google Calendar</span>
              </a>
              <button
                type="button"
                onClick={() => downloadIcsCalendarFile(calendarEvent)}
                className="min-h-[46px] w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium text-[#f6ecde] bg-[#140f18]/80 border border-[#f5b7c8]/45 hover:bg-[#f5b7c8]/15 hover:border-[#f5b7c8] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Smartphone className="w-4 h-4 text-[#f5b7c8] shrink-0" aria-hidden="true" />
                <span>Calendario iPhone</span>
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 3: DEDICATED MOMENTS GALLERY */}
        <MomentsGallery preloadEnabled={galleryPreloadEnabled} />

        {/* SECTION 4: LIVE COUNTDOWN (RIGHT ABOVE VENUE) */}
        <CountdownSection />

        {/* SECTION 5: VENUE & MAP */}
        <section
          id="venue-section"
          aria-labelledby="venue-heading"
          className="mt-20 sm:mt-24 scroll-mt-20"
        >
          <div className="glass-panel glass-panel-blur rounded-3xl p-6 sm:p-8 text-center flex flex-col items-center">
            <div className="w-12 h-12 rounded-full bg-[#f5b7c8]/15 border border-[#f5b7c8]/35 flex items-center justify-center text-[#f5b7c8] mx-auto mb-3.5">
              <MapPin className="w-5 h-5" />
            </div>

            <p className="text-sm uppercase tracking-[0.2em] text-[#dfc084] font-medium mb-1.5">
              ¿Dónde celebramos?
            </p>
            <h2
              id="venue-heading"
              className="font-serif-elegant text-4xl sm:text-5xl text-[#f6ecde] [text-wrap:balance]"
            >
              {INVITATION_CONFIG.venueName}
            </h2>
            <p className="text-base text-[#f6ecde]/80 mt-1.5 mb-5">
              {INVITATION_CONFIG.venueCity}
            </p>

            <div className="rounded-2xl overflow-hidden border border-[#dfc084]/35 bg-[#0e0a12] aspect-[16/10] w-full mb-5">
              {galleryPreloadEnabled && (
                <iframe
                  title={`Ubicación ${INVITATION_CONFIG.venueName}, ${INVITATION_CONFIG.venueCity}`}
                  src={mapsEmbedUrl}
                  className="w-full h-full border-0"
                  loading="eager"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              )}
            </div>

            <a
              href={mapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-sm sm:text-base font-medium text-[#f6ecde] bg-[#140f18]/80 border border-[#dfc084]/60 hover:bg-[#dfc084]/16 hover:border-[#dfc084] transition-colors w-full sm:w-auto"
            >
              <Navigation className="w-4 h-4 text-[#dfc084]" />
              <span>Cómo llegar en Google Maps</span>
            </a>
          </div>
        </section>

        {/* SECTION 6: DRESS CODE (BELOW VENUE) */}
        <section
          id="dresscode-section"
          aria-labelledby="dresscode-heading"
          className="mt-20 sm:mt-24 scroll-mt-20"
        >
          <div className="glass-panel glass-panel-blur rounded-3xl p-7 sm:p-10 text-center flex flex-col items-center justify-center">
            <div className="w-24 h-24 rounded-full bg-[#dfc084]/15 border border-[#dfc084]/45 flex items-center justify-center text-[#dfc084] mb-5 shadow-[0_0_28px_rgba(223,192,132,0.18)]">
              <Shirt className="w-10 h-10" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <h2
              id="dresscode-heading"
              className="text-sm sm:text-base uppercase tracking-[0.22em] text-[#dfc084] font-medium mb-2"
            >
              Vestimenta
            </h2>
            <p className="font-serif-elegant text-4xl sm:text-5xl text-[#f6ecde] leading-snug">
              {INVITATION_CONFIG.dressCode}
            </p>
            <p className="text-base text-[#f6ecde]/80 mt-2 max-w-md">
              {INVITATION_CONFIG.dressCodeNote}
            </p>
          </div>
        </section>

        {/* SECTION 7: RSVP */}
        <RsvpSection />

        {/* FOOTER */}
        <footer className="text-center mt-20">
          <div className="ornament-divider mb-4" aria-hidden="true">
            <span className="text-[#f5b7c8] text-xs">✦</span>
          </div>
          <p className="font-script text-4xl sm:text-5xl text-[#f5b7c8]">Te espero</p>
          <p className="text-xs sm:text-sm uppercase tracking-[0.22em] text-[#f6ecde]/70 mt-2">
            {INVITATION_CONFIG.honoreeName} · {INVITATION_CONFIG.eventTitle}
          </p>
        </footer>
      </main>
    </div>
  );
}
