import type { CharacterId } from '../engine/types.ts';

export interface FaceFilterOptions {
  zoom: number; // 1 = fit, >1 zoom in
  offsetX: number; // -1..1
  offsetY: number; // -1..1
  toonStrength: number; // 0..100
  size: number;
}

export const DEFAULT_FACE_OPTS: FaceFilterOptions = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  toonStrength: 85,
  size: 256
};

/** Circular crop + toon posterize + Sobel ink edges → canvas. */
export function renderToonFaceCanvas(
  img: CanvasImageSource & { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number },
  opts: Partial<FaceFilterOptions> = {},
  target?: HTMLCanvasElement
): HTMLCanvasElement {
  const o = { ...DEFAULT_FACE_OPTS, ...opts };
  const S = o.size;
  const canvas = target ?? document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#d9b99b';
  ctx.fillRect(0, 0, S, S);

  const iw = img.naturalWidth ?? img.width ?? S;
  const ih = img.naturalHeight ?? img.height ?? S;
  const side = Math.min(iw, ih) / Math.max(0.2, o.zoom);
  const panX = Math.max((iw - side) / 2, side * 0.35);
  const panY = Math.max((ih - side) / 2, side * 0.35);
  const cx = iw / 2 + o.offsetX * panX;
  const cy = ih / 2 + o.offsetY * panY;
  ctx.filter = 'blur(1.2px) saturate(1.25) contrast(1.1)';
  ctx.drawImage(img, cx - side / 2, cy - side / 2, side, side, 0, 0, S, S);
  ctx.filter = 'none';

  const strength = Math.max(0, Math.min(100, o.toonStrength)) / 100;
  if (strength > 0) {
    const data = ctx.getImageData(0, 0, S, S);
    const px = data.data;
    const lum = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) {
      lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    }
    const levels = 5;
    const step = 255 / (levels - 1);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = y * S + x;
        let edge = 0;
        if (x > 0 && y > 0 && x < S - 1 && y < S - 1) {
          const gx = -lum[i - S - 1] - 2 * lum[i - 1] - lum[i + S - 1] + lum[i - S + 1] + 2 * lum[i + 1] + lum[i + S + 1];
          const gy = -lum[i - S - 1] - 2 * lum[i - S] - lum[i - S + 1] + lum[i + S - 1] + 2 * lum[i + S] + lum[i + S + 1];
          edge = Math.sqrt(gx * gx + gy * gy);
        }
        for (let c = 0; c < 3; c++) {
          const v = px[i * 4 + c];
          const q = Math.round(v / step) * step;
          let out = v + (q - v) * strength;
          if (edge > 140) out *= 1 - 0.85 * strength;
          px[i * 4 + c] = Math.max(0, Math.min(255, out));
        }
      }
    }
    ctx.putImageData(data, 0, 0);
  }

  // circular mask + ink border
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2 - 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = Math.max(4, S * 0.03);
  ctx.strokeStyle = '#08090d';
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S / 2 - ctx.lineWidth / 2 - 1, 0, Math.PI * 2);
  ctx.stroke();
  return canvas;
}

export function canvasToDataUrl(c: HTMLCanvasElement, quality = 0.82): string {
  return c.toDataURL('image/jpeg', quality);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Nie udało się wczytać obrazu'));
    img.src = src;
  });
}

export async function generateToonFaceDataUrl(
  src: string,
  opts: Partial<FaceFilterOptions> = {}
): Promise<string> {
  const img = await loadImage(src);
  return canvasToDataUrl(renderToonFaceCanvas(img, { ...opts, size: 256 }));
}

/** Composes a 512×512 head UV texture filled with skinHex and feathers the toon face into the frontal UV zone. */
export function renderHeadFaceTextureCanvas(
  img: CanvasImageSource & { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number },
  skinHex: string,
  opts: Partial<FaceFilterOptions> = {}
): HTMLCanvasElement {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, S, S);

  const face = renderToonFaceCanvas(img, { ...opts, size: 280 });
  // Mask soft feather inside circular rim so cheeks/jaw blend smoothly into skinHex
  const fctx = face.getContext('2d')!;
  const grad = fctx.createRadialGradient(140, 140, 96, 140, 140, 136);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  fctx.globalCompositeOperation = 'destination-in';
  fctx.fillStyle = grad;
  fctx.fillRect(0, 0, 280, 280);

  // Center in UV u:[0.22..0.78], v:[0.20..0.78] (PIL y:[112..408])
  ctx.drawImage(face, S * 0.22, S * 0.21, S * 0.56, S * 0.58);
  return c;
}

export async function generateHeadFaceDataUrl(faceDataUrl: string, skinHex: string): Promise<string> {
  const img = await loadImage(faceDataUrl);
  return renderHeadFaceTextureCanvas(img, skinHex, { toonStrength: 0 }).toDataURL('image/png');
}

const portraitCache = new Map<string, string>();

