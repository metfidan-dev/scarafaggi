// Disegno degli insetti nemici, stesso stile dei personaggi (contorno a inchiostro, toni, riflessi):
//  - mosca: vola (altezza dal pavimento, ombra a terra), ali che vibrano, occhioni rossi a faccette
//    e sopracciglio cattivo; in picchiata scende verso di te; da morta cade a zampe all'aria
//  - formica: cammina di profilo, testone con mandibole che mordono, antenne a gomito; può avere una
//    moneta tra le mandibole (la porta nella tana)
// Origine = punto a terra (x, y). Il personaggio guarda verso n.verso.

import { CONFIG } from './config.js';

const INCHIOSTRO = '#2a1407';

function ellisse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

// trasparenza: esce dalla tana / svanisce da morto (come i rivali)
function alfaDi(n) {
  let a = Math.min(1, n.comparsa * 1.5);
  if (n.morto) {
    const fine = CONFIG.nemici.durataCadavere;
    a *= 1 - Math.min(1, Math.max(0, (n.tempoMorte - (fine - 0.6)) / 0.6));
  }
  return a;
}

export function disegnaInsetto(ctx, n) {
  if (n.lampo > 0 && Math.floor(n.lampo * 40) % 2 === 0) return;
  const a = alfaDi(n);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (n.tipoNemico === 'mosca') mosca(ctx, n);
  else formica(ctx, n);
  ctx.restore();
}

// Altezza da terra della mosca (anche per la barra della vita)
export function altezzaMosca(n) {
  if (n.morto) return Math.max(0, 50 - n.tempoMorte * 170);
  return 50 + Math.sin(n.tempo * 2.3 + (n.uid % 7)) * 9 - (n.colpo > 0 ? 20 : 0) - (n.stordito > 0 ? 25 : 0);
}

