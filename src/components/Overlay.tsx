import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Annotation } from '../types';

const INK = 'rgba(18, 12, 4, 0.92)';
const GOLD = '#ffd23f';
const RED = '#ff4b3e';
const SEA = '#3bb9ff';
const CREAM = '#fff6dd';
const FONT = '700 15px "Nunito", "Segoe UI", sans-serif';

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLabel(ctx: CanvasRenderingContext2D, text: string, anchorX: number, anchorY: number, W: number, H: number) {
  if (!text) return;
  ctx.save();
  ctx.font = FONT;
  const maxTextWidth = Math.max(140, Math.min(280, W - 44));
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxTextWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  if (!lines.length) {
    ctx.restore();
    return;
  }

  const lineHeight = 20;
  const padX = 12;
  const padY = 8;
  const textWidth = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const bubbleW = textWidth + padX * 2;
  const bubbleH = lines.length * lineHeight + padY * 2;

  let x = anchorX - bubbleW / 2;
  let y = anchorY;
  x = Math.max(12, Math.min(W - bubbleW - 12, x));
  y = Math.max(12, Math.min(H - bubbleH - 12, y));

  // little pointer from the bubble toward the anchor
  const tailX = Math.max(x + 16, Math.min(x + bubbleW - 16, anchorX));
  const tailY = anchorY > y + bubbleH / 2 ? y : y + bubbleH;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.moveTo(tailX - 8, tailY);
  ctx.lineTo(tailX + 8, tailY);
  ctx.lineTo(tailX, tailY + (anchorY > y + bubbleH / 2 ? 9 : -9));
  ctx.closePath();
  ctx.fillStyle = 'rgba(23, 15, 6, 0.95)';
  ctx.fill();
  roundRectPath(ctx, x, y, bubbleW, bubbleH, 12);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  roundRectPath(ctx, x, y, bubbleW, bubbleH, 12);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = GOLD;
  ctx.stroke();

  ctx.fillStyle = CREAM;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = FONT;
  lines.forEach((labelLine, i) => {
    ctx.fillText(labelLine, x + padX, y + padY + lineHeight * i + lineHeight / 2);
  });
  ctx.restore();
}

