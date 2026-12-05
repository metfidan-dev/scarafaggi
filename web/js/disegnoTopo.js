// Disegno del boss: il Sergente Sorcio, topo commando ORIGINALE.
// Come gli scarafaggi del gioco è DI FRONTE alla camera (vista 3/4), col muso girato verso dove va (n.verso).
// Tiene la mitragliatrice a canne rotanti ORIZZONTALE davanti alle anche, con due maniglie sopra:
// ogni braccio scende dalla sua spalla (gomito in fuori) e la mano afferra la maniglia dalla sua parte,
// così le braccia non si incrociano mai e non passano sopra l'arma.
// Dettagli: bandana a pois coi lembi, sigaro, cicatrice cucita, orecchio morsicato, dentoni, baffi,
// canottiera militare strappata, cartucciera a tracolla, piastrine, cinturone, pantaloncini mimetici,
// piedoni ad artigli, coda lunga. Pose: preavviso ("!", si abbassa), carica (piegato in avanti),
// infuriato (occhi rossi, vena, vapore), stordito (spirale, stelline), morto (a zampe all'aria).
// Origine = piedi sul pavimento; tutto è disegnato verso +x e specchiato con n.verso.

import { CONFIG } from './config.js';

const INK = '#241208';
const PELO = { base: '#8e8983', luce: '#c6c0b8', ombra: '#5a554f', scuro: '#403b37', pancia: '#e2d8ca' };
const ROSA = { base: '#e79aa2', luce: '#f7cdd0', ombra: '#b9636e' };
const OLIVA = { base: '#5f6d3b', luce: '#808f52', ombra: '#3f4927' };
const MIMETICO = ['#4e5a30', '#6f7746', '#39402a', '#8a7f55'];
const K = 1.12;                      // grandezza rispetto allo scarafaggio
const ARMA = 1.5;                    // scala della mitragliatrice

function ellisse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

// riempie e ripassa a inchiostro il percorso appena tracciato
function chiudi(ctx, colore, spessore = 2) {
  ctx.fillStyle = colore;
  ctx.fill();
  if (spessore) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = spessore;
    ctx.stroke();
  }
}

function sfumatura(ctx, x, y, r, c) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  g.addColorStop(0, c.luce);
  g.addColorStop(0.55, c.base);
  g.addColorStop(1, c.ombra);
  return g;
}

// Un pezzo di braccio/gamba come sagoma unica: da (ax, ay, ra) a (bx, by, rb), gonfio a metà
// (gonfioFuori sul lato esterno = bicipite/polpaccio, gonfioDentro sull'altro), estremità tonde.
// esterno: da che parte (x) sta il lato esterno (+1 destra, -1 sinistra)
function muscolo(ctx, ax, ay, bx, by, ra, rb, gonfioFuori, gonfioDentro, c, esterno) {
  const L = Math.hypot(bx - ax, by - ay) || 1;
  const ux = (bx - ax) / L, uy = (by - ay) / L;
  const nx = -uy, ny = ux;
  const fuori = Math.sign(nx || 1) === esterno;
  const gPiu = fuori ? gonfioFuori : gonfioDentro, gMeno = fuori ? gonfioDentro : gonfioFuori;
  const N = 12, piu = [], meno = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, r = ra + (rb - ra) * t, b = Math.sin(Math.PI * t);
    const px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
    piu.push([px + nx * (r + gPiu * b), py + ny * (r + gPiu * b)]);
    meno.push([px - nx * (r + gMeno * b), py - ny * (r + gMeno * b)]);
  }
  const an = Math.atan2(ny, nx);
  const forma = () => {
    ctx.beginPath();
    ctx.moveTo(piu[0][0], piu[0][1]);
    for (const p of piu) ctx.lineTo(p[0], p[1]);
    ctx.arc(bx, by, rb, an, an - Math.PI, true);
    for (let i = N; i >= 0; i--) ctx.lineTo(meno[i][0], meno[i][1]);
    ctx.arc(ax, ay, ra, an + Math.PI, an, true);
    ctx.closePath();
  };
  forma();
  // luce dall'alto a sinistra, ombra dall'altra parte (pelo opaco)
  let lx = nx, ly = ny;
  if (ly + lx * 0.5 > 0) { lx = -lx; ly = -ly; }
  const r = Math.max(ra, rb) + Math.max(gonfioFuori, gonfioDentro);
  const mx = (ax + bx) / 2, my = (ay + by) / 2;
  const g = ctx.createLinearGradient(mx + lx * r, my + ly * r, mx - lx * r, my - ly * r);
  g.addColorStop(0, c.luce);
  g.addColorStop(0.45, c.base);
  g.addColorStop(1, c.ombra);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 35, 30, 0.3)';                   // qualche pelo sul lato in ombra
  ctx.lineWidth = 0.9;
  for (const t of [0.3, 0.55, 0.8]) {
    const px = ax + (bx - ax) * t - lx * (ra + (rb - ra) * t) * 0.5;
    const py = ay + (by - ay) * t - ly * (ra + (rb - ra) * t) * 0.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + ux * 4 - lx * 1.5, py + uy * 4 - ly * 1.5);
    ctx.stroke();
  }
  forma();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
}

