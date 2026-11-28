// Disegno della mappa: pavimenti delle stanze (pre-disegnati su un canvas a parte, dove poi
// si dipingono anche le macchie), pezzi di muro in vista 3/4 e tane.

import { CONFIG } from './config.js';

// Numeri pseudo-casuali ripetibili: il pavimento viene uguale a ogni partita
function generatore(seme) {
  let s = seme >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function piastrelle(c, s, lato, colA, colB, fuga) {
  c.fillStyle = fuga;
  c.fillRect(s.x, s.y, s.w, s.h);
  for (let y = s.y, r = 0; y < s.y + s.h; y += lato, r++) {
    for (let x = s.x, k = 0; x < s.x + s.w; x += lato, k++) {
      c.fillStyle = (r + k) % 2 === 0 ? colA : colB;
      c.fillRect(x + 1, y + 1, lato - 2, lato - 2);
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
    for (let i = 0; i < (s.w * s.h) / 90; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.08)';
      c.fillRect(s.x + rnd() * s.w, s.y + rnd() * s.h, 2, 2);
    }
  },
};

export function creaPavimento(mappa) {
  const tela = document.createElement('canvas');
  tela.width = mappa.larghezza;
  tela.height = mappa.altezza;
  const c = tela.getContext('2d');
  c.fillStyle = '#2b2118';
  c.fillRect(0, 0, tela.width, tela.height);

  for (const s of mappa.stanze) {
    c.save();
    c.beginPath();
    c.rect(s.x, s.y, s.w, s.h);
    c.clip();
    PAVIMENTI[s.pavimento](c, s);
    c.restore();
  }

  for (const t of mappa.tappeti) tappeto(c, t);
  for (const o of mappa.ombre) {
    c.fillStyle = `rgba(20, 10, 5, ${o.alfa})`;
    c.beginPath();
    c.roundRect(o.x, o.y, o.w, o.h, 30);
    c.fill();
  }
  cianfrusaglie(c, mappa);
  for (const l of mappa.luci) lucefinestra(c, mappa, l);

  // ombra dei muri sul pavimento (sotto i muri orizzontali)
  for (const m of mappa.muri) {
    if (m.w < m.h || m.piatto) continue;
    const g = c.createLinearGradient(0, m.y + m.h, 0, m.y + m.h + 34);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = g;
    c.fillRect(m.x, m.y + m.h, m.w, 34);
  }
  return tela;
}

// ---------- decorazioni del pavimento ----------

function tappeto(c, t) {
  c.save();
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
    c.fillText(t.scritta, t.x + t.w / 2, t.y + t.h / 2 + 2);
  }
}

// Briciole in cucina, batuffoli di polvere sotto letto e divano, una pozzanghera in bagno, capelli
function cianfrusaglie(c, mappa) {
  const rnd = generatore(2024);
  const sparsi = (x, y, w, h, n, disegna) => {
    for (let i = 0; i < n; i++) disegna(x + rnd() * w, y + rnd() * h);
  };
  // briciole sotto il tavolo
  sparsi(260, 300, 340, 280, 60, (x, y) => {
    c.fillStyle = ['#e2b86c', '#c99a50', '#f0d49a'][Math.floor(rnd() * 3)];
    c.beginPath();
    c.ellipse(x, y, 2 + rnd() * 4, 1.5 + rnd() * 3, rnd() * 3, 0, Math.PI * 2);
    c.fill();
  });
  // anelli di cereali
  sparsi(80, 120, 600, 450, 7, (x, y) => {
    c.strokeStyle = ['#e9a23b', '#d9534f', '#7cc36e'][Math.floor(rnd() * 3)];
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(x, y, 9, 6.5, 0, 0, Math.PI * 2);
    c.stroke();
  });
  // batuffoli di polvere
  const batuffolo = (x, y) => {
    c.fillStyle = 'rgba(160, 155, 150, 0.55)';
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.arc(x + (rnd() - 0.5) * 22, y + (rnd() - 0.5) * 12, 5 + rnd() * 7, 0, Math.PI * 2);
      c.fill();
    }
  };
  sparsi(150, 1010, 520, 300, 6, batuffolo);
  sparsi(900, 40, 400, 110, 4, batuffolo);
  // capelli
  sparsi(1540, 40, 660, 560, 14, (x, y) => {
    c.strokeStyle = 'rgba(50, 35, 25, 0.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 20 * (rnd() - 0.5) * 3, y + 20 * (rnd() - 0.5) * 3, x + 60 * (rnd() - 0.5), y + 60 * (rnd() - 0.5));
    c.stroke();
  });
  // pozzanghera vicino alla vasca
  const g = c.createRadialGradient(1960, 340, 10, 1960, 340, 90);
  g.addColorStop(0, 'rgba(170, 215, 240, 0.55)');
  g.addColorStop(1, 'rgba(170, 215, 240, 0.15)');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(1960, 340, 90, 50, 0.2, 0, Math.PI * 2);
  c.ellipse(1900, 380, 40, 22, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.35)';
  c.beginPath();
  c.ellipse(1935, 320, 30, 6, 0.2, 0, Math.PI * 2);
  c.fill();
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
  // sfumatura verso l'alto (il mobile continua fuori scena)
  const s = ctx.createLinearGradient(0, fondo - alto, 0, fondo - alto + 120);
  s.addColorStop(0, 'rgba(20, 13, 8, 1)');
  s.addColorStop(1, 'rgba(20, 13, 8, 0)');
  ctx.fillStyle = s;
  ctx.fillRect(p.x - 1, fondo - alto, p.w + 2, 120);
  // dettagli in basso
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  if (p.mobile === 'gamba' || p.mobile === 'metallo') {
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
  ctx.fillStyle = '#3b3530';
  for (const dx of [-7, 0, 7]) {
    ctx.beginPath();
    ctx.arc(x + dx, fondo - 37, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Pezzo di muro: cima scura (spostata in su dell'altezza del muro) + faccia con carta da parati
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
    const fy = p.y + p.h - HM;
    ctx.fillStyle = C.carta;
    ctx.fillRect(p.x, fy, p.w, HM);
    ctx.fillStyle = C.righe;
    for (let x = Math.ceil(p.x / 30) * 30; x < p.x + p.w - 9; x += 30) ctx.fillRect(x, fy, 9, HM - 12);
    ctx.fillStyle = C.battiscopa;
    ctx.fillRect(p.x, p.y + p.h - 12, p.w, 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(p.x, fy, p.w, 5);
    // una presa elettrica sui tratti di muro abbastanza lunghi
    if (p.w > 280) presa(ctx, p.x + Math.round(p.w * 0.62), p.y + p.h);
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
