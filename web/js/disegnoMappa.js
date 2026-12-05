// Disegno della mappa: pavimenti delle stanze (pre-disegnati su un canvas a parte, dove poi
// si dipingono anche le macchie), pezzi di muro in vista 3/4 e tane.

import { CONFIG } from './config.js';
import { tr } from './lingua.js';

// Numeri pseudo-casuali ripetibili: il pavimento viene uguale a ogni partita
function generatore(seme) {
  let s = seme >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Piastrelle: ognuna leggermente diversa, smussata (luce in alto a sinistra, ombra in basso a destra),
// ogni tanto scheggiata o crepata; fughe un po' sporche
function piastrelle(c, s, lato, colA, colB, fuga) {
  const rnd = generatore(s.x * 3 + s.y * 7 + lato);
  c.fillStyle = fuga;
  c.fillRect(s.x, s.y, s.w, s.h);
  for (let i = 0; i < (s.w * s.h) / 300; i++) {             // sporco nelle fughe
    c.fillStyle = 'rgba(60, 45, 30, 0.12)';
    c.fillRect(s.x + rnd() * s.w, s.y + rnd() * s.h, 2, 2);
  }
  for (let y = s.y, r = 0; y < s.y + s.h; y += lato, r++) {
    for (let x = s.x, k = 0; x < s.x + s.w; x += lato, k++) {
      const l = lato - 2;
      c.fillStyle = (r + k) % 2 === 0 ? colA : colB;
      c.fillRect(x + 1, y + 1, l, l);
      const v = (rnd() - 0.5) * 0.09;                       // ogni piastrella un po' diversa
      c.fillStyle = v > 0 ? `rgba(255, 255, 255, ${v})` : `rgba(0, 0, 0, ${-v})`;
      c.fillRect(x + 1, y + 1, l, l);
      c.fillStyle = 'rgba(255, 255, 255, 0.16)';             // smusso
      c.fillRect(x + 1, y + 1, l, 2);
      c.fillRect(x + 1, y + 1, 2, l);
      c.fillStyle = 'rgba(0, 0, 0, 0.12)';
      c.fillRect(x + 1, y + l - 1, l, 2);
      c.fillRect(x + l - 1, y + 1, 2, l);
      if (rnd() < 0.04) {                                    // scheggiatura in un angolo
        c.fillStyle = fuga;
        c.beginPath();
        c.moveTo(x + 1, y + 1);
        c.lineTo(x + 1 + 4 + rnd() * 6, y + 1);
        c.lineTo(x + 1, y + 1 + 4 + rnd() * 6);
        c.fill();
      }
      if (rnd() < 0.025) {                                   // crepa
        c.strokeStyle = 'rgba(50, 40, 30, 0.35)';
        c.lineWidth = 0.8;
        c.beginPath();
        let px = x + 2 + rnd() * l, py = y + 1;
        c.moveTo(px, py);
        for (let q = 0; q < 4; q++) { px += (rnd() - 0.5) * lato * 0.4; py += lato * 0.25; c.lineTo(px, py); }
        c.stroke();
      }
    }
  }
}

const PAVIMENTI = {
  scacchi: (c, s) => piastrelle(c, s, 64, '#efe6d2', '#d6c9ae', '#b9ab8e'),
  mosaico: (c, s) => piastrelle(c, s, 32, '#c4e3ec', '#a9d2df', '#e9f5f8'),
  corridoio: (c, s) => piastrelle(c, s, 64, '#c9b28a', '#bea47a', '#a88f68'),
  grigio: (c, s) => piastrelle(c, s, 64, '#cfcfca', '#c0c0ba', '#a9a9a2'),
  cotto: (c, s) => piastrelle(c, s, 80, '#c46a43', '#b85f3a', '#e0c9a8'),
  parquet: (c, s) => {
    const rnd = generatore(7);
    const colori = ['#b07a45', '#a56f3c', '#ba8450', '#9e6935'];
    const alto = 24;
    for (let y = s.y, r = 0; y < s.y + s.h; y += alto, r++) {
      let x = s.x - (r % 3) * 43;                       // assi sfalsate
      while (x < s.x + s.w) {
        const lungo = 110 + Math.floor(rnd() * 80);
        c.fillStyle = colori[Math.floor(rnd() * colori.length)];
        c.fillRect(x, y, lungo, alto);
        // venature del legno: linee sottili un po' ondulate lungo l'asse
        c.strokeStyle = 'rgba(70, 38, 12, 0.2)';
        c.lineWidth = 0.7;
        for (let v = 0; v < 3; v++) {
          const y0 = y + 4 + rnd() * (alto - 8);
          const f = rnd() * 6;
          c.beginPath();
          c.moveTo(x, y0);
          for (let xx = x + 12; xx <= x + lungo; xx += 12) c.lineTo(xx, y0 + Math.sin(xx * 0.06 + f) * 1.4);
          c.stroke();
        }
        if (rnd() < 0.14) {                                    // nodo del legno
          const nx = x + 20 + rnd() * (lungo - 40), ny = y + alto / 2;
          c.strokeStyle = 'rgba(70, 38, 12, 0.35)';
          for (const rr of [2, 4, 6.5]) {
            c.beginPath();
            c.ellipse(nx, ny, rr * 1.6, rr * 0.7, 0, 0, Math.PI * 2);
            c.stroke();
          }
        }
        c.fillStyle = 'rgba(255, 235, 200, 0.07)';             // vernice lucida sul bordo alto
        c.fillRect(x, y, lungo, 3);
        if (rnd() < 0.25) {                                    // graffio
          c.strokeStyle = 'rgba(255, 230, 190, 0.18)';
          c.beginPath();
          const gx = x + rnd() * lungo;
          c.moveTo(gx, y + 3);
          c.lineTo(gx + 10 + rnd() * 20, y + alto - 4);
          c.stroke();
        }
        c.fillStyle = 'rgba(60, 35, 15, 0.45)';
        c.fillRect(x, y, 2, alto);
        x += lungo;
      }
      c.fillStyle = 'rgba(60, 35, 15, 0.35)';
      c.fillRect(s.x, y + alto - 2, s.w, 2);
    }
  },
  moquette: (c, s) => {
    c.fillStyle = '#7d6b8f';
    c.fillRect(s.x, s.y, s.w, s.h);
    const rnd = generatore(11);
    for (let i = 0; i < 14; i++) {                          // chiazze dove il pelo è schiacciato
      c.fillStyle = `rgba(${rnd() < 0.5 ? '255, 255, 255' : '0, 0, 0'}, 0.05)`;
      c.beginPath();
      c.ellipse(s.x + rnd() * s.w, s.y + rnd() * s.h, 40 + rnd() * 90, 25 + rnd() * 50, rnd() * 3, 0, Math.PI * 2);
      c.fill();
    }
    for (let i = 0; i < (s.w * s.h) / 60; i++) {             // fibre
      c.fillStyle = rnd() < 0.5 ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.09)';
      c.fillRect(s.x + rnd() * s.w, s.y + rnd() * s.h, 1.2, 2.4);
    }
  },
  parquetScuro: (c, s) => {
    PAVIMENTI.parquet(c, s);
    c.fillStyle = 'rgba(40, 18, 5, 0.38)';                 // stesso parquet, più scuro e caldo
    c.fillRect(s.x, s.y, s.w, s.h);
  },
  cucinaRossa: (c, s) => piastrelle(c, s, 48, '#f1ece4', '#c9483a', '#b9b1a5'),
  cemento: (c, s) => {
    c.fillStyle = '#8f8b84';
    c.fillRect(s.x, s.y, s.w, s.h);
    const rnd = generatore(s.x + s.y + 3);
    for (let i = 0; i < (s.w * s.h) / 60; i++) {           // grana
      c.fillStyle = rnd() < 0.5 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.07)';
      c.fillRect(s.x + rnd() * s.w, s.y + rnd() * s.h, 2, 2);
    }
    for (let i = 0; i < 18; i++) {                         // chiazze
      c.fillStyle = `rgba(0, 0, 0, ${0.03 + rnd() * 0.05})`;
      c.beginPath();
      c.ellipse(s.x + rnd() * s.w, s.y + rnd() * s.h, 40 + rnd() * 90, 30 + rnd() * 60, rnd() * 3, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = 'rgba(40, 35, 30, 0.35)';              // crepe
    c.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      let x = s.x + rnd() * s.w;
      let y = s.y + rnd() * s.h;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 70; y += (rnd() - 0.5) * 50; c.lineTo(x, y); }
      c.stroke();
    }
    c.strokeStyle = 'rgba(0, 0, 0, 0.12)';                 // giunti delle lastre
    c.lineWidth = 2;
    for (let x = s.x + 200; x < s.x + s.w; x += 200) { c.beginPath(); c.moveTo(x, s.y); c.lineTo(x, s.y + s.h); c.stroke(); }
    for (let y = s.y + 200; y < s.y + s.h; y += 200) { c.beginPath(); c.moveTo(s.x, y); c.lineTo(s.x + s.w, y); c.stroke(); }
  },
  asfalto: (c, s) => {
    PAVIMENTI.cemento(c, s);
    c.fillStyle = 'rgba(30, 30, 34, 0.55)';
    c.fillRect(s.x, s.y, s.w, s.h);
    const rnd = generatore(s.x * 3 + 1);
    for (let i = 0; i < (s.w * s.h) / 40; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(200, 200, 200, 0.07)' : 'rgba(0, 0, 0, 0.12)';
      c.fillRect(s.x + rnd() * s.w, s.y + rnd() * s.h, 1.5, 1.5);
    }
  },
  pietra: (c, s) => {
    c.fillStyle = '#4a433b';                               // malta
    c.fillRect(s.x, s.y, s.w, s.h);
    const rnd = generatore(s.x + 17);
    const colori = ['#8a7f70', '#7d7364', '#958a79', '#6f675a'];
    const passo = 58;
    for (let y = s.y, r = 0; y < s.y + s.h + passo; y += passo * 0.8, r++) {
      for (let x = s.x - (r % 2) * passo / 2; x < s.x + s.w + passo; x += passo) {
        const cx = x + (rnd() - 0.5) * 12;
        const cy = y + (rnd() - 0.5) * 10;
        c.fillStyle = colori[Math.floor(rnd() * colori.length)];
        c.beginPath();
        for (let k = 0; k < 7; k++) {                       // ciottolo irregolare
          const a = (k / 7) * Math.PI * 2;
          const rr = passo * (0.38 + rnd() * 0.1);
          c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.78);
        }
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(255, 255, 255, 0.08)';
        c.beginPath();
        c.ellipse(cx - 6, cy - 6, 10, 6, 0, 0, Math.PI * 2);
        c.fill();
      }
    }
  },
};

