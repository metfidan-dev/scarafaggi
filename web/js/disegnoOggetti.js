// Disegno di ostacoli, proiettili (briciole, pallottole, razzi), granate, esplosioni e particelle in vista 3/4.

import { CONFIG } from './config.js';
import { disegnaZampa } from './splatter.js';
import { tr } from './lingua.js';
import { cartellina } from './disegnoScarafaggio.js';

function ellisse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

// Cilindro visto in 3/4: base (rb) a terra, cima (rt) ad altezza alt
function cilindro(ctx, rb, alt, colLato, colOmbra, colCima, rt = rb) {
  const K = CONFIG.prospettiva;
  const ryb = rb * K;
  const ryt = rt * K;
  const g = ctx.createLinearGradient(-rb, 0, rb, 0);
  g.addColorStop(0, colOmbra);
  g.addColorStop(0.35, colLato);
  g.addColorStop(1, colOmbra);
  ctx.fillStyle = g;
  ctx.strokeStyle = 'rgba(60, 35, 15, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-rb, 0);
  ctx.ellipse(0, 0, rb, ryb, 0, Math.PI, 0, true);     // bordo davanti, a terra
  ctx.lineTo(rt, -alt);
  ctx.ellipse(0, -alt, rt, ryt, 0, 0, Math.PI, true);  // bordo dietro, in cima
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = colCima;
  ellisse(ctx, 0, -alt, rt, ryt);
  ctx.fill();
  ctx.stroke();
}

