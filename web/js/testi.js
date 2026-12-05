// Scritte volanti nel mondo ("+1", "PISTOLA!", ...): salgono e svaniscono.

import { nuovoUid } from './uid.js';
import { tr } from './lingua.js';

// grande: scritta più grossa, più in alto e più lunga (il "LÜLÜLÜLÜ!")
export function aggiungiTesto(mondo, testo, x, y, colore = '#fff6dc', uid = nuovoUid(), grande = false) {
  const durata = grande ? 1.6 : 1.1;
  mondo.testi.push({ uid, testo, x, y, h: grande ? 85 : 95, vita: durata, durata, colore, grande });
}

export function aggiornaTesti(mondo, dt) {
  mondo.testi = mondo.testi.filter((t) => {
    t.vita -= dt;
    t.h += (t.grande ? 14 : 40) * dt;
    return t.vita > 0;
  });
}

export function disegnaTesti(ctx, mondo) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const t of mondo.testi) {
    ctx.globalAlpha = Math.min(1, (t.vita / t.durata) * 2.5);
    ctx.save();
    ctx.translate(t.x, t.y - t.h);
    if (t.grande) {
      // trema un po', come la voce che trilla
      ctx.rotate(Math.sin(t.vita * 30) * 0.06);
      ctx.font = 'italic 900 24px system-ui, sans-serif';
      ctx.lineWidth = 6;
    } else {
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.lineWidth = 4;
    }
    ctx.strokeStyle = 'rgba(40, 20, 5, 0.85)';
    const scritta = tr(t.testo);                // nella lingua di chi guarda (anche nel co-op)
    ctx.strokeText(scritta, 0, 0);
    ctx.fillStyle = t.colore;
    ctx.fillText(scritta, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
