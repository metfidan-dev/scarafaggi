// Canvas a schermo intero con nitidezza corretta su schermi ad alta densità.
// Tutto il gioco ragiona in pixel CSS: schermo.larghezza x schermo.altezza.

import { CONFIG } from './config.js';

export function creaSchermo(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const schermo = { canvas, ctx, larghezza: 0, altezza: 0, ratio: 1 };

  function ridimensiona() {
    const r = canvas.getBoundingClientRect();
    schermo.larghezza = r.width;
    schermo.altezza = r.height;
    schermo.ratio = Math.min(window.devicePixelRatio || 1, CONFIG.maxPixelRatio);
    canvas.width = Math.round(r.width * schermo.ratio);
    canvas.height = Math.round(r.height * schermo.ratio);
    // Da qui in poi si disegna in pixel CSS
    ctx.setTransform(schermo.ratio, 0, 0, schermo.ratio, 0, 0);
  }

  window.addEventListener('resize', ridimensiona);
  window.addEventListener('orientationchange', () => setTimeout(ridimensiona, 150));
  ridimensiona();
  return schermo;
}

// Al primo tocco prova lo schermo intero (Android; su iPhone non esiste e si ignora).
// Nessun blocco di orientamento: si gioca sia in verticale sia in orizzontale.
export function chiediSchermoIntero() {
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
