/**
 * Coordinates critical first-screen preloading (envelope texture, background video,
 * typography) with a bounded safety timeout so mobile devices on slow links never hang.
 */

export interface PreloadGateResult {
  envelopeTexture: HTMLImageElement | null;
  videoReady: boolean;
  timedOut: boolean;
}

/**
 * Resolves with the inner promise result or `fallback` if `timeoutMs` elapses first.
 */
export function resolveWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  fallback: T,
): Promise<{ value: T; timedOut: boolean }> {
  if (timeoutMs <= 0) {
    return Promise.resolve({ value: fallback, timedOut: true });
  }

  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ value: fallback, timedOut: true });
    }, timeoutMs);

    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ value, timedOut: false });
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ value: fallback, timedOut: false });
      },
    );
  });
}

/**
 * Loads and decodes the first reachable image from `paths` so GPU upload is instantaneous.
 */
export async function preloadDecodedImage(
  paths: readonly string[],
): Promise<HTMLImageElement | null> {
  for (const url of paths) {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.decoding = 'async';
      el.onload = () => {
        if (typeof el.decode === 'function') {
          el.decode().then(
            () => resolve(el),
            () => resolve(el),
          );
        } else {
          resolve(el);
        }
      };
      el.onerror = () => resolve(null);
      el.src = url;
    });

    if (img && img.naturalWidth > 0) {
      return img;
    }
  }
  return null;
}

/**
 * Waits until a <video> element has buffered enough frames to play smoothly (readyState >= 3,
 * or loadeddata/canplay on mobile Safari where canplaythrough may defer until user gesture).
 */
export function waitForVideoBuffered(videoEl: HTMLVideoElement | null): Promise<boolean> {
  if (!videoEl) return Promise.resolve(false);
  if (videoEl.readyState >= 3) return Promise.resolve(true);

  return new Promise((resolve) => {
    let done = false;
    const finish = (ready: boolean) => {
      if (done) return;
      done = true;
      videoEl.removeEventListener('canplaythrough', onReady);
      videoEl.removeEventListener('canplay', onReady);
      videoEl.removeEventListener('loadeddata', onReady);
      videoEl.removeEventListener('error', onError);
      resolve(ready);
    };

    const onReady = () => {
      if (videoEl.readyState >= 2) {
        finish(true);
      }
    };
    const onError = () => finish(false);

    videoEl.addEventListener('canplaythrough', onReady);
    videoEl.addEventListener('canplay', onReady);
    videoEl.addEventListener('loadeddata', onReady);
    videoEl.addEventListener('error', onError);

    // Kick buffering immediately in case browser deferred fetch
    if (videoEl.readyState === 0) {
      try {
        videoEl.load();
      } catch {
        // ignore
      }
    }
  });
}

let cachedEnvelopePromise: Promise<HTMLImageElement | null> | null = null;

/**
 * Starts loading the envelope texture immediately (singleton cache so repeated reads are instant).
 */
export function getPreloadedEnvelopeTexture(
  paths: readonly string[],
): Promise<HTMLImageElement | null> {
  if (!cachedEnvelopePromise) {
    cachedEnvelopePromise = preloadDecodedImage(paths);
  }
  return cachedEnvelopePromise;
}

/**
 * Waits for critical first-screen assets (envelope texture, background video, fonts)
 * within a strict budget so the intro reveals already textured and fluid.
 */
export async function waitForCriticalBootAssets(options: {
  envelopeTexturePaths: readonly string[];
  videoElement: HTMLVideoElement | null;
  maxWaitMs?: number;
}): Promise<PreloadGateResult> {
  const maxWaitMs = options.maxWaitMs ?? 4000;

  const texturePromise = getPreloadedEnvelopeTexture(options.envelopeTexturePaths);
  const videoPromise = waitForVideoBuffered(options.videoElement);
  const fontsPromise =
    typeof document !== 'undefined' && document.fonts && document.fonts.ready
      ? resolveWithTimeout(document.fonts.ready.then(() => true), 1200, false)
      : Promise.resolve({ value: true, timedOut: false });

  const combined = Promise.all([texturePromise, videoPromise, fontsPromise]).then(
    ([envelopeTexture, videoReady]) => ({
      envelopeTexture,
      videoReady,
    }),
  );

  const raced = await resolveWithTimeout(combined, maxWaitMs, {
    envelopeTexture: null,
    videoReady: Boolean(options.videoElement && options.videoElement.readyState >= 2),
  });

  // If the overall gate timed out, still grab texture if it resolved before video
  const resolvedTexture =
    raced.value.envelopeTexture ??
    (await resolveWithTimeout(texturePromise, 50, null)).value;

  return {
    envelopeTexture: resolvedTexture,
    videoReady: raced.value.videoReady,
    timedOut: raced.timedOut,
  };
}
