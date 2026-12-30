export interface AlphaBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  shouldTrim: boolean;
}

/**
 * Finds the tight bounding box around non-transparent pixels from RGBA image data.
 * Adds a small proportional padding so soft anti-aliased edges or shadows never clip,
 * and marks `shouldTrim: true` only when transparent margins are meaningfully large.
 */
export function findOpaqueBounds(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 14,
  paddingRatio = 0.02,
  minMarginRatioToTrim = 0.06,
): AlphaBoundingBox {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return { x: 0, y: 0, width: Math.max(0, width), height: Math.max(0, height), shouldTrim: false };
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (rgba[rowOffset + x * 4 + 3] > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, width, height, shouldTrim: false };
  }

  const rawWidth = maxX - minX + 1;
  const rawHeight = maxY - minY + 1;

  const padX = Math.ceil(rawWidth * paddingRatio);
  const padY = Math.ceil(rawHeight * paddingRatio);

  const x = Math.max(0, minX - padX);
  const y = Math.max(0, minY - padY);
  const right = Math.min(width, maxX + 1 + padX);
  const bottom = Math.min(height, maxY + 1 + padY);
  const boxWidth = right - x;
  const boxHeight = bottom - y;

  const trimmedWidthRatio = 1 - boxWidth / width;
  const trimmedHeightRatio = 1 - boxHeight / height;
  const shouldTrim =
    trimmedWidthRatio >= minMarginRatioToTrim ||
    trimmedHeightRatio >= minMarginRatioToTrim;

  return {
    x,
    y,
    width: boxWidth,
    height: boxHeight,
    shouldTrim,
  };
}

/**
 * Inspects a loaded HTMLImageElement for large transparent cutout margins (such as
 * Picsart sticker/cutout PNGs) and returns a tightly cropped high-resolution object URL
 * when significant empty padding is detected. Returns null if no trimming is needed.
 */
export async function createTrimmedImageUrl(
  img: HTMLImageElement,
  maxOutputDimension = 1280,
): Promise<string | null> {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH) return null;

  const sampleMax = 256;
  const sampleScale = Math.min(1, sampleMax / Math.max(natW, natH));
  const sampleW = Math.max(1, Math.round(natW * sampleScale));
  const sampleH = Math.max(1, Math.round(natH * sampleScale));

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = sampleW;
  sampleCanvas.height = sampleH;
  const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!sampleCtx) return null;

  try {
    sampleCtx.drawImage(img, 0, 0, sampleW, sampleH);
    const { data } = sampleCtx.getImageData(0, 0, sampleW, sampleH);
    const sampleBounds = findOpaqueBounds(data, sampleW, sampleH);
    if (!sampleBounds.shouldTrim) {
      return null;
    }

    const sx = Math.max(0, Math.floor(sampleBounds.x / sampleScale));
    const sy = Math.max(0, Math.floor(sampleBounds.y / sampleScale));
    const sw = Math.min(natW - sx, Math.ceil(sampleBounds.width / sampleScale));
    const sh = Math.min(natH - sy, Math.ceil(sampleBounds.height / sampleScale));
    if (sw <= 0 || sh <= 0) return null;

    const outScale = Math.min(1, maxOutputDimension / Math.max(sw, sh));
    const outW = Math.max(1, Math.round(sw * outScale));
    const outH = Math.max(1, Math.round(sh * outScale));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) return null;

    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    return await new Promise<string | null>((resolve) => {
      outCanvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          resolve(URL.createObjectURL(blob));
        },
        'image/png',
      );
    });
  } catch {
    // Graceful fallback if canvas is tainted or unsupported
    return null;
  }
}
