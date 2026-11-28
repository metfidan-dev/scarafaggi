// Splatter cartoon: gocce di succo giallo-verde che volano e, toccando terra, diventano
// macchie dipinte sul pavimento (restano per tutta la partita). Alla morte: macchia grande,
// tante gocce e zampe che volano via. Più bossoli e bruciature delle esplosioni.

import { CONFIG } from './config.js';

const caso = (a, b) => a + Math.random() * (b - a);
const coloreSucco = () => {
  const c = CONFIG.splatter.colori;
  return c[Math.floor(Math.random() * c.length)];
};

function aggiungi(mondo, p) {
  mondo.particelle.push(p);
  const max = CONFIG.particelle.massimo;
  if (mondo.particelle.length > max) mondo.particelle.splice(0, mondo.particelle.length - max);
}

// ---------- dipinti sul pavimento ----------

// Macchia irregolare: un'ellisse + qualche lobo intorno
export function macchia(mondo, x, y, r, colore, alfa = 0.85) {
  const c = mondo.mappa.ctxPavimento;
  c.save();
  c.globalAlpha = alfa;
  c.fillStyle = colore;
  c.beginPath();
  c.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
  c.fill();
  const lobi = 2 + Math.floor(r / 5);
  for (let i = 0; i < lobi; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = r * caso(0.5, 1.1);
    const rr = r * caso(0.2, 0.45);
    c.beginPath();
    c.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, rr, rr * 0.7, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

export function bruciatura(mondo, x, y, r) {
  const c = mondo.mappa.ctxPavimento;
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(30, 18, 8, 0.65)');
  g.addColorStop(0.6, 'rgba(40, 25, 12, 0.35)');
  g.addColorStop(1, 'rgba(40, 25, 12, 0)');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
  c.fill();
}

export function dipingiArto(mondo, q) {
  const c = mondo.mappa.ctxPavimento;
  c.save();
  c.translate(q.x, q.y);
  c.rotate(q.rot);
  disegnaZampa(c, q.lungo);
  c.restore();
}

export function dipingiBossolo(mondo, q) {
  const c = mondo.mappa.ctxPavimento;
  c.save();
  c.translate(q.x, q.y);
  c.rotate(q.rot);
  c.fillStyle = '#c9a03a';
  c.fillRect(-2.5, -1.2, 5, 2.4);
  c.fillStyle = '#8a6a1e';
  c.fillRect(-2.5, -1.2, 1.2, 2.4);
  c.restore();
}

// Zampa staccata (anche in volo): due segmenti con le spine, origine al centro
export function disegnaZampa(c, lungo) {
  c.strokeStyle = '#3e200d';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(-lungo / 2, 0);
  c.lineTo(0, -lungo * 0.18);
  c.lineTo(lungo / 2, 0);
  c.stroke();
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(lungo * 0.15, -lungo * 0.1);
  c.lineTo(lungo * 0.22, -lungo * 0.25);
  c.moveTo(lungo * 0.32, -lungo * 0.05);
  c.lineTo(lungo * 0.4, -lungo * 0.2);
  c.stroke();
}

// ---------- particelle ----------

// Gocce di succo spruzzate nella direzione (dx, dy) del colpo
export function schizzo(mondo, x, y, h, dx, dy, n, forza = 170) {
  const v = Math.hypot(dx, dy) || 1;
  const ux = dx / v;
  const uy = dy / v;
  for (let i = 0; i < n; i++) {
    const a = Math.atan2(uy, ux) + caso(-0.9, 0.9);
    const f = forza * caso(0.3, 1);
    const dur = caso(0.6, 1.2);
    aggiungi(mondo, {
      tipo: 'succo', x, y, h,
      vx: Math.cos(a) * f, vy: Math.sin(a) * f * 0.7, vh: caso(60, 220),
      vita: dur, durata: dur, lato: caso(2, 4.5), colore: coloreSucco(),
    });
  }
}

// Morte: macchia grande, pioggia di gocce, zampe che volano
export function spiaccica(mondo, c, esplosivo) {
  macchia(mondo, c.x, c.y + 2, esplosivo ? 34 : 26, coloreSucco(), 0.9);
  schizzo(mondo, c.x, c.y, 45, c.vx || 1, c.vy || 0, CONFIG.splatter.goccePerMorte, esplosivo ? 320 : 200);
  const arti = CONFIG.splatter.artiPerMorte + (esplosivo ? 2 : 0);
  for (let i = 0; i < arti; i++) {
    const a = Math.random() * Math.PI * 2;
    const f = caso(80, esplosivo ? 300 : 180);
    aggiungi(mondo, {
      tipo: 'arto', x: c.x, y: c.y, h: 50,
      vx: Math.cos(a) * f, vy: Math.sin(a) * f * 0.7, vh: caso(220, 380),
      vita: 3, durata: 3, rot: Math.random() * 6, vrot: caso(-14, 14), lungo: caso(16, 24),
    });
  }
}

// Bossolo espulso di lato (lato = verso del personaggio)
export function bossolo(mondo, x, y, h, lato) {
  aggiungi(mondo, {
    tipo: 'bossolo', x, y, h,
    vx: -lato * caso(40, 110), vy: caso(-30, 30), vh: caso(120, 200),
    vita: 2.5, durata: 2.5, rot: Math.random() * 6, vrot: caso(-20, 20), rimbalzi: 0,
  });
}

// Fumo (sale e si allarga) e fiamme (vivono poco) per esplosioni e scie dei razzi
export function fumo(mondo, x, y, h, quanto = 1, grande = 1) {
  for (let i = 0; i < quanto; i++) {
    const dur = caso(0.6, 1.2);
    aggiungi(mondo, {
      tipo: 'fumo', x: x + caso(-4, 4), y: y + caso(-3, 3), h,
      vx: caso(-25, 25) * grande, vy: caso(-15, 15) * grande, vh: caso(15, 45),
      vita: dur, durata: dur, lato: caso(4, 8) * grande,
    });
  }
}

export function fiamme(mondo, x, y, h, quanto, forza) {
  for (let i = 0; i < quanto; i++) {
    const a = Math.random() * Math.PI * 2;
    const f = forza * caso(0.2, 1);
    const dur = caso(0.2, 0.45);
    aggiungi(mondo, {
      tipo: 'fuoco', x, y, h,
      vx: Math.cos(a) * f, vy: Math.sin(a) * f * 0.7, vh: caso(20, 160),
      vita: dur, durata: dur, lato: caso(5, 11),
      colore: Math.random() < 0.5 ? '#ffb02e' : '#ffd95a',
    });
  }
}
