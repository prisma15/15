import { useCallback, useEffect, useRef, useState } from 'react';
import { INVITATION_CONFIG } from '../config/invitation';

const MELODY_FREQS = [
  523.25, 659.25, 783.99, 1046.5,
  987.77, 783.99, 659.25, 587.33,
  440.0, 523.25, 659.25, 880.0,
  783.99, 659.25, 587.33, 523.25,
];

export interface InvitationAudioControls {
  isPlaying: boolean;
  startMusicFromGesture: () => void;
  stopMusic: () => void;
  toggleMusic: () => void;
}

export function useInvitationAudio(): InvitationAudioControls {
  const [isPlaying, setIsPlaying] = useState(false);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const trackIndexRef = useRef(0);
  const useFallbackRef = useRef(false);
  const wantedPlayingRef = useRef(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const noteIdxRef = useRef(0);

  const playSynthNote = useCallback((freq: number) => {
    const ctx = audioCtxRef.current;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.14, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

    osc1.connect(gain);
    osc2.connect(harmonicGain);
    harmonicGain.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.45);
    osc2.stop(now + 1.45);
  }, []);

  const stopSynth = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const ctx = audioCtxRef.current;
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }, []);

  const startSynthFromGesture = useCallback(() => {
    try {
      useFallbackRef.current = true;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        setIsPlaying(false);
        return;
      }

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        // Must be called synchronously in user gesture for iOS Safari
        ctx.resume().catch(() => {});
      }

      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }

      wantedPlayingRef.current = true;
      setIsPlaying(true);

      playSynthNote(MELODY_FREQS[noteIdxRef.current % MELODY_FREQS.length]);
      noteIdxRef.current += 1;

      timerRef.current = window.setInterval(() => {
        if (!wantedPlayingRef.current) return;
        playSynthNote(MELODY_FREQS[noteIdxRef.current % MELODY_FREQS.length]);
        noteIdxRef.current += 1;
      }, 680);
    } catch {
      setIsPlaying(false);
    }
  }, [playSynthNote]);

  useEffect(() => {
    const el = new Audio();
    el.loop = true;
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.src = INVITATION_CONFIG.assets.musicPaths[0];
    el.load();

    const onError = () => {
      const nextIdx = trackIndexRef.current + 1;
      if (nextIdx < INVITATION_CONFIG.assets.musicPaths.length) {
        trackIndexRef.current = nextIdx;
        el.src = INVITATION_CONFIG.assets.musicPaths[nextIdx];
        if (wantedPlayingRef.current) {
          el.play().catch(() => startSynthFromGesture());
        }
      } else {
        useFallbackRef.current = true;
        if (wantedPlayingRef.current) {
          startSynthFromGesture();
        }
      }
    };

    el.addEventListener('error', onError);
    audioElRef.current = el;

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (audioElRef.current && !audioElRef.current.paused) {
          audioElRef.current.pause();
        }
        stopSynth();
      } else if (wantedPlayingRef.current) {
        if (useFallbackRef.current) {
          startSynthFromGesture();
        } else if (audioElRef.current) {
          audioElRef.current.play().catch(() => {});
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      el.removeEventListener('error', onError);
      el.pause();
      el.src = '';
      stopSynth();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [startSynthFromGesture, stopSynth]);

  const startMusicFromGesture = useCallback(() => {
    wantedPlayingRef.current = true;
    setIsPlaying(true);

    // Pre-unlock WebAudio synchronously on iOS Safari in case MP3 fails to load
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx && !audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // ignore
    }

    const el = audioElRef.current;
    if (el && !useFallbackRef.current) {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!wantedPlayingRef.current) {
              el.pause();
            }
          })
          .catch(() => {
            if (wantedPlayingRef.current) {
              startSynthFromGesture();
            }
          });
        return;
      }
    }

    startSynthFromGesture();
  }, [startSynthFromGesture]);

  const stopMusic = useCallback(() => {
    wantedPlayingRef.current = false;
    setIsPlaying(false);
    try {
      if (audioElRef.current) {
        audioElRef.current.pause();
      }
    } catch {
      // ignore
    }
    stopSynth();
  }, [stopSynth]);

  const toggleMusic = useCallback(() => {
    if (wantedPlayingRef.current) {
      stopMusic();
    } else {
      startMusicFromGesture();
    }
  }, [startMusicFromGesture, stopMusic]);

  return {
    isPlaying,
    startMusicFromGesture,
    stopMusic,
    toggleMusic,
  };
}
