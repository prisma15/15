import * as THREE from 'three';
import { computeCoverCrop } from './envelopeMath';

export interface CanvasTexBundle {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
}

export function createRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCanvasTex(
  w: number,
  h: number,
  srgb: boolean = true,
  anisotropy: number = 1,
): CanvasTexBundle {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) {
    texture.colorSpace = THREE.SRGBColorSpace;
  }
  texture.anisotropy = anisotropy;
  return { canvas, ctx, texture };
}

/**
 * Generates seamless cotton-paper fiber + subtle cross-linen micro-relief bump texture
 * and matching roughness map so studio lights graze across realistic paper grain.
 */
export function createPaperGrainTextures(anisotropy: number): {
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const bumpBundle = createCanvasTex(size, size, false, anisotropy);
  const roughBundle = createCanvasTex(size, size, false, anisotropy);

  const bx = bumpBundle.ctx;
  const rx = roughBundle.ctx;

  bx.fillStyle = '#808080';
  bx.fillRect(0, 0, size, size);

  rx.fillStyle = '#c8c8c8'; // ~0.78 roughness base
  rx.fillRect(0, 0, size, size);

  const rand = createRng(41);

  // Subtle woven linen threads
  bx.lineWidth = 1;
  for (let y = 0; y < size; y += 4) {
    bx.strokeStyle = y % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    bx.beginPath();
    bx.moveTo(0, y);
    bx.lineTo(size, y);
    bx.stroke();
  }
  for (let x = 0; x < size; x += 4) {
    bx.strokeStyle = x % 8 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    bx.beginPath();
    bx.moveTo(x, 0);
    bx.lineTo(x, size);
    bx.stroke();
  }

  // Organic cotton paper fibers (wrapped seamlessly)
  for (let i = 0; i < 950; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const angle = rand() * Math.PI;
    const len = 3 + rand() * 11;
    const light = rand() < 0.5;
    bx.strokeStyle = light ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)';
    bx.lineWidth = 0.6 + rand() * 0.7;

    rx.strokeStyle = light ? 'rgba(235,235,235,0.12)' : 'rgba(165,165,165,0.12)';
    rx.lineWidth = 0.7 + rand() * 0.8;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (
          px + ox < -15 ||
          px + ox > size + 15 ||
          py + oy < -15 ||
          py + oy > size + 15
        ) {
          continue;
        }
        bx.beginPath();
        bx.moveTo(px + ox - Math.cos(angle) * len, py + oy - Math.sin(angle) * len);
        bx.lineTo(px + ox + Math.cos(angle) * len, py + oy + Math.sin(angle) * len);
        bx.stroke();

        rx.beginPath();
        rx.moveTo(px + ox - Math.cos(angle) * len, py + oy - Math.sin(angle) * len);
        rx.lineTo(px + ox + Math.cos(angle) * len, py + oy + Math.sin(angle) * len);
        rx.stroke();
      }
    }
  }

  for (const tex of [bumpBundle.texture, roughBundle.texture]) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 3);
    tex.needsUpdate = true;
  }

  return { bump: bumpBundle.texture, roughness: roughBundle.texture };
}

/**
 * Draws the procedural luxury velvet/damask fallback texture when no custom image is provided.
 */
function drawLuxuryDamaskBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
): void {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#291933');
  grad.addColorStop(0.5, '#1d1226');
  grad.addColorStop(1, '#130b1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft rose-gold ambient radial glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.42, Math.max(w, h) * 0.65);
  glow.addColorStop(0, 'rgba(245, 183, 200, 0.14)');
  glow.addColorStop(0.6, 'rgba(223, 192, 132, 0.05)');
  glow.addColorStop(1, 'rgba(11, 9, 14, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Delicate botanical diamond lattice
  const rand = createRng(seed);
  const step = Math.max(w, h) / 11;
  ctx.save();
  ctx.strokeStyle = 'rgba(223, 192, 132, 0.09)';
  ctx.lineWidth = 1.1;
  for (let x = -h; x < w + h; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h * 0.7, h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h * 0.7, 0);
    ctx.stroke();
  }

  for (let y = step * 0.5; y < h; y += step) {
    for (let x = step * 0.5; x < w; x += step) {
      const r = 3 + rand() * 3.5;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(245, 183, 200, 0.12)' : 'rgba(223, 192, 132, 0.13)';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export type EnvelopeTextureSource = HTMLImageElement | HTMLCanvasElement;

function getSourceDimensions(src: EnvelopeTextureSource): { w: number; h: number } {
  if (src instanceof HTMLCanvasElement) {
    return { w: src.width, h: src.height };
  }
  return { w: src.naturalWidth, h: src.naturalHeight };
}

/**
 * Downscales a loaded custom image once to <= 1024px so all 5 envelope surfaces
 * paint in a few milliseconds without repeatedly resampling multi-megapixel inputs.
 */
export function prepareEnvelopeTextureSource(
  img: HTMLImageElement | null,
  maxDim = 1024,
): HTMLCanvasElement | null {
  if (!img || !img.naturalWidth || !img.naturalHeight) return null;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

/**
 * Draws the user's custom image onto an envelope part canvas with realistic paper toning,
 * vignette edge shading, and seamless integration into the folds.
 */
function paintImageAdaptedSurface(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  img: EnvelopeTextureSource | null,
  focusY: number,
  tintAlpha: number,
  seed: number,
): void {
  const dims = img ? getSourceDimensions(img) : { w: 0, h: 0 };
  if (img && dims.w > 0 && dims.h > 0) {
    const crop = computeCoverCrop(dims.w, dims.h, w, h, focusY);
    ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);

    // Subtle tonal integration so gold foil & wax seal always read richly
    const glaze = ctx.createLinearGradient(0, 0, 0, h);
    glaze.addColorStop(0, `rgba(22, 13, 28, ${tintAlpha})`);
    glaze.addColorStop(0.55, `rgba(18, 11, 24, ${Math.max(0.12, tintAlpha - 0.1)})`);
    glaze.addColorStop(1, `rgba(12, 8, 17, ${tintAlpha + 0.1})`);
    ctx.fillStyle = glaze;
    ctx.fillRect(0, 0, w, h);
  } else {
    drawLuxuryDamaskBase(ctx, w, h, seed);
  }
}

export const ENVELOPE_FRONT_H = 691;
export const ENVELOPE_FLAP_H = 415;
export const ENVELOPE_HINGE_ROWS = 28;
export const ENVELOPE_TIP_Y = 367;
export const ENVELOPE_TIP_HW = 70;
export const ENVELOPE_TIP_DEPTH = 44;

export function flapTipAt(t: number): [number, number] {
  return [
    512 + ENVELOPE_TIP_HW - 2 * ENVELOPE_TIP_HW * t,
    ENVELOPE_TIP_Y + 2 * ENVELOPE_TIP_DEPTH * t * (1 - t),
  ];
}

export function paintPocketFrontTexture(
  bundle: CanvasTexBundle,
  customImg: EnvelopeTextureSource | null,
): void {
  const { ctx, canvas, texture } = bundle;
  const w = canvas.width;
  const h = canvas.height;

  // Base pocket background (side flaps behind the V-pocket)
  paintImageAdaptedSurface(ctx, w, h, customImg, 0.45, 0.36, 17);

  // Darken subtle side fold creases
  const sideCrease = ctx.createLinearGradient(0, 0, w, 0);
  sideCrease.addColorStop(0, 'rgba(6, 4, 10, 0.42)');
  sideCrease.addColorStop(0.08, 'rgba(6, 4, 10, 0)');
  sideCrease.addColorStop(0.92, 'rgba(6, 4, 10, 0)');
  sideCrease.addColorStop(1, 'rgba(6, 4, 10, 0.42)');
  ctx.fillStyle = sideCrease;
  ctx.fillRect(0, 0, w, h);

  // Front overlapping V-pocket with drop shadow onto side flaps
  const top = 0.42 * h;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-24, h + 24);
  ctx.quadraticCurveTo(250, 0.64 * h, 512, top);
  ctx.quadraticCurveTo(774, 0.64 * h, w + 24, h + 24);
  ctx.closePath();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = -8;
  ctx.fillStyle = '#1b1124';
  ctx.fill();

  // Clip inside the V-pocket and paint adapted lower part of the custom image
  ctx.shadowColor = 'transparent';
  ctx.clip();
  paintImageAdaptedSurface(ctx, w, h, customImg, 0.78, 0.28, 23);

  // Subtle upward inner shading along pocket seam
  const pocketShade = ctx.createLinearGradient(0, top, 0, h);
  pocketShade.addColorStop(0, 'rgba(255, 224, 185, 0.08)');
  pocketShade.addColorStop(0.18, 'rgba(20, 12, 26, 0.05)');
  pocketShade.addColorStop(1, 'rgba(8, 5, 12, 0.42)');
  ctx.fillStyle = pocketShade;
  ctx.fillRect(0, top, w, h - top);
  ctx.restore();

  // Delicate double gold foil line along the V-pocket lip
  ctx.save();
  ctx.strokeStyle = 'rgba(223, 192, 132, 0.78)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.quadraticCurveTo(250, 0.64 * h, 512, top);
  ctx.quadraticCurveTo(774, 0.64 * h, w, h);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 183, 200, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(14, h);
  ctx.quadraticCurveTo(254, 0.658 * h, 512, top + 14);
  ctx.quadraticCurveTo(770, 0.658 * h, w - 14, h);
  ctx.stroke();
  ctx.restore();

  texture.needsUpdate = true;
}

export function paintEnvelopeBackOuterTexture(
  bundle: CanvasTexBundle,
  customImg: EnvelopeTextureSource | null,
): void {
  const { ctx, canvas, texture } = bundle;
  const w = canvas.width;
  const h = canvas.height;
  paintImageAdaptedSurface(ctx, w, h, customImg, 0.5, 0.32, 29);

  // Subtle gold hairline border frame on back of envelope
  ctx.strokeStyle = 'rgba(223, 192, 132, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  texture.needsUpdate = true;
}

export function paintLinerTexture(
  bundle: CanvasTexBundle,
  customImg: EnvelopeTextureSource | null,
  seed: number,
): void {
  const { ctx, canvas, texture } = bundle;
  const w = canvas.width;
  const h = canvas.height;

  // Base liner blends soft blurred image color (fast downscale/upscale works on iOS Safari too)
  const dims = customImg ? getSourceDimensions(customImg) : { w: 0, h: 0 };
  if (customImg && dims.w > 0 && dims.h > 0) {
    const crop = computeCoverCrop(dims.w, dims.h, w, h, 0.5);
    const small = document.createElement('canvas');
    small.width = 96;
    small.height = Math.max(48, Math.round((96 * h) / w));
    const sctx = small.getContext('2d');
    if (sctx) {
      sctx.imageSmoothingEnabled = true;
      sctx.drawImage(
        customImg,
        crop.sx,
        crop.sy,
        crop.sw,
        crop.sh,
        0,
        0,
        small.width,
        small.height,
      );
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(small, -12, -12, w + 24, h + 24);
      ctx.restore();
    } else {
      ctx.drawImage(customImg, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
    }
    ctx.fillStyle = 'rgba(18, 11, 24, 0.62)';
    ctx.fillRect(0, 0, w, h);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1e1328');
    bg.addColorStop(1, '#120b18');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }

  // Ornamental gold star & floral medallion pattern
  const rand = createRng(seed);
  const cell = Math.max(w, h) / 10;
  ctx.fillStyle = 'rgba(223, 192, 132, 0.38)';
  for (let j = 0; j < h / cell + 1; j++) {
    for (let i = 0; i < w / cell + 1; i++) {
      const cx = (i + (j % 2 ? 0.5 : 0)) * cell;
      const cy = j * cell;
      const rad = 4.5 + rand() * 3.8;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const rr = k % 2 ? rad * 0.32 : rad;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  texture.needsUpdate = true;
}

export function paintFlapOuterTexture(
  bundle: CanvasTexBundle,
  customImg: EnvelopeTextureSource | null,
): void {
  const { ctx, canvas, texture } = bundle;
  const w = canvas.width;
  const h = canvas.height;

  // Map top focal zone of the user's image onto the triangular flap
  paintImageAdaptedSurface(ctx, w, h, customImg, 0.22, 0.26, 37);

  // Subtle crease gradient at hinge
  const hingeShade = ctx.createLinearGradient(0, 0, 0, ENVELOPE_HINGE_ROWS * 2.5);
  hingeShade.addColorStop(0, 'rgba(6, 4, 10, 0.45)');
  hingeShade.addColorStop(1, 'rgba(6, 4, 10, 0)');
  ctx.fillStyle = hingeShade;
  ctx.fillRect(0, 0, w, ENVELOPE_HINGE_ROWS * 2.5);

  // Gold foil trim following the V flap edges
  ctx.save();
  ctx.strokeStyle = 'rgba(223, 192, 132, 0.78)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(14, ENVELOPE_HINGE_ROWS);
  ctx.lineTo(512, ENVELOPE_TIP_Y + 18);
  ctx.lineTo(w - 14, ENVELOPE_HINGE_ROWS);
  ctx.stroke();

  // Inner delicate stitching accent
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = 'rgba(246, 236, 222, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(36, ENVELOPE_HINGE_ROWS + 4);
  ctx.lineTo(512, ENVELOPE_TIP_Y + 2);
  ctx.lineTo(w - 36, ENVELOPE_HINGE_ROWS + 4);
  ctx.stroke();
  ctx.restore();

  texture.needsUpdate = true;
}

export function paintWaxSealTextures(
  colorBundle: CanvasTexBundle,
  bumpBundle: CanvasTexBundle,
  monogram: string,
): void {
  const c = colorBundle.ctx;
  const w = colorBundle.canvas.width;
  const h = colorBundle.canvas.height;
  const cx = w / 2;
  const cy = h / 2;

  const grad = c.createRadialGradient(cx - 38, cy - 52, 18, cx, cy, w * 0.5);
  grad.addColorStop(0, '#c83465');
  grad.addColorStop(0.5, '#9d1d4b');
  grad.addColorStop(0.88, '#6e1133');
  grad.addColorStop(1, '#4a0921');
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);

  // Delicate outer gold ring + botanical dots
  c.strokeStyle = 'rgba(249, 226, 173, 0.92)';
  c.lineWidth = 10;
  c.beginPath();
  c.arc(cx, cy, 200, 0, Math.PI * 2);
  c.stroke();

  c.strokeStyle = 'rgba(249, 226, 173, 0.48)';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(cx, cy, 182, 0, Math.PI * 2);
  c.stroke();

  // Centered calligraphic monogram
  c.font = 'italic 700 220px "Cormorant Garamond", Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  const metrics = c.measureText(monogram);
  const ascent = metrics.actualBoundingBoxAscent || 152;
  const descent = metrics.actualBoundingBoxDescent || 4;
  const baselineY = cy + (ascent - descent) / 2;

  c.save();
  c.shadowColor = 'rgba(35, 3, 14, 0.85)';
  c.shadowBlur = 10;
  c.shadowOffsetY = 4;
  c.fillStyle = '#ffeed0';
  c.fillText(monogram, cx, baselineY);
  c.restore();

  colorBundle.texture.needsUpdate = true;

  // Matching relief bump map
  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const tx = tmp.getContext('2d')!;
  tx.fillStyle = '#787878';
  tx.fillRect(0, 0, w, h);

  tx.strokeStyle = '#e5e5e5';
  tx.lineWidth = 16;
  tx.beginPath();
  tx.arc(cx, cy, 200, 0, Math.PI * 2);
  tx.stroke();

  tx.strokeStyle = '#c8c8c8';
  tx.lineWidth = 6;
  tx.beginPath();
  tx.arc(cx, cy, 182, 0, Math.PI * 2);
  tx.stroke();

  tx.font = 'italic 700 220px "Cormorant Garamond", Georgia, serif';
  tx.textAlign = 'center';
  tx.textBaseline = 'alphabetic';
  tx.fillStyle = '#f5f5f5';
  tx.fillText(monogram, cx, baselineY);

  // Soften relief bump via fast downscale/upscale (works consistently on iOS Safari)
  const soft = document.createElement('canvas');
  soft.width = Math.max(64, Math.round(w * 0.38));
  soft.height = Math.max(64, Math.round(h * 0.38));
  const sx = soft.getContext('2d');
  const bx = bumpBundle.ctx;
  bx.clearRect(0, 0, w, h);
  if (sx) {
    sx.imageSmoothingEnabled = true;
    sx.drawImage(tmp, 0, 0, soft.width, soft.height);
    bx.imageSmoothingEnabled = true;
    bx.imageSmoothingQuality = 'high';
    bx.drawImage(soft, 0, 0, w, h);
  } else {
    bx.drawImage(tmp, 0, 0);
  }
  bumpBundle.texture.needsUpdate = true;
}

export function drawFluidCardBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
): void {
  ctx.fillStyle = '#0d0912';
  ctx.fillRect(0, 0, w, h);

  const orbs = [
    {
      x: w * (0.28 + Math.sin(t * 0.45) * 0.16),
      y: h * (0.3 + Math.cos(t * 0.35) * 0.14),
      r: Math.max(w, h) * 0.52,
      c1: 'rgba(255, 127, 163, 0.32)',
      c2: 'rgba(255, 127, 163, 0)',
    },
    {
      x: w * (0.72 + Math.cos(t * 0.38) * 0.15),
      y: h * (0.68 + Math.sin(t * 0.42) * 0.15),
      r: Math.max(w, h) * 0.56,
      c1: 'rgba(223, 192, 132, 0.24)',
      c2: 'rgba(223, 192, 132, 0)',
    },
  ];

  for (const o of orbs) {
    const g = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
    g.addColorStop(0, o.c1);
    g.addColorStop(1, o.c2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
}

export function paintInnerCardFrame(
  bundle: CanvasTexBundle,
  videoEl: HTMLVideoElement | null,
  timeSec: number,
  config: {
    eventTitle: string;
    line1: string;
    line2: string;
    dateLong: string;
    venueName: string;
    venueCity: string;
  },
): void {
  const { ctx, canvas, texture } = bundle;
  const w = canvas.width;
  const h = canvas.height;

  if (videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
    const crop = computeCoverCrop(videoEl.videoWidth, videoEl.videoHeight, w, h, 0.5);
    ctx.drawImage(videoEl, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
  } else {
    drawFluidCardBackdrop(ctx, w, h, timeSec);
  }

  const veil = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, h * 0.65);
  veil.addColorStop(0, 'rgba(14, 10, 20, 0.44)');
  veil.addColorStop(1, 'rgba(10, 7, 14, 0.76)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(223, 192, 132, 0.88)';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.strokeStyle = 'rgba(245, 183, 200, 0.48)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(50, 50, w - 100, h - 100);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#dfc084';
  ctx.font = '600 26px "Montserrat", sans-serif';
  ctx.fillText(config.eventTitle.toUpperCase(), w / 2, 265);

  ctx.save();
  ctx.shadowColor = 'rgba(255, 127, 163, 0.52)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#f6ecde';
  ctx.font = '400 96px "Great Vibes", cursive';
  ctx.fillText(config.line1, w / 2, 404);
  ctx.fillText(config.line2, w / 2, 542);
  ctx.restore();

  ctx.strokeStyle = 'rgba(223, 192, 132, 0.7)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(235, 615);
  ctx.lineTo(368, 615);
  ctx.moveTo(432, 615);
  ctx.lineTo(565, 615);
  ctx.stroke();

  ctx.fillStyle = '#f5b7c8';
  ctx.font = '400 28px serif';
  ctx.fillText('✦', w / 2, 625);

  ctx.fillStyle = '#f5b7c8';
  ctx.font = 'italic 500 36px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(config.dateLong, w / 2, 715);

  ctx.fillStyle = 'rgba(246, 236, 222, 0.88)';
  ctx.font = '400 22px "Montserrat", sans-serif';
  ctx.fillText(config.venueName.toUpperCase(), w / 2, 792);
  ctx.fillText(config.venueCity, w / 2, 832);

  texture.needsUpdate = true;
}

export async function loadFirstAvailableImage(
  paths: readonly string[],
): Promise<HTMLImageElement | null> {
  for (const url of paths) {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = url;
    });
    if (img) return img;
  }
  return null;
}
