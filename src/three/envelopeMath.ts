export const clamp = (v: number, a: number, b: number): number =>
  Math.min(b, Math.max(a, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const span = (v: number, a: number, b: number): number =>
  clamp((v - a) / (b - a), 0, 1);

export const easeInOutCubic = (t: number): number => {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

export const easeOutCubic = (t: number): number =>
  1 - Math.pow(1 - clamp(t, 0, 1), 3);

export const easeInCubic = (t: number): number => Math.pow(clamp(t, 0, 1), 3);

export interface CoverCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Computes source crop coordinates to cover a target canvas with an image
 * without stretching or distortion, supporting optional focal Y offset.
 */
export function computeCoverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  focusY: number = 0.5,
): CoverCropRect {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return { sx: 0, sy: 0, sw: Math.max(1, srcW), sh: Math.max(1, srcH) };
  }
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;

  if (srcRatio > dstRatio) {
    const sw = srcH * dstRatio;
    const sx = (srcW - sw) * 0.5;
    return { sx, sy: 0, sw, sh: srcH };
  }

  const sh = srcW / dstRatio;
  const maxSy = Math.max(0, srcH - sh);
  const sy = clamp(focusY, 0, 1) * maxSy;
  return { sx: 0, sy, sw: srcW, sh };
}

export interface FlapKinematicsSample {
  y: number[];
  z: number[];
  angle: number[];
}

export function computeFlapProfile(
  targetAngle: number,
  rows: number,
  flapLen: number,
  hingeRadius: number,
): FlapKinematicsSample {
  const step = flapLen / (rows * 6);
  const t = targetAngle - Math.PI;
  const arcLen = hingeRadius * Math.abs(t);
  const dir = Math.sign(t);
  const billow = 0.24 * Math.sin(clamp(targetAngle, 0, Math.PI));

  const y = new Array<number>(rows + 1);
  const z = new Array<number>(rows + 1);
  const angle = new Array<number>(rows + 1);

  let curY = 1.08;
  let curZ = -0.016;
  let curA = Math.PI;
  let arc = 0;

  y[0] = curY;
  z[0] = curZ;
  angle[0] = curA;

  for (let r = 1; r <= rows; r++) {
    for (let k = 0; k < 6; k++) {
      const m = arc + step * 0.5;
      curA =
        m < arcLen
          ? Math.PI + (dir * m) / hingeRadius
          : targetAngle - ((m - arcLen) / flapLen) * billow;
      curY += -Math.cos(curA) * step;
      curZ += Math.sin(curA) * step;
      arc += step;
    }
    y[r] = curY;
    z[r] = curZ;
    angle[r] = curA;
  }

  return { y, z, angle };
}
