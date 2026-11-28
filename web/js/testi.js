// Scritte volanti nel mondo ("+1", "PISTOLA!", ...): salgono e svaniscono.

import { nuovoUid } from './uid.js';

export function aggiungiTesto(mondo, testo, x, y, colore = '#fff6dc', uid = nuovoUid()) {
  mondo.testi.push({ uid, testo, x, y, h: 95, vita: 1.1, durata: 1.1, colore });
}

export function aggiornaTesti(mondo, dt) {
  mondo.testi = mondo.testi.filter((t) => {
    t.vita -= dt;
    t.h += 40 * dt;
    return t.vita > 0;
  });
}

export function disegnaTesti(ctx, mondo) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.lineJoin = 'round';
  for (const t of mondo.testi) {
    ctx.globalAlpha = Math.min(1, (t.vita / t.durata) * 2.5);
    ctx.strokeStyle = 'rgba(40, 20, 5, 0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(t.testo, t.x, t.y - t.h);
    ctx.fillStyle = t.colore;
    ctx.fillText(t.testo, t.x, t.y - t.h);
  }
  ctx.globalAlpha = 1;
}
