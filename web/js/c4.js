// C4 (modalità "Chiudi le tane"): si piazza dove sei, si fa esplodere a distanza
// (tutte le cariche piazzate, una dopo l'altra). Chiude le tane vicine all'esplosione.
// Attenzione: fa male anche a chi lo piazza se è troppo vicino.

import { CONFIG } from './config.js';
import { esplodi } from './esplosioni.js';
import { suono } from './audio.js';
import { aggiungiTesto } from './testi.js';
import { fumo } from './splatter.js';
import { nuovoUid } from './uid.js';
import { festeggia } from './festa.js';

export function piazzaC4(mondo, g) {
  if (g.c4 <= 0 || g.attesaC4 > 0) return false;
  mondo.cariche.push({ uid: nuovoUid(), x: g.x, y: g.y + 4, autore: g, fase: 0, detonazione: undefined });
  g.c4--;
  g.attesaC4 = CONFIG.c4.attesa;
  suono('mina', g);
  return true;
}

// Fa scoppiare tutte le cariche piazzate da g, a catena
export function detonaC4(mondo, g) {
  const mie = mondo.cariche.filter((c) => c.autore === g && c.detonazione === undefined);
  if (!mie.length) return false;
  mie.forEach((c, i) => { c.detonazione = 0.25 + i * CONFIG.c4.ritardoCatena; });
  suono('detonatore', g);
  return true;
}

export function aggiornaC4(mondo, dt) {
  mondo.cariche = mondo.cariche.filter((c) => {
    c.fase += dt;
    if (c.detonazione === undefined) return true;
    c.detonazione -= dt;
    if (c.detonazione > 0) return true;
    esplodi(mondo, c.x, c.y, CONFIG.c4.esplosione, c.autore);
    chiudiTaneVicine(mondo, c.x, c.y, c.autore);
    return false;
  });
}

export function chiudiTaneVicine(mondo, x, y, autore) {
  for (const t of mondo.tane) {
    if (!t.aperta) continue;
    if (Math.hypot(t.x - x, t.y - y) > CONFIG.tane.raggioChiusura) continue;
    t.aperta = false;
    fumo(mondo, t.x, t.y, 10, 12, 2);
    aggiungiTesto(mondo, 'TANA CHIUSA!', t.x, t.y, '#9cff8a');
    mondo.taneChiuse.push({ x: t.x, y: t.y, autore });
    suono('vittoria', t);
    festeggia(mondo, autore, CONFIG.festa.ritardo);
  }
}

// Mattoncino di esplosivo con fili e lucina verde (rossa quando sta per scoppiare)
export function disegnaCarica(ctx, c) {
  ctx.fillStyle = 'rgba(40, 25, 10, 0.3)';
  ctx.beginPath();
  ctx.ellipse(c.x + 2, c.y + 1, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  disegnaIconaC4(ctx, c.x, c.y - 7, 1, c.detonazione !== undefined
    ? (Math.floor(c.fase * 20) % 2 === 0 ? '#ff3b2f' : '#ffcf40')
    : (Math.floor(c.fase * 2) % 2 === 0 ? '#5dff5d' : '#1d6b1d'));
}

export function disegnaIconaC4(ctx, x, y, scala = 1, luce = '#5dff5d') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scala, scala);
  ctx.fillStyle = '#c9b98a';                         // panetti
  ctx.strokeStyle = '#5a4a2a';
  ctx.lineWidth = 1.2;
  for (const dy of [-4, 2]) {
    ctx.beginPath();
    ctx.roundRect(-13, dy - 3, 26, 6, 1.5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#2f3237';                         // timer
  ctx.fillRect(-6, -9, 12, 7);
  ctx.fillStyle = luce;
  ctx.beginPath();
  ctx.arc(3, -5.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d9342b';                       // fili
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.quadraticCurveTo(-14, -12, -10, -1);
  ctx.stroke();
  ctx.strokeStyle = '#2e6bd1';
  ctx.beginPath();
  ctx.moveTo(6, -6);
  ctx.quadraticCurveTo(14, -12, 10, -1);
  ctx.stroke();
  ctx.strokeStyle = '#3d4148';                       // antennina del ricevitore
  ctx.beginPath();
  ctx.moveTo(-3, -9);
  ctx.lineTo(-5, -15);
  ctx.stroke();
  ctx.restore();
}