export function creaPavimento(mappa) {
  const M = CONFIG.mappa;
  const K = Math.min(M.dettaglioPavimento, Math.sqrt(M.maxPixelPavimento / (mappa.larghezza * mappa.altezza)));
  const tela = document.createElement('canvas');
  tela.width = Math.round(mappa.larghezza * K);
  tela.height = Math.round(mappa.altezza * K);
  tela.scala = K;                                           // render.js e le macchie usano coordinate di mondo
  const c = tela.getContext('2d');
  c.scale(K, K);
  c.fillStyle = '#2b2118';
  c.fillRect(0, 0, mappa.larghezza, mappa.altezza);

  for (const s of mappa.stanze) {
    c.save();
    c.beginPath();
    c.rect(s.x, s.y, s.w, s.h);
    c.clip();
    PAVIMENTI[s.pavimento](c, s);
    if (s.tinta) {                                          // colore d'ambiente della stanza
      c.globalAlpha = s.tinta[1];
      c.fillStyle = s.tinta[0];
      c.fillRect(s.x, s.y, s.w, s.h);
      c.globalAlpha = 1;
    }
    // luce della stanza: il centro un po' più chiaro, gli angoli più scuri
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2, R = Math.hypot(s.w, s.h) / 2;
    const luce = c.createRadialGradient(cx, cy, R * 0.15, cx, cy, R);
    luce.addColorStop(0, 'rgba(255, 245, 225, 0.06)');
    luce.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
    luce.addColorStop(1, 'rgba(12, 6, 0, 0.3)');
    c.fillStyle = luce;
    c.fillRect(s.x, s.y, s.w, s.h);
    c.restore();
  }

  for (const t of mappa.tappeti) tappeto(c, t);
  for (const o of mappa.ombre) {
    c.fillStyle = `rgba(20, 10, 5, ${o.alfa})`;
    c.beginPath();
    c.roundRect(o.x, o.y, o.w, o.h, 30);
    c.fill();
  }
  // ombre morbide sotto mobili e oggetti (occlusione: dove l'oggetto tocca terra è più scuro)
  for (const m of mappa.muri) {
    if (!m.mobile) continue;
    for (let i = 1; i <= 4; i++) {
      c.fillStyle = 'rgba(15, 8, 2, 0.06)';
      c.beginPath();
      c.roundRect(m.x - i * 5, m.y - i * 3, m.w + i * 10, m.h + i * 8, 6 + i * 4);
      c.fill();
    }
  }
  for (const o of mappa.ostacoli) {
    const g = c.createRadialGradient(o.x, o.y + 3, o.r * 0.4, o.x, o.y + 3, o.r * 1.5);
    g.addColorStop(0, 'rgba(15, 8, 2, 0.32)');
    g.addColorStop(1, 'rgba(15, 8, 2, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(o.x, o.y + 3, o.r * 1.5, o.r * 1.0, 0, 0, Math.PI * 2);
    c.fill();
  }
  SPORCO[mappa.sporco]?.(c, mappa);
  for (const s of mappa.stanze) minutaglia(c, s);
  for (const l of mappa.luci) lucefinestra(c, mappa, l);
  for (const l of mappa.lampadine) bagliore(c, l);

  // ombra morbida lungo tutti i muri (gli angoli e i bordi si scuriscono un po')
  for (const m of mappa.muri) {
    if (m.mobile) continue;
    for (let i = 1; i <= 3; i++) {
      c.fillStyle = 'rgba(0, 0, 0, 0.05)';
      c.fillRect(m.x - i * 7, m.y - i * 7, m.w + i * 14, m.h + i * 14);
    }
  }
  // ombra dei muri sul pavimento (sotto i muri orizzontali)
  for (const m of mappa.muri) {
    if (m.w < m.h || m.piatto || m.mobile) continue;
    const g = c.createLinearGradient(0, m.y + m.h, 0, m.y + m.h + 34);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.fillRect(m.x, m.y + m.h, m.w, 34);
  }
  return tela;
}

// Lampadina nuda o bagliore del forno: pozza di luce calda sul pavimento
function bagliore(c, [x, y, r, colore]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colore + '55');
  g.addColorStop(1, colore + '00');
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// ---------- decorazioni del pavimento ----------

function tappeto(c, t) {
  c.save();
  c.globalAlpha = t.alfa ?? 1;
  c.beginPath();
  if (t.forma === 'tondo') c.ellipse(t.x, t.y, t.r, t.r * 0.8, 0, 0, Math.PI * 2);
  else c.roundRect(t.x, t.y, t.w, t.h, 10);
  c.fillStyle = t.colore;
  c.fill();
  c.clip();
  // motivo: rombi / cerchi concentrici
  c.strokeStyle = t.motivo;
  c.lineWidth = 6;
  if (t.forma === 'tondo') {
    for (let r = t.r * 0.25; r < t.r; r += 26) {
      c.beginPath();
      c.ellipse(t.x, t.y, r, r * 0.8, 0, 0, Math.PI * 2);
      c.stroke();
    }
  } else {
    for (let x = t.x - t.h; x < t.x + t.w + t.h; x += 44) {
      c.beginPath();
      c.moveTo(x, t.y);
      c.lineTo(x + t.h, t.y + t.h);
      c.moveTo(x + t.h, t.y);
      c.lineTo(x, t.y + t.h);
      c.stroke();
    }
  }
  // peluria
  const rnd = generatore(Math.round(t.x + t.y));
  for (let i = 0; i < 400; i++) {
    c.fillStyle = rnd() < 0.5 ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.08)';
    const x = t.forma === 'tondo' ? t.x + (rnd() - 0.5) * t.r * 2 : t.x + rnd() * t.w;
    const y = t.forma === 'tondo' ? t.y + (rnd() - 0.5) * t.r * 1.6 : t.y + rnd() * t.h;
    c.fillRect(x, y, 2, 3);
  }
  c.restore();
  // bordo
  c.strokeStyle = t.bordo;
  c.lineWidth = 8;
  c.beginPath();
  if (t.forma === 'tondo') c.ellipse(t.x, t.y, t.r - 4, t.r * 0.8 - 4, 0, 0, Math.PI * 2);
  else c.roundRect(t.x + 4, t.y + 4, t.w - 8, t.h - 8, 8);
  c.stroke();
  if (t.scritta) {
    c.fillStyle = 'rgba(40, 25, 10, 0.55)';
    c.font = '900 34px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(tr(t.scritta), t.x + t.w / 2, t.y + t.h / 2 + 2);
  }
}

