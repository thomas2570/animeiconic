"use client";

import { useEffect } from "react";

const FALLBACK_SRC =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1d1e20"/>
          <stop offset="100%" stop-color="#2a2c33"/>
        </linearGradient>
      </defs>
      <rect width="400" height="600" fill="url(#g)"/>
      <text x="200" y="290" fill="#4a4d57" font-family="Arial, sans-serif" font-size="22" font-weight="bold" text-anchor="middle">DONGHUA</text>
      <text x="200" y="320" fill="#3a3d46" font-family="Arial, sans-serif" font-size="13" text-anchor="middle">Image unavailable</text>
    </svg>`
  );

/**
 * ImageFallback
 * ─────────────
 * Global safety net for hotlinked images (posters/thumbnails/profiles).
 * Any <img> that fails to load gets swapped to a neutral placeholder —
 * hotlinked CDNs (douban, qpic, donghuafun) sometimes return 404/418,
 * and we never want a broken-image icon on the page.
 */
export default function ImageFallback() {
  useEffect(() => {
    const handler = (e: Event) => {
      const img = e.target as HTMLImageElement;
      if (!img || !(img instanceof HTMLImageElement)) return;
      if (img.src === FALLBACK_SRC) return; // already swapped
      img.onerror = null;                    // stop retry loops
      img.src = FALLBACK_SRC;
    };
    // Image load errors do NOT bubble up the DOM tree; they MUST be caught in the capture phase
    document.addEventListener("error", handler, true);
    return () => document.removeEventListener("error", handler, true);
  }, []);

  return null;
}
