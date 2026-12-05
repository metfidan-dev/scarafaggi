// Canvas a schermo intero con nitidezza corretta su schermi ad alta densità.
// Tutto il gioco ragiona in pixel CSS: schermo.larghezza x schermo.altezza.

import { CONFIG } from './config.js';

// Zona sicura: quanto spazio lasciano notch, angoli arrotondati e barra in basso (iPhone a tutto schermo,
// soprattutto girato in orizzontale). Letta da CSS env() a ogni ridimensionamento: cambia con la rotazione.
let sonda = null;
function misuraZonaSicura() {
  if (!sonda) {
    sonda = document.createElement('div');
    sonda.style.cssText = 'position:fixed;inset:0;visibility:hidden;pointer-events:none;'
      + 'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(sonda);
  }
  const s = getComputedStyle(sonda);
  return {
    alto: parseFloat(s.paddingTop) || 0,
    dx: parseFloat(s.paddingRight) || 0,
    basso: parseFloat(s.paddingBottom) || 0,
    sx: parseFloat(s.paddingLeft) || 0,
  };
}

export function creaSchermo(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const schermo = { canvas, ctx, larghezza: 0, altezza: 0, ratio: 1, sicura: { alto: 0, dx: 0, basso: 0, sx: 0 } };

  function ridimensiona() {
    const r = canvas.getBoundingClientRect();
    schermo.larghezza = r.width;
    schermo.altezza = r.height;
    schermo.sicura = misuraZonaSicura();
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

// L'HUD si disegna dentro la zona sicura: si sposta il disegno e poi si spostano allo stesso modo
// i pulsanti toccabili che ha registrato (in stato.pulsanti / pulsantiTenuti).
export function dentroZonaSicura(schermo, stato, disegna) {
  const z = schermo.sicura;
  const { ctx } = schermo;
  ctx.save();
  ctx.translate(z.sx, z.alto);
  disegna(schermo.larghezza - z.sx - z.dx, schermo.altezza - z.alto - z.basso, z);
  ctx.restore();
  for (const p of stato.pulsanti || []) { p.x += z.sx; p.y += z.alto; }
  for (const p of stato.pulsantiTenuti || []) { p.x += z.sx; p.y += z.alto; }
}

// iPhone/iPad: lo schermo intero per le pagine web non esiste; si ottiene aggiungendo il gioco alla Home
export const suIOS = /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const comeApp = navigator.standalone === true
  || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;

// Al primo tocco prova lo schermo intero (Android; su iPhone non esiste e si ignora).
// Nessun blocco di orientamento: si gioca sia in verticale sia in orizzontale.
export function chiediSchermoIntero() {
  const el = document.documentElement;
  if (document.fullscreenElement || !el.requestFullscreen) return;
  el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