// Ciuffi di pelo: triangolini che spuntano verso (dx, dy)
function ciuffi(ctx, punti, dx, dy, colore) {
  ctx.fillStyle = colore;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (const [x, y, k = 1] of punti) {
    ctx.beginPath();
    ctx.moveTo(x - dy * 4, y + dx * 4);
    ctx.lineTo(x + dx * 7 * k, y + dy * 7 * k);
    ctx.lineTo(x + dy * 4, y - dx * 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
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
  const respiro = morto ? 0 : Math.sin(t * 2.4) * (1 - mov);

  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(n.x, n.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // ombra morbida + ombra di contatto
  ctx.fillStyle = 'rgba(40, 22, 8, 0.16)';
  ellisse(ctx, 8, 2, 66, 15);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 22, 8, 0.28)';
  ellisse(ctx, 0, 0, 38, 9);
  ctx.fill();
  ctx.scale(K * n.verso, K * Math.max(0, n.comparsa));
  if (!morto && n.lampo > 0) ctx.scale(1 + n.lampo * 0.4, 1 - n.lampo * 0.4);
  if (morto) {
    const k = Math.min(1, n.tempoMorte * 4);
    ctx.translate(0, -70 + 35 * k);
    ctx.rotate(Math.PI * k);
    ctx.translate(0, 70);
  } else if (n.inCarica) {
    ctx.translate(0, 0);
    ctx.rotate(0.22);                                          // a testa bassa, in avanti
  } else if (n.preavviso) {
    ctx.scale(1.05, 0.9);                                      // si abbassa per partire
  }
  const sob = Math.abs(passo) * 3.5 * mov - respiro * 0.8;    // sobbalzo del passo / respiro

  coda(ctx, t, n.inCarica);
  gambe(ctx, passo, mov, sob);
  busto(ctx, -sob, respiro);
  testa(ctx, n, -sob, morto);
  if (morto) braccioMorto(ctx, -sob, passo, mov);
  else armaEBraccia(ctx, n, -sob);
  if (!morto && n.stordito > 0) stelline(ctx, t, -196 - sob);
  if (!morto && n.preavviso) puntoEsclamativo(ctx, n, t, -210 - sob);
  ctx.restore();
}

// ---------------- corpo ----------------

// coda lunga e rosa, dietro di lui, a terra verso il lato opposto a dove guarda
function coda(ctx, t, inCarica) {
  const ond = Math.sin(t * 2.1) * 10 + (inCarica ? -8 : 0);
  const p0 = [-12, -40], p1 = [-48, -8], p2 = [-86 + ond, 6], p3 = [-112 + ond, -18 + Math.sin(t * 3) * 7];
  const N = 22;
  const sx = [], dx = [], anelli = [];
  for (let i = 0; i <= N; i++) {
    const k = i / N, u = 1 - k;
    const x = u * u * u * p0[0] + 3 * u * u * k * p1[0] + 3 * u * k * k * p2[0] + k * k * k * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * k * p1[1] + 3 * u * k * k * p2[1] + k * k * k * p3[1];
    const ddx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * k * (p2[0] - p1[0]) + 3 * k * k * (p3[0] - p2[0]);
    const ddy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * k * (p2[1] - p1[1]) + 3 * k * k * (p3[1] - p2[1]);
    const l = Math.hypot(ddx, ddy) || 1;
    const w = 6.5 * (1 - k) + 1.2;
    sx.push([x - (ddy / l) * w, y + (ddx / l) * w]);
    dx.push([x + (ddy / l) * w, y - (ddx / l) * w]);
    if (i % 3 === 1 && i < N - 1) anelli.push([x, y, (-ddy / l) * w, (ddx / l) * w]);
  }
  ctx.beginPath();
  ctx.moveTo(sx[0][0], sx[0][1]);
  for (const p of sx) ctx.lineTo(p[0], p[1]);
  for (let i = dx.length - 1; i >= 0; i--) ctx.lineTo(dx[i][0], dx[i][1]);
  ctx.closePath();
  chiudi(ctx, ROSA.base, 2);
  ctx.strokeStyle = 'rgba(140, 60, 70, 0.45)';
  ctx.lineWidth = 1;
  for (const [x, y, ox, oy] of anelli) {
    ctx.beginPath();
    ctx.moveTo(x - ox, y - oy);
    ctx.lineTo(x + ox, y + oy);
    ctx.stroke();
  }
}

// gambe corte e grosse (sotto i pantaloncini) e piedoni rosa con le dita e gli artigli, visti di fronte
function gambe(ctx, passo, mov, sob) {
  for (const lato of [-1, 1]) {
    const alza = Math.max(0, passo * lato) * 7 * mov;          // passo alternato: un piede si alza
    const anca = [lato * 13, -46 - sob], ginocchio = [lato * 17, -24 - alza * 0.6], caviglia = [lato * 15, -8 - alza];
    muscolo(ctx, anca[0], anca[1], ginocchio[0], ginocchio[1], 12, 10, 2, 0.5, PELO, lato);
    muscolo(ctx, ginocchio[0], ginocchio[1], caviglia[0], caviglia[1], 9.5, 7, 2, 0.5, PELO, lato);
    // piedone (di fronte, le dita puntano un po' in fuori)
    const px = caviglia[0] + lato * 3, py = caviglia[1] + 4;
    ctx.beginPath();
    ctx.ellipse(px, py, 13, 6.5, lato * 0.18, 0, Math.PI * 2);
    chiudi(ctx, ROSA.base, 1.8);
    ctx.fillStyle = ROSA.luce;
    ellisse(ctx, px - 3, py - 2.5, 5, 1.8, lato * 0.18);
    ctx.fill();
    ctx.strokeStyle = ROSA.ombra;                               // dita
    ctx.lineWidth = 1;
    for (const d of [-6, -1, 4, 9]) {
      ctx.beginPath();
      ctx.moveTo(px + d * lato * 0.9 - lato * 1.5, py + 1);
      ctx.lineTo(px + d * lato * 0.9 - lato * 1.5, py + 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#f2ead8';                                  // artigli
    for (const d of [-6, -1, 4, 9]) {
      const x = px + d * lato * 0.9 - lato * 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 1.6, py + 5.5);
      ctx.lineTo(x, py + 9.5);
      ctx.lineTo(x + 1.6, py + 5.5);
      ctx.closePath();
      ctx.fill();
    }
  }
  // pantaloncini mimetici sopra le cosce
  const forma = () => {
    ctx.beginPath();
    ctx.moveTo(-26, -60 - sob);
    ctx.lineTo(26, -60 - sob);
    ctx.lineTo(30, -34 - sob);
    ctx.lineTo(4, -32 - sob);
    ctx.lineTo(0, -40 - sob);
    ctx.lineTo(-4, -32 - sob);
    ctx.lineTo(-30, -34 - sob);
    ctx.closePath();
  };
  forma();
  chiudi(ctx, MIMETICO[1], 0);
  ctx.save();
  forma();
  ctx.clip();
  for (const [x, y, rx, ry, c] of [[-18, -48, 7, 4, 0], [12, -52, 8, 3.5, 2], [20, -40, 6, 4, 3], [-8, -38, 5, 3, 2], [2, -56, 5, 2.5, 0], [-22, -38, 4, 2.5, 3]]) {
    ctx.fillStyle = MIMETICO[c];
    ellisse(ctx, x, y - sob, rx, ry, 0.4);
    ctx.fill();
  }
  ctx.restore();
  forma();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
}

// busto a V di fronte: canottiera militare strappata, petto peloso, piastrine, cartucciera, cinturone
function busto(ctx, dy, respiro) {
  ctx.save();
  ctx.translate(0, dy);
  ctx.scale(1 + respiro * 0.015, 1);
  const sagoma = () => {
    ctx.beginPath();
    ctx.moveTo(-30, -120);
    ctx.quadraticCurveTo(0, -128, 30, -120);                   // trapezi
    ctx.quadraticCurveTo(46, -114, 41, -96);                   // spalla e dorsale destri
    ctx.quadraticCurveTo(34, -72, 25, -56);                    // vita stretta
    ctx.lineTo(-25, -56);
    ctx.quadraticCurveTo(-34, -72, -41, -96);
    ctx.quadraticCurveTo(-46, -114, -30, -120);
    ctx.closePath();
  };
  sagoma();
  ctx.fillStyle = sfumatura(ctx, 0, -92, 52, PELO);
  ctx.fill();
  ctx.save();
  sagoma();
  ctx.clip();
  // canottiera
  const g = ctx.createLinearGradient(-44, 0, 44, 0);
  g.addColorStop(0, OLIVA.ombra);
  g.addColorStop(0.5, OLIVA.base);
  g.addColorStop(1, OLIVA.luce);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-34, -118);
  ctx.lineTo(-20, -120);
  ctx.quadraticCurveTo(0, -96, 20, -120);                      // scollo
  ctx.lineTo(34, -118);
  ctx.lineTo(50, -50);
  ctx.lineTo(-50, -50);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = OLIVA.ombra;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-20, -120);
  ctx.quadraticCurveTo(0, -96, 20, -120);
  ctx.stroke();
  ctx.fillStyle = PELO.pancia;                                  // petto peloso nello scollo
  ctx.beginPath();
  ctx.moveTo(-17, -122);
  ctx.quadraticCurveTo(0, -100, 17, -122);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 105, 90, 0.6)';
  ctx.lineWidth = 1;
  for (const [x, y] of [[-5, -114], [2, -110], [8, -115], [-1, -118]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 1.5, y + 4);
    ctx.stroke();
  }
  // muscoli sotto la stoffa: pettorali e addominali
  ctx.strokeStyle = 'rgba(30, 36, 16, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-28, -100);
  ctx.quadraticCurveTo(-14, -90, -2, -98);
  ctx.moveTo(2, -98);
  ctx.quadraticCurveTo(14, -90, 28, -100);
  ctx.moveTo(0, -94);
  ctx.lineTo(0, -62);
  ctx.moveTo(-12, -80);
  ctx.quadraticCurveTo(0, -77, 12, -80);
  ctx.moveTo(-11, -69);
  ctx.quadraticCurveTo(0, -66, 11, -69);
  ctx.stroke();
  // strappi
  ctx.fillStyle = PELO.ombra;
  for (const [x, y, r] of [[-28, -78, 3.5], [22, -72, 2.6], [-10, -62, 2.2]]) {
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x - r * 0.2, y - r);
    ctx.lineTo(x + r, y - r * 0.3);
    ctx.lineTo(x + r * 0.4, y + r);
    ctx.closePath();
    ctx.fill();
  }
  // cartucciera a tracolla, dalla spalla sinistra al fianco destro
  ctx.save();
  ctx.translate(-32, -116);
  ctx.rotate(0.86);
  ctx.fillStyle = '#5b3a1c';
  ctx.fillRect(0, -6, 100, 12);
  ctx.strokeStyle = '#2e1c0c';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(0, -6, 100, 12);
  for (let i = 0; i < 9; i++) {
    const x = 8 + i * 10;
    ctx.fillStyle = '#d9a72a';
    ctx.fillRect(x - 2, -9, 4, 10);
    ctx.fillStyle = '#b86a2a';
    ctx.beginPath();
    ctx.moveTo(x - 2, -9);
    ctx.quadraticCurveTo(x, -14, x + 2, -9);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 200, 0.6)';
    ctx.fillRect(x - 1.3, -8, 1, 7);
  }
  ctx.restore();
  ctx.restore();
  sagoma();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // piastrine sulla catenella
  ctx.strokeStyle = '#a7adb3';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-12, -124);
  ctx.quadraticCurveTo(0, -104, 12, -124);
  ctx.stroke();
  for (const [x, y, r] of [[-3, -106, 0.15], [2, -105, -0.2]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.fillStyle = '#c9ced3';
    ctx.strokeStyle = '#5f666d';
    ctx.beginPath();
    ctx.roundRect(-3, 0, 6, 9, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // cinturone con fibbia
  ctx.beginPath();
  ctx.moveTo(-27, -62);
  ctx.quadraticCurveTo(0, -57, 27, -62);
  ctx.lineTo(28, -53);
  ctx.quadraticCurveTo(0, -48, -28, -53);
  ctx.closePath();
  chiudi(ctx, '#3d2a17', 1.6);
  ctx.beginPath();
  ctx.roundRect(-5, -62, 10, 9, 2);
  chiudi(ctx, '#d9a72a', 1.2);
  ctx.fillStyle = '#3d2a17';
  ctx.fillRect(-2, -59, 4, 3);
  ctx.restore();
}

// ---------------- testa (di fronte, muso girato verso +x) ----------------

function testa(ctx, n, dy, morto) {
  const t = n.tempo;
  ctx.save();
  ctx.translate((n.sguardo?.x || 0) * n.verso * 2, dy + (n.sguardo?.y || 0) * 1.5);
  const hx = 4, hy = -146;
  ctx.translate(hx, hy + 14);                                  // testa un po' più grande (cresce dal collo)
  ctx.scale(1.15, 1.15);
  ctx.translate(-hx, -hy - 14);
  // orecchie enormi (quella a sinistra morsicata)
  orecchio(ctx, hx - 27, hy - 22, 18, true);
  orecchio(ctx, hx + 26, hy - 25, 16, false);
  // ciuffi delle guance ai due lati
  ciuffi(ctx, [[hx - 26, hy + 6, 1], [hx - 22, hy + 14, 0.9]], -1, 0.5, PELO.base);
  ciuffi(ctx, [[hx + 27, hy + 4, 0.9], [hx + 24, hy + 12, 0.8]], 1, 0.5, PELO.base);
  ciuffi(ctx, [[hx - 6, hy + 21, 0.8], [hx + 4, hy + 22, 0.8]], 0, 1, PELO.pancia);
  // testa larga e tonda
  ellisse(ctx, hx, hy, 27, 23);
  ctx.fillStyle = sfumatura(ctx, hx, hy, 30, PELO);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';                   // riflesso sul cranio
  ellisse(ctx, hx - 9, hy - 15, 8, 3.5, -0.3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 55, 50, 0.4)';                    // pelo sul cranio
  ctx.lineWidth = 1.1;
  for (const [x, y] of [[-12, -17], [-4, -20], [4, -21], [12, -19]]) {
    ctx.beginPath();
    ctx.moveTo(hx + x, hy + y);
    ctx.lineTo(hx + x - 2, hy + y + 5);
    ctx.stroke();
  }
  // muso che sporge verso la camera, girato verso dove va
  const mx = hx + 9, my = hy + 9;
  ellisse(ctx, mx, my, 16, 12, -0.1);
  ctx.fillStyle = sfumatura(ctx, mx, my, 16, { luce: '#f3ece2', base: PELO.pancia, ombra: '#b8ad9f' });
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  occhi(ctx, n, t, morto, hx, hy);
  bocca(ctx, n, t, morto, mx, my);
  // naso lucido sulla punta del muso
  const gn = ctx.createRadialGradient(mx + 6, my - 6, 0.5, mx + 7, my - 4, 7);
  gn.addColorStop(0, '#f8c7cf');
  gn.addColorStop(0.5, '#c76877');
  gn.addColorStop(1, '#7d3240');
  ctx.fillStyle = gn;
  ellisse(ctx, mx + 7, my - 4, 7, 5.2, -0.1);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ellisse(ctx, mx + 5, my - 6, 2, 1.2, -0.3);
  ctx.fill();
  ctx.fillStyle = '#5a1e28';                                    // narici
  ellisse(ctx, mx + 4.5, my - 2.5, 1.2, 0.9);
  ctx.fill();
  ellisse(ctx, mx + 9.5, my - 2.5, 1.2, 0.9);
  ctx.fill();
  // baffi ai due lati del muso
  ctx.strokeStyle = 'rgba(40, 35, 30, 0.75)';
  ctx.lineWidth = 1;
  for (const lato of [-1, 1]) {
    for (const [dy0, lung, sale] of [[-2, 34, -8], [1, 38, 0], [4, 32, 8]]) {
      const v = Math.sin(t * 4 + dy0 + lato) * 2;
      const x0 = mx + lato * 10, y0 = my + dy0;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + lato * lung * 0.5, y0 + sale * 0.3, x0 + lato * lung, y0 + sale + v);
      ctx.stroke();
    }
  }
  if (!morto && n.furiosa) vapore(ctx, t, mx + 7, my);
  bandana(ctx, n, t, hx, hy);
  ctx.restore();
}

function orecchio(ctx, x, y, r, morsicato) {
  const forma = () => {
    ctx.beginPath();
    if (morsicato) {
      ctx.arc(x, y, r, -Math.PI * 0.35, -Math.PI * 0.6, false);   // con un morso a V in cima
      ctx.lineTo(x - r * 0.12, y - r * 0.5);
      ctx.closePath();
    } else {
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  };
  forma();
  ctx.fillStyle = sfumatura(ctx, x, y, r, PELO);
  ctx.fill();
  ctx.save();
  forma();
  ctx.clip();
  const gi = ctx.createRadialGradient(x + r * 0.1, y + r * 0.1, 1, x, y, r * 0.7);
  gi.addColorStop(0, ROSA.ombra);
  gi.addColorStop(0.6, ROSA.base);
  gi.addColorStop(1, ROSA.luce);
  ctx.fillStyle = gi;
  ellisse(ctx, x + r * 0.06, y + r * 0.08, r * 0.64, r * 0.66);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 70, 80, 0.5)';                   // venature
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.4);
  ctx.quadraticCurveTo(x - r * 0.2, y, x - r * 0.1, y - r * 0.4);
  ctx.stroke();
  ctx.restore();
  forma();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}

