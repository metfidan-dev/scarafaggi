// Disegno del boss: il Sergente Sorcio, topo commando ORIGINALE (vista 3/4 come gli scarafaggi, in piedi).
// Pelo grigio, orecchie rosa enormi, muso lungo coi baffi, dentoni, bandana rossa coi lembi al vento,
// cinturone di proiettili a tracolla, sigaro, cicatrice sull'occhio, coda rosa lunghissima.
// Tiene il mitragliatore (disegnoArmi.js) ingrandito. Pose: carica (piegato in avanti), preavviso ("!"),
// stordito (occhi a spirale + stelline), infuriato (occhi rossi), morto (a zampe all'aria).

import { CONFIG } from './config.js';
import { ARMI_DISEGNO, SCALA_ARMA, disegnaArma } from './disegnoArmi.js';

const INK = '#2a1407';
const PELO = '#8d8a86', PELO_LUCE = '#b9b5ae', PELO_OMBRA = '#56524e';
const ROSA = '#e79aa2', ROSA_SCURO = '#b8646e';
const K = 1.1;                       // grandezza rispetto allo scarafaggio
const ARMA = 1.35;                   // mitragliatore più grosso del solito

function ellisse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

function linea(ctx, punti, spessore, colore) {
  ctx.beginPath();
  ctx.moveTo(punti[0][0], punti[0][1]);
  for (let i = 1; i < punti.length; i++) ctx.lineTo(punti[i][0], punti[i][1]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = spessore + 2.6;
  ctx.stroke();
  ctx.strokeStyle = colore;
  ctx.lineWidth = spessore;
  ctx.stroke();
}

export function disegnaTopo(ctx, n) {
  if (n.lampo > 0 && Math.floor(n.lampo * 40) % 2 === 0) return;
  let alfa = Math.min(1, n.comparsa * 1.5);
  if (n.morto) {
    const fine = CONFIG.nemici.durataCadavere;
    alfa *= 1 - Math.min(1, Math.max(0, (n.tempoMorte - (fine - 0.6)) / 0.6));
  }
  if (alfa <= 0) return;
  const t = n.tempo;
  const morto = n.morto;
  const mov = morto ? Math.max(0, 1 - n.tempoMorte / 1.5) : n.velRel;
  const passo = morto ? Math.sin(t * 25) : Math.sin(n.fase * 0.8);

  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(n.x, n.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // ombra
  ctx.fillStyle = 'rgba(40, 22, 8, 0.28)';
  ellisse(ctx, 0, 0, 44, 12);
  ctx.fill();
  ctx.scale(K * n.verso, K * Math.max(0, n.comparsa));
  if (!morto && n.lampo > 0) ctx.scale(1 + n.lampo * 0.4, 1 - n.lampo * 0.4);
  if (morto) {
    const k = Math.min(1, n.tempoMorte * 4);
    ctx.translate(0, -60 + 30 * k);
    ctx.rotate(Math.PI * k);
    ctx.translate(0, 60);
  } else if (n.inCarica) {
    ctx.rotate(0.28);                                          // piegato in avanti, a testa bassa
  } else if (n.preavviso) {
    ctx.scale(1.04, 0.92);                                     // si abbassa per partire
  }
  const sob = Math.abs(passo) * 3 * mov;

  // coda: lunga, rosa, che ondeggia a terra dietro di lui
  const ond = Math.sin(t * 2.2) * 10;
  ctx.beginPath();
  ctx.moveTo(-20, -34);
  ctx.bezierCurveTo(-55, -10, -80 + ond, 4, -100 + ond, -22 + Math.sin(t * 3) * 6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = ROSA;
  ctx.lineWidth = 5.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 50, 60, 0.35)';                 // anelli della coda
  ctx.lineWidth = 1;
  for (const k of [0.25, 0.45, 0.65, 0.85]) {
    const x = -20 + (-80 + ond) * k, y = -34 + 30 * Math.sin(k * Math.PI);
    ctx.beginPath();
    ctx.moveTo(x - 2, y - 3);
    ctx.lineTo(x + 1, y + 3);
    ctx.stroke();
  }

  // gambe e piedoni rosa
  for (const lato of [-1, 1]) {
    const avanti = passo * lato * 9 * mov;
    linea(ctx, [[lato * 12, -36 - sob], [lato * 14 + avanti * 0.5, -18], [lato * 12 + avanti, -4]], 11, PELO);
    ctx.fillStyle = ROSA;
    ellisse(ctx, lato * 12 + avanti + 7, -3, 12, 5);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // corpo: pelo grigio con la pancia chiara
  const cy = -72 - sob;
  const g = ctx.createRadialGradient(-10, cy - 15, 4, 0, cy, 44);
  g.addColorStop(0, PELO_LUCE);
  g.addColorStop(0.55, PELO);
  g.addColorStop(1, PELO_OMBRA);
  ctx.fillStyle = g;
  ellisse(ctx, 0, cy, 31, 40);
  ctx.fill();
  ctx.fillStyle = '#d9d2c8';
  ellisse(ctx, 6, cy + 6, 18, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 55, 50, 0.4)';                   // ciuffi di pelo
  ctx.lineWidth = 1.2;
  for (const [x, y] of [[-24, -10], [-26, 8], [24, -18], [22, 14], [-12, 30]]) {
    ctx.beginPath();
    ctx.moveTo(x, cy + y);
    ctx.lineTo(x + Math.sign(x) * 5, cy + y + 3);
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ellisse(ctx, 0, cy, 31, 40);
  ctx.stroke();
  // cinturone di proiettili a tracolla + piastrina
  ctx.save();
  ellisse(ctx, 0, cy, 31, 40);
  ctx.clip();
  ctx.strokeStyle = '#5a3d1e';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-30, cy - 34);
  ctx.lineTo(30, cy + 30);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const k = i / 7;
    const x = -26 + 52 * k, y = cy - 30 + 56 * k;
    ctx.fillStyle = '#e8b830';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.85);
    ctx.fillRect(-1.6, -6, 3.2, 8);
    ctx.fillStyle = '#b5651d';
    ctx.fillRect(-1.6, -8, 3.2, 2.5);
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle = '#9aa1a9';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6, cy - 38);
  ctx.lineTo(4, cy - 22);
  ctx.lineTo(12, cy - 38);
  ctx.stroke();
  ctx.fillStyle = '#c9ced3';
  ctx.fillRect(1, cy - 24, 7, 9);

  testa(ctx, n, cy - 50, morto);
  braccia(ctx, n, cy, morto, passo, mov);
  if (!morto && n.stordito > 0) stelline(ctx, t, cy - 100);
  if (!morto && n.preavviso) {
    // "!" rosso sopra la testa: sta per caricare
    const p = 1 + Math.sin(t * 20) * 0.1;
    ctx.save();
    ctx.translate(10, cy - 120);
    ctx.scale(p / n.verso, p);
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2a0a05';
    ctx.strokeText('!', 0, 0);
    ctx.fillStyle = '#ff3b2e';
    ctx.fillText('!', 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function testa(ctx, n, hy, morto) {
  const t = n.tempo;
  const hx = 8 + (n.sguardo?.x || 0) * n.verso * 2;
  // orecchie enormi dietro la testa
  for (const [ox, oy, r] of [[-16, -20, 17], [18, -24, 16]]) {
    ctx.fillStyle = PELO;
    ellisse(ctx, hx + ox, hy + oy, r, r);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = ROSA;
    ellisse(ctx, hx + ox + 1, hy + oy + 1, r * 0.62, r * 0.62);
    ctx.fill();
  }
  // testa e muso lungo
  const g = ctx.createRadialGradient(hx - 8, hy - 8, 2, hx, hy, 30);
  g.addColorStop(0, PELO_LUCE);
  g.addColorStop(0.6, PELO);
  g.addColorStop(1, PELO_OMBRA);
  ctx.fillStyle = g;
  ellisse(ctx, hx, hy, 25, 21);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = PELO;
  ctx.beginPath();
  ctx.moveTo(hx + 12, hy - 8);
  ctx.quadraticCurveTo(hx + 46, hy - 4, hx + 44, hy + 6);
  ctx.quadraticCurveTo(hx + 30, hy + 16, hx + 8, hy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.stroke();
  // naso rosa e baffi
  ctx.fillStyle = ROSA_SCURO;
  ellisse(ctx, hx + 45, hy + 1, 5, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ellisse(ctx, hx + 43.5, hy - 0.5, 1.6, 1.1);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 25, 20, 0.75)';
  ctx.lineWidth = 1;
  for (const [dy, ex, ey] of [[0, 66, -8], [3, 68, 3], [5, 64, 12]]) {
    const v = Math.sin(t * 4 + dy) * 2;
    ctx.beginPath();
    ctx.moveTo(hx + 38, hy + 2 + dy);
    ctx.lineTo(hx + ex, hy + ey + v);
    ctx.stroke();
  }
  // dentoni davanti, bocca storta col sigaro
  if (!morto) {
    ctx.fillStyle = '#fbf3d0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1;
    ctx.fillRect(hx + 34, hy + 10, 4.5, 7);
    ctx.strokeRect(hx + 34, hy + 10, 4.5, 7);
    ctx.fillRect(hx + 38.5, hy + 10, 4.5, 7);
    ctx.strokeRect(hx + 38.5, hy + 10, 4.5, 7);
    ctx.save();
    ctx.translate(hx + 26, hy + 13);
    ctx.rotate(0.35);
    ctx.fillStyle = '#6b3f1d';
    ctx.fillRect(0, -2.5, 16, 5);
    ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff7a2e' : '#e0532a';
    ctx.fillRect(16, -2.5, 2.5, 5);
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.6 + i / 3) % 1;
      ctx.fillStyle = `rgba(200, 200, 200, ${0.35 * (1 - f)})`;
      ellisse(ctx, hx + 44 + Math.sin(t * 2 + i) * 3, hy + 16 - f * 26, 2 + f * 4, 2 + f * 3);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = ROSA;                                     // lingua di fuori
    ellisse(ctx, hx + 36, hy + 16, 3, 5);
    ctx.fill();
  }
  // occhietti cattivi (rossi quando è infuriato), sopracciglio aggrottato, cicatrice
  for (const [ox, r] of [[hx + 10, 5.5], [hx + 23, 5]]) {
    ctx.fillStyle = '#fbf7ee';
    ellisse(ctx, ox, hy - 4, r, r);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (morto) {
      ctx.beginPath();
      ctx.moveTo(ox - 3, hy - 7);
      ctx.lineTo(ox + 3, hy - 1);
      ctx.moveTo(ox + 3, hy - 7);
      ctx.lineTo(ox - 3, hy - 1);
      ctx.stroke();
    } else if (n.stordito > 0) {
      ctx.beginPath();
      ctx.arc(ox, hy - 4, r * 0.6, t * 8, t * 8 + Math.PI * 1.6);
      ctx.stroke();
    } else {
      ctx.fillStyle = n.furiosa ? '#e8261c' : '#1b1009';
      ellisse(ctx, ox + 1.5, hy - 3, 2.6, 2.8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ellisse(ctx, ox + 0.8, hy - 4.2, 0.9, 0.9);
      ctx.fill();
    }
  }
  if (!morto) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hx + 3, hy - 13);
    ctx.lineTo(hx + 16, hy - 8);
    ctx.lineTo(hx + 29, hy - 12);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c8848c';                               // cicatrice sull'occhio
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hx + 6, hy - 14);
  ctx.lineTo(hx + 14, hy + 4);
  ctx.moveTo(hx + 7, hy - 9);
  ctx.lineTo(hx + 11, hy - 10);
  ctx.moveTo(hx + 9, hy - 3);
  ctx.lineTo(hx + 13, hy - 4);
  ctx.stroke();
  // bandana rossa coi lembi che sventolano dietro
  ctx.fillStyle = '#c8261e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hx - 24, hy - 8);
  ctx.quadraticCurveTo(hx, hy - 24, hx + 24, hy - 12);
  ctx.lineTo(hx + 23, hy - 4);
  ctx.quadraticCurveTo(hx, hy - 16, hx - 24, hy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const vento = Math.sin(t * 9) * 4 + (n.inCarica ? 6 : 0);
  for (const k of [0, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx - 22, hy - 4);
    ctx.quadraticCurveTo(hx - 34, hy - 8 + k * 8 + vento * 0.5, hx - 44 - k * 4, hy - 2 + k * 10 + vento);
    ctx.lineTo(hx - 40 - k * 4, hy + 3 + k * 10 + vento);
    ctx.quadraticCurveTo(hx - 30, hy + k * 6, hx - 22, hy + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';               // puntini bianchi della bandana
  for (const x of [-14, -4, 6, 16]) {
    ellisse(ctx, hx + x, hy - 11 - Math.sin((x + 24) / 48 * Math.PI) * 4, 1.3, 1.3);
    ctx.fill();
  }
}

// Braccia muscolose col mitragliatore (come gli scarafaggi: l'arma ruota verso dove mira)
function braccia(ctx, n, cy, morto, passo, mov) {
  const sh = cy - 22;                                          // spalle
  if (morto) {
    for (const lato of [-1, 1]) {
      const agita = Math.sin(passo * 3 + lato) * 8 * mov;
      linea(ctx, [[lato * 24, sh], [lato * 38, sh + 14 + agita], [lato * 32, sh + 30 - agita]], 11, PELO);
    }
    return;
  }
  let ax = 0.9, ay = 0.45;
  if (n.mira) { ax = n.mira.x * n.verso; ay = n.mira.y; }
  const m = Math.hypot(ax, ay) || 1;
  ax /= m;
  ay /= m;
  const ang = Math.atan2(ay, ax);
  const rinculo = n.arma?.rinculo || 0;
  const px = 6, py = sh + 10;
  const dist = 26 - rinculo * 5;
  const gx = px + ax * dist, gy = py + ay * dist;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.scale(ARMA, ARMA);
  disegnaArma(ctx, 'mitra', 0, 0, ang, 1, rinculo);
  ctx.restore();
  const D = ARMI_DISEGNO.mitra;
  const c = Math.cos(ang), s = Math.sin(ang);
  const suArma = ([u, v]) => ({ x: gx + (u * c - v * s) * SCALA_ARMA * ARMA, y: gy + (u * s + v * c) * SCALA_ARMA * ARMA });
  const mSx = suArma(D.manoSx(1)), mDx = suArma(D.manoDx(1));
  for (const [sx, mano] of [[-24, mSx], [24, mDx]]) {
    const gomito = { x: (sx + mano.x) / 2 + (sx < 0 ? -6 : 8), y: Math.max(sh, mano.y) + 12 };
    linea(ctx, [[sx, sh], [gomito.x, gomito.y], [mano.x, mano.y]], 12, PELO);
    ctx.fillStyle = PELO_LUCE;                                 // bicipite
    ellisse(ctx, (sx + gomito.x) / 2, (sh + gomito.y) / 2 - 2, 5, 3.5, 0.6);
    ctx.fill();
    ctx.fillStyle = ROSA;
    ellisse(ctx, mano.x, mano.y, 6, 5);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function stelline(ctx, t, y) {
  ctx.fillStyle = '#ffe14d';
  for (let i = 0; i < 4; i++) {
    const a = t * 4 + i * (Math.PI / 2);
    const x = Math.cos(a) * 30 + 8, yy = y + Math.sin(a) * 8;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 2.5 : 6;
      const b = (k / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(x + Math.cos(b) * r, yy + Math.sin(b) * r);
    }
    ctx.closePath();
    ctx.fill();
  }
}