const PORTRAIT_STYLE: Record<CharacterId, { bg: string; skin: string; hair: string; accent: string; kind: string }> = {
  kaze: { bg: '#7f1d1d', skin: '#f0c19a', hair: '#15171f', accent: '#dc2626', kind: 'headband' },
  vex: { bg: '#78350f', skin: '#aeb4c0', hair: '#14161e', accent: '#fbbf24', kind: 'mask' },
  marcus: { bg: '#1e3a5f', skin: '#e0ac8a', hair: '#3a2a1e', accent: '#b91c1c', kind: 'glasses' },
  nova: { bg: '#1e1b4b', skin: '#e8c4a6', hair: '#0ea5e9', accent: '#c084fc', kind: 'headband' }
};

/** Procedural anime-style 256×256 portrait (no assets needed). Cached. */
export function createDefaultAnimePortrait(charId: CharacterId): string {
  const cached = portraitCache.get(charId);
  if (cached) return cached;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d')!;
  const st = PORTRAIT_STYLE[charId];
  const ink = '#08090d';
  const grd = g.createRadialGradient(S / 2, S / 2, 20, S / 2, S / 2, S / 1.2);
  grd.addColorStop(0, st.accent);
  grd.addColorStop(1, st.bg);
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  g.lineWidth = 7;
  g.strokeStyle = ink;
  g.lineJoin = 'round';

  // neck + shoulders
  g.fillStyle = st.skin;
  g.fillRect(100, 170, 56, 50);
  g.strokeRect(100, 170, 56, 50);
  g.fillStyle = charId === 'marcus' ? '#e5e7eb' : charId === 'kaze' ? '#b91c1c' : '#1f2230';
  g.beginPath(); g.moveTo(20, 256); g.quadraticCurveTo(40, 205, 100, 205); g.lineTo(156, 205);
  g.quadraticCurveTo(216, 205, 236, 256); g.closePath(); g.fill(); g.stroke();

  // hair back
  g.fillStyle = st.hair;
  if (charId === 'kaze') {
    g.beginPath(); g.moveTo(52, 110);
    for (let i = 0; i < 6; i++) { g.lineTo(52 + i * 30, 30 - (i % 2) * 16); g.lineTo(67 + i * 30, 90); }
    g.lineTo(206, 110); g.closePath(); g.fill(); g.stroke();
  }

  // face
  g.fillStyle = st.skin;
  g.beginPath(); g.ellipse(S / 2, 118, 64, 76, 0, 0, Math.PI * 2); g.fill(); g.stroke();

  // hair front
  g.fillStyle = st.hair;
  g.beginPath();
  if (charId === 'marcus') {
    g.moveTo(62, 100); g.quadraticCurveTo(70, 30, 128, 36); g.quadraticCurveTo(188, 30, 194, 100);
    g.quadraticCurveTo(160, 62, 128, 70); g.quadraticCurveTo(96, 62, 62, 100);
  } else if (charId === 'kaze') {
    g.moveTo(62, 92); g.lineTo(76, 54); g.lineTo(104, 74); g.lineTo(128, 44); g.lineTo(152, 74);
    g.lineTo(180, 54); g.lineTo(194, 92); g.quadraticCurveTo(128, 60 , 62, 92);
  } else {
    g.moveTo(60, 100); g.quadraticCurveTo(128, -10, 196, 100); g.quadraticCurveTo(128, 60, 60, 100);
  }
  g.closePath(); g.fill(); g.stroke();

  if (charId === 'kaze') {
    g.fillStyle = st.accent;
    g.fillRect(58, 84, 140, 20); g.strokeRect(58, 84, 140, 20);
  }
  if (charId === 'vex') {
    g.fillStyle = '#e5e7eb';
    g.beginPath(); g.ellipse(S / 2, 140, 62, 52, 0, 0, Math.PI); g.lineTo(66, 125); g.lineTo(190, 125); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = st.accent;
    g.fillRect(70, 100, 116, 14); g.strokeRect(70, 100, 116, 14);
    g.beginPath(); g.moveTo(80, 60); g.lineTo(68, 20); g.lineTo(100, 48); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(176, 60); g.lineTo(188, 20); g.lineTo(156, 48); g.fill(); g.stroke();
  } else {
    // eyes
    for (const ex of [100, 156]) {
      g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(ex, 112, 15, 11, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 5; g.stroke();
      g.fillStyle = charId === 'kaze' ? '#7f1d1d' : '#1d4ed8';
      g.beginPath(); g.arc(ex + 2, 112, 7, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(ex - 22, 96); g.lineTo(ex + 18, 100); g.lineWidth = 7; g.stroke();
    }
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(108, 160); g.quadraticCurveTo(128, 172, 150, 158); g.stroke();
  }
  if (charId === 'marcus') {
    g.lineWidth = 5; g.strokeStyle = ink;
    for (const ex of [100, 156]) { g.strokeRect(ex - 22, 98, 44, 30); }
    g.beginPath(); g.moveTo(122, 112); g.lineTo(134, 112); g.stroke();
    g.fillStyle = '#b91c1c';
    g.beginPath(); g.moveTo(118, 205); g.lineTo(138, 205); g.lineTo(144, 256); g.lineTo(112, 256); g.fill(); g.stroke();
  }

  // frame ring
  g.lineWidth = 10; g.strokeStyle = ink;
  g.strokeRect(0, 0, S, S);
  const url = c.toDataURL('image/png');
  portraitCache.set(charId, url);
  return url;
}