function occhi(ctx, n, t, morto, hx, hy) {
  // due occhi di fronte; quello verso il muso un po' più piccolo (la testa è girata)
  for (const [x, y, rx, ry, lato] of [[hx - 10, hy - 4, 6.5, 6.8, -1], [hx + 14, hy - 5, 5.6, 6, 1]]) {
    ctx.save();
    ellisse(ctx, x, y, rx, ry);
    ctx.fillStyle = '#f3ecdc';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.clip();
    if (morto) {
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x - rx * 0.6, y - ry * 0.6);
      ctx.lineTo(x + rx * 0.6, y + ry * 0.6);
      ctx.moveTo(x + rx * 0.6, y - ry * 0.6);
      ctx.lineTo(x - rx * 0.6, y + ry * 0.6);
      ctx.stroke();
    } else if (n.stordito > 0) {
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let k = 0; k < 18; k++) {
        const a = t * 9 + k * 0.6, r = (k / 18) * rx;
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      ctx.stroke();
    } else {
      const rossi = n.furiosa;
      const px = x + rx * 0.22, py = y + 1;                     // guarda avanti, verso dove va
      const gi = ctx.createRadialGradient(px, py, 0.3, px, py, rx * 0.7);
      gi.addColorStop(0, rossi ? '#ffdf3a' : '#8a5a2a');
      gi.addColorStop(1, rossi ? '#d8160c' : '#3a2010');
      ctx.fillStyle = gi;
      ellisse(ctx, px, py, rx * 0.58, ry * 0.6);
      ctx.fill();
      ctx.fillStyle = '#0c0603';
      ellisse(ctx, px + 0.5, py, rx * 0.28, ry * 0.36);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ellisse(ctx, px - rx * 0.2, py - ry * 0.25, rx * 0.16, rx * 0.16);
      ctx.fill();
      // palpebra pesante, inclinata verso il muso: sguardo cattivo
      ctx.fillStyle = PELO.ombra;
      ctx.beginPath();
      ctx.moveTo(x - rx - 1, y - ry - 1);
      ctx.lineTo(x + rx + 1, y - ry - 1);
      ctx.lineTo(x + rx + 1, y - ry * (lato < 0 ? 0.35 : 0.05));
      ctx.lineTo(x - rx - 1, y - ry * (lato < 0 ? 0.05 : 0.35));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - rx - 1, y - ry * (lato < 0 ? 0.05 : 0.35));
      ctx.lineTo(x + rx + 1, y - ry * (lato < 0 ? 0.35 : 0.05));
      ctx.stroke();
    }
    ctx.restore();
  }
  if (morto) return;
  // sopracciglia folte a V (aggrottate verso il centro)
  ctx.fillStyle = PELO.scuro;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  for (const [x0, x1, yEst, yInt] of [[hx - 19, hx - 2, hy - 15, hy - 10], [hx + 24, hx + 6, hy - 16, hy - 11]]) {
    ctx.beginPath();
    ctx.moveTo(x0, yEst);
    ctx.lineTo(x1, yInt);
    ctx.lineTo(x1, yInt + 4);
    ctx.lineTo(x0, yEst + 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // cicatrice cucita sull'occhio sinistro
  ctx.strokeStyle = '#d98f98';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx - 16, hy - 18);
  ctx.lineTo(hx - 5, hy + 7);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  for (const k of [0.15, 0.4, 0.65, 0.9]) {
    const x = hx - 16 + 11 * k, y = hy - 18 + 25 * k;
    ctx.beginPath();
    ctx.moveTo(x - 3, y + 1);
    ctx.lineTo(x + 3, y - 1);
    ctx.stroke();
  }
  if (n.furiosa) {
    const p = 1 + Math.sin(t * 10) * 0.15;                      // vena sulla tempia
    ctx.strokeStyle = '#b02a5a';
    ctx.lineWidth = 2.2 * p;
    ctx.beginPath();
    ctx.moveTo(hx + 22, hy - 4);
    ctx.quadraticCurveTo(hx + 26, hy - 8, hx + 22, hy - 12);
    ctx.quadraticCurveTo(hx + 19, hy - 15, hx + 23, hy - 18);
    ctx.stroke();
  }
}