export function disegnaOstacolo(ctx, o, tempo) {
  const K = CONFIG.prospettiva;
  const trema = Math.sin(tempo * 60) * o.colpito * 12;    // vibra quando colpito
  ctx.save();
  ctx.translate(o.x + trema, o.y);

  ctx.fillStyle = 'rgba(50, 30, 10, 0.25)';               // ombra
  ellisse(ctx, 4, 4, o.r + 6, o.r * K + 4);
  ctx.fill();

  if (o.tipo === 'tappo') {
    cilindro(ctx, o.r, o.altezza, '#cf9f62', '#9c6d38', '#e2bb80');
    ctx.fillStyle = 'rgba(110, 70, 30, 0.55)';            // puntini del sughero
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39, d = (i % 5) / 5 * o.r * 0.85;
      ctx.fillRect(Math.cos(a) * d - 1, -o.altezza + Math.sin(a) * d * K - 1, 2.5, 2);
    }
  } else if (o.tipo === 'bottone') {
    cilindro(ctx, o.r, o.altezza, '#c8463a', '#8e2a22', '#de5a4c');
    ctx.strokeStyle = 'rgba(120, 30, 25, 0.8)';           // bordino rialzato
    ctx.lineWidth = 2;
    ellisse(ctx, 0, -o.altezza, o.r * 0.78, o.r * 0.78 * K);
    ctx.stroke();
    ctx.fillStyle = '#5e1712';                            // i 4 buchi
    for (const [bx, by] of [[-7, -5], [7, -5], [-7, 5], [7, 5]]) {
      ellisse(ctx, bx, -o.altezza + by * K, 3.2, 3.2 * K);
      ctx.fill();
    }
  } else if (o.tipo === 'piedino') {
    // piedino del divano: cono di legno scuro che sparisce nel buio sotto il divano
    cilindro(ctx, o.r, o.altezza, '#6e4522', '#3e240f', '#2a1a0c', o.r * 1.3);
    const s = ctx.createLinearGradient(0, -o.altezza - 30, 0, -o.altezza + 10);
    s.addColorStop(0, 'rgba(20, 12, 6, 1)');
    s.addColorStop(1, 'rgba(20, 12, 6, 0)');
    ctx.fillStyle = s;
    ctx.fillRect(-o.r * 1.5, -o.altezza - 60, o.r * 3, 70);
  } else if (o.tipo === 'botte') {
    // botte di vino: doghe di legno e cerchi di ferro, la cima si perde nel buio
    cilindro(ctx, o.r, o.altezza, '#8a5a2e', '#5a3818', '#6e4522', o.r * 0.92);
    ctx.strokeStyle = 'rgba(50, 30, 12, 0.5)';
    ctx.lineWidth = 1.5;
    for (let x = -o.r + 12; x < o.r; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x * 0.92, -o.altezza);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3d4148';
    ctx.lineWidth = 5;
    for (const h of [18, o.altezza - 25]) {
      ctx.beginPath();
      ctx.ellipse(0, -h, o.r * (1 - 0.08 * h / o.altezza), o.r * K, 0, 0, Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(110, 20, 40, 0.5)';                     // goccia di vino dal rubinetto
    ctx.beginPath();
    ctx.ellipse(10, 6, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (o.tipo === 'sacco') {
    // sacco di farina afflosciato
    ctx.fillStyle = '#efe6d2';
    ctx.strokeStyle = 'rgba(120, 100, 70, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-o.r, 0);
    ctx.quadraticCurveTo(-o.r * 1.1, -o.altezza * 0.8, -o.r * 0.4, -o.altezza);
    ctx.quadraticCurveTo(0, -o.altezza * 1.15, o.r * 0.4, -o.altezza);
    ctx.quadraticCurveTo(o.r * 1.1, -o.altezza * 0.8, o.r, 0);
    ctx.quadraticCurveTo(0, o.r * K, -o.r, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(160, 40, 30, 0.75)';
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tr('FARINA'), 0, -o.altezza * 0.45);
    ctx.fillStyle = 'rgba(250, 248, 240, 0.6)';
    ctx.beginPath();
    ctx.ellipse(o.r * 0.6, 4, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (o.tipo === 'bidone') {
    cilindro(ctx, o.r, o.altezza, '#7d858d', '#4a5056', '#9aa1a9', o.r * 1.04);
    ctx.strokeStyle = 'rgba(30, 30, 30, 0.35)';
    ctx.lineWidth = 2;
    for (const h of [25, 55, 85]) {
      ctx.beginPath();
      ctx.ellipse(0, -h, o.r, o.r * K, 0, 0, Math.PI);
      ctx.stroke();
    }
  } else if (o.tipo === 'bottiglia') {
    // bottiglia di vetro verde: alta e stretta, si vede solo la parte bassa
    cilindro(ctx, o.r, o.altezza, '#2f6b2a', '#1d4419', '#3d8a36');
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(-o.r * 0.55, -o.altezza + 14, 4, o.altezza - 24);
    ctx.fillStyle = '#efe6d2';                                     // etichetta
    ctx.fillRect(-o.r, -60, o.r * 2, 24);
  } else if (o.tipo === 'ruota') {
    // ruota dell'auto vista di fronte: battistrada e cerchione
    ctx.fillStyle = '#1d1d1f';
    ctx.beginPath();
    ctx.roundRect(-o.r, -o.altezza, o.r * 2, o.altezza, 18);
    ctx.fill();
    ctx.strokeStyle = '#3a3a3e';
    ctx.lineWidth = 3;
    for (let y = -o.altezza + 12; y < -6; y += 14) {
      ctx.beginPath();
      ctx.moveTo(-o.r + 4, y);
      ctx.lineTo(o.r - 4, y + 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#9aa1a9';
    ctx.beginPath();
    ctx.ellipse(0, -o.altezza / 2, o.r * 0.45, o.altezza * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    const s = ctx.createLinearGradient(0, -o.altezza, 0, -o.altezza + 50);   // sale nel buio sotto l'auto
    s.addColorStop(0, 'rgba(10, 10, 12, 1)');
    s.addColorStop(1, 'rgba(10, 10, 12, 0)');
    ctx.fillStyle = s;
    ctx.fillRect(-o.r - 1, -o.altezza, o.r * 2 + 2, 50);
  } else if (o.tipo === 'barattolo') {
    cilindro(ctx, o.r, o.altezza, '#c9ccd1', '#80858d', '#5a5f68');
    ctx.fillStyle = '#d9534f';                                     // etichetta e colata di vernice
    ctx.fillRect(-o.r, -o.altezza * 0.75, o.r * 2, o.altezza * 0.45);
    ctx.fillStyle = '#2e6bd1';
    ctx.beginPath();
    ctx.roundRect(o.r * 0.2, -o.altezza, 8, o.altezza * 0.6, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(o.r * 0.35, 4, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (o.tipo === 'calzino') {
    // calzino perso a righe, afflosciato
    ctx.fillStyle = '#e9e4da';
    ctx.strokeStyle = 'rgba(60, 40, 20, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-44, -6);
    ctx.quadraticCurveTo(-30, -22, 10, -16);
    ctx.quadraticCurveTo(46, -14, 44, 2);
    ctx.quadraticCurveTo(40, 14, 14, 10);
    ctx.quadraticCurveTo(-20, 10, -44, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#d9534f';
    for (const x of [-34, -22, -10]) ctx.fillRect(x, -30, 6, 50);
    ctx.fillStyle = '#5b8dd9';
    ctx.beginPath();
    ctx.ellipse(36, -2, 12, 12, 0, 0, Math.PI * 2);                // tallone
    ctx.fill();
    ctx.restore();
  } else if (o.tipo === 'ditale') {
    cilindro(ctx, o.r, o.altezza, '#c9ccd1', '#80858d', '#dfe2e6', o.r * 0.82);
    ctx.fillStyle = 'rgba(70, 75, 85, 0.5)';              // puntinatura del ditale
    for (let r = 0; r < 5; r++) {
      const y = -10 - r * 12;
      const rr = o.r * (1 - 0.18 * (-y / o.altezza));
      for (let c = -3; c <= 3; c++) {
        ctx.beginPath();
        ctx.arc(c * rr * 0.27, y + Math.abs(c) * -0.6, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function ombra(ctx, x, y, h, r) {
  const sc = Math.max(0.4, 1 - h / 150);              // più piccola quanto più è in alto
  ctx.fillStyle = 'rgba(50, 30, 10, 0.22)';
  ellisse(ctx, x, y, r * sc, r * 0.45 * sc);
  ctx.fill();
}

// Stimpack: siringone cartoon con liquido verde e croce
export function disegnaStimpack(ctx, x, y, scala = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scala, scala);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#e9eef2';
  ctx.strokeStyle = '#3a4048';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-9, -4, 16, 8, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7ddc4a';                        // liquido
  ctx.fillRect(-7, -2.5, 10, 5);
  ctx.fillStyle = '#3a4048';                        // stantuffo e ago
  ctx.fillRect(-13, -1, 4, 2);
  ctx.fillRect(-14, -3.5, 2, 7);
  ctx.fillStyle = '#b8c0c8';
  ctx.fillRect(7, -0.6, 7, 1.2);
  ctx.fillStyle = '#e0533d';                        // croce
  ctx.fillRect(-4, -1, 5, 2);
  ctx.fillRect(-2.5, -2.5, 2, 5);
  ctx.restore();
}

export function disegnaIconaMina(ctx, x, y, scala = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scala, scala);
  ctx.fillStyle = '#3d4148';
  ctx.strokeStyle = '#15171a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5a5f68';
  ctx.beginPath();
  ctx.ellipse(0, -2, 7, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff3b2f';
  ctx.beginPath();
  ctx.arc(0, -3, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function disegnaProiettile(ctx, p) {
  if (p.tipo === 'nube') {
    // nuvola di insetticida: si allarga e svanisce
    const t = 1 - p.vita / p.durata;
    const r = p.raggio * (1 + t * 1.5);
    ctx.save();
    ctx.globalAlpha = 0.35 * (1 - t) + 0.1;
    ctx.fillStyle = '#b6f07a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - p.h, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha *= 0.8;
    ctx.fillStyle = '#e6ffd0';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.3, p.y - p.h - r * 0.3, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ombra(ctx, p.x, p.y, p.h, 5);
  const y = p.y - p.h;
  const v = Math.hypot(p.vx, p.vy) || 1;
  const ux = p.vx / v;
  const uy = p.vy / v;

  if (p.tipo === 'pallottola') {
    // scia luminosa nella direzione di volo
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 200, 80, 0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(p.x - ux * 14, y - uy * 14);
    ctx.lineTo(p.x, y);
    ctx.stroke();
    ctx.strokeStyle = '#fff3b8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(p.x - ux * 8, y - uy * 8);
    ctx.lineTo(p.x, y);
    ctx.stroke();
    return;
  }

  if (p.tipo === 'scatola') {
    // scatolone del Bullo che gira in volo
    ctx.save();
    ctx.translate(p.x, y);
    ctx.rotate(p.rot || 0);
    ctx.fillStyle = '#c49a5e';
    ctx.strokeStyle = '#6e4c22';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-11, -9, 22, 18);
    ctx.strokeRect(-11, -9, 22, 18);
    ctx.fillStyle = '#a8803f';
    ctx.fillRect(5, -9, 6, 18);
    ctx.fillStyle = 'rgba(230, 215, 170, 0.85)';
    ctx.fillRect(-11, -1.5, 22, 3);
    ctx.restore();
    return;
  }
  if (p.tipo === 'cartellina') {
    cartellina(ctx, p.x, y, p.rot || 0);
    return;
  }

  if (p.tipo === 'razzo') {
    ctx.save();
    ctx.translate(p.x, y);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = Math.random() < 0.5 ? '#ffb02e' : '#ffe27a';   // fiammata dietro
    ctx.beginPath();
    ctx.moveTo(-9, -3);
    ctx.lineTo(-17 - Math.random() * 6, 0);
    ctx.lineTo(-9, 3);
    ctx.fill();
    ctx.fillStyle = '#5b6b3a';                                   // alette
    ctx.beginPath();
    ctx.moveTo(-9, -3); ctx.lineTo(-12, -6); ctx.lineTo(-6, -3);
    ctx.moveTo(-9, 3); ctx.lineTo(-12, 6); ctx.lineTo(-6, 3);
    ctx.fill();
    ctx.fillStyle = '#8c9a64';                                   // corpo
    ctx.strokeStyle = '#2f3720';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-9, -3, 14, 6, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c0392b';                                   // punta
    ctx.beginPath();
    ctx.moveTo(5, -3); ctx.lineTo(10, 0); ctx.lineTo(5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  // briciola
  ctx.save();
  ctx.translate(p.x, y);
  ctx.rotate(p.rot);
  ctx.fillStyle = p.colore;
  ctx.strokeStyle = 'rgba(110, 70, 30, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p.punti[0], p.punti[1]);
  for (let i = 2; i < p.punti.length; i += 2) ctx.lineTo(p.punti[i], p.punti[i + 1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Granata a forma di ananas cartoon, centrata in (x, y)
export function disegnaFormaGranata(ctx, x, y, rot = 0, lampeggia = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#4d5f2a';
  ctx.strokeStyle = '#1f2810';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(20, 30, 10, 0.6)';               // spicchi
  ctx.beginPath();
  ctx.moveTo(-5, 0); ctx.lineTo(5, 0);
  ctx.moveTo(0, -6); ctx.lineTo(0, 6);
  ctx.stroke();
  ctx.fillStyle = '#9aa0a6';                                // leva e anello
  ctx.fillRect(-2, -9, 4, 3);
  ctx.strokeStyle = '#9aa0a6';
  ctx.beginPath();
  ctx.arc(3.5, -9, 2, 0, Math.PI * 2);
  ctx.stroke();
  if (lampeggia) {
    ctx.fillStyle = '#ff3b2f';
    ctx.beginPath();
    ctx.arc(0, -2, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function disegnaGranata(ctx, b) {
  ombra(ctx, b.x, b.y, b.h, 6);
  // la lucina lampeggia sempre più in fretta quando sta per scoppiare
  const ritmo = b.miccia < 0.6 ? 16 : 6;
  disegnaFormaGranata(ctx, b.x, b.y - b.h - 6, b.rot, Math.floor(b.miccia * ritmo) % 2 === 0);
}

// Lampo dell'esplosione: anello arancio che si allarga + nucleo chiaro
export function disegnaEsplosione(ctx, e) {
  const t = 1 - e.vita / e.durata;                          // 0 → 1
  const r = e.raggio * (0.35 + 0.65 * t);
  ctx.save();
  ctx.globalAlpha = 1 - t;
  const g = ctx.createRadialGradient(e.x, e.y - 20, 0, e.x, e.y - 20, r);
  g.addColorStop(0, '#fff6c8');
  g.addColorStop(0.35, '#ffd34a');
  g.addColorStop(0.7, 'rgba(255, 120, 30, 0.8)');
  g.addColorStop(1, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(e.x, e.y - 20, r, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function disegnaParticella(ctx, q) {
  const alfa = Math.min(1, (q.vita / q.durata) * 2);
  const y = q.y - q.h;
  if (q.tipo === 'fumo') {
    ctx.globalAlpha = alfa * 0.5;
    ctx.fillStyle = '#6f6a64';
    ctx.beginPath();
    ctx.arc(q.x, y, q.lato, 0, Math.PI * 2);
    ctx.fill();
  } else if (q.tipo === 'fuoco') {
    ctx.globalAlpha = alfa;
    ctx.fillStyle = q.colore;
    ctx.beginPath();
    ctx.arc(q.x, y, q.lato * (q.vita / q.durata), 0, Math.PI * 2);
    ctx.fill();
  } else if (q.tipo === 'succo') {
    ctx.globalAlpha = 1;
    ctx.fillStyle = q.colore;
    ctx.beginPath();
    ctx.ellipse(q.x, y, q.lato * 0.8, q.lato, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (q.tipo === 'arto') {
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(q.x, y);
    ctx.rotate(q.rot);
    disegnaZampa(ctx, q.lungo);
    ctx.restore();
  } else if (q.tipo === 'bossolo') {
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(q.x, y);
    ctx.rotate(q.rot);
    ctx.fillStyle = '#d9b24a';
    ctx.fillRect(-2.5, -1.2, 5, 2.4);
    ctx.restore();
  } else {
    ctx.globalAlpha = alfa;
    ctx.fillStyle = q.colore;
    ctx.fillRect(q.x - q.lato / 2, y - q.lato / 2, q.lato, q.lato);
  }
  ctx.globalAlpha = 1;
}