// ---------- sporco: dettagli dipinti sul pavimento, diversi per ogni ambiente ----------

function sparsore(rnd) {
  return (x, y, w, h, n, disegna) => { for (let i = 0; i < n; i++) disegna(x + rnd() * w, y + rnd() * h); };
}

function briciole(c, rnd, x, y, w, h, n, colori = ['#e2b86c', '#c99a50', '#f0d49a']) {
  sparsore(rnd)(x, y, w, h, n, (px, py) => {
    c.fillStyle = colori[Math.floor(rnd() * colori.length)];
    c.beginPath();
    c.ellipse(px, py, 2 + rnd() * 4, 1.5 + rnd() * 3, rnd() * 3, 0, Math.PI * 2);
    c.fill();
  });
}

function batuffoli(c, rnd, x, y, w, h, n) {
  sparsore(rnd)(x, y, w, h, n, (px, py) => {
    c.fillStyle = 'rgba(160, 155, 150, 0.55)';
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.arc(px + (rnd() - 0.5) * 22, py + (rnd() - 0.5) * 12, 5 + rnd() * 7, 0, Math.PI * 2);
      c.fill();
    }
  });
}

function pozzanghera(c, x, y, rx, ry, colore = '170, 215, 240') {
  const g = c.createRadialGradient(x, y, 10, x, y, rx);
  g.addColorStop(0, `rgba(${colore}, 0.55)`);
  g.addColorStop(1, `rgba(${colore}, 0.15)`);
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
  c.ellipse(x - rx * 0.65, y + ry * 0.8, rx * 0.45, ry * 0.45, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.35)';
  c.beginPath();
  c.ellipse(x - rx * 0.28, y - ry * 0.4, rx * 0.33, ry * 0.12, 0.2, 0, Math.PI * 2);
  c.fill();
}

// Ragnatela in un angolo (centro in x, y; verso = da quale parte si apre)
function ragnatela(c, x, y, r, angolo) {
  c.strokeStyle = 'rgba(230, 230, 230, 0.35)';
  c.lineWidth = 1;
  for (let k = 0; k <= 4; k++) {
    const a = angolo + (k / 4) * (Math.PI / 2);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8);
    c.stroke();
  }
  for (let d = r * 0.3; d <= r; d += r * 0.23) {
    c.beginPath();
    for (let k = 0; k <= 4; k++) {
      const a = angolo + (k / 4) * (Math.PI / 2);
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8);
    }
    c.stroke();
  }
}

const SPORCO = {
  // briciole e cereali in cucina, polvere sotto letto e divano, capelli in bagno, pozzanghera
  casa: (c) => {
    const rnd = generatore(2024);
    const sparsi = sparsore(rnd);
    briciole(c, rnd, 260, 300, 340, 280, 60);
    sparsi(80, 120, 600, 450, 7, (x, y) => {
      c.strokeStyle = ['#e9a23b', '#d9534f', '#7cc36e'][Math.floor(rnd() * 3)];
      c.lineWidth = 5;
      c.beginPath();
      c.ellipse(x, y, 9, 6.5, 0, 0, Math.PI * 2);
      c.stroke();
    });
    batuffoli(c, rnd, 150, 1010, 520, 300, 6);
    batuffoli(c, rnd, 900, 40, 400, 110, 4);
    sparsi(1540, 40, 660, 560, 14, (x, y) => {
      c.strokeStyle = 'rgba(50, 35, 25, 0.5)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 30 * (rnd() - 0.5), y + 30 * (rnd() - 0.5), x + 60 * (rnd() - 0.5), y + 60 * (rnd() - 0.5));
      c.stroke();
    });
    pozzanghera(c, 1960, 340, 90, 50);
  },
  // farina sparsa in magazzino e cucina, salsa di pomodoro, tovaglioli, pozzanghera nel cortile
  pizzeria: (c) => {
    const rnd = generatore(77);
    const sparsi = sparsore(rnd);
    sparsi(40, 1000, 780, 440, 14, (x, y) => {             // nuvolette di farina
      c.fillStyle = 'rgba(250, 248, 240, 0.45)';
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.ellipse(x + (rnd() - 0.5) * 50, y + (rnd() - 0.5) * 30, 12 + rnd() * 22, 8 + rnd() * 14, 0, 0, Math.PI * 2);
        c.fill();
      }
    });
    sparsi(1330, 450, 700, 280, 7, (x, y) => {              // schizzi di pomodoro
      c.fillStyle = 'rgba(196, 40, 28, 0.7)';
      c.beginPath();
      c.ellipse(x, y, 8 + rnd() * 10, 5 + rnd() * 7, rnd() * 3, 0, Math.PI * 2);
      c.fill();
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 30, 2 + rnd() * 3, 0, Math.PI * 2);
        c.fill();
      }
    });
    briciole(c, rnd, 100, 100, 1100, 600, 120, ['#e8c27a', '#d9a95b', '#b5342a', '#f2e6c8']);
    sparsi(150, 120, 1000, 520, 5, (x, y) => {              // tovaglioli appallottolati
      c.fillStyle = '#f4f0e8';
      c.strokeStyle = 'rgba(120, 110, 95, 0.6)';
      c.lineWidth = 1.5;
      c.beginPath();
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        const rr = 14 + rnd() * 8;
        c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7);
      }
      c.closePath();
      c.fill();
      c.stroke();
    });
    pozzanghera(c, 1560, 1150, 110, 55, '120, 140, 170');
    batuffoli(c, rnd, 900, 1000, 360, 440, 3);
  },
  // polvere ovunque, macchie di vino, olio nel garage, ragnatele negli angoli, segatura
  cantina: (c, mappa) => {
    const rnd = generatore(1313);
    const sparsi = sparsore(rnd);
    batuffoli(c, rnd, 60, 60, 2080, 1480, 22);
    sparsi(700, 60, 780, 520, 6, (x, y) => {                // vino rovesciato
      c.fillStyle = 'rgba(110, 20, 40, 0.5)';
      c.beginPath();
      c.ellipse(x, y, 20 + rnd() * 30, 12 + rnd() * 16, rnd() * 3, 0, Math.PI * 2);
      c.fill();
    });
    sparsi(1000, 900, 1150, 650, 10, (x, y) => {            // gocce d'olio
      c.fillStyle = 'rgba(15, 15, 18, 0.45)';
      c.beginPath();
      c.ellipse(x, y, 6 + rnd() * 14, 4 + rnd() * 8, 0, 0, Math.PI * 2);
      c.fill();
    });
    briciole(c, rnd, 60, 900, 860, 640, 80, ['#c9a46a', '#b08a55', '#d8bb85']);   // segatura
    for (const s of mappa.stanze) {                          // ragnatele negli angoli in alto
      ragnatela(c, s.x + 30, s.y + 30, 70, 0);
      ragnatela(c, s.x + s.w - 30, s.y + 30, 70, Math.PI / 2);
    }
    pozzanghera(c, 1320, 590, 60, 26, '90, 110, 120');
    pozzanghera(c, 1950, 230, 70, 30, '90, 110, 120');
  },
};

// ---------- minutaglia: piccoli oggetti umani sparsi (enormi per uno scarafaggio) ----------