function bocca(ctx, n, t, morto, mx, my) {
  if (morto) {
    ctx.fillStyle = ROSA.base;                                  // lingua di fuori
    ellisse(ctx, mx + 3, my + 13, 3.5, 6, 0.2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    return;
  }
  // ghigno storto: sale dal lato del sigaro
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(mx - 8, my + 6);
  ctx.quadraticCurveTo(mx + 2, my + 9, mx + 13, my + 3);
  ctx.stroke();
  // dentoni: due incisivi gialli sotto il naso
  for (const x of [mx + 1, mx + 6.5]) {
    ctx.beginPath();
    ctx.moveTo(x, my + 7);
    ctx.lineTo(x + 5, my + 6.5);
    ctx.lineTo(x + 4.6, my + 15);
    ctx.quadraticCurveTo(x + 2.4, my + 16.5, x + 0.4, my + 15);
    ctx.closePath();
    chiudi(ctx, '#f4e6b0', 1.2);
    ctx.fillStyle = 'rgba(160, 130, 60, 0.4)';
    ctx.fillRect(x + 3.2, my + 8, 1.2, 6);
  }
  // sigaro all'angolo della bocca, che pende verso l'esterno
  const sx = mx + 13, sy = my + 4;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(0.45);
  ctx.beginPath();
  ctx.roundRect(0, -3, 22, 6, 3);
  chiudi(ctx, '#6b3f1d', 1.2);
  ctx.fillStyle = '#8a5a2e';
  ctx.fillRect(2, -3, 18, 1.5);
  ctx.fillStyle = '#c9a227';                                    // anello
  ctx.fillRect(4, -3, 3, 6);
  ctx.fillStyle = '#9a9590';                                    // cenere
  ctx.fillRect(20, -3, 3, 6);
  ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ff8a2e' : '#e0532a';  // brace
  ctx.fillRect(22.5, -2.6, 2, 5.2);
  ctx.restore();
  const bx = sx + Math.cos(0.45) * 24, by = sy + Math.sin(0.45) * 24;
  for (let i = 0; i < 4; i++) {
    const f = (t * 0.55 + i / 4) % 1;
    ctx.fillStyle = `rgba(210, 210, 210, ${0.4 * (1 - f)})`;
    ellisse(ctx, bx + Math.sin(t * 2 + i * 1.7) * 4 * f, by - 4 - f * 34, 2 + f * 5, 2 + f * 4);
    ctx.fill();
  }
}

// vapore dalle narici (infuriato)
function vapore(ctx, t, x, y) {
  for (const lato of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const f = (t * 2.2 + i / 3 + (lato > 0 ? 0.5 : 0)) % 1;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.6 * (1 - f)})`;
      ellisse(ctx, x + lato * (4 + f * 12), y + 2 + f * 6, 2.5 + f * 4, 2 + f * 3);
      ctx.fill();
    }
  }
}

// bandana rossa a pois sulla fronte, nodo sul lato sinistro coi lembi al vento
function bandana(ctx, n, t, hx, hy) {
  const vento = Math.sin(t * 9) * 4 + (n.inCarica ? 7 : 0);
  for (const k of [0, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx - 26, hy - 10 + k * 3);
    ctx.quadraticCurveTo(hx - 40, hy - 16 + k * 10 + vento * 0.5, hx - 56 - k * 3, hy - 10 + k * 14 + vento);
    ctx.lineTo(hx - 52 - k * 3, hy - 3 + k * 14 + vento);
    ctx.quadraticCurveTo(hx - 38, hy - 8 + k * 8, hx - 26, hy - 5 + k * 3);
    ctx.closePath();
    chiudi(ctx, k ? '#a81d17' : '#c8261e', 1.6);
  }
  const forma = () => {
    ctx.beginPath();
    ctx.moveTo(hx - 27, hy - 8);
    ctx.bezierCurveTo(hx - 20, hy - 24, hx + 20, hy - 26, hx + 27, hy - 10);
    ctx.lineTo(hx + 25, hy - 3);
    ctx.bezierCurveTo(hx + 16, hy - 17, hx - 16, hy - 16, hx - 26, hy - 1);
    ctx.closePath();
  };
  forma();
  const g = ctx.createLinearGradient(0, hy - 26, 0, hy);
  g.addColorStop(0, '#e2443a');
  g.addColorStop(1, '#9d1a14');
  chiudi(ctx, g, 1.8);
  ctx.save();
  forma();
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';                  // pois
  for (const [x, y] of [[-20, -12], [-10, -18], [0, -20], [10, -19], [20, -14], [-4, -13], [15, -11]]) {
    ellisse(ctx, hx + x, hy + y, 1.5, 1.3);
    ctx.fill();
  }
  ctx.restore();
  ellisse(ctx, hx - 27, hy - 5, 5, 4.5);                        // nodo
  chiudi(ctx, '#b3211a', 1.6);
}

// ---------------- arma e braccia ----------------

// Dove stanno le due maniglie dell'arma. L'arma è orizzontale davanti alle anche; quando mira si
// inclina un po' (solo disegno: i colpi vanno comunque dove mira). u, v = coordinate dell'arma.
function presaArma(n, dy) {
  let ax = 0.9, ay = 0.3;
  if (n.mira) { ax = n.mira.x * n.verso; ay = n.mira.y; }
  const m = Math.hypot(ax, ay) || 1;
  const ang = Math.atan2((ay / m) * 0.3, ax / m);
  const rinculo = n.arma?.rinculo || 0;
  const px = 4 - rinculo * 4, py = -66 + dy;                     // perno: a metà tra le due maniglie
  const c = Math.cos(ang) * ARMA, s = Math.sin(ang) * ARMA;
  const su = (u, v) => ({ x: px + (u - 18) * c - v * s, y: py + (u - 18) * s + v * c });
  return { ang, rinculo, su };
}

function armaEBraccia(ctx, n, dy) {
  const { ang, rinculo, su } = presaArma(n, dy);
  const o = su(0, 0);
  // l'arma, davanti alle anche
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(ang);
  ctx.scale(ARMA, ARMA);
  mitragliatrice(ctx, rinculo, n.tempo);
  ctx.restore();
  // nastro di proiettili che pende dal cassettone
  const a = su(-2, 21), b = su(14, 21);
  nastro(ctx, a.x, a.y, b.x, b.y, n.tempo);
  // le due braccia: ognuna scende dalla sua spalla, gomito in fuori, mano sulla maniglia dalla sua parte
  for (const lato of [-1, 1]) {
    const spalla = [lato * 33, -110 + dy];
    const mano = lato < 0 ? su(0, -15) : su(36, -14);
    const gomito = [lato * 50, Math.min(mano.y - 4, -88 + dy)];
    muscolo(ctx, spalla[0], spalla[1], gomito[0], gomito[1], 11, 8, 3.5, 1, PELO, lato);    // spalla e bicipite
    muscolo(ctx, gomito[0], gomito[1], mano.x, mano.y, 8, 9, 2.5, 0.5, PELO, lato);         // avambraccio grosso
    ciuffi(ctx, [[gomito[0] + lato * 6, gomito[1] + 3, 0.8]], lato, 0.3, PELO.base);      // ciuffo sul gomito
    pugno(ctx, mano.x, mano.y, ang);
  }
}

// Braccia da morto: all'aria, che scalciano
function braccioMorto(ctx, dy, passo, mov) {
  for (const lato of [-1, 1]) {
    const agita = Math.sin(passo * 3 + lato) * 8 * mov;
    const spalla = [lato * 33, -110 + dy];
    const gomito = [lato * 52, -92 + dy + agita];
    const mano = [lato * 48, -70 + dy - agita];
    muscolo(ctx, spalla[0], spalla[1], gomito[0], gomito[1], 11, 8, 3.5, 1, PELO, lato);
    muscolo(ctx, gomito[0], gomito[1], mano[0], mano[1], 8, 9, 2.5, 0.5, PELO, lato);
    ellisse(ctx, mano[0], mano[1] + 3, 7, 6);
    chiudi(ctx, ROSA.base, 1.6);
  }
}

// pugno rosa chiuso sulla sbarra della maniglia (le dita le girano intorno)
function pugno(ctx, x, y, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ellisse(ctx, 0, -1, 8, 7);
  chiudi(ctx, ROSA.base, 1.8);
  ctx.strokeStyle = ROSA.ombra;
  ctx.lineWidth = 1.1;
  for (const d of [-4, -1.3, 1.4, 4.1]) {                      // nocche/dita
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d, 5);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 240, 240, 0.6)';
  ellisse(ctx, -2.5, -4, 3, 1.6);
  ctx.fill();
  ctx.restore();
}

// Mitragliatrice a CANNE ROTANTI (coordinate dell'arma: maniglia dietro in u=0, maniglia davanti in u=36,
// asse dell'arma v=0, canne verso +x): piastra posteriore, castello, motore a lamelle, cassettone delle
// munizioni, sei canne che girano (piano a riposo, velocissime quando spara), tre anelli, vampate.
function mitragliatrice(ctx, rinculo, t) {
  const METALLO = '#2c3036', METALLO_LUCE = '#5d646d', METALLO_SCURO = '#16181c';
  ctx.lineJoin = 'round';
  const spara = rinculo > 0.1;
  const giro = t * (spara ? 38 : 2.5);
  // piastra posteriore con le impugnature a vanga
  ctx.beginPath();
  ctx.roundRect(-20, -9, 5, 18, 2);
  chiudi(ctx, METALLO, 1.6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-20, -5);
  ctx.lineTo(-25, -5);
  ctx.moveTo(-20, 5);
  ctx.lineTo(-25, 5);
  ctx.stroke();
  ctx.strokeStyle = '#3b2a1c';
  ctx.lineWidth = 2;
  ctx.stroke();
  // castello
  ctx.beginPath();
  ctx.roundRect(-16, -9, 32, 17, 3);
  const g = ctx.createLinearGradient(0, -9, 0, 8);
  g.addColorStop(0, METALLO_LUCE);
  g.addColorStop(0.45, METALLO);
  g.addColorStop(1, METALLO_SCURO);
  chiudi(ctx, g, 1.8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-13, -6.5);
  ctx.lineTo(13, -6.5);
  ctx.stroke();
  ctx.fillStyle = '#c8261e';                                    // spia rossa
  ellisse(ctx, -9, 1, 1.6, 1.6);
  ctx.fill();
  // cassettone delle munizioni sotto il castello
  ctx.beginPath();
  ctx.roundRect(-6, 8, 22, 13, 2);
  chiudi(ctx, '#4f5a34', 1.6);
  ctx.fillStyle = '#3c4526';
  ctx.fillRect(-6, 8, 22, 4);
  ctx.fillStyle = '#e8d9a0';
  ctx.fillRect(-3, 14, 16, 2.5);
  // motore a lamelle
  ctx.beginPath();
  ctx.roundRect(15, -10, 13, 19, 3);
  chiudi(ctx, METALLO, 1.8);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  for (let x = 17.5; x < 27; x += 2.5) {
    ctx.beginPath();
    ctx.moveTo(x, -8.5);
    ctx.lineTo(x, 7.5);
    ctx.stroke();
  }
  // le sei canne che girano: prima quelle dietro (in ombra), poi quelle davanti
  const X0 = 28, X1 = 88;
  const canne = [];
  for (let i = 0; i < 6; i++) {
    const a = giro + (i * Math.PI) / 3;
    canne.push({ y: Math.sin(a) * 4.6, z: Math.cos(a) });
  }
  canne.sort((p, q) => p.z - q.z);
  const anello = (x, h, w) => {
    ctx.beginPath();
    ctx.roundRect(x - w / 2, -h, w, h * 2, 1.5);
    chiudi(ctx, METALLO, 1.4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(x - w / 2 + 0.8, -h + 1, 1.2, h * 2 - 2);
  };
  anello(X0 + 2, 8.5, 5);
  for (const c of canne) {
    const luce = 0.45 + c.z * 0.4;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(X0, c.y);
    ctx.lineTo(X1, c.y);
    ctx.stroke();
    ctx.strokeStyle = `rgb(${Math.round(40 + 70 * luce)}, ${Math.round(44 + 72 * luce)}, ${Math.round(50 + 76 * luce)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (spara) {                                                  // a tutta velocità le canne si confondono
    ctx.fillStyle = 'rgba(150, 160, 170, 0.35)';
    ctx.fillRect(X0, -6, X1 - X0, 12);
  }
  anello(X0 + 30, 7.5, 4);
  anello(X1 - 4, 7, 6);
  ctx.fillStyle = METALLO_SCURO;
  for (const c of canne) {
    if (c.z > -0.2) {
      ellisse(ctx, X1 + 0.5, c.y, 1, 1.2);
      ctx.fill();
    }
  }
  // le due maniglie sopra: dietro (sul castello) e davanti (sopra le canne)
  for (const [x0, x1, base] of [[-6, 6, -9], [30, 42, -7]]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(x0, base);
    ctx.lineTo(x0 + 1, -15);
    ctx.lineTo(x1 - 1, -15);
    ctx.lineTo(x1, base);
    ctx.stroke();
    ctx.strokeStyle = METALLO_LUCE;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }
  // vampate in punta
  if (spara) {
    ctx.save();
    ctx.translate(X1 + 6, 0);
    const k = 0.6 + rinculo * 0.8;
    for (let v = 0; v < 2; v++) {
      ctx.fillStyle = v ? '#fff6d0' : '#ffb02e';
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + t * 40;
        const r = (i % 2 ? 3 : 7 + Math.sin(t * 90 + i) * 4) * k * (v ? 0.5 : 1);
        ctx.lineTo(Math.cos(a) * r * 1.6 + (v ? 0 : 3), Math.sin(a) * r * 0.9);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

// nastro di proiettili che pende (catenaria) tra due punti
function nastro(ctx, x1, y1, x2, y2, t) {
  const N = 8;
  const sag = 14 + Math.sin(t * 3) * 2;
  for (let i = 0; i <= N; i++) {
    const k = i / N;
    const x = x1 + (x2 - x1) * k;
    const y = y1 + (y2 - y1) * k + Math.sin(k * Math.PI) * sag;
    ctx.fillStyle = '#d9a72a';
    ctx.strokeStyle = '#6e5410';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(x - 1.8, y - 4, 3.6, 7, 1);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b86a2a';
    ctx.beginPath();
    ctx.arc(x, y - 4, 1.8, Math.PI, 0);
    ctx.fill();
  }
}

function stelline(ctx, t, y) {
  ctx.fillStyle = '#ffe14d';
  ctx.strokeStyle = '#8a6a10';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const a = t * 4 + i * (Math.PI * 2 / 5);
    const x = Math.cos(a) * 34 + 4, yy = y + Math.sin(a) * 9;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 2.8 : 6.5;
      const b = (k / 10) * Math.PI * 2 - Math.PI / 2;
      ctx.lineTo(x + Math.cos(b) * r, yy + Math.sin(b) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function puntoEsclamativo(ctx, n, t, y) {
  const p = 1 + Math.sin(t * 20) * 0.1;
  ctx.save();
  ctx.translate(4, y);
  ctx.scale(p / n.verso, p);
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#2a0a05';
  ctx.strokeText('!', 0, 0);
  ctx.fillStyle = '#ff3b2e';
  ctx.fillText('!', 0, 0);
  ctx.restore();
}
