// Visione limitata: poligono di ciò che il giocatore vede (i muri bloccano la vista)
// e strato di penombra disegnato sopra la scena, "bucato" dove si vede.

import { CONFIG } from './config.js';
import { intersezioneRett } from './collisioni.js';

export function calcolaVisione(mappa, ox, oy) {
  const R = mappa.ambiente.raggio;
  const vicini = mappa.muri.filter((m) =>
    m.x < ox + R && m.x + m.w > ox - R && m.y < oy + R && m.y + m.h > oy - R);

  // raggi uniformi (bordo tondo) + raggi appena prima/dopo ogni spigolo (ombre nette)
  const angoli = [];
  const N = CONFIG.visione.raggi;
  for (let i = 0; i < N; i++) angoli.push((i / N) * Math.PI * 2 - Math.PI);
  for (const m of vicini) {
    for (const [cx, cy] of [[m.x, m.y], [m.x + m.w, m.y], [m.x, m.y + m.h], [m.x + m.w, m.y + m.h]]) {
      const a = Math.atan2(cy - oy, cx - ox);
      angoli.push(a - 0.0005, a + 0.0005);
    }
  }
  angoli.sort((a, b) => a - b);

  const punti = [];
  for (const a of angoli) {
    const dx = Math.cos(a) * R;
    const dy = Math.sin(a) * R;
    let tMin = 1;
    for (const m of vicini) {
      const t = intersezioneRett(ox, oy, dx, dy, m);
      if (t !== null && t < tMin) tMin = t;
    }
    punti.push(ox + dx * tMin, oy + dy * tMin);
  }
  return { x: ox, y: oy, punti, vicini, R, buio: mappa.ambiente.buio };
}

// Il punto (x, y) del pavimento è visibile?
export function inVista(vis, x, y) {
  const dx = x - vis.x;
  const dy = y - vis.y;
  if (dx * dx + dy * dy > vis.R * vis.R) return false;
  for (const m of vis.vicini) if (intersezioneRett(vis.x, vis.y, dx, dy, m) !== null) return false;
  return true;
}

function poligono(c, punti, spostaY) {
  c.beginPath();
  c.moveTo(punti[0], punti[1] + spostaY);
  for (let i = 2; i < punti.length; i += 2) c.lineTo(punti[i], punti[i + 1] + spostaY);
  c.closePath();
}

// Strato di penombra a mezza risoluzione (più leggero e con bordi già morbidi)
let tela = null;
let tc = null;
const SCALA = 0.5;

// luci: [{ x, y, r }] in coordinate mondo (personaggi visibili, esplosioni)
export function disegnaBuio(ctx, W, H, cam, ox, oy, vis, luci) {
  if (!tela) {
    tela = document.createElement('canvas');
    tc = tela.getContext('2d');
  }
  const bw = Math.ceil(W * SCALA);
  const bh = Math.ceil(H * SCALA);
  if (tela.width !== bw || tela.height !== bh) { tela.width = bw; tela.height = bh; }

  const V = CONFIG.visione;
  tc.setTransform(1, 0, 0, 1, 0, 0);
  tc.globalCompositeOperation = 'source-over';
  tc.clearRect(0, 0, bw, bh);
  tc.fillStyle = `rgba(12, 8, 5, ${vis.buio})`;
  tc.fillRect(0, 0, bw, bh);

  tc.globalCompositeOperation = 'destination-out';
  const z = cam.zoom * SCALA;
  tc.setTransform(z, 0, 0, z, (-cam.x + ox) * z, (-cam.y + oy) * z);
  const HM = CONFIG.mappa.altezzaMuri;
  // il pavimento visibile + lo stesso poligono alzato dell'altezza dei muri (così le facce
  // dei muri che guardi si vedono illuminate)
  for (const sposta of [0, -HM]) {
    const g = tc.createRadialGradient(vis.x, vis.y + sposta, vis.R * (1 - V.sfumatura), vis.x, vis.y + sposta, vis.R);
    g.addColorStop(0, 'rgba(0, 0, 0, 1)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    tc.fillStyle = g;
    poligono(tc, vis.punti, sposta);
    tc.fill();
  }
  for (const l of luci) {
    const g = tc.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(0, 0, 0, ${l.forza ?? 1})`);
    g.addColorStop(0.6, `rgba(0, 0, 0, ${(l.forza ?? 1) * 0.8})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    tc.fillStyle = g;
    tc.beginPath();
    tc.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    tc.fill();
  }
  ctx.drawImage(tela, 0, 0, W, H);
}
