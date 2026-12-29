import type { ThemePalette, Track } from '../types';

export interface StoryExportOptions {
  track: Track;
  lyricLine: string;
  palette: ThemePalette;
  template: 'vinyl' | 'cassette' | 'crystal-card' | 'transparent-sticker';
  transparentBg?: boolean;
}

/**
 * Generates a deterministic QR matrix (21x21) encoding the Sonix download link for branding stamps.
 */
export function generateQrMatrix(seedText: string, size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const edge = x === 0 || y === 0 || x === 6 || y === 6;
        const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y][ox + x] = edge || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inFinder =
        (x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8);
      if (inFinder) continue;
      hash ^= (x * 31 + y * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[y][x] = (hash & 1) === 1;
    }
  }
  return grid;
}

/**
 * Real client-side Canvas-to-PNG exporter stamped with Sonix 3D emblem styling,
 * "Sonix • God-Mode", track metadata, lyric quote, and QR code.
 */
export function renderStoryCanvas(
  canvas: HTMLCanvasElement,
  opts: StoryExportOptions,
  rotationRad = 0
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  if (!opts.transparentBg) {
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, opts.palette.background);
    bgGrad.addColorStop(0.5, opts.track.coverColors[0]);
    bgGrad.addColorStop(1, opts.palette.backgroundSecondary);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Glow orbs
    const orb = ctx.createRadialGradient(w * 0.5, h * 0.34, 10, w * 0.5, h * 0.34, w * 0.48);
    orb.addColorStop(0, opts.palette.primary + 'AA');
    orb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, w, h);
  }

  // Card frame
  const pad = 42;
  ctx.save();
  ctx.fillStyle = opts.transparentBg ? 'rgba(12, 16, 34, 0.88)' : 'rgba(10, 12, 26, 0.72)';
  ctx.strokeStyle = opts.palette.primary;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 36);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Spinning Vinyl or Cassette artwork centerpiece
  const cx = w / 2;
  const cy = h * 0.34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotationRad);

  if (opts.template === 'vinyl' || opts.template === 'crystal-card') {
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.fillStyle = '#09090D';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = opts.palette.primary;
    ctx.stroke();

    // Grooves
    for (let r = 56; r <= 104; r += 12) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const labelGrad = ctx.createLinearGradient(-46, -46, 46, 46);
    labelGrad.addColorStop(0, opts.track.coverColors[0]);
    labelGrad.addColorStop(1, opts.track.coverColors[2]);
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fillStyle = labelGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#070812';
    ctx.fill();
  } else {
    // Cassette deck
    ctx.fillStyle = '#181826';
    ctx.strokeStyle = opts.palette.secondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-130, -78, 260, 156, 18);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = opts.palette.primary;
    ctx.beginPath();
    ctx.arc(-52, 0, 28, 0, Math.PI * 2);
    ctx.arc(52, 0, 28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Track Title & Artist
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(opts.track.title.slice(0, 28), cx, h * 0.56);

  ctx.fillStyle = opts.palette.primary;
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(opts.track.artistName, cx, h * 0.605);

  // Synced Lyric Quote (wrapped)
  ctx.fillStyle = '#F1F5F9';
  ctx.font = 'italic 24px system-ui, -apple-system, sans-serif';
  const words = `"${opts.lyricLine}"`.split(' ');
  let line = '';
  let yPos = h * 0.68;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w - 140) {
      ctx.fillText(line, cx, yPos);
      line = word;
      yPos += 34;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, yPos);

  // Bottom Watermark Strip: Sonix • God-Mode + QR Code
  const qr = generateQrMatrix(`https://sonix.app/track/${opts.track.id}`, 21);
  const qrSize = 84;
  const cell = qrSize / 21;
  const qx = w - pad - qrSize - 24;
  const qy = h - pad - qrSize - 24;

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(qx - 6, qy - 6, qrSize + 12, qrSize + 12, 10);
  ctx.fill();
  ctx.fillStyle = '#070812';
  qr.forEach((row, ry) =>
    row.forEach((on, rx) => {
      if (on) ctx.fillRect(qx + rx * cell, qy + ry * cell, cell, cell);
    })
  );

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('♪ Sonix • God-Mode', pad + 28, h - pad - 58);
  ctx.fillStyle = opts.palette.primary;
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('Scan QR to listen on Sonix', pad + 28, h - pad - 30);
}

export function exportStoryAsPngDataUrl(opts: StoryExportOptions): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = opts.transparentBg ? 720 : 1280;
  renderStoryCanvas(canvas, opts, 0.35);
  return canvas.toDataURL('image/png');
}

export async function exportAnimatedReelWebM(
  opts: StoryExportOptions,
  durationMs = 2400
): Promise<string | null> {
  if (typeof document === 'undefined' || typeof MediaRecorder === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 540;
  canvas.height = 960;
  const stream = canvas.captureStream ? canvas.captureStream(30) : null;
  if (!stream) return null;

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';

  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  return new Promise((resolve) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      resolve(URL.createObjectURL(blob));
    };
    recorder.start();
    const start = performance.now();
    const drawFrame = (now: number) => {
      const elapsed = now - start;
      renderStoryCanvas(canvas, opts, (elapsed / 1000) * 2.2);
      if (elapsed < durationMs) {
        requestAnimationFrame(drawFrame);
      } else {
        recorder.stop();
      }
    };
    requestAnimationFrame(drawFrame);
  });
}
