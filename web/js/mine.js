// Mine: il giocatore le piazza dove si trova; dopo un secondo si armano e scoppiano
// quando un rivale ci passa sopra (o quando un'esplosione vicina le innesca: reazione a catena).

import { CONFIG } from './config.js';
import { esplodi } from './esplosioni.js';
import { suono } from './audio.js';
import { aggiungiTesto } from './testi.js';
import { nuovoUid } from './uid.js';

// Ritorna true se l'ha piazzata
export function piazzaMina(mondo, g) {
  const M = CONFIG.mine;
  if (g.mine <= 0 || g.attesaMina > 0) return false;
  if (mondo.mine.length >= M.maxPiazzate) {
    aggiungiTesto(mondo, 'Troppe mine a terra!', g.x, g.y, '#ffb0a0');
    g.attesaMina = M.attesa;
    return false;
  }
  mondo.mine.push({ uid: nuovoUid(), x: g.x, y: g.y + 4, armamento: M.attivazione, autore: g, fase: 0 });
  g.mine--;
  g.attesaMina = M.attesa;
  suono('mina', g);
  return true;
}

export function aggiornaMine(mondo, dt) {
  const M = CONFIG.mine;
  mondo.mine = mondo.mine.filter((m) => {
    m.fase += dt;
    if (m.innesco !== undefined) {
      m.innesco -= dt;
      if (m.innesco <= 0) {
        esplodi(mondo, m.x, m.y, M.esplosione, m.autore);
        return false;
      }
      return true;
    }
    if (m.armamento > 0) {
      m.armamento -= dt;
      if (m.armamento <= 0) suono('mina', m);
      return true;
    }
    for (const n of mondo.nemici) {
      if (n.morto || n.comparsa < 1 || n.vola) continue;     // le mosche ci volano sopra
      if (Math.hypot(n.x - m.x, n.y - m.y) < M.raggioInnesco) {
        m.innesco = 0.08;
        break;
      }
    }
    return true;
  });
}

// Disco schiacciato con la lucina: lampeggia veloce mentre si arma, poi piano
export function disegnaMina(ctx, m) {
  const armata = m.armamento <= 0;
  ctx.fillStyle = 'rgba(40, 25, 10, 0.3)';
  ctx.beginPath();
  ctx.ellipse(m.x + 2, m.y + 2, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d4148';
  ctx.strokeStyle = '#15171a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(m.x, m.y - 3, 14, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5a5f68';
  ctx.beginPath();
  ctx.ellipse(m.x, m.y - 5, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const ritmo = m.innesco !== undefined ? 30 : armata ? 1.5 : 8;
  if (Math.floor(m.fase * ritmo) % 2 === 0) {
    ctx.fillStyle = armata ? '#ff3b2f' : '#ffcf40';
    ctx.beginPath();
    ctx.arc(m.x, m.y - 6, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}