function mosca(ctx, n) {
  const t = n.tempo;
  const h = altezzaMosca(n);
  // ombra a terra (più piccola e chiara quando è in alto)
  ctx.fillStyle = `rgba(30, 20, 10, ${0.12 + 0.12 * (1 - h / 70)})`;
  ellisse(ctx, n.x, n.y, 11 - h * 0.05, 3.5);
  ctx.fill();

  ctx.save();
  ctx.translate(n.x, n.y - h - 10);
  ctx.scale(n.verso, 1);
  if (n.morto) ctx.rotate(Math.min(1, n.tempoMorte * 4) * Math.PI);    // a zampe all'aria
  else ctx.rotate(Math.sin(t * 7) * 0.08 + (n.colpo > 0 ? 0.35 : 0));  // in picchiata: muso in giù
  if (!n.morto && n.lampo > 0) ctx.scale(1 + n.lampo, 1 - n.lampo);

  // ali dietro, che vibrano (sfocate: due posizioni sovrapposte)
  const batti = n.morto ? 0.2 : Math.sin(t * 95);
  for (const lato of [-1, 1]) {
    for (const k of n.morto ? [0] : [-1, 1]) {
      ctx.save();
      ctx.translate(lato * 3, -7);
      ctx.rotate(lato * -0.5 + k * 0.28 * batti - 0.25);
      ctx.fillStyle = 'rgba(215, 232, 255, 0.38)';
      ellisse(ctx, lato * 10, -4, 12, 5.5, lato * 0.2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 130, 160, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();                                  // venature
      ctx.moveTo(lato * 1, -3);
      ctx.lineTo(lato * 18, -6);
      ctx.moveTo(lato * 5, -2);
      ctx.lineTo(lato * 15, -1);
      ctx.stroke();
      ctx.restore();
    }
  }
  // zampe che penzolano
  ctx.strokeStyle = INCHIOSTRO;
  ctx.lineWidth = 1.4;
  for (const [x0, k] of [[-5, 0], [0, 1], [5, 2]]) {
    const dondola = Math.sin(t * 6 + k) * 2;
    ctx.beginPath();
    ctx.moveTo(x0, 6);
    ctx.lineTo(x0 - 3 + dondola, 12);
    ctx.lineTo(x0 - 1 + dondola, 17);
    ctx.stroke();
  }
  // addome verde-blu metallizzato con le strisce
  const g = ctx.createRadialGradient(-8, -2, 1, -6, 1, 11);
  g.addColorStop(0, '#7fb6a6');
  g.addColorStop(0.5, '#3a6a6e');
  g.addColorStop(1, '#1b2c33');
  ctx.fillStyle = g;
  ellisse(ctx, -7, 2, 10, 7.5, -0.15);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 25, 30, 0.6)';
  ctx.lineWidth = 1;
  for (const x of [-11, -7, -3]) {
    ctx.beginPath();
    ctx.moveTo(x, -4.5);
    ctx.quadraticCurveTo(x - 1.5, 2, x, 8);
    ctx.stroke();
  }
  ctx.strokeStyle = INCHIOSTRO;
  ctx.lineWidth = 1.6;
  ellisse(ctx, -7, 2, 10, 7.5, -0.15);
  ctx.stroke();
  // torace peloso
  ctx.fillStyle = '#2c2a2a';
  ellisse(ctx, 2, 0, 7.5, 7);
  ctx.fill();
  ctx.strokeStyle = '#121010';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 9; i++) {                          // setole
    const a = -Math.PI * 0.9 + i * 0.22;
    ctx.beginPath();
    ctx.moveTo(2 + Math.cos(a) * 6.5, Math.sin(a) * 6.5);
    ctx.lineTo(2 + Math.cos(a) * 9, Math.sin(a) * 9);
    ctx.stroke();
  }
  ctx.strokeStyle = INCHIOSTRO;
  ctx.lineWidth = 1.4;
  ellisse(ctx, 2, 0, 7.5, 7);
  ctx.stroke();
  // testa con due occhioni rossi a faccette
  ctx.fillStyle = '#2e2522';
  ellisse(ctx, 10, 1, 6.5, 6);
  ctx.fill();
  for (const [ox, r] of [[7.5, 5.8], [12.5, 6.4]]) {
    const go = ctx.createRadialGradient(ox - 1.5, -2.5, 0.5, ox, -1, r);
    go.addColorStop(0, '#ff8f6a');
    go.addColorStop(0.6, '#c2321d');
    go.addColorStop(1, '#6e130b');
    ctx.fillStyle = go;
    ellisse(ctx, ox, -1, r, r * 0.95);
    ctx.fill();
    ctx.fillStyle = 'rgba(60, 5, 0, 0.35)';              // faccette
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      ellisse(ctx, ox + Math.cos(a) * r * 0.5, -1 + Math.sin(a) * r * 0.5, 0.7, 0.7);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';         // riflesso
    ellisse(ctx, ox - r * 0.35, -1 - r * 0.45, r * 0.28, r * 0.18, -0.4);
    ctx.fill();
    ctx.strokeStyle = INCHIOSTRO;
    ctx.lineWidth = 1.2;
    ellisse(ctx, ox, -1, r, r * 0.95);
    ctx.stroke();
  }
  if (!n.morto) {
    // sopracciglio cattivo e proboscide che si allunga quando picchia
    ctx.strokeStyle = INCHIOSTRO;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -7.5);
    ctx.lineTo(16, -4.5);
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = '#4a3a33';
    ctx.beginPath();
    ctx.moveTo(12, 6);
    ctx.lineTo(13 + (n.colpo > 0 ? 3 : 1), 10 + (n.colpo > 0 ? 3 : 0));
    ctx.stroke();
  } else if (n.mortoEsplosione) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    for (const ox of [7.5, 12.5]) {
      ctx.beginPath();
      ctx.arc(ox, -1, 2.5, 0, Math.PI * 1.6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function formica(ctx, n) {
  const mov = n.morto ? Math.max(0, 1 - n.tempoMorte / 1.2) : n.velRel;
  const passo = n.morto ? Math.sin(n.tempo * 30) : Math.sin(n.fase * 1.6);
  // ombra
  ctx.fillStyle = 'rgba(40, 22, 8, 0.22)';
  ellisse(ctx, n.x, n.y, 17, 4);
  ctx.fill();

  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.scale(n.verso, 1);
  if (n.morto) {
    const k = Math.min(1, n.tempoMorte * 5);
    ctx.translate(0, -10);
    ctx.scale(1, 1 - 2 * k);                             // si ribalta
    ctx.translate(0, 10);
  }
  if (!n.morto && n.lampo > 0) ctx.scale(1 + n.lampo * 0.6, 1 - n.lampo * 0.6);
  const sob = Math.abs(passo) * 1.2 * mov;               // sobbalzo del passo
  const morde = n.ia?.morso > 0 ? Math.max(0, n.ia.morso - 0.45) * 4 : 0;

  // zampe: tre coppie; quelle dietro più scure, a passo alternato
  const zampa = (bx, by, lato, k) => {
    const fase = passo * (k % 2 ? 1 : -1) * lato * 5 * mov;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + fase * 0.5 + (k - 1) * 3, by - 5);
    ctx.lineTo(bx + fase + (k - 1) * 7, 0);
    ctx.stroke();
  };
  for (const [lato, colore, spessore] of [[-1, '#3a120a', 1.6], [1, INCHIOSTRO, 1.9]]) {
    ctx.strokeStyle = colore;
    ctx.lineWidth = spessore;
    for (let k = 0; k < 3; k++) zampa(-2 + k * 4, -11 - sob, lato, k);
  }
  const corpo = (x, y, rx, ry, rot = 0) => {
    const g = ctx.createRadialGradient(x - rx * 0.4, y - ry * 0.5, 0.5, x, y, Math.max(rx, ry));
    g.addColorStop(0, '#c4573a');
    g.addColorStop(0.55, '#7a2616');
    g.addColorStop(1, '#3a0f07');
    ctx.fillStyle = g;
    ellisse(ctx, x, y, rx, ry, rot);
    ctx.fill();
    ctx.strokeStyle = INCHIOSTRO;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 230, 200, 0.45)';         // riflesso lucido
    ellisse(ctx, x - rx * 0.35, y - ry * 0.45, rx * 0.35, ry * 0.2, -0.3);
    ctx.fill();
  };
  // addome (dietro), peziolo, torace, testa
  corpo(-13, -14 - sob, 9.5, 7.5, -0.25);
  ctx.strokeStyle = 'rgba(30, 8, 3, 0.5)';
  ctx.lineWidth = 1;
  for (const x of [-16, -12]) {
    ctx.beginPath();
    ctx.moveTo(x, -20 - sob);
    ctx.quadraticCurveTo(x - 1.5, -14 - sob, x, -8 - sob);
    ctx.stroke();
  }
  corpo(-3.5, -12 - sob, 2.6, 2.4);
  corpo(2.5, -13 - sob, 6, 4.2, -0.15);
  const hx = 13, hy = -16 - sob;
  // antenne a gomito
  ctx.strokeStyle = INCHIOSTRO;
  ctx.lineWidth = 1.3;
  for (const k of [0, 1]) {
    const ond = Math.sin(n.tempo * 5 + k * 2) * 1.5;
    ctx.beginPath();
    ctx.moveTo(hx + 1 + k * 2, hy - 5);
    ctx.lineTo(hx + 3 + k * 3, hy - 13 + ond);
    ctx.lineTo(hx + 11 + k * 2, hy - 15 + ond);
    ctx.stroke();
  }
  // mandibole (si aprono quando morde)
  ctx.fillStyle = '#4a1409';
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(hx + 6, hy + 3);
    ctx.rotate(s * (0.25 + morde * 0.5));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(7, s * 1, 9, s * 4);
    ctx.quadraticCurveTo(5, s * 3, 0, s * 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INCHIOSTRO;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  corpo(hx, hy, 7.5, 6.5);
  // moneta tra le mandibole
  if (n.carica && !n.morto) {
    ctx.fillStyle = '#f2c230';
    ellisse(ctx, hx + 13, hy + 3, 5, 5);
    ctx.fill();
    ctx.strokeStyle = '#9a6f0c';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffe9a0';
    ellisse(ctx, hx + 11.5, hy + 1.5, 1.6, 1.2);
    ctx.fill();
  }
  // occhio cartoon con sopracciglio arrabbiato
  ctx.fillStyle = '#fbf7ee';
  ellisse(ctx, hx + 2, hy - 1.5, 3.4, 3.4);
  ctx.fill();
  ctx.strokeStyle = INCHIOSTRO;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  if (n.morto) {
    ctx.beginPath();
    ctx.moveTo(hx, hy - 3.5);
    ctx.lineTo(hx + 4, hy + 0.5);
    ctx.moveTo(hx + 4, hy - 3.5);
    ctx.lineTo(hx, hy + 0.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1b1009';
    ellisse(ctx, hx + 3, hy - 1, 1.6, 1.8);
    ctx.fill();
    ctx.strokeStyle = INCHIOSTRO;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(hx - 1.5, hy - 6.5);
    ctx.lineTo(hx + 5.5, hy - 4);
    ctx.stroke();
  }
  ctx.restore();
}
