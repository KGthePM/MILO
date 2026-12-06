import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../utils/neonHorizon';
import { MONTH_INITIALS, MONTH_NAMES } from '../../utils/rewindStats';

// "The year as light": twelve rows of up to 31 dots, one per day, each lit in
// the colour of the content type that owned that day. Drawn on a canvas
// because 365 DOM dots with their own entrance animations is exactly the
// unbounded-animation pattern that starved WKWebView in bf98bb8. The reveal
// runs once, in date order, then the loop stops for good.
//
// Colours are the registry accents as RGB (canvas can't read Tailwind
// classes); keep in step with tailwind.config.js.

const RGB = {
  movie: '0, 212, 255',
  tv: '255, 0, 110',
  podcast: '131, 56, 236',
  book: '255, 122, 24',
};
const REVEAL_MS = 1700;
const FADE_MS = 140;
const LABEL_W = 16;

function dayIndex(year, m, d) {
  return Math.round((new Date(year, m, d) - new Date(year, 0, 1)) / 86400000);
}

export default function YearDots({ year, calendar, busiestMonth }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(200, canvas.offsetWidth);
    const cell = (width - LABEL_W) / 31;
    const height = Math.round(cell * 12);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.height = `${height}px`;

    const today = new Date();
    const todayIdx = today.getFullYear() === year ? dayIndex(year, today.getMonth(), today.getDate()) : Infinity;
    const total = calendar.length;

    // Precompute the dot list once; each frame just walks it.
    const dots = [];
    for (let m = 0; m < 12; m++) {
      for (let d = 1; d <= 31; d++) {
        const date = new Date(year, m, d);
        if (date.getMonth() !== m) continue;
        const i = dayIndex(year, m, d);
        dots.push({ i, x: LABEL_W + (d - 0.5) * cell, y: (m + 0.5) * cell, day: calendar[i] || { n: 0 } });
      }
    }

    const draw = (elapsed) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const done = elapsed >= REVEAL_MS + FADE_MS;

      ctx.font = `600 ${Math.max(9, Math.round(cell * 0.62))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textBaseline = 'middle';
      MONTH_INITIALS.forEach((ch, m) => {
        const hot = done && busiestMonth?.name === MONTH_NAMES[m];
        ctx.fillStyle = hot ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.35)';
        ctx.fillText(ch, 0, (m + 0.5) * cell);
      });

      const base = cell * 0.3;
      for (let k = 0; k < dots.length; k++) {
        const { i, x, y, day } = dots[k];
        const at = (i / total) * REVEAL_MS;
        const a = Math.max(0, Math.min(1, (elapsed - at) / FADE_MS));
        if (!day.n) {
          ctx.globalAlpha = i > todayIdx ? 0.035 : 0.09;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(x, y, base * 0.55, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        if (a <= 0) continue;
        const r = base * (day.n >= 3 ? 1.3 : day.n === 2 ? 1.12 : 1);
        const rgb = RGB[day.type] || RGB.movie;
        // Two-pass fake bloom, same trick as the horizon: wide and dim, then
        // the core. shadowBlur is pathologically slow in WKWebView.
        ctx.globalAlpha = a * 0.22;
        ctx.fillStyle = `rgb(${rgb})`;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(x, y, r * (0.6 + 0.4 * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return done;
    };

    if (prefersReducedMotion()) {
      draw(Infinity);
      return undefined;
    }

    let raf = 0;
    const start = performance.now();
    const frame = (now) => {
      if (!draw(now - start)) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [year, calendar, busiestMonth]);

  return <canvas ref={canvasRef} aria-hidden="true" className="block w-full" />;
}
