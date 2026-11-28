// Geometria e collisioni sul pavimento (vista 3/4).
// - Ostacoli rotondi: impronta a terra ellittica (raggio o.r in orizzontale, o.r * prospettiva in verticale).
// - Muri: rettangoli {x, y, w, h} sul pavimento; bloccano movimento, colpi e vista.

import { CONFIG } from './config.js';

// ---------- ostacoli (ellissi) ----------

export function dentroImpronta(x, y, o, margine = 0) {
  const dx = x - o.x;
  const dy = (y - o.y) / CONFIG.prospettiva;
  const R = o.r + margine;
  return dx * dx + dy * dy < R * R;
}

// Sposta l'entità e (con .x .y) fuori dall'impronta dell'ostacolo
export function spingiFuori(e, o, raggio) {
  const K = CONFIG.prospettiva;
  let dx = e.x - o.x;
  let dy = (e.y - o.y) / K;
  let d = Math.hypot(dx, dy);
  const R = o.r + raggio;
  if (d >= R) return false;
  if (d < 0.001) { dx = 0; dy = 1; d = 1; }
  e.x = o.x + (dx / d) * R;
  e.y = o.y + (dy / d) * R * K;
  return true;
}

// ---------- muri (rettangoli) ----------

// Il segmento (ax,ay) → (ax+dx, ay+dy) entra nel rettangolo m? Ritorna t in [0,1] o null.
export function intersezioneRett(ax, ay, dx, dy, m) {
  let t0 = 0;
  let t1 = 1;
  // asse x
  if (Math.abs(dx) < 1e-9) {
    if (ax < m.x || ax > m.x + m.w) return null;
  } else {
    let ta = (m.x - ax) / dx;
    let tb = (m.x + m.w - ax) / dx;
    if (ta > tb) { const s = ta; ta = tb; tb = s; }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return null;
  }
  // asse y
  if (Math.abs(dy) < 1e-9) {
    if (ay < m.y || ay > m.y + m.h) return null;
  } else {
    let ta = (m.y - ay) / dy;
    let tb = (m.y + m.h - ay) / dy;
    if (ta > tb) { const s = ta; ta = tb; tb = s; }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return null;
  }
  return t0;
}

// Primo muro colpito lungo il segmento a→b: { t, muro } oppure null
export function primoMuro(ax, ay, bx, by, muri) {
  const dx = bx - ax;
  const dy = by - ay;
  let migliore = null;
  for (const m of muri) {
    const t = intersezioneRett(ax, ay, dx, dy, m);
    if (t !== null && (!migliore || t < migliore.t)) migliore = { t, muro: m };
  }
  return migliore;
}

export function lineaLibera(ax, ay, bx, by, muri) {
  const dx = bx - ax;
  const dy = by - ay;
  for (const m of muri) if (intersezioneRett(ax, ay, dx, dy, m) !== null) return false;
  return true;
}

export function cerchioTocca(x, y, r, m) {
  const cx = Math.max(m.x, Math.min(m.x + m.w, x));
  const cy = Math.max(m.y, Math.min(m.y + m.h, y));
  return (x - cx) ** 2 + (y - cy) ** 2 < r * r;
}

// Spinge il cerchio (e.x, e.y, r) fuori da tutti i muri che tocca
export function spingiFuoriMuri(e, r, muri) {
  let toccato = false;
  for (const m of muri) {
    const cx = Math.max(m.x, Math.min(m.x + m.w, e.x));
    const cy = Math.max(m.y, Math.min(m.y + m.h, e.y));
    const dx = e.x - cx;
    const dy = e.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) continue;
    toccato = true;
    if (d2 > 1e-6) {
      const d = Math.sqrt(d2);
      e.x = cx + (dx / d) * r;
      e.y = cy + (dy / d) * r;
    } else {
      // centro dentro il muro: esce dal lato più vicino
      const sx = e.x - m.x, ex = m.x + m.w - e.x, sy = e.y - m.y, ey = m.y + m.h - e.y;
      const min = Math.min(sx, ex, sy, ey);
      if (min === sx) e.x = m.x - r;
      else if (min === ex) e.x = m.x + m.w + r;
      else if (min === sy) e.y = m.y - r;
      else e.y = m.y + m.h + r;
    }
  }
  return toccato;
}