function drawStroke(ctx: CanvasRenderingContext2D, points: Array<[number, number]>, W: number, H: number) {
  if (points.length < 2) return;
  const px = points.map(([x, y]) => [(x / 1000) * W, (y / 1000) * H] as const);
  for (const [width, color] of [
    [11, INK],
    [5, SEA],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(px[0][0], px[0][1]);
    for (let i = 1; i < px.length - 1; i += 1) {
      const mx = (px[i][0] + px[i + 1][0]) / 2;
      const my = (px[i][1] + px[i + 1][1]) / 2;
      ctx.quadraticCurveTo(px[i][0], px[i][1], mx, my);
    }
    ctx.lineTo(px[px.length - 1][0], px[px.length - 1][1]);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

function drawAnnotation(ctx: CanvasRenderingContext2D, a: Annotation, W: number, H: number) {
  const sx = (n: number) => (n / 1000) * W;
  const sy = (n: number) => (n / 1000) * H;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (a.type === 'point') {
    const x = sx(a.x);
    const y = sy(a.y);
    ctx.shadowColor = GOLD;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = RED;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = CREAM;
    ctx.stroke();
    drawLabel(ctx, a.label || '', x, y + 44 > H - 90 ? y - 88 : y + 44, W, H);
  } else if (a.type === 'circle') {
    const cx = sx(a.x);
    const cy = sy(a.y);
    const rx = (a.r / 1000) * W;
    const ry = (a.r / 1000) * H;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 210, 63, 0.10)';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    drawLabel(ctx, a.label || '', cx, cy + ry + 16 > H - 90 ? cy - ry - 74 : cy + ry + 16, W, H);
  } else if (a.type === 'arrow') {
    const x1 = sx(a.x1);
    const y1 = sy(a.y1);
    const x2 = sx(a.x2);
    const y2 = sy(a.y2);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = 22;
    const baseX = x2 - Math.cos(angle) * 10;
    const baseY = y2 - Math.sin(angle) * 10;
    for (const [width, color] of [
      [11, INK],
      [5, GOLD],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(baseX, baseY);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(angle - 0.45), y2 - head * Math.sin(angle - 0.45));
      ctx.lineTo(x2 - head * Math.cos(angle + 0.45), y2 - head * Math.sin(angle + 0.45));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = width / 2;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    drawLabel(ctx, a.label || '', mx, my - 78 < 12 ? my + 24 : my - 78, W, H);
  } else if (a.type === 'rect') {
    const x = sx(a.x);
    const y = sy(a.y);
    const w = (a.w / 1000) * W;
    const h = (a.h / 1000) * H;
    roundRectPath(ctx, x, y, w, h, 14);
    ctx.fillStyle = 'rgba(255, 210, 63, 0.10)';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    drawLabel(ctx, a.label || '', x + w / 2, y + h + 16 > H - 90 ? Math.max(12, y - 74) : y + h + 16, W, H);
  } else if (a.type === 'text') {
    drawLabel(ctx, a.label, sx(a.x), sy(a.y), W, H);
  } else if (a.type === 'pen') {
    const pts = a.points.map(([px, py]) => [sx(px), sy(py)] as const);
    if (pts.length > 1) {
      for (const [width, color] of [
        [11, INK],
        [5, RED],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length - 1; i += 1) {
          const mx = (pts[i][0] + pts[i + 1][0]) / 2;
          const my = (pts[i][1] + pts[i + 1][1]) / 2;
          ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
        }
        ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      if (a.label) {
        const last = pts[pts.length - 1];
        drawLabel(ctx, a.label, last[0], last[1] + 22, W, H);
      }
    }
  }

  ctx.restore();
}

interface OverlayProps {
  annotations: Annotation[];
  onClose: () => void;
}

/**
 * Full-screen transparent drawing layer. Shows Luffy's marks and lets the user
 * draw back with a blue pen. In Electron it runs in its own always-on-top window.
 */
export function Overlay({ annotations, onClose }: OverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Array<Array<[number, number]>>>([]);
  const currentRef = useRef<Array<[number, number]> | null>(null);
  const [pen, setPen] = useState(false);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.clientWidth || window.innerWidth;
    const H = canvas.clientHeight || window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const pixelW = Math.max(1, Math.round(W * dpr));
    const pixelH = Math.max(1, Math.round(H * dpr));
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    for (const annotation of annotations) drawAnnotation(ctx, annotation, W, H);
    for (const stroke of strokesRef.current) drawStroke(ctx, stroke, W, H);
    if (currentRef.current) drawStroke(ctx, currentRef.current, W, H);
  }, [annotations]);

  useEffect(() => {
    drawScene();
  }, [drawScene, pen]);

  useEffect(() => {
    const onResize = () => drawScene();
    window.addEventListener('resize', onResize);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => drawScene()) : null;
    if (observer && canvasRef.current) observer.observe(canvasRef.current);
    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [drawScene]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toNormalized = (event: ReactPointerEvent<HTMLCanvasElement>): [number, number] => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 1000;
    const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 1000;
    return [Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(1000, y))];
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!pen) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    currentRef.current = [toNormalized(event)];
    drawScene();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!pen || !currentRef.current) return;
    currentRef.current.push(toNormalized(event));
    drawScene();
  };

  const finishStroke = () => {
    if (currentRef.current && currentRef.current.length > 1) {
      strokesRef.current.push(currentRef.current);
    }
    currentRef.current = null;
    drawScene();
  };

  const clearMine = () => {
    strokesRef.current = [];
    currentRef.current = null;
    drawScene();
  };

  const clueCount = annotations.length;

  return (
    <div className="overlay-root" role="dialog" aria-label="Luffy's drawing layer">
      <canvas
        ref={canvasRef}
        className={`overlay-canvas ${pen ? 'pen' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={(event) => {
          if (currentRef.current && event.buttons === 0) finishStroke();
        }}
      />

      <div className="overlay-top">
        <span className="overlay-badge">
          <span className="overlay-badge-hat" aria-hidden="true">👒</span>
          {clueCount > 0 ? `Luffy marked ${clueCount} spot${clueCount > 1 ? 's' : ''}` : 'Your turn to draw'}
        </span>
      </div>

      <div className="overlay-bar">
        <button
          type="button"
          className={`overlay-btn ${pen ? 'active' : ''}`}
          onClick={() => setPen((value) => !value)}
          aria-pressed={pen}
        >
          {pen ? '✏️ Pen: ON' : '✏️ Pen'}
        </button>
        <button type="button" className="overlay-btn" onClick={clearMine}>
          🧽 Clear my lines
        </button>
        <button type="button" className="overlay-btn close" onClick={onClose}>
          ✕ Close (Esc)
        </button>
        <span className="overlay-hint">
          {pen ? 'Draw with your mouse or finger to show Luffy what you mean.' : 'Turn on the pen to add blue notes.'}
        </span>
      </div>
    </div>
  );
}