function ombretta(c, x, y, rx, ry) {
  c.fillStyle = 'rgba(15, 8, 2, 0.25)';
  c.beginPath();
  c.ellipse(x + 2, y + 2, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

const OGGETTINI = {
  riso: (c, x, y, rnd) => {
    for (let i = 0; i < 4; i++) {
      const px = x + (rnd() - 0.5) * 26, py = y + (rnd() - 0.5) * 16, a = rnd() * 3;
      ombretta(c, px, py, 4.5, 2);
      c.fillStyle = '#f4efe2';
      c.beginPath();
      c.ellipse(px, py, 4.5, 2, a, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.8)';
      c.fillRect(px - 1.5, py - 1, 2, 0.8);
    }
  },
  pastina: (c, x, y, rnd) => {                               // ditalini
    for (let i = 0; i < 3; i++) {
      const px = x + (rnd() - 0.5) * 30, py = y + (rnd() - 0.5) * 18;
      ombretta(c, px, py, 5, 3.5);
      c.fillStyle = '#e9c46a';
      c.beginPath();
      c.ellipse(px, py, 5, 3.6, rnd() * 3, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#b8902f';
      c.beginPath();
      c.ellipse(px, py, 2, 1.4, 0, 0, Math.PI * 2);
      c.fill();
    }
  },
  briciolona: (c, x, y, rnd) => {
    ombretta(c, x, y, 9, 6);
    c.fillStyle = '#c98f45';
    c.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2, r = 6 + rnd() * 5;
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7);
    }
    c.fill();
    c.fillStyle = '#e8c27a';
    c.beginPath();
    c.ellipse(x - 1, y - 2, 4, 2.5, 0, 0, Math.PI * 2);
    c.fill();
  },
  graffetta: (c, x, y, rnd) => {
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * Math.PI);
    c.strokeStyle = 'rgba(15, 8, 2, 0.3)';
    c.lineWidth = 2;
    const giro = (dx) => {
      c.beginPath();
      c.moveTo(-6 + dx, 3);
      c.lineTo(10 + dx, 3);
      c.arc(10 + dx, 0, 3, Math.PI / 2, -Math.PI / 2, true);
      c.lineTo(-12 + dx, -3);
      c.arc(-12 + dx, 1, 4, -Math.PI / 2, Math.PI / 2, true);
      c.lineTo(6 + dx, 5);
      c.stroke();
    };
    c.translate(1.5, 1.5);
    giro(0);
    c.translate(-1.5, -1.5);
    c.strokeStyle = '#b9c0c8';
    c.lineWidth = 1.5;
    giro(0);
    c.restore();
  },
  monetina: (c, x, y, rnd) => {
    ombretta(c, x, y, 11, 8);
    const g = c.createRadialGradient(x - 4, y - 3, 1, x, y, 11);
    const rame = rnd() < 0.5;
    g.addColorStop(0, rame ? '#f0a070' : '#f6e08a');
    g.addColorStop(1, rame ? '#9a4a22' : '#b08a2a');
    c.fillStyle = g;
    c.beginPath();
    c.ellipse(x, y, 11, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(60, 30, 10, 0.4)';
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(x, y, 8.5, 6, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = 'rgba(60, 30, 10, 0.45)';
    c.font = '900 8px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(rame ? '5' : '20', x, y + 0.5);
  },
  elastico: (c, x, y, rnd) => {
    c.strokeStyle = 'rgba(15, 8, 2, 0.25)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(x + 2, y + 2, 13, 8, rnd() * 3, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = ['#c0392b', '#d9c49a', '#e67e22'][Math.floor(rnd() * 3)];
    c.beginPath();
    c.ellipse(x, y, 13, 8, rnd() * 3, 0, Math.PI * 2);
    c.stroke();
  },
  bottoncino: (c, x, y) => {
    ombretta(c, x, y, 6, 4.5);
    c.fillStyle = '#6fa8dc';
    c.beginPath();
    c.ellipse(x, y, 6, 4.5, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2d5a80';
    c.fillRect(x - 2.5, y - 1, 1.6, 1.6);
    c.fillRect(x + 1, y - 1, 1.6, 1.6);
  },
  capello: (c, x, y, rnd) => {
    c.strokeStyle = 'rgba(40, 28, 18, 0.6)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 40, x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 40, x + (rnd() - 0.5) * 70, y + (rnd() - 0.5) * 50);
    c.stroke();
  },
  sapone: (c, x, y, rnd) => {
    for (let i = 0; i < 5; i++) {
      const px = x + (rnd() - 0.5) * 30, py = y + (rnd() - 0.5) * 20, r = 2 + rnd() * 5;
      c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.ellipse(px, py, r, r * 0.8, 0, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = 'rgba(255, 255, 255, 0.6)';
      c.fillRect(px - r * 0.4, py - r * 0.4, 1, 1);
    }
  },
  cotton: (c, x, y, rnd) => {
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * Math.PI);
    ombretta(c, 0, 0, 18, 2.5);
    c.fillStyle = '#f2f2f2';
    c.fillRect(-14, -1, 28, 2);
    c.fillStyle = '#ffffff';
    for (const dx of [-15, 15]) {
      c.beginPath();
      c.ellipse(dx, 0, 4.5, 3, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  },
  scontrino: (c, x, y, rnd) => {
    c.save();
    c.translate(x, y);
    c.rotate((rnd() - 0.5) * 1.2);
    ombretta(c, 0, 0, 15, 9);
    c.fillStyle = '#f4f1e6';
    c.fillRect(-14, -8, 28, 16);
    c.fillStyle = 'rgba(80, 80, 80, 0.45)';
    for (let k = -5; k < 6; k += 3) c.fillRect(-11, k, 14 + rnd() * 8, 1);
    c.restore();
  },
  sassolino: (c, x, y, rnd) => {
    for (let i = 0; i < 3; i++) {
      const px = x + (rnd() - 0.5) * 24, py = y + (rnd() - 0.5) * 14, r = 2.5 + rnd() * 3;
      ombretta(c, px, py, r, r * 0.7);
      c.fillStyle = variante(['#8a857e', '#a39e95', '#6f6b66'], rnd);
      c.beginPath();
      c.ellipse(px, py, r, r * 0.75, rnd() * 3, 0, Math.PI * 2);
      c.fill();
    }
  },
  foglia: (c, x, y, rnd) => {
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * Math.PI * 2);
    c.fillStyle = variante(['#b5651d', '#c98f45', '#8a6a2e'], rnd);
    c.beginPath();
    c.moveTo(-14, 0);
    c.quadraticCurveTo(0, -9, 14, 0);
    c.quadraticCurveTo(0, 9, -14, 0);
    c.fill();
    c.strokeStyle = 'rgba(60, 30, 10, 0.5)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-16, 0);
    c.lineTo(13, 0);
    c.stroke();
    c.restore();
  },
  vite: (c, x, y, rnd) => {
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * Math.PI * 2);
    ombretta(c, 0, 0, 12, 3);
    c.fillStyle = '#9aa1a9';
    c.fillRect(-8, -1.8, 18, 3.6);
    c.strokeStyle = '#5a6068';
    c.lineWidth = 0.8;
    for (let k = -6; k < 10; k += 2.5) {
      c.beginPath();
      c.moveTo(k, -1.8);
      c.lineTo(k + 1.2, 1.8);
      c.stroke();
    }
    c.fillStyle = '#b9c0c8';
    c.beginPath();
    c.ellipse(-9, 0, 2.5, 4.5, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  },
  dado: (c, x, y) => {
    ombretta(c, x, y, 7, 5);
    c.fillStyle = '#8d939b';
    c.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      c.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 5.5);
    }
    c.fill();
    c.fillStyle = '#3d4148';
    c.beginPath();
    c.ellipse(x, y, 2.6, 2, 0, 0, Math.PI * 2);
    c.fill();
  },
  fiammifero: (c, x, y, rnd) => {
    c.save();
    c.translate(x, y);
    c.rotate(rnd() * Math.PI * 2);
    ombretta(c, 0, 0, 17, 2);
    c.fillStyle = '#d9b37a';
    c.fillRect(-15, -1.3, 28, 2.6);
    c.fillStyle = '#2a1a10';                                 // capocchia bruciata
    c.beginPath();
    c.ellipse(14, 0, 3.4, 2.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = 'rgba(40, 25, 15, 0.6)';
    c.fillRect(6, -1.3, 7, 2.6);
    c.restore();
  },
};

const MINUTAGLIA_DA_PAVIMENTO = {
  scacchi: ['riso', 'pastina', 'riso', 'briciolona'],
  cucinaRossa: ['briciolona', 'pastina', 'riso'],
  parquet: ['graffetta', 'monetina', 'elastico', 'bottoncino'],
  parquetScuro: ['monetina', 'briciolona', 'elastico'],
  moquette: ['bottoncino', 'graffetta', 'elastico', 'monetina'],
  mosaico: ['capello', 'sapone', 'cotton', 'capello'],
  grigio: ['bottoncino', 'sapone', 'capello'],
  corridoio: ['scontrino', 'sassolino', 'foglia', 'monetina'],
  cotto: ['foglia', 'sassolino', 'scontrino'],
  cemento: ['vite', 'dado', 'fiammifero', 'sassolino'],
  asfalto: ['sassolino', 'vite', 'fiammifero', 'foglia'],
  pietra: ['sassolino', 'fiammifero', 'dado'],
};

function minutaglia(c, s) {
  const lista = MINUTAGLIA_DA_PAVIMENTO[s.pavimento];
  if (!lista) return;
  const rnd = generatore(s.x * 13 + s.y * 29 + 5);
  const n = Math.round((s.w * s.h) / 50000);
  for (let i = 0; i < n; i++) {
    const x = s.x + 40 + rnd() * (s.w - 80), y = s.y + 40 + rnd() * (s.h - 80);
    OGGETTINI[variante(lista, rnd)](c, x, y, rnd);
  }
}

// Fascio di luce dalla finestra (muro in alto), obliquo, limitato alla sua stanza
function lucefinestra(c, mappa, [nomeStanza, x1, x2, sposta, lungo]) {
  const s = mappa.stanze.find((st) => st.nome === nomeStanza);
  if (!s) return;
  c.save();
  c.beginPath();
  c.rect(s.x, s.y, s.w, s.h);
  c.clip();
  const g = c.createLinearGradient(0, s.y, 0, s.y + lungo);
  g.addColorStop(0, 'rgba(255, 236, 170, 0.3)');
  g.addColorStop(1, 'rgba(255, 236, 170, 0)');
  c.fillStyle = g;
  c.globalCompositeOperation = 'lighter';
  c.beginPath();
  c.moveTo(x1, s.y);
  c.lineTo(x2, s.y);
  c.lineTo(x2 + sposta, s.y + lungo);
  c.lineTo(x1 + sposta, s.y + lungo);
  c.closePath();
  c.fill();
  // riquadri della finestra (ombra delle traverse)
  c.globalCompositeOperation = 'source-over';
  c.strokeStyle = 'rgba(60, 40, 20, 0.08)';
  c.lineWidth = 8;
  const mx = (x1 + x2) / 2;
  c.beginPath();
  c.moveTo(mx, s.y);
  c.lineTo(mx + sposta, s.y + lungo);
  c.stroke();
  c.restore();
}

// ---------- mobili (enormi: si vede la base che sale e sfuma verso l'alto) ----------

const MOBILI_STILE = {
  gamba: { alto: 330, colori: ['#8a5a2e', '#b07a45', '#6e4522'] },
  metallo: { alto: 300, colori: ['#8d939b', '#c9ced4', '#666c74'] },
  frigorifero: { alto: 240, colori: ['#dfe3e6', '#f4f6f7', '#c4c9cd'] },
  lavatrice: { alto: 220, colori: ['#e6e9ec', '#f7f8f9', '#c9ced3'] },
  water: { alto: 170, colori: ['#eef1f2', '#ffffff', '#cfd6d9'] },
  vasca: { alto: 150, colori: ['#e8eef0', '#fbfdfd', '#c8d3d7'] },
  cella: { alto: 250, colori: ['#a9b0b8', '#dde2e7', '#8b939c'] },        // cella frigorifera in acciaio
  forno: { alto: 230, colori: ['#a8452a', '#c9603d', '#7e3220'] },        // forno a legna in mattoni
  bancone: { alto: 150, colori: ['#6e4522', '#8a5a2e', '#4e2f16'] },
  scaffale: { alto: 280, colori: ['#6d737b', '#9aa1a9', '#50565d'] },
  cassa: { alto: 160, colori: ['#a8783f', '#c99a5e', '#7e5629'] },
  cassonetto: { alto: 210, colori: ['#2f6b45', '#3f8a5a', '#24543a'] },
  caldaia: { alto: 240, colori: ['#d9d4c9', '#efebe2', '#b5ae9f'] },
  scala: { alto: 200, colori: ['#6f675a', '#8a7f70', '#5a5348'] },
};

// Dettagli in basso, diversi per ogni mobile (quello che uno scarafaggio vede davvero)
const DETTAGLI_MOBILI = {
  cella: (ctx, p, fondo) => {                                   // maniglione e guarnizione
    ctx.fillStyle = '#3a3f45';
    ctx.fillRect(p.x, fondo - 12, p.w, 12);
    ctx.fillStyle = '#c9ced3';
    ctx.fillRect(p.x + p.w - 40, fondo - 150, 12, 90);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(p.x + p.w / 2, fondo - 250, 2, 238);
  },
  forno: (ctx, p, fondo) => {                                   // mattoni e bocca del forno che arde
    ctx.strokeStyle = 'rgba(60, 20, 10, 0.45)';
    ctx.lineWidth = 1.5;
    for (let y = fondo - 12, r = 0; y > fondo - 230; y -= 16, r++) {
      ctx.beginPath();
      ctx.moveTo(p.x, y);
      ctx.lineTo(p.x + p.w, y);
      ctx.stroke();
      for (let x = p.x + (r % 2) * 20; x < p.x + p.w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 16);
        ctx.stroke();
      }
    }
    // bocca del forno: brace che pulsa e lingue di fuoco che danzano
    const t = performance.now() / 1000;
    const mx = p.x + p.w / 2;
    const pulsa = 1 + Math.sin(t * 7) * 0.05 + Math.sin(t * 13.7) * 0.03;
    const g = ctx.createRadialGradient(mx, fondo - 60, 5, mx, fondo - 60, 70 * pulsa);
    g.addColorStop(0, '#ffe27a');
    g.addColorStop(0.5, '#ff7a2e');
    g.addColorStop(1, 'rgba(120, 20, 0, 0.9)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(mx, fondo - 40, 70, 60, 0, Math.PI, 0);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(mx, fondo - 40, 70, 60, 0, Math.PI, 0);
    ctx.clip();
    for (let i = 0; i < 6; i++) {
      const fx = mx - 50 + i * 20;
      const h = 34 + Math.sin(t * (6 + i) + i * 2) * 10 + Math.sin(t * 15 + i) * 4;
      const ondeggia = Math.sin(t * 5 + i * 1.7) * 6;
      ctx.fillStyle = i % 2 ? 'rgba(255, 200, 70, 0.85)' : 'rgba(255, 120, 30, 0.85)';
      ctx.beginPath();
      ctx.moveTo(fx - 10, fondo - 2);
      ctx.quadraticCurveTo(fx - 8, fondo - h * 0.6, fx + ondeggia, fondo - h);
      ctx.quadraticCurveTo(fx + 8, fondo - h * 0.6, fx + 10, fondo - 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2a1006';                                  // ceppi
    ctx.fillRect(mx - 40, fondo - 8, 80, 6);
    ctx.restore();
  },
  bancone: (ctx, p, fondo) => {
    ctx.fillStyle = '#c9ced3';                                  // piano d'acciaio che sporge in alto
    ctx.fillRect(p.x - 4, fondo - 150, p.w + 8, 10);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    for (let x = p.x + 60; x < p.x + p.w; x += 120) ctx.fillRect(x, fondo - 140, 3, 140);   // ante
  },
  scaffale: (ctx, p, fondo) => {                                // ripiano basso con bottiglie
    ctx.fillStyle = '#50565d';
    ctx.fillRect(p.x, fondo - 10, p.w, 10);
    ctx.fillRect(p.x, fondo - 120, p.w, 8);
    const colori = ['#2f5a2a', '#5a1f2a', '#2a3f5a', '#6b5a2a'];
    for (let x = p.x + 6, i = 0; x < p.x + p.w - 10; x += 18, i++) {
      ctx.fillStyle = colori[i % colori.length];
      ctx.beginPath();
      ctx.roundRect(x, fondo - 100, 12, 90, [6, 6, 2, 2]);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(x + 2, fondo - 90, 2, 60);
    }
  },
  cassa: (ctx, p, fondo) => {                                   // assi di legno della cassa
    ctx.strokeStyle = 'rgba(70, 40, 15, 0.6)';
    ctx.lineWidth = 2;
    for (let y = fondo - 4; y > fondo - 160; y -= 26) {
      ctx.beginPath();
      ctx.moveTo(p.x, y);
      ctx.lineTo(p.x + p.w, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(p.x + 4, fondo - 4);
    ctx.lineTo(p.x + p.w - 4, fondo - 104);
    ctx.stroke();
    if (p.etichetta) {
      ctx.fillStyle = 'rgba(40, 20, 5, 0.55)';
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tr(p.etichetta), p.x + p.w / 2, fondo - 60);
    }
  },
  cassonetto: (ctx, p, fondo) => {
    ctx.fillStyle = '#1d1d1d';                                  // ruote
    for (const x of [p.x + 20, p.x + p.w - 20]) {
      ctx.beginPath();
      ctx.arc(x, fondo - 8, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let x = p.x + 30; x < p.x + p.w - 20; x += 30) ctx.fillRect(x, fondo - 200, 4, 180);
  },
  caldaia: (ctx, p, fondo) => {
    ctx.fillStyle = '#3a3f45';
    ctx.fillRect(p.x, fondo - 12, p.w, 12);
    ctx.fillStyle = '#b06a3a';                                  // tubi di rame
    ctx.fillRect(p.x + 30, fondo - 240, 10, 228);
    ctx.fillRect(p.x + p.w - 45, fondo - 240, 10, 228);
    ctx.fillStyle = Math.floor(performance.now() / 600) % 2 ? '#3dff5a' : '#1a7a2a';   // spia
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, fondo - 70, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 70, 30, 0.35)';                  // ruggine
    ctx.beginPath();
    ctx.ellipse(p.x + p.w * 0.7, fondo - 30, 30, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  scala: (ctx, p, fondo) => {                                   // gradini che salgono
    for (let i = 0; i < 6; i++) {
      const y = fondo - i * 34;
      ctx.fillStyle = i % 2 ? '#7d7364' : '#958a79';
      ctx.fillRect(p.x + i * 4, y - 34, p.w - i * 8, 34);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(p.x + i * 4, y - 4, p.w - i * 8, 4);
    }
  },
};

function disegnaMobile(ctx, p) {
  const S = MOBILI_STILE[p.mobile];
  const fondo = p.y + p.h;
  const alto = S.alto;
  // faccia: gradiente orizzontale per dare volume, poi sfuma verso l'alto
  const g = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
  g.addColorStop(0, S.colori[2]);
  g.addColorStop(0.35, S.colori[1]);
  g.addColorStop(1, S.colori[0]);
  ctx.fillStyle = g;
  ctx.fillRect(p.x, fondo - alto, p.w, alto);
  // dettagli in basso
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  if (DETTAGLI_MOBILI[p.mobile]) {
    DETTAGLI_MOBILI[p.mobile](ctx, p, fondo);
  } else if (p.mobile === 'gamba' || p.mobile === 'metallo') {
    ctx.fillRect(p.x, fondo - 6, p.w, 6);                         // piedino
    if (p.mobile === 'gamba') {
      ctx.fillStyle = 'rgba(60, 35, 15, 0.25)';                   // venature
      ctx.fillRect(p.x + p.w * 0.3, fondo - alto, 2, alto);
      ctx.fillRect(p.x + p.w * 0.7, fondo - alto, 1.5, alto);
    }
  } else {
    ctx.fillStyle = '#3a3f45';                                    // zoccolo scuro
    ctx.fillRect(p.x, fondo - 14, p.w, 14);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    if (p.mobile === 'frigorifero') {                             // griglia di aerazione
      for (let x = p.x + 10; x < p.x + p.w - 10; x += 8) ctx.fillRect(x, fondo - 12, 4, 10);
    } else if (p.mobile === 'lavatrice') {                        // sportellino del filtro
      ctx.fillStyle = '#d0d5da';
      ctx.fillRect(p.x + p.w - 50, fondo - 50, 36, 30);
      ctx.strokeStyle = '#9aa1a8';
      ctx.strokeRect(p.x + p.w - 50, fondo - 50, 36, 30);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';                      // oblò che si intravede in alto
      ctx.beginPath();
      ctx.arc(p.x + p.w / 2, fondo - 170, 70, 0, Math.PI);
      ctx.fill();
    } else if (p.mobile === 'water') {                            // base arrotondata in ceramica
      ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
      ctx.beginPath();
      ctx.ellipse(p.x + p.w / 2, fondo - 14, p.w / 2, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // sfumatura verso l'alto (il mobile continua fuori scena)
  const s = ctx.createLinearGradient(0, fondo - alto, 0, fondo - alto + 120);
  s.addColorStop(0, 'rgba(20, 13, 8, 1)');
  s.addColorStop(1, 'rgba(20, 13, 8, 0)');
  ctx.fillStyle = s;
  ctx.fillRect(p.x - 1, fondo - alto, p.w + 2, 120);
  ctx.strokeStyle = 'rgba(40, 25, 10, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(p.x + 0.5, fondo - alto + 60, p.w - 1, alto - 60);
}

// Presa elettrica gigante (per uno scarafaggio) sulla faccia di un muro
function presa(ctx, x, fondo) {
  ctx.fillStyle = '#f5f2ea';
  ctx.strokeStyle = '#b9b2a2';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - 16, fondo - 52, 32, 30, 4);
  ctx.fill();
  ctx.stroke();
  // frutto tondo incassato con i due fori (si legge subito come una presa)
  ctx.fillStyle = '#dcd6c8';
  ctx.beginPath();
  ctx.arc(x, fondo - 37, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a8a091';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#3b3530';
  for (const dx of [-4.5, 4.5]) {
    ctx.beginPath();
    ctx.ellipse(x + dx, fondo - 37, 1.6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#b9b2a2';                                 // contatti di terra
  ctx.fillRect(x - 1, fondo - 47, 2, 3);
  ctx.fillRect(x - 1, fondo - 30, 2, 3);
}

// ---------- pareti: ogni stanza ha la sua ----------
// La faccia di un muro guarda la stanza SOTTO di lui: mappa.js divide la faccia in segmenti, uno per
// stanza, con lo stile di parete della stanza (stanza.parete, oppure ricavato dal pavimento).
// Coordinate locali della faccia: x da 0 a p.w, y da 0 (cima) a H (pavimento).

function zoccolo(c, x, w, H, colore, alto = 12) {
  c.fillStyle = colore;
  c.fillRect(x, H - alto, w, alto);
  c.fillStyle = 'rgba(255, 255, 255, 0.16)';
  c.fillRect(x, H - alto, w, 2);
  c.fillStyle = 'rgba(0, 0, 0, 0.25)';
  c.fillRect(x, H - 2, w, 2);
}

const variante = (colori, rnd) => colori[Math.floor(rnd() * colori.length)];

function cartaRighe(fondo, riga, bs, passo = 30, larga = 9) {
  return (c, x, w, H) => {
    c.fillStyle = fondo;
    c.fillRect(x, 0, w, H);
    c.fillStyle = riga;
    for (let xx = Math.ceil(x / passo) * passo; xx < x + w; xx += passo) c.fillRect(xx, 0, larga, H);
    zoccolo(c, x, w, H, bs);
  };
}

function piastrelleMuro(colori, fuga, bs, fascia) {
  return (c, x, w, H, rnd) => {
    const L = 19;
    c.fillStyle = fuga;
    c.fillRect(x, 0, w, H);
    for (let y = H - 12, r = 0; y > -L; y -= L, r++) {
      for (let xx = x; xx < x + w; xx += L) {
        c.fillStyle = fascia && r === 1 ? fascia : variante(colori, rnd);
        c.fillRect(xx + 1, y - L + 1, L - 2, L - 2);
        c.fillStyle = 'rgba(255, 255, 255, 0.35)';        // riflesso della ceramica
        c.fillRect(xx + 3, y - L + 3, L - 8, 1.5);
      }
    }
    zoccolo(c, x, w, H, bs);
  };
}

function mattoniMuro(colori, malta) {
  return (c, x, w, H, rnd) => {
    const bw = 26, bh = 11;
    c.fillStyle = malta;
    c.fillRect(x, 0, w, H);
    for (let y = H, r = 0; y > -bh; y -= bh, r++) {
      for (let xx = x - (r % 2) * (bw / 2); xx < x + w; xx += bw) {
        c.fillStyle = variante(colori, rnd);
        c.fillRect(xx + 1, y - bh + 1, bw - 2, bh - 2);
        c.fillStyle = 'rgba(255, 255, 255, 0.12)';
        c.fillRect(xx + 1, y - bh + 1, bw - 2, 2);
        c.fillStyle = 'rgba(0, 0, 0, 0.12)';
        c.fillRect(xx + 1, y - 3, bw - 2, 2);
      }
    }
    c.fillStyle = 'rgba(0, 0, 0, 0.22)';                  // sporco che sale da terra
    c.fillRect(x, H - 6, w, 6);
  };
}

const PARETI = {
  carta: cartaRighe('#ddd2ab', '#d1c497', '#7a5233'),
  cartaLilla: cartaRighe('#cdbfdc', '#bfaed3', '#5a4070', 24, 6),
  damasco: (c, x, w, H) => {
    c.fillStyle = '#2f5a4a';
    c.fillRect(x, 0, w, H);
    c.fillStyle = '#3e7060';
    for (let y = 8, r = 0; y < H - 18; y += 18, r++) {
      for (let xx = x + (r % 2) * 11; xx < x + w; xx += 22) {   // gigli stilizzati
        c.beginPath();
        c.moveTo(xx, y - 6);
        c.quadraticCurveTo(xx + 5, y, xx, y + 6);
        c.quadraticCurveTo(xx - 5, y, xx, y - 6);
        c.fill();
        c.fillRect(xx - 4, y - 0.8, 8, 1.6);
      }
    }
    c.fillStyle = '#c9a55a';                              // filetto dorato
    c.fillRect(x, H - 19, w, 2);
    zoccolo(c, x, w, H, '#3a2414', 14);
  },
  piastrelleBianche: piastrelleMuro(['#eef0ee', '#e6e9e6', '#f4f5f3'], '#c3c9c6', '#b9c0bc'),
  piastrelleAzzurre: piastrelleMuro(['#cfe8f2', '#c3e1ee', '#d9eef5'], '#9fc3d0', '#8fb3c2'),
  piastrellePizza: piastrelleMuro(['#f3efe7', '#ece6da'], '#c9c0b1', '#a8382b', '#c9483a'),
  mattoniRossi: mattoniMuro(['#a4532f', '#9a4a29', '#b05d36', '#8e4426'], '#d8c7a8'),
  mattoniGrigi: mattoniMuro(['#8a8580', '#7d7873', '#96918b', '#6f6b66'], '#5a5652'),
  intonaco: (c, x, w, H, rnd) => {
    c.fillStyle = '#b3ab9c';
    c.fillRect(x, 0, w, H);
    for (let i = 0; i < w / 3; i++) {                      // grana
      c.fillStyle = rnd() < 0.5 ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)';
      c.fillRect(x + rnd() * w, rnd() * H, 2, 2);
    }
    for (let xx = x + 40 + rnd() * 120; xx < x + w - 50; xx += 180 + rnd() * 220) {
      // scrostatura: si vedono i mattoni sotto l'intonaco
      const ew = 26 + rnd() * 24, eh = 10 + rnd() * 8, ey = 12 + rnd() * 22;
      c.save();
      c.beginPath();
      c.ellipse(xx, ey, ew, eh, 0, 0, Math.PI * 2);
      c.clip();
      mattoniMuro(['#a4532f', '#9a4a29'], '#8a7a66')(c, xx - ew, ew * 2, H, rnd);
      c.restore();
      c.strokeStyle = 'rgba(80, 70, 55, 0.6)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(xx, ey, ew, eh, 0, 0, Math.PI * 2);
      c.stroke();
    }
    const g = c.createLinearGradient(0, H - 26, 0, H);      // umidità che sale
    g.addColorStop(0, 'rgba(70, 60, 40, 0)');
    g.addColorStop(1, 'rgba(70, 60, 40, 0.3)');
    c.fillStyle = g;
    c.fillRect(x, H - 26, w, 26);
    zoccolo(c, x, w, H, '#8d877c', 8);
  },
  pietra: (c, x, w, H, rnd) => {
    c.fillStyle = '#3f3a33';
    c.fillRect(x, 0, w, H);
    const colori = ['#8a7f70', '#7d7364', '#958a79', '#6f675a'];
    for (let y = H, r = 0; y > -16; y -= 15, r++) {
      let xx = x - rnd() * 20;
      while (xx < x + w) {
        const lw = 18 + rnd() * 22;
        c.fillStyle = variante(colori, rnd);
        c.beginPath();
        c.roundRect(xx + 1.5, y - 14 + rnd() * 2, lw - 3, 12, 4);
        c.fill();
        c.fillStyle = 'rgba(255, 255, 255, 0.1)';
        c.fillRect(xx + 4, y - 12, lw - 10, 2);
        xx += lw;
      }
    }
  },
  perline: (c, x, w, H, rnd) => {
    for (let xx = x; xx < x + w; xx += 12) {
      c.fillStyle = variante(['#a8743f', '#9a6836', '#b07c46'], rnd);
      c.fillRect(xx, 0, 12, H);
      c.fillStyle = 'rgba(50, 25, 10, 0.45)';
      c.fillRect(xx, 0, 1.5, H);
    }
    c.fillStyle = '#6e4522';                              // listello in alto
    c.fillRect(x, 0, w, 5);
    zoccolo(c, x, w, H, '#5a3a1e', 13);
  },
};

// Stile di parete se la stanza non lo dice: ricavato dal pavimento
export const PARETE_DA_PAVIMENTO = {
  scacchi: 'piastrelleBianche', mosaico: 'piastrelleAzzurre', corridoio: 'carta', grigio: 'piastrelleBianche',
  cotto: 'perline', parquet: 'damasco', moquette: 'cartaLilla', parquetScuro: 'mattoniRossi',
  cucinaRossa: 'piastrellePizza', cemento: 'intonaco', asfalto: 'mattoniGrigi', pietra: 'pietra',
};

// Cose alla base dei muri (quello che vede uno scarafaggio): w = spazio occupato
const DECORI_MURO = {
  presa: { w: 34, d: (c, x, H) => presa(c, x + 17, H) },
  topo: { w: 32, d: (c, x, H, rnd) => {                    // buco del topo nel battiscopa
    c.fillStyle = '#140c06';
    c.beginPath();
    c.moveTo(x + 3, H);
    c.lineTo(x + 3, H - 12);
    c.arc(x + 16, H - 12, 13, Math.PI, 0);
    c.lineTo(x + 29, H);
    c.fill();
    c.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    c.lineWidth = 1.5;
    c.stroke();
    if (rnd() < 0.5) {                                      // qualcuno ti guarda da dentro
      c.fillStyle = '#ffe14d';
      c.fillRect(x + 11, H - 13, 2.5, 2.5);
      c.fillRect(x + 18, H - 13, 2.5, 2.5);
    }
  } },
  griglia: { w: 46, d: (c, x, H) => {
    c.fillStyle = '#c9ccd0';
    c.strokeStyle = '#8a8f95';
    c.lineWidth = 1;
    c.fillRect(x + 3, H - 36, 40, 20);
    c.strokeRect(x + 3.5, H - 35.5, 39, 19);
    c.fillStyle = '#3a3d42';
    for (let y = H - 32; y < H - 18; y += 4) c.fillRect(x + 7, y, 32, 2);
  } },
  cavo: { w: 170, d: (c, x, H) => {                         // cavo dell'antenna lungo il battiscopa
    c.strokeStyle = '#1e1e22';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x, H - 16);
    for (let k = 1; k <= 4; k++) c.quadraticCurveTo(x + k * 42 - 21, H - 13, x + k * 42, H - 16);
    c.stroke();
    c.fillStyle = '#e8e4da';
    for (let k = 0; k <= 4; k++) c.fillRect(x + k * 42 - 2, H - 19, 4, 6);   // chiodini
  } },
  crepa: { w: 40, d: (c, x, H, rnd) => {
    c.strokeStyle = 'rgba(40, 30, 20, 0.6)';
    c.lineWidth = 1.3;
    c.beginPath();
    let px = x + 20, py = H - 8;
    c.moveTo(px, py);
    while (py > 6) { px += (rnd() - 0.5) * 14; py -= 6 + rnd() * 8; c.lineTo(px, py); }
    c.stroke();
  } },
  umidita: { w: 90, d: (c, x, H) => {
    const g = c.createRadialGradient(x + 45, H, 4, x + 45, H, 46);
    g.addColorStop(0, 'rgba(70, 80, 40, 0.4)');
    g.addColorStop(1, 'rgba(70, 80, 40, 0)');
    c.fillStyle = g;
    c.fillRect(x, H - 46, 90, 46);
  } },
  cornice: { w: 64, d: (c, x, H, rnd) => {                 // quadro caduto, appoggiato al muro
    c.save();
    c.translate(x + 32, H);
    c.transform(1, 0, -0.18, 1, 0, 0);
    c.fillStyle = '#7a4a22';
    c.fillRect(-28, -44, 56, 44);
    const cielo = variante(['#8fc7e8', '#f2b880', '#b9a7e0'], rnd);
    c.fillStyle = cielo;
    c.fillRect(-23, -39, 46, 34);
    c.fillStyle = '#5f9a4a';                               // collina
    c.beginPath();
    c.moveTo(-23, -5);
    c.quadraticCurveTo(-5, -26, 23, -12);
    c.lineTo(23, -5);
    c.fill();
    c.fillStyle = '#ffe27a';                               // sole
    c.beginPath();
    c.arc(12, -29, 5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  } },
  lavagna: { w: 80, d: (c, x, H) => {                      // lavagnetta del menù, appoggiata a terra
    c.save();
    c.translate(x + 40, H);
    c.transform(1, 0, 0.12, 1, 0, 0);
    c.fillStyle = '#8a5a2e';
    c.fillRect(-36, -52, 72, 52);
    c.fillStyle = '#25332b';
    c.fillRect(-31, -47, 62, 42);
    c.fillStyle = 'rgba(240, 240, 230, 0.85)';
    c.font = '900 9px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText(tr('OGGI'), 0, -36);
    c.font = '700 7px system-ui, sans-serif';
    c.fillText('MARGHERITA 5€', 0, -25);
    c.fillText('DIAVOLA 6€', 0, -16);
    c.fillText(tr('BRICIOLE GRATIS'), 0, -8);
    c.restore();
  } },
  graffito: { w: 130, d: (c, x, H, rnd) => {
    c.save();
    c.translate(x + 65, H - 26);
    c.rotate(-0.06);
    c.font = 'italic 900 15px system-ui, sans-serif';
    c.textAlign = 'center';
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(20, 20, 20, 0.7)';
    const testo = tr(variante(['LÜLÜ CREW', 'W LE BRICIOLE', 'ZONA ANTENNE'], rnd));
    c.strokeText(testo, 0, 0);
    c.fillStyle = variante(['#ff5fa2', '#4fd1ff', '#ffd23f'], rnd);
    c.fillText(testo, 0, 0);
    c.restore();
  } },
  ragnatela: { w: 40, d: (c, x) => {
    c.strokeStyle = 'rgba(235, 235, 235, 0.35)';
    c.lineWidth = 0.8;
    for (let k = 0; k < 5; k++) {
      const a = (k / 4) * (Math.PI / 2);
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + Math.cos(a) * 34, Math.sin(a) * 34);
      c.stroke();
    }
    for (let r = 8; r < 34; r += 8) {
      c.beginPath();
      c.arc(x, 0, r, 0, Math.PI / 2);
      c.stroke();
    }
  } },
};

const DECORI_DI_PARETE = {
  carta: ['presa', 'topo', 'cornice', 'cavo', 'griglia'],
  cartaLilla: ['presa', 'cornice', 'topo', 'cavo'],
  damasco: ['presa', 'cornice', 'topo'],
  piastrelleBianche: ['presa', 'griglia'],
  piastrelleAzzurre: ['presa', 'griglia', 'umidita'],
  piastrellePizza: ['presa', 'griglia'],
  mattoniRossi: ['crepa', 'presa', 'cornice'],
  mattoniGrigi: ['crepa', 'umidita', 'graffito', 'griglia'],
  intonaco: ['crepa', 'umidita', 'griglia', 'topo', 'graffito', 'presa', 'ragnatela'],
  pietra: ['crepa', 'umidita', 'ragnatela'],
  perline: ['presa', 'topo', 'cavo'],
};

// Tubo che corre lungo tutto il segmento (cantine, garage, cortili)
function tubo(c, x, w, H, rnd) {
  const y = H - 30 - rnd() * 14;
  c.fillStyle = '#9a5a2e';
  c.fillRect(x, y, w, 7);
  c.fillStyle = 'rgba(255, 220, 180, 0.4)';
  c.fillRect(x, y + 1, w, 2);
  for (let xx = x + 30; xx < x + w - 10; xx += 90) {        // fascette
    c.fillStyle = '#5a5f66';
    c.fillRect(xx, y - 2, 5, 11);
  }
}

// Disegna (una volta sola) la faccia di un pezzo di muro su una tela a parte, a risoluzione doppia
function facciaMuro(p) {
  const HM = CONFIG.mappa.altezzaMuri;
  const K = 2;
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.ceil(p.w * K));
  tela.height = HM * K;
  const c = tela.getContext('2d');
  c.scale(K, K);
  const rnd = generatore(Math.round(p.x * 7 + p.y * 13));
  for (const s of p.segmenti || [{ x1: 0, x2: p.w, parete: 'carta' }]) {
    const w = s.x2 - s.x1;
    c.save();
    c.beginPath();
    c.rect(s.x1, 0, w, HM);
    c.clip();
    (PARETI[s.parete] || PARETI.carta)(c, s.x1, w, HM, rnd);
    if (['intonaco', 'mattoniGrigi'].includes(s.parete) && rnd() < 0.6) tubo(c, s.x1, w, HM, rnd);
    // decori alla base del muro, distanziati a caso (sempre uguali a ogni partita)
    const lista = s.decori || DECORI_DI_PARETE[s.parete] || [];
    let x = s.x1 + 20 + rnd() * 80;
    while (lista.length) {
      const d = DECORI_MURO[variante(lista, rnd)];
      if (x + d.w > s.x2 - 12) break;
      if (rnd() < 0.7) { d.d(c, x, HM, rnd); x += d.w + 50 + rnd() * 170; } else x += 70;
    }
    c.restore();
  }
  // un po' di ombra in cima (il muro continua verso l'alto, fuori scena)
  const g = c.createLinearGradient(0, 0, 0, 22);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.35)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = g;
  c.fillRect(0, 0, p.w, 22);
  return tela;
}

// Pezzo di muro: cima scura (spostata in su dell'altezza del muro) + faccia con la parete della stanza
export function disegnaPezzoMuro(ctx, p) {
  const HM = CONFIG.mappa.altezzaMuri;
  const C = CONFIG.mappa.colori;
  if (p.mobile) {
    disegnaMobile(ctx, p);
    return;
  }
  if (p.piatto) {
    ctx.fillStyle = C.cima;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = C.cimaLuce;
    ctx.fillRect(p.x, p.y, p.w, 3);
    return;
  }
  if (p.faccia) {
    if (!p.tela) p.tela = facciaMuro(p);
    ctx.drawImage(p.tela, p.x, p.y + p.h - HM, p.w, HM);
  }
  ctx.fillStyle = C.cima;
  ctx.fillRect(p.x, p.y - HM, p.w, p.h);
  ctx.fillStyle = C.cimaLuce;
  ctx.fillRect(p.x, p.y - HM, p.w, 3);
}

// Scavo in corso: la crepa cresce col progresso (0..1), con un anello che mostra quanto manca
export function disegnaScavo(ctx, x, y, progresso, tempo) {
  ctx.save();
  ctx.globalAlpha = 0.35 + progresso * 0.65;
  disegnaTana(ctx, { x, y, aperta: true }, 0.3 + progresso * 0.7);
  ctx.restore();
  ctx.strokeStyle = 'rgba(30, 15, 5, 0.6)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(x, y, 40, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = Math.floor(tempo * 4) % 2 ? '#ff8a3d' : '#ffcf40';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y, 40, 22, 0, -Math.PI / 2, -Math.PI / 2 + progresso * Math.PI * 2);
  ctx.stroke();
}

// Crepa nel pavimento da cui escono i rivali (chiusa: toppa di cemento crepata)
export function disegnaTana(ctx, t, scala = 1) {
  if (t.aperta === false) {
    ctx.fillStyle = '#9a958c';
    ctx.strokeStyle = 'rgba(50, 45, 40, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(t.x, t.y + 1, 30, 15, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(50, 45, 40, 0.5)';
    ctx.beginPath();
    ctx.moveTo(t.x - 14, t.y - 4); ctx.lineTo(t.x - 2, t.y + 2); ctx.lineTo(t.x + 6, t.y - 3); ctx.lineTo(t.x + 16, t.y + 5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(30, 20, 10, 0.35)';                 // bruciacchiato dall'esplosione
    ctx.beginPath();
    ctx.ellipse(t.x + 8, t.y + 6, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.scale(scala, scala);
  ctx.translate(-t.x, -t.y);
  ctx.fillStyle = 'rgba(60, 40, 20, 0.35)';
  ctx.beginPath();
  ctx.ellipse(t.x, t.y + 1, 30, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e140b';
  ctx.beginPath();
  const punti = [[-24, 0], [-14, -7], [-5, -4], [4, -9], [14, -5], [24, 1], [12, 7], [0, 5], [-12, 8]];
  punti.forEach(([dx, dy], i) => (i ? ctx.lineTo(t.x + dx, t.y + dy) : ctx.moveTo(t.x + dx, t.y + dy)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
