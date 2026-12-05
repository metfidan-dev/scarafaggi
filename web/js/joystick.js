// Joystick virtuale "flottante": nasce dove appoggi il dito (dentro la sua zona)
// e restituisce un vettore di lunghezza 0..1 in joystick.vettore.

import { CONFIG } from './config.js';
import { tr } from './lingua.js';

export function creaJoystick({ zona }) {
  const j = {
    attivo: false,
    cx: 0, cy: 0,          // centro della base
    kx: 0, ky: 0,          // posizione del pomello
    vettore: { x: 0, y: 0 },
  };

  function aggiorna(t) {
    const R = CONFIG.joystick.raggio;
    let dx = t.x - j.cx;
    let dy = t.y - j.cy;
    let d = Math.hypot(dx, dy);
    if (d > R) {
      // il dito è uscito: la base lo insegue (oppure il pomello si ferma al bordo)
      if (CONFIG.joystick.segueDito) {
        j.cx = t.x - (dx / d) * R;
        j.cy = t.y - (dy / d) * R;
      }
      dx = (dx / d) * R;
      dy = (dy / d) * R;
      d = R;
    }
    j.kx = j.cx + dx;
    j.ky = j.cy + dy;

    // zona morta, poi scala 0..1 sul resto della corsa
    const m = d / R;
    const zm = CONFIG.joystick.zonaMorta;
    if (m < zm) {
      j.vettore = { x: 0, y: 0 };
    } else {
      const forza = (m - zm) / (1 - zm);
      j.vettore = { x: (dx / d) * forza, y: (dy / d) * forza };
    }
  }

  // Il mouse non usa il joystick: sul PC si muove con la tastiera
  j.giu = (t) => {
    if (j.attivo || t.tipo === 'mouse' || !zona(t.x, t.y)) return false;
    j.attivo = true;
    j.cx = t.x;
    j.cy = t.y;
    aggiorna(t);
    return true;
  };
  j.muovi = aggiorna;
  j.su = () => {
    j.attivo = false;
    j.vettore = { x: 0, y: 0 };
  };

  return j;
}

// Disegno in coordinate schermo. "fantasma" = suggerimento quando non è in uso.
export function disegnaJoystick(ctx, j, fantasma, etichetta) {
  const R = CONFIG.joystick.raggio;
  let cx, cy, kx, ky, alfa;
  if (j.attivo) {
    cx = j.cx; cy = j.cy; kx = j.kx; ky = j.ky; alfa = 1;
  } else if (fantasma) {
    cx = kx = fantasma.x; cy = ky = fantasma.y; alfa = 0.6;
  } else {
    return;
  }
  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.fillStyle = 'rgba(40, 25, 10, 0.16)';
  ctx.strokeStyle = 'rgba(40, 25, 10, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(40, 25, 10, 0.45)';
  ctx.beginPath();
  ctx.arc(kx, ky, R * 0.45, 0, Math.PI * 2);
  ctx.fill();
  if (!j.attivo && etichetta) {
    ctx.fillStyle = 'rgba(40, 25, 10, 0.8)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(tr(etichetta), cx, cy + R + 10);
  }
  ctx.restore();
}
