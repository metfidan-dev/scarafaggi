// Disegno procedurale dello scarafaggio in vista 3/4: in piedi, rivolto verso la camera.
// Origine = piedi sul pavimento, y negativa verso l'alto. Unità "di disegno" scalate da CONFIG.giocatore.scala.
// Stile: occhioni con palpebre a mezz'asta, antenne lunghe, ali a mantello.
// Costumi: canottiera macchiata di sugo (protagonista), tuta con strisce, cappellino, occhiali da sole (rivali).

import { CONFIG } from './config.js';
import { ARMI_DISEGNO, SCALA_ARMA, disegnaArma } from './disegnoArmi.js';
import { COLORI_CORAZZA } from './aspetto.js';
import { disegnaArmaMischia, disegnaScia, LUNGHEZZA_MISCHIA } from './disegnoMischia.js';

const COL = {
  corpo: '#8a4b22',
  corpoLuce: '#c27a3c',
  corpoOmbra: '#4f2810',
  zampe: '#3e200d',
  ala: '#6e3818',
  alaLuce: '#a9612e',
  testa: '#7e4220',
  palpebra: '#80431f',
  occhio: '#fbf7ee',
  pupilla: '#1b1009',
  canottiera: '#eee7d7',
  canottieraOmbra: '#cfc6b2',
  macchia: '#c9772f',
  antenna: '#3a1c0a',
  bordoPronoto: '#d2a466',
  inchiostro: '#2a1407',          // contorno "a inchiostro" di tutto il personaggio
  zampa: '#5e3214',               // zampe: tono medio...
  zampaLuce: '#8a5226',           // ...luce...
  iride: '#7a4a1c',
};

function ellisse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}
const lerp = (a, b, t) => a + (b - a) * t;

// Un arto (zampa o braccio) in tre passate: contorno scuro, colore, filo di luce. Punti = [[x, y], ...]
function arto(ctx, punti, spessore, colore = COL.zampa, luce = COL.zampaLuce) {
  const traccia = () => {
    ctx.beginPath();
    ctx.moveTo(punti[0][0], punti[0][1]);
    for (let i = 1; i < punti.length; i++) ctx.lineTo(punti[i][0], punti[i][1]);
  };
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = spessore + 2.4;
  traccia();
  ctx.stroke();
  ctx.strokeStyle = colore;
  ctx.lineWidth = spessore;
  traccia();
  ctx.stroke();
  ctx.strokeStyle = luce;
  ctx.lineWidth = Math.max(0.8, spessore * 0.28);
  ctx.save();
  ctx.translate(-spessore * 0.18, -spessore * 0.18);
  traccia();
  ctx.stroke();
  ctx.restore();
}

// Giuntura (ginocchio, gomito): pallina col contorno
function giuntura(ctx, x, y, r, colore = COL.zampa) {
  ctx.fillStyle = colore;
  ellisse(ctx, x, y, r, r);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 170, 0.3)';
  ellisse(ctx, x - r * 0.3, y - r * 0.35, r * 0.45, r * 0.3);
  ctx.fill();
}

// Riflesso lucido della corazza
function riflesso(ctx, x, y, rx, ry, rot, alfa = 0.45) {
  ctx.fillStyle = `rgba(255, 240, 215, ${alfa})`;
  ellisse(ctx, x, y, rx, ry, rot);
  ctx.fill();
}

export function disegnaScarafaggio(ctx, s) {
  // appena colpito: lampeggia
  if (s.lampo > 0 && Math.floor(s.lampo * 40) % 2 === 0) return;
  if (s.colpoMischia > 0 && s.versoMischia) s.verso = s.versoMischia;   // durante il fendente non si gira
  // colore della corazza scelto dal giocatore (aspetto.js); i rivali restano marroni
  Object.assign(COL, COLORI_CORAZZA[s.costume?.tinta] || COLORI_CORAZZA.marrone);

  const morto = s.morto;
  // da morto le zampe scalciano per un po', poi si fermano
  const mov = morto ? Math.max(0, 1 - s.tempoMorte / 1.5) : s.velRel;
  const passo = morto ? Math.sin(s.tempo * 30) : Math.sin(s.fase);
  const sobbalzo = morto ? 0 : Math.abs(passo) * 3 * mov;
  const respiro = morto ? 0 : Math.sin(s.tempo * 2.2) * (1 - mov);
  // in festa saltella mentre trilla
  const saltello = !morto && s.festa > 0 ? Math.abs(Math.sin(s.tempo * 13)) * 4 : 0;
  const chino = !morto && s.chino ? 12 : 0;             // il dottore si china sul paziente
  const by = -8 - sobbalzo - saltello + chino + respiro * 0.8; // busto alzato di 8: gambe più lunghe e slanciate

  // trasparenza: esce dalla tana / svanisce da morto
  let alfa = Math.min(1, s.comparsa * 1.5);
  if (morto && s.squadra === 'nemici') {     // il protagonista resta a zampe all'aria
    const fine = CONFIG.nemici.durataCadavere;
    alfa *= 1 - Math.min(1, Math.max(0, (s.tempoMorte - (fine - 0.6)) / 0.6));
  }
  if (alfa <= 0) return;

  ctx.save();
  ctx.globalAlpha = alfa;
  ctx.translate(s.x + (s.tremito ? Math.sin(s.tempo * 70) * 1.5 : 0), s.y);
  const k = CONFIG.giocatore.scala;
  ctx.scale(k, k * s.comparsa);              // dalla tana "cresce" dal pavimento

  // Ombra sul pavimento (non sobbalza): alone morbido + ombra di contatto più scura
  ctx.fillStyle = 'rgba(40, 22, 8, 0.13)';
  ellisse(ctx, 0, 1, 36, 11);
  ctx.fill();
  ctx.fillStyle = 'rgba(40, 22, 8, 0.24)';
  ellisse(ctx, 0, 0, 24, 6.5);
  ctx.fill();

  // appena colpito: si schiaccia un attimo (squash)
  if (!morto && s.lampo > 0) ctx.scale(1 + s.lampo * 0.6, 1 - s.lampo * 0.6);
  ctx.scale(s.verso, 1);                     // specchiato verso dove va
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Morto: si ribalta a zampe all'aria
  if (morto) {
    const t = Math.min(1, s.tempoMorte * 5);
    ctx.translate(0, -45 + 25 * t);
    ctx.rotate(Math.PI * t);
    ctx.translate(0, 45);
  }

  if (s.scatolaATerra) scatolone(ctx, 30, -14);         // lo scatolone caduto sul piede
  ali(ctx, s, by, passo, mov);
  zampePosteriori(ctx, by, passo, mov);
  zampeCentrali(ctx, s, by);
  corpo(ctx, by, respiro, s.costume, s.armatura > 0);
  pronoto(ctx, by);
  accessoriCollo(ctx, s.costume, by);
  testa(ctx, s, by);
  if (morto) bracciaLibere(ctx, by, passo, mov, s.costume);
  else if (s.inMano !== undefined) bracciaNpc(ctx, s, by, passo, mov);
  else braccia(ctx, s, by, passo, mov);
  if (!morto && s.stordito > 0) stelline(ctx, s, by);

  // avvelenato: alone verdognolo che pulsa
  if (s.veleno > 0 && !morto) {
    ctx.globalAlpha = alfa * (0.25 + Math.sin(s.tempo * 12) * 0.1);
    ctx.fillStyle = '#8fe04a';
    ellisse(ctx, 0, -60 + by, 30, 48);
    ctx.fill();
  }

  ctx.restore();
}

// Ali dietro la schiena, spuntano ai lati come un mantello
function ali(ctx, s, by, passo, mov) {
  for (const lato of [-1, 1]) {
    ctx.save();
    ctx.translate(lato * 5, -68 + by);
    ctx.rotate(lato * (0.2 + passo * 0.05 * mov + Math.sin(s.tempo * 1.3) * 0.015));
    const g = ctx.createLinearGradient(-14, 0, 14, 0);
    g.addColorStop(0, COL.ala);
    g.addColorStop(0.45, COL.alaLuce);
    g.addColorStop(1, COL.ala);
    ctx.fillStyle = g;
    ellisse(ctx, 0, 26, 14, 29);
    ctx.fill();
    // bordo più scuro e venature ramificate
    ctx.save();
    ellisse(ctx, 0, 26, 14, 29);
    ctx.clip();
    ctx.strokeStyle = 'rgba(50, 22, 6, 0.35)';
    ctx.lineWidth = 3;
    ellisse(ctx, 0, 26, 14, 29);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60, 30, 10, 0.4)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(lato * 4, 26, 0, 54);
    for (const [y0, dx] of [[14, 9], [26, 10], [38, 8]]) {
      ctx.moveTo(lato * 2, y0);
      ctx.quadraticCurveTo(lato * dx * 0.6, y0 + 4, lato * dx, y0 + 12);
    }
    ctx.stroke();
    riflesso(ctx, -lato * 4, 16, 3, 10, lato * 0.15, 0.3);   // lucido
    ctx.restore();
    ctx.strokeStyle = COL.inchiostro;
    ctx.lineWidth = 1.8;
    ellisse(ctx, 0, 26, 14, 29);
    ctx.stroke();
    ctx.restore();
  }
}

// Le due zampe su cui sta in piedi: ginocchio piegato in fuori, spine sullo stinco
function zampePosteriori(ctx, by, passo, mov) {
  for (const lato of [-1, 1]) {
    const alza = Math.max(0, lato * passo) * 8 * mov;     // alternate
    const ax = lato * 9, ay = -26 + by;
    const gx = lato * 22, gy = -14 + by * 0.5 - alza * 0.6;
    const px = lato * 15, py = -alza;
    // spine sullo stinco (dietro la zampa)
    ctx.strokeStyle = COL.inchiostro;
    ctx.lineWidth = 1.3;
    for (const t of [0.3, 0.5, 0.7]) {
      const sx = gx + (px - gx) * t, sy = gy + (py - gy) * t;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + lato * 6, sy - 2.5);
      ctx.stroke();
    }
    arto(ctx, [[ax, ay], [gx, gy]], 6.5);                 // coscia, più grossa
    arto(ctx, [[gx, gy], [px, py - 3]], 4.6);             // stinco
    giuntura(ctx, gx, gy, 3.2);
    // piede: tarso a segmenti con due uncini
    ctx.fillStyle = COL.zampa;
    ctx.strokeStyle = COL.inchiostro;
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 2; k++) {
      ellisse(ctx, px + lato * (1 + k * 5), py - 1.5, 4.2, 2.6);
      ctx.fill();
      ctx.stroke();
    }
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(px + lato * 9, py - 2);
    ctx.quadraticCurveTo(px + lato * 13, py - 3, px + lato * 13, py + 0.5);
    ctx.moveTo(px + lato * 9, py - 1);
    ctx.quadraticCurveTo(px + lato * 11, py + 1, px + lato * 10, py + 2);
    ctx.stroke();
  }
}

// Zampe di mezzo: piccole, penzolano dai fianchi
function zampeCentrali(ctx, s, by) {
  for (const lato of [-1, 1]) {
    const osc = Math.sin(s.tempo * 3 + lato) * 2;
    arto(ctx, [[lato * 16, -44 + by], [lato * 30, -48 + by + osc], [lato * 36, -30 + by + osc]], 3.4);
    giuntura(ctx, lato * 30, -48 + by + osc, 1.8);
  }
}

// Addome con pancia a segmenti + maglia del costume (+ giubbotto antiproiettile se ce l'ha)
function corpo(ctx, by, respiro, costume, giubbotto) {
  const cy = -45 + by, rx = 20, ry = 25 * (1 + respiro * 0.02);
  const g = ctx.createRadialGradient(-7, cy - 10, 2, 0, cy, 28);
  g.addColorStop(0, COL.corpoLuce);
  g.addColorStop(0.55, COL.corpo);
  g.addColorStop(1, COL.corpoOmbra);
  ctx.fillStyle = g;
  ellisse(ctx, 0, cy, rx, ry);
  ctx.fill();

  // segmenti della pancia sotto la maglia: solco scuro + bordo chiaro, e i forellini (spiracoli) ai lati
  for (let i = 0; i < 4; i++) {
    const y = cy + 5 + i * 5, w = 17 - i * 3;
    ctx.strokeStyle = 'rgba(55, 25, 8, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-w, y);
    ctx.quadraticCurveTo(0, y + 4, w, y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 210, 160, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-w + 2, y + 1.6);
    ctx.quadraticCurveTo(0, y + 5.4, w - 2, y + 1.6);
    ctx.stroke();
    ctx.fillStyle = 'rgba(40, 18, 5, 0.6)';
    for (const lato of [-1, 1]) {
      ellisse(ctx, lato * (w - 2.5), y + 2.5, 0.9, 0.7);
      ctx.fill();
    }
  }
  // luce di contorno sul fianco e riflesso lucido della corazza
  ctx.save();
  ellisse(ctx, 0, cy, rx, ry);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 200, 140, 0.3)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(-1.5, cy, rx - 1, ry - 1, 0, Math.PI * 1.1, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
  riflesso(ctx, -9, cy - 9, 3.2, 6, 0.5, 0.35);

  // la maglia è ritagliata dentro la sagoma del corpo
  ctx.save();
  ellisse(ctx, 0, cy, rx + 0.5, ry + 0.5);
  ctx.clip();
  if (costume.maglia === 'tuta') tuta(ctx, cy, rx, ry, costume.colore);
  else if (costume.maglia === 'camicia') camicia(ctx, cy, rx, ry, costume.colore, costume.fiori);
  else if (costume.maglia === 'camice') camice(ctx, cy, rx, ry);
  else if (costume.maglia === 'divisa') camice(ctx, cy, rx, ry, costume.colore);
  else if (costume.maglia === 'completo') completo(ctx, cy, rx, ry, costume.colore, costume.cravatta);
  else if (costume.maglia !== 'nessuna') canottiera(ctx, cy, rx, ry, costume.colore);
  if (costume.gilet) gilet(ctx, cy, rx, ry, costume.gilet);
  if (costume.sporco) macchie(ctx, cy);
  if (giubbotto) giubbottoAntiproiettile(ctx, cy, rx, ry);
  ctx.restore();

  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 2;
  ellisse(ctx, 0, cy, rx, ry);
  ctx.stroke();
  // il camice (e la divisa) è lungo: le falde scendono sotto la pancia
  if (costume.maglia === 'camice' || costume.maglia === 'divisa') {
    ctx.fillStyle = costume.maglia === 'divisa' ? costume.colore : '#f2f3f1';
    ctx.strokeStyle = costume.maglia === 'divisa' ? 'rgba(0, 0, 0, 0.3)' : '#b9c0c4';
    ctx.lineWidth = 1.2;
    for (const lato of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(lato * 2, cy + ry - 8);
      ctx.lineTo(lato * (rx - 2), cy + ry - 12);
      ctx.lineTo(lato * (rx + 3), cy + ry + 12);
      ctx.lineTo(lato * 3, cy + ry + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

// Camice bianco da dottore: risvolti, taschino con la penna, bottoni.
// Con un colore: la divisa dell'infermiera (colletto bianco)
function camice(ctx, cy, rx, ry, colore = null) {
  ctx.fillStyle = colore || '#f2f3f1';
  ctx.fillRect(-rx - 1, cy - ry, rx * 2 + 2, ry * 2 + 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.fillRect(-rx - 1, cy - ry, 6, ry * 2);
  ctx.fillStyle = colore ? '#f6f6f2' : '#d9dde0';          // risvolti a V
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(lato * 2, cy - ry + 4);
    ctx.lineTo(lato * 11, cy - ry + 2);
    ctx.lineTo(lato * 3, cy - 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = COL.corpo;                                // scollo
  ctx.beginPath();
  ctx.moveTo(-5, cy - ry);
  ctx.lineTo(5, cy - ry);
  ctx.lineTo(0, cy - 6);
  ctx.fill();
  ctx.strokeStyle = '#b9c0c4';                              // taschino + penna
  ctx.lineWidth = 1;
  ctx.strokeRect(-14, cy - 6, 8, 7);
  ctx.fillStyle = '#2e6bd1';
  ctx.fillRect(-12, cy - 10, 1.6, 6);
  ctx.fillStyle = '#c9ced3';
  for (const y of [cy, cy + 8, cy + 16]) {
    ctx.beginPath();
    ctx.arc(2, y, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Completo scuro del Riccone: giacca coi risvolti, camicia bianca, cravatta, bottoni d'oro, pochette
function completo(ctx, cy, rx, ry, colore, cravatta = '#c9a227') {
  ctx.fillStyle = colore;
  ctx.fillRect(-rx - 1, cy - ry, rx * 2 + 2, ry * 2 + 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';             // lucido del tessuto
  ctx.fillRect(-rx + 2, cy - ry, 5, ry * 2);
  ctx.fillStyle = '#f4f1ea';                                // camicia a V
  ctx.beginPath();
  ctx.moveTo(-8, cy - ry);
  ctx.lineTo(8, cy - ry);
  ctx.lineTo(0, cy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = cravatta;                                 // cravatta: nodo e pala
  ctx.beginPath();
  ctx.moveTo(-2.5, cy - ry + 1);
  ctx.lineTo(2.5, cy - ry + 1);
  ctx.lineTo(1.6, cy - ry + 5);
  ctx.lineTo(3.2, cy - 2);
  ctx.lineTo(0, cy + 3);
  ctx.lineTo(-3.2, cy - 2);
  ctx.lineTo(-1.6, cy - ry + 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';                     // risvolti della giacca
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(lato * 8, cy - ry);
    ctx.lineTo(lato * 13, cy - ry + 3);
    ctx.lineTo(lato * 2, cy + 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e8b830';                                // bottoni d'oro
  for (const y of [cy + 7, cy + 14]) {
    ctx.beginPath();
    ctx.arc(1, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = cravatta;                                 // pochette
  ctx.beginPath();
  ctx.moveTo(-15, cy - 3);
  ctx.lineTo(-9, cy - 3);
  ctx.lineTo(-12, cy - 8);
  ctx.closePath();
  ctx.fill();
}

// Macchie sui vestiti (il Bullo, il Dottore losco): sugo, caffè, succo verdognolo
function macchie(ctx, cy) {
  for (const [x, y, r, c] of [[-9, 2, 3.5, 'rgba(150, 90, 30, 0.4)'], [7, 10, 2.6, 'rgba(140, 170, 50, 0.4)'],
    [-3, 15, 2.2, 'rgba(120, 70, 25, 0.35)'], [11, -6, 1.8, 'rgba(150, 90, 30, 0.35)']]) {
    ctx.fillStyle = c;
    ellisse(ctx, x, cy + y, r, r * 0.8);
    ctx.fill();
    ellisse(ctx, x + r * 0.9, cy + y + r * 0.6, r * 0.4, r * 0.35);
    ctx.fill();
  }
}

// Collana di perle (signora), catenina d'oro (marpione), stetoscopio (dottore)
function accessoriCollo(ctx, c, by) {
  const y = -64 + by;
  if (c.collana || c.catenina) {
    ctx.fillStyle = c.collana ? '#fbf7ee' : '#f2c230';
    const n = c.collana ? 9 : 14;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * 0.15 + (i / n) * Math.PI * 0.7;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 13, y + Math.sin(a) * 8, c.collana ? 1.9 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    if (c.catenina) {                                       // medaglione
      ctx.beginPath();
      ctx.arc(0, y + 10, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (c.stetoscopio) {
    ctx.strokeStyle = '#3d4148';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-10, y - 2);
    ctx.quadraticCurveTo(-13, y + 16, -4, y + 22);
    ctx.moveTo(10, y - 2);
    ctx.quadraticCurveTo(12, y + 12, 6, y + 16);
    ctx.stroke();
    ctx.fillStyle = '#c9ced3';
    ctx.beginPath();
    ctx.arc(-3, y + 24, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function scatolone(ctx, x, y) {
  ctx.fillStyle = '#c49a5e';
  ctx.strokeStyle = '#7e5a2c';
  ctx.lineWidth = 1.2;
  ctx.fillRect(x - 23, y - 17, 46, 34);
  ctx.strokeRect(x - 23, y - 17, 46, 34);
  ctx.fillStyle = '#a8803f';                                // lato in ombra
  ctx.fillRect(x + 13, y - 17, 10, 34);
  ctx.fillStyle = 'rgba(230, 215, 170, 0.85)';              // nastro adesivo
  ctx.fillRect(x - 23, y - 3, 46, 5);
  ctx.strokeStyle = 'rgba(80, 50, 20, 0.55)';               // freccia "questo lato in alto"
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 12);
  ctx.lineTo(x - 12, y + 5);
  ctx.moveTo(x - 15, y + 8);
  ctx.lineTo(x - 12, y + 5);
  ctx.lineTo(x - 9, y + 8);
  ctx.stroke();
}

function canottiera(ctx, cy, rx, ry, colore) {
  ctx.fillStyle = colore || COL.canottiera;
  ctx.fillRect(-rx - 1, cy - ry, rx * 2 + 2, ry + 4);
  ctx.strokeStyle = COL.canottieraOmbra;              // coste della maglia
  ctx.lineWidth = 1;
  for (let x = -16; x <= 16; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, cy - 14);
    ctx.lineTo(x, cy + 4);
    ctx.stroke();
  }
  ctx.fillStyle = COL.corpo;                          // scollo e giromanica
  ellisse(ctx, 0, cy - ry + 8, 9, 9);
  ctx.fill();
  ellisse(ctx, -rx, cy - 12, 7, 10);
  ctx.fill();
  ellisse(ctx, rx, cy - 12, 7, 10);
  ctx.fill();
  ctx.strokeStyle = COL.canottieraOmbra;              // orlo
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-rx, cy + 4);
  ctx.quadraticCurveTo(0, cy + 7, rx, cy + 4);
  ctx.stroke();
  const ombra = ctx.createLinearGradient(-rx, 0, rx, 0);   // volume della maglia
  ombra.addColorStop(0, 'rgba(0, 0, 0, 0.18)');
  ombra.addColorStop(0.35, 'rgba(0, 0, 0, 0)');
  ombra.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = ombra;
  ctx.fillRect(-rx - 1, cy - ry, rx * 2 + 2, ry + 4);
  ctx.strokeStyle = 'rgba(120, 100, 70, 0.35)';      // pieghe sulla pancia
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-12, cy - 1);
  ctx.quadraticCurveTo(-6, cy + 1, -3, cy - 1);
  ctx.moveTo(4, cy + 2);
  ctx.quadraticCurveTo(9, cy + 4, 13, cy + 1);
  ctx.stroke();
  ctx.globalAlpha *= 0.75;                            // macchia di sugo
  ctx.fillStyle = COL.macchia;
  ellisse(ctx, 6, cy - 4, 4, 3, 0.4);
  ctx.fill();
  ellisse(ctx, 9, cy + 0.5, 1.5, 1.5);
  ctx.fill();
}

// Giacca della tuta: colore pieno, strisce bianche ai lati, zip, colletto
function tuta(ctx, cy, rx, ry, colore) {
  const fondo = cy + ry * 0.55;
  ctx.fillStyle = colore;
  ctx.fillRect(-rx - 1, cy - ry, rx * 2 + 2, fondo - (cy - ry));
  const luce = ctx.createRadialGradient(-8, cy - 10, 2, 0, cy, 26);
  luce.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  luce.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
  ctx.fillStyle = luce;
  ctx.fillRect(-rx - 1, cy - ry, rx * 2 + 2, fondo - (cy - ry));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';          // strisce
  ctx.fillRect(-rx + 2, cy - ry, 2.5, fondo - (cy - ry));
  ctx.fillRect(rx - 4.5, cy - ry, 2.5, fondo - (cy - ry));
  ctx.strokeStyle = 'rgba(225, 225, 225, 0.95)';       // zip
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(1, cy - ry + 8);
  ctx.lineTo(1, fondo);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';                // elastico in fondo
  ctx.fillRect(-rx - 1, fondo - 3, rx * 2 + 2, 3);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';       // cuciture lungo la zip
  ctx.lineWidth = 0.6;
  ctx.setLineDash([1.6, 1.6]);
  ctx.beginPath();
  ctx.moveTo(-1.5, cy - ry + 9);
  ctx.lineTo(-1.5, fondo - 3);
  ctx.moveTo(3.5, cy - ry + 9);
  ctx.lineTo(3.5, fondo - 3);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';             // pieghe della stoffa
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-14, cy + 2);
  ctx.quadraticCurveTo(-9, cy + 5, -6, cy + 10);
  ctx.moveTo(14, cy - 1);
  ctx.quadraticCurveTo(10, cy + 4, 8, cy + 10);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';               // colletto
  ctx.beginPath();
  ctx.moveTo(-8, cy - ry + 3);
  ctx.lineTo(1, cy - ry + 9);
  ctx.lineTo(10, cy - ry + 3);
  ctx.lineTo(10, cy - ry + 6);
  ctx.lineTo(1, cy - ry + 12);
  ctx.lineTo(-8, cy - ry + 6);
  ctx.fill();
}

// Camicia hawaiana (l'aiutante): colore acceso con fiori
function camicia(ctx, cy, rx, ry, colore, fiori) {
  const fondo = cy + ry * 0.5;
  ctx.fillStyle = colore;
  ctx.fillRect(-rx - 1, cy - ry, rx * 2 + 2, fondo - (cy - ry));
  ctx.fillStyle = fiori;
  for (const [fx, fy] of [[-11, -14], [6, -8], [-4, 2], [12, 6], [-14, 4], [3, -18]]) {
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * 2.2, cy + fy + Math.sin(a) * 2.2, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';                  // colletto aperto
  ctx.beginPath();
  ctx.moveTo(-7, cy - ry + 4);
  ctx.lineTo(0, cy - ry + 14);
  ctx.lineTo(7, cy - ry + 4);
  ctx.fill();
  ctx.fillStyle = '#f5f0e6';                              // bottoni
  for (const y of [-4, 4]) {
    ctx.beginPath();
    ctx.arc(0.5, cy + y, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Gilet catarifrangente da operaio: due pannelli fluo aperti sul davanti, bande argentate
function gilet(ctx, cy, rx, ry, colore) {
  const alto = cy - ry + 3;
  const fondo = cy + ry * 0.6;
  ctx.fillStyle = colore;
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(lato * 3, alto + 9);                       // scollo a V
    ctx.lineTo(lato * 9, alto);
    ctx.lineTo(lato * (rx + 1), alto + 4);
    ctx.lineTo(lato * (rx + 1), fondo);
    ctx.lineTo(lato * 3, fondo);
    ctx.closePath();
    ctx.fill();
  }
  const luce = ctx.createLinearGradient(-rx, 0, rx, 0);   // un po' di volume
  luce.addColorStop(0, 'rgba(0, 0, 0, 0.18)');
  luce.addColorStop(0.4, 'rgba(255, 255, 255, 0.15)');
  luce.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = luce;
  ctx.fillRect(-rx - 1, alto, rx * 2 + 2, fondo - alto);
  // bande catarifrangenti: due orizzontali + una per spalla
  ctx.fillStyle = '#dfe4ea';
  for (const y of [cy + 1, cy + 9]) {
    ctx.fillRect(-rx - 1, y, rx - 2, 3.2);
    ctx.fillRect(3, y, rx - 2, 3.2);
  }
  ctx.fillRect(-12, alto + 2, 3.2, cy - alto - 1);
  ctx.fillRect(9, alto + 2, 3.2, cy - alto - 1);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';             // luccichio delle bande
  ctx.fillRect(-rx + 1, cy + 1, 4, 1.2);
  ctx.fillRect(6, cy + 9, 4, 1.2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';                 // bordo dei pannelli
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-3, alto + 9);
  ctx.lineTo(-3, fondo);
  ctx.moveTo(3, alto + 9);
  ctx.lineTo(3, fondo);
  ctx.stroke();
}

// Stelline che girano sopra la testa di chi è stordito
function stelline(ctx, s, by) {
  const hy = -84 + by - 30;
  for (let i = 0; i < 3; i++) {
    const a = s.tempo * 5 + (i / 3) * Math.PI * 2;
    const x = Math.cos(a) * 20;
    const y = hy + Math.sin(a) * 5;
    const k = 0.75 + Math.sin(a) * 0.25;                 // quelle davanti sono più grandi
    ctx.fillStyle = '#ffe14d';
    ctx.strokeStyle = '#8a6a00';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const r = (p % 2 ? 2.4 : 5.5) * k;
      const b = (p / 10) * Math.PI * 2 - Math.PI / 2 + s.tempo * 3;
      ctx.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// Occhio a spirale (stordito, o fatto saltare da un'esplosione): gira piano
function spirale(ctx, s, ex, ey, lato) {
  ctx.strokeStyle = COL.pupilla;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const giro = s.tempo * 6 * lato;
  for (let k = 0; k <= 40; k++) {
    const a = giro + (k / 40) * Math.PI * 5;
    const r = 0.6 + (k / 40) * 7.5;
    const x = ex + Math.cos(a) * r, y = ey + Math.sin(a) * r;
    if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// Giubbotto antiproiettile grigio-blu con tasche e strappi di velcro
function giubbottoAntiproiettile(ctx, cy, rx, ry) {
  const alto = cy - ry + 6;
  const fondo = cy + ry * 0.45;
  ctx.fillStyle = '#4f5d6e';
  ctx.beginPath();
  ctx.roundRect(-rx + 2, alto, rx * 2 - 4, fondo - alto, 5);
  ctx.fill();
  ctx.strokeStyle = '#2b333d';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#3e4a58';                              // tasche
  ctx.fillRect(-13, cy - 4, 9, 7);
  ctx.fillRect(4, cy - 4, 9, 7);
  ctx.fillStyle = '#7a8796';                              // velcro
  ctx.fillRect(-12, cy - 13, 24, 3);
}

// Lo "scudo" dietro la testa, con il bordo chiaro tipico degli scarafaggi
function pronoto(ctx, by) {
  const y = -68 + by;
  const g = ctx.createLinearGradient(0, y - 9, 0, y + 9);
  g.addColorStop(0, COL.pronotoA);
  g.addColorStop(1, COL.pronotoB);
  ctx.fillStyle = g;
  ellisse(ctx, 0, y, 22, 9);
  ctx.fill();
  ctx.strokeStyle = COL.bordoPronoto;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, y, 21, 8, 0, Math.PI * 0.05, Math.PI * 0.95);
  ctx.stroke();
  // puntinatura della corazza e riflesso
  ctx.fillStyle = 'rgba(40, 18, 5, 0.35)';
  for (const [dx, dy] of [[-12, -2], [-6, -4], [5, -3], [11, -1], [-2, 1], [8, 2]]) {
    ellisse(ctx, dx, y + dy, 0.8, 0.6);
    ctx.fill();
  }
  riflesso(ctx, -9, y - 3.5, 6, 1.8, -0.1, 0.4);
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 1.8;
  ellisse(ctx, 0, y, 22, 9);
  ctx.stroke();
}

function testa(ctx, s, by) {
  // la testa segue un po' lo sguardo (sguardo in coordinate mondo -> locali con verso)
  const festa = !s.morto && s.festa > 0;
  const hx = s.sguardo.x * s.verso * 2;
  const hy = -84 + by + s.sguardo.y * 1.5 - (festa ? 2 : 0);

  const g = ctx.createRadialGradient(hx - 5, hy - 5, 1, hx, hy, 19);
  g.addColorStop(0, COL.corpoLuce);
  g.addColorStop(0.6, COL.testa);
  g.addColorStop(1, COL.corpoOmbra);
  ctx.fillStyle = g;
  ellisse(ctx, hx, hy, 17, 14);
  ctx.fill();
  // volume: ombra sotto il "mento", riflesso lucido sulla fronte, contorno a inchiostro
  ctx.save();
  ellisse(ctx, hx, hy, 17, 14);
  ctx.clip();
  ctx.fillStyle = 'rgba(45, 18, 4, 0.28)';
  ellisse(ctx, hx + 3, hy + 13, 17, 7);
  ctx.fill();
  ctx.restore();
  riflesso(ctx, hx - 8, hy - 8, 4, 2.2, -0.5, 0.45);
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 2;
  ellisse(ctx, hx, hy, 17, 14);
  ctx.stroke();
  // mandibole piccole ai lati della bocca (dettaglio da insetto)
  ctx.strokeStyle = COL.inchiostro;
  ctx.fillStyle = COL.scuro;
  ctx.lineWidth = 1;
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + lato * 8, hy + 8);
    ctx.quadraticCurveTo(hx + lato * 11, hy + 13, hx + lato * 6.5, hy + 14.5);
    ctx.quadraticCurveTo(hx + lato * 8, hy + 11, hx + lato * 6, hy + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  antenne(ctx, s, hx, hy);

  // bocca con un dente solo, storto (da morto: lingua di fuori)
  const my = hy + 9;
  if (festa) {
    // LÜ-LÜ-LÜÜÜ: prima bocca aperta con la lingua che batte (~8 volte al secondo, come le sillabe),
    // poi la bocca si stringe a "ü" per la nota tenuta
    const trascorso = CONFIG.festa.durata - s.festa;
    ctx.fillStyle = '#2a0f06';
    if (trascorso < 0.48) {
      ellisse(ctx, hx + 1, my + 1.5, 6.5, 5);
      ctx.fill();
      ctx.fillStyle = '#e0727a';
      ellisse(ctx, hx + 1, my + 1 - Math.abs(Math.sin(trascorso * Math.PI * 8.3)) * 3, 3.2, 2);
      ctx.fill();
    } else {
      ellisse(ctx, hx + 1, my + 2, 4, 4.8);
      ctx.fill();
      ctx.strokeStyle = COL.corpoOmbra;                  // labbra a cerchio
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.fillStyle = COL.occhio;                          // il dentino resta in vista
    ctx.fillRect(hx - 2, my - 3.5, 3.6, 3.5);
  } else if (s.costume.ghigno && !s.morto) {
    // ghigno storto: sale da un lato solo, due denti in vista
    ctx.fillStyle = '#2a0f06';
    ctx.beginPath();
    ctx.moveTo(hx - 7, my + 1);
    ctx.quadraticCurveTo(hx + 2, my + 6, hx + 11, my - 4);
    ctx.quadraticCurveTo(hx + 3, my + 1.5, hx - 7, my + 1);
    ctx.fill();
    ctx.fillStyle = COL.occhio;
    ctx.fillRect(hx + 1, my - 0.5, 2.8, 2.8);
    ctx.fillRect(hx + 5.5, my - 2.2, 2.6, 2.6);
    ctx.strokeStyle = COL.corpoOmbra;                    // fossetta del ghigno
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(hx + 12, my - 4, 2.2, -0.6, 1.2);
    ctx.stroke();
  } else if (s.costume.sorrisone && !s.morto) {
    // sorrisone a trentadue denti... anzi tre, ben distanziati
    ctx.fillStyle = '#2a0f06';
    ctx.beginPath();
    ctx.moveTo(hx - 9, my - 2);
    ctx.quadraticCurveTo(hx + 1, my + 9, hx + 11, my - 2);
    ctx.quadraticCurveTo(hx + 1, my + 2, hx - 9, my - 2);
    ctx.fill();
    ctx.fillStyle = COL.occhio;
    for (const dx of [-5, 1.5, 7]) ctx.fillRect(hx + dx, my - 1.5, 3, 3.4);
  } else if (s.costume.ciglia && !s.morto) {
    // boccuccia col rossetto (stretta e offesa quando è arrabbiata; la Sciura la storce, sprezzante)
    ctx.fillStyle = '#c8344a';
    if (s.costume.sprezzante && s.espressione !== 'arrabbiata') ellisse(ctx, hx + 4, my, 4, 1.8, -0.3);
    else ellisse(ctx, hx + 1, my + 1, s.espressione === 'arrabbiata' ? 3 : 4.5, s.espressione === 'arrabbiata' ? 1.6 : 2.4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 140, 150, 0.35)';         // guance rosate
    for (const lato of [-1, 1]) {
      ellisse(ctx, hx + lato * 12, hy + 4, 4, 2.5);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = COL.pupilla;
    ellisse(ctx, hx + 1, my, 6, 2.2);
    ctx.fill();
    ctx.fillStyle = COL.occhio;
    ctx.fillRect(hx - 2, my - 0.5, 3.6, 5);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(hx - 2, my - 0.5, 3.6, 5);
  }
  if (s.morto) {
    ctx.fillStyle = '#e0727a';
    ellisse(ctx, hx + 4, my + 3, 2.5, 3.5);
    ctx.fill();
  }

  const c = s.costume;
  if (!s.morto && !festa) {
    if (c.stuzzicadenti) stuzzicadenti(ctx, s, hx, my);
    if (c.sigaro) sigaro(ctx, s, hx, my);
  }

  // occhioni sporgenti: la parte più comica
  for (const lato of [-1, 1]) occhio(ctx, s, hx + lato * 9.5, hy - 7, lato);
  if (!s.morto) {
    if (c.occhiaie) occhiaie(ctx, hx, hy);
    if (c.monociglio) monociglio(ctx, s, hx, hy);
    if (c.vena) vena(ctx, s, hx, hy);
  }

  if (c.occhiali && !s.morto) occhiali(ctx, hx, hy - 6);
  if (c.cappellino) cappellino(ctx, hx, hy, c.cappellino);
  if (c.elmetto) elmetto(ctx, hx, hy);
  if (c.casco) casco(ctx, hx, hy, c.cascoColore);
  if (c.fiocco) fiocco(ctx, hx, hy, c.fiocco);
  if (c.specchietto) specchietto(ctx, hx, hy);
  if (c.ciuffo) ciuffo(ctx, hx, hy);
  if (c.cuffietta) cuffietta(ctx, hx, hy);
  if (c.occhialiFronte) occhialiFronte(ctx, hx, hy);
  if (!s.morto && (s.sbuffo > 0 || s.furiosa > 0)) sbuffi(ctx, s, hx, hy);
  if (!s.morto && s.furia > 0) segnoFuria(ctx, s, hx, hy);
}

// ---------- dettagli della faccia degli antipatici ----------

// stuzzicadenti all'angolo della bocca (il Viscido): dondola
function stuzzicadenti(ctx, s, hx, my) {
  const a = -0.35 + Math.sin(s.tempo * 2.5) * 0.15;
  ctx.strokeStyle = '#e8d2a0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hx + 8, my - 1);
  ctx.lineTo(hx + 8 + Math.cos(a) * 13, my - 1 + Math.sin(a) * 13);
  ctx.stroke();
}

// sigaro acceso (il Riccone), col fumo che sale
function sigaro(ctx, s, hx, my) {
  ctx.save();
  ctx.translate(hx + 7, my + 1);
  ctx.rotate(-0.15);
  ctx.fillStyle = '#6b3f1d';
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(0, -2.2, 15, 4.4, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c9a227';                                // anello dorato
  ctx.fillRect(3, -2.2, 2.2, 4.4);
  ctx.fillStyle = Math.sin(s.tempo * 6) > 0 ? '#ff7a2e' : '#e0532a';   // brace
  ctx.fillRect(14, -2, 2, 4);
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const f = (s.tempo * 0.6 + i / 3) % 1;
    ctx.fillStyle = `rgba(200, 200, 200, ${0.35 * (1 - f)})`;
    ellisse(ctx, hx + 23 + Math.sin(s.tempo * 2 + i) * 3, my - 2 - f * 22, 2 + f * 4, 2 + f * 3);
    ctx.fill();
  }
}

// occhiaie viola (il Dottore losco)
function occhiaie(ctx, hx, hy) {
  ctx.strokeStyle = 'rgba(80, 35, 70, 0.6)';
  ctx.lineWidth = 2.2;
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(hx + lato * 9.5, hy - 6, 11.5, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }
}

// un sopracciglio solo, lungo e aggrottato (il Bullo)
function monociglio(ctx, s, hx, hy) {
  const y = hy - 19 - (s.colpo > 0 ? 1 : 0);
  ctx.strokeStyle = '#1b1009';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - 20, y - 3);
  ctx.quadraticCurveTo(hx - 8, y - 1, hx, y + 4);
  ctx.quadraticCurveTo(hx + 8, y - 1, hx + 20, y - 3);
  ctx.stroke();
}

// vena che pulsa sulla tempia (il Caporale; più grossa quando urla)
function vena(ctx, s, hx, hy) {
  const k = 1 + (s.urla > 0 ? 0.4 : 0) + Math.sin(s.tempo * 9) * 0.12;
  ctx.strokeStyle = '#9b2f6b';
  ctx.lineWidth = 1.8 * k;
  ctx.beginPath();
  ctx.moveTo(hx + 15, hy + 4);
  ctx.quadraticCurveTo(hx + 11, hy + 1, hx + 15, hy - 2);
  ctx.quadraticCurveTo(hx + 18, hy - 5, hx + 14, hy - 7);
  ctx.stroke();
}

// ciuffo con la brillantina (il Viscido)
function ciuffo(ctx, hx, hy) {
  ctx.fillStyle = '#1a1410';
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(hx - 15, hy - 8);
  ctx.quadraticCurveTo(hx - 14, hy - 22, hx, hy - 25);
  ctx.quadraticCurveTo(hx + 14, hy - 28, hx + 20, hy - 18);
  ctx.quadraticCurveTo(hx + 12, hy - 22, hx + 9, hy - 15);
  ctx.quadraticCurveTo(hx - 2, hy - 18, hx - 15, hy - 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';             // lucido della brillantina
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(hx - 9, hy - 18);
  ctx.quadraticCurveTo(hx + 2, hy - 25, hx + 13, hy - 22);
  ctx.stroke();
}

// cuffietta bianca con la riga azzurra (l'Infermiera)
function cuffietta(ctx, hx, hy) {
  ctx.fillStyle = '#f6f6f2';
  ctx.strokeStyle = '#9aa7ad';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(hx - 11, hy - 13);
  ctx.lineTo(hx - 8, hy - 25);
  ctx.lineTo(hx + 8, hy - 25);
  ctx.lineTo(hx + 11, hy - 13);
  ctx.quadraticCurveTo(hx, hy - 16, hx - 11, hy - 13);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5aa9c9';
  ctx.fillRect(hx - 9.5, hy - 19, 19, 2.5);
}

// occhiali da sole tirati su sulla fronte (la Sciura)
function occhialiFronte(ctx, hx, hy) {
  ctx.fillStyle = '#121214';
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(hx + lato * 8 - 7, hy - 23, 14, 7, 3.5);
    ctx.fill();
  }
  ctx.strokeStyle = '#121214';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hx - 1, hy - 20);
  ctx.lineTo(hx + 1, hy - 20);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 1;
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + lato * 8 - 4, hy - 19);
    ctx.lineTo(hx + lato * 8 - 1, hy - 21.5);
    ctx.stroke();
  }
}

// sbuffi di vapore dalla testa (l'Infermiera quando sbuffa o è furiosa)
function sbuffi(ctx, s, hx, hy) {
  for (const lato of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const f = (s.tempo * 1.8 + i / 3 + (lato > 0 ? 0.5 : 0)) % 1;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.65 * (1 - f)})`;
      ellisse(ctx, hx + lato * (17 + f * 10), hy - 8 - f * 16, 3 + f * 4, 2.5 + f * 3);
      ctx.fill();
    }
  }
  if (s.furiosa > 0) {                                      // guance rosse di rabbia
    ctx.fillStyle = 'rgba(230, 40, 30, 0.35)';
    for (const lato of [-1, 1]) {
      ellisse(ctx, hx + lato * 12, hy + 4, 4.5, 3);
      ctx.fill();
    }
  }
}

// segno di rabbia sopra la testa: in furia per le urla del Caporale
function segnoFuria(ctx, s, hx, hy) {
  const k = 1 + Math.abs(Math.sin(s.tempo * 8)) * 0.25;
  ctx.save();
  ctx.translate(hx + 17, hy - 26);
  ctx.scale(k, k);
  ctx.strokeStyle = '#e8261c';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(2, -5);
    ctx.quadraticCurveTo(2, -2, 5, -2);
    ctx.stroke();
  }
  ctx.restore();
}

// Fiocco in testa (la signora)
function fiocco(ctx, hx, hy, colore) {
  ctx.fillStyle = colore;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + 4, hy - 13);
    ctx.quadraticCurveTo(hx + 4 + lato * 9, hy - 24, hx + 4 + lato * 10, hy - 12);
    ctx.quadraticCurveTo(hx + 4 + lato * 6, hy - 9, hx + 4, hy - 13);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(hx + 4, hy - 13, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// Specchietto frontale da dottore
function specchietto(ctx, hx, hy) {
  ctx.strokeStyle = '#3d4148';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(hx, hy - 6, 17, 12, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  const g = ctx.createRadialGradient(hx - 2, hy - 20, 1, hx, hy - 18, 7);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#9aa3ab');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(hx, hy - 18, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a6068';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// Casco da cantiere: giallo (scavatori) o bianco (il Caporale, da capo)
const CASCHI = {
  '#f2c230': ['#7a5a0a', '#e0ad1c', '#d19c10'],
  '#f4f1ea': ['#7d786a', '#ddd8ca', '#cbc5b5'],
};
function casco(ctx, hx, hy, colore = '#f2c230') {
  const [bordo, tesa, costola] = CASCHI[colore] || CASCHI['#f2c230'];
  ctx.fillStyle = colore;
  ctx.strokeStyle = bordo;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(hx, hy - 12, 18, 14, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = tesa;                              // tesa
  ctx.beginPath();
  ctx.ellipse(hx, hy - 12, 22, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = costola;                           // costola centrale
  ctx.fillRect(hx - 2, hy - 26, 4, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(hx - 8, hy - 20, 4, 2.5, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

// Elmetto militare verde, calato sugli occhi
function elmetto(ctx, hx, hy) {
  ctx.fillStyle = '#5b6b3a';
  ctx.strokeStyle = '#1f2810';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(hx, hy - 12, 19, 14, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4a5830';                         // tesa
  ctx.beginPath();
  ctx.ellipse(hx, hy - 12, 22, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';       // riflesso
  ctx.beginPath();
  ctx.ellipse(hx - 7, hy - 20, 5, 3, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

function occhiali(ctx, hx, y) {
  ctx.fillStyle = '#121214';
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(hx + lato * 9.5 - 10, y - 6, 20, 12, 5);
    ctx.fill();
  }
  ctx.strokeStyle = '#121214';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hx - 1, y - 3);
  ctx.lineTo(hx + 1, y - 3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';      // riflesso
  ctx.lineWidth = 1.5;
  for (const lato of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(hx + lato * 9.5 - 5, y - 2);
    ctx.lineTo(hx + lato * 9.5 - 1, y - 4);
    ctx.stroke();
  }
}

// Cappellino calato sugli occhi, visiera verso dove guarda
function cappellino(ctx, hx, hy, colore) {
  ctx.fillStyle = colore;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(hx, hy - 12, 17, 11, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(hx + 8, hy - 12, 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.arc(hx, hy - 23, 2, 0, Math.PI * 2);
  ctx.fill();
}

// Antenne affusolate (grosse alla base, sottilissime in punta) con un po' di inerzia:
// s.antenneLag (animaScarafaggio) le fa restare indietro quando si muove e rimbalzare quando si ferma
function antenne(ctx, s, hx, hy) {
  const mov = s.morto ? 0 : s.velRel;
  const lag = (s.antenneLag || 0) * s.verso;
  for (const lato of [-1, 1]) {
    const bx = hx + lato * 4, bY = hy - 13;
    const ondeggia = Math.sin(s.tempo * 1.8 + lato * 1.3) * (5 + mov * 6);
    const tx = bx + lato * 20 + ondeggia - mov * 12 + lag;  // in corsa restano indietro
    const ty = bY - 62 + Math.cos(s.tempo * 2.4 + lato) * 3 + mov * 8 + Math.abs(lag) * 0.4;
    const cx = bx + lato * 3 + lag * 0.3, cy = bY - 40;
    // lungo la curva: punti e normali, poi un poligono che si assottiglia
    const sx = [], dx = [];
    const N = 14;
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t;
      const x = u * u * bx + 2 * u * t * cx + t * t * tx;
      const y = u * u * bY + 2 * u * t * cy + t * t * ty;
      const ddx = 2 * u * (cx - bx) + 2 * t * (tx - cx);
      const ddy = 2 * u * (cy - bY) + 2 * t * (ty - cy);
      const l = Math.hypot(ddx, ddy) || 1;
      const w = 1.5 * (1 - t) + 0.35;
      sx.push([x - (ddy / l) * w, y + (ddx / l) * w]);
      dx.push([x + (ddy / l) * w, y - (ddx / l) * w]);
    }
    ctx.fillStyle = COL.antenna;
    ctx.beginPath();
    ctx.moveTo(sx[0][0], sx[0][1]);
    for (const p of sx) ctx.lineTo(p[0], p[1]);
    for (let i = dx.length - 1; i >= 0; i--) ctx.lineTo(dx[i][0], dx[i][1]);
    ctx.closePath();
    ctx.fill();
    // attaccatura: piccolo anello
    giuntura(ctx, bx, bY, 2, COL.scuro);
  }
}

function occhio(ctx, s, ex, ey, lato) {
  const r = 11;
  ctx.save();
  const g = ctx.createRadialGradient(ex - 2.5, ey - 3, 1, ex, ey, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#e2dccd');
  ctx.fillStyle = g;
  ellisse(ctx, ex, ey, r, r);
  ctx.fill();

  if (s.morto ? s.mortoEsplosione : s.stordito > 0) {
    spirale(ctx, s, ex, ey, lato);
    ctx.restore();
    ctx.strokeStyle = 'rgba(70, 40, 20, 0.6)';
    ctx.lineWidth = 1;
    ellisse(ctx, ex, ey, r, r);
    ctx.stroke();
    return;
  }
  if (s.morto) {
    // occhi a X
    ctx.strokeStyle = COL.pupilla;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ex - 4.5, ey - 4.5);
    ctx.lineTo(ex + 4.5, ey + 4.5);
    ctx.moveTo(ex + 4.5, ey - 4.5);
    ctx.lineTo(ex - 4.5, ey + 4.5);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(70, 40, 20, 0.6)';
    ctx.lineWidth = 1;
    ellisse(ctx, ex, ey, r, r);
    ctx.stroke();
    return;
  }

  ctx.clip();
  const festa = s.festa > 0;
  const arrabbiata = s.espressione === 'arrabbiata';
  // in festa: occhi socchiusi beati; arrabbiata: occhiataccia; il marpione ha gli occhi spalancati
  // antipatici: la Sciura guarda dall'alto in basso, il Viscido e il Dottore losco socchiudono gli occhi
  const c = s.costume;
  const socchiusi = c.sprezzante ? 0.6 : c.ghigno ? 0.52 : c.occhiaie ? 0.58 : null;
  const chiusa = festa ? 0.5 : arrabbiata ? 0.45 : c.sorrisone ? 0.08
    : (s.battito > 0 ? 1 : socchiusi !== null ? Math.max(socchiusi, s.palpebra) : s.palpebra);
  // pupilla con riflesso
  const px = ex + s.sguardo.x * s.verso * 5;
  const py = ey + s.sguardo.y * 4 + 1.5;
  // ombra della palpebra sul bulbo (profondità)
  ctx.fillStyle = 'rgba(120, 80, 40, 0.18)';
  ellisse(ctx, ex, ey - r * 0.55, r, r * 0.6);
  ctx.fill();
  // iride, pupilla, due riflessi
  ctx.fillStyle = COL.iride;
  ellisse(ctx, px, py, 5.4, 5.8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 150, 0.35)';
  ellisse(ctx, px + 1, py + 2, 3.2, 2.4);
  ctx.fill();
  ctx.fillStyle = COL.pupilla;
  ellisse(ctx, px, py, 3.3, 3.6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ellisse(ctx, px + 1.8, py + 1.9, 0.8, 0.8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ellisse(ctx, px - 1.3, py - 1.7, 1.3, 1.3);
  ctx.fill();

  // palpebra che scende dall'alto
  const yb = ey - r + 2 * r * chiusa;
  ctx.fillStyle = COL.palpebra;
  ctx.beginPath();
  ctx.moveTo(ex - r - 1, ey - r - 1);
  ctx.lineTo(ex + r + 1, ey - r - 1);
  ctx.lineTo(ex + r + 1, yb);
  ctx.quadraticCurveTo(ex, yb + 2.5, ex - r - 1, yb);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COL.corpoOmbra;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(ex - r - 1, yb);
  ctx.quadraticCurveTo(ex, yb + 2.5, ex + r + 1, yb);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(70, 40, 20, 0.6)';
  ctx.lineWidth = 1;
  ellisse(ctx, ex, ey, r, r);
  ctx.stroke();

  // ciglia lunghe (la signora)
  if (s.costume.ciglia) {
    const yb2 = ey - r + 2 * r * chiusa;
    ctx.strokeStyle = '#1b1009';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 3; k++) {
      const bx = ex + lato * (2 + k * 3.5);
      ctx.beginPath();
      ctx.moveTo(bx, yb2 + 1);
      ctx.quadraticCurveTo(bx + lato * 3, yb2 - 3, bx + lato * (5 + k), yb2 - 5 + k * 1.5);
      ctx.stroke();
    }
  }
  if (c.monociglio) return;                     // il Bullo ha un sopracciglio solo (disegnato a parte)
  // sopracciglio: più assonnato = più cadente verso l'esterno; arrabbiata = puntato verso il centro;
  // la Sciura ne alza uno, sprezzante
  const alzato = c.sprezzante && !arrabbiata && lato < 0;
  const sy = ey - r - 0.5 - (1 - s.palpebra) * 2 - (alzato ? 4 : 0);
  const cade = arrabbiata || s.furiosa > 0 ? -8 : alzato ? 5 : c.ghigno ? -3 : (s.palpebra - 0.4) * 8;
  ctx.strokeStyle = COL.antenna;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(ex - lato * 5, sy - cade * 0.5);
  ctx.lineTo(ex + lato * 7, sy + cade * 0.5);
  ctx.stroke();
}

// Zampe anteriori usate come braccia, che impugnano l'arma (vedi disegnoArmi.js):
// la sinistra sostiene, la destra sta sul grilletto / tira l'elastico.
// Da annoiato il braccio destro molla e si gratta la testa.
function braccia(ctx, s, by, passo, mov) {
  if (s.colpoMischia > 0 && s.mischia) return bracciaMischia(ctx, s, by);
  // direzione dell'arma in coordinate locali (il disegno è specchiato con verso)
  let ax = 0.85, ay = 0.5;                               // a riposo: arma abbassata
  if (s.mira) { ax = s.mira.x * s.verso; ay = s.mira.y; }
  const m = Math.hypot(ax, ay) || 1;
  ax /= m;
  ay /= m;
  const ang = Math.atan2(ay, ax);

  const rinculo = s.arma.rinculo;
  const tensione = 1 - rinculo;                          // fionda: 1 = elastico tirato
  const ondeggia = passo * 2 * mov;
  const px = 4, py = -53 + by + ondeggia;                // perno all'altezza del petto
  const dist = 20 - rinculo * 5;                         // il rinculo spinge indietro
  const gx = px + ax * dist, gy = py + ay * dist;        // impugnatura

  disegnaArma(ctx, s.arma.tipo, gx, gy, ang, tensione, rinculo);

  // punti delle mani: dalle coordinate dell'arma a quelle del corpo
  const D = ARMI_DISEGNO[s.arma.tipo];
  const c = Math.cos(ang), sn = Math.sin(ang);
  const suArma = ([u, v]) => ({
    x: gx + (u * c - v * sn) * SCALA_ARMA,
    y: gy + (u * sn + v * c) * SCALA_ARMA,
  });
  const manoSx = suArma(D.manoSx(tensione));
  const presa = suArma(D.manoDx(tensione));

  // mano destra: sull'arma, oppure a grattarsi la testa
  const t = s.grattata;
  const gr = Math.sin(s.tempo * 14) * 2;
  const manoDx = { x: lerp(presa.x, 20 + gr, t), y: lerp(presa.y, -95 + by, t) };
  const gomitoDx = {
    x: lerp((16 + manoDx.x) / 2 + 6, 28, t),
    y: lerp(Math.max(-58 + by, manoDx.y) + 7, -76 + by, t),
  };

  const manica = ['tuta', 'camicia'].includes(s.costume.maglia) ? s.costume.colore : null;
  braccio(ctx, -16, -58 + by, (-16 + manoSx.x) / 2 - 4, Math.max(-58 + by, manoSx.y) + 8,
    manoSx.x, manoSx.y, -1, manica);
  braccio(ctx, 16, -58 + by, gomitoDx.x, gomitoDx.y, manoDx.x, manoDx.y, 1, manica);
}

// Fendente con l'arma corpo a corpo (mischia.js): la destra fa girare l'arma ad arco dalla spalla,
// con la scia; la sinistra sul fianco. L'arma da fuoco intanto è in tasca.
function bracciaMischia(ctx, s, by) {
  const M = CONFIG.mischia[s.mischia];
  const t = 1 - Math.max(0, s.colpoMischia) / M.durata;   // 0 → 1
  const fatto = 1 - (1 - t) * (1 - t);                      // parte veloce e rallenta
  const mira = Math.atan2(Math.sin(s.angoloMischia || 0), Math.cos(s.angoloMischia || 0) * s.verso);
  const lato = s.latoMischia || 1;
  const da = mira - lato * 1.5, a = mira + lato * 1.5;
  const ang = da + (a - da) * fatto;
  const sx = 14, sy = -58 + by;                            // spalla
  const hx = sx + Math.cos(ang) * 24, hy = sy + Math.sin(ang) * 22;
  const L = LUNGHEZZA_MISCHIA[s.mischia];
  disegnaScia(ctx, s.mischia, sx, sy, 26, 24 + L, da, ang, 1 - t * 0.6);
  braccio(ctx, -16, -58 + by, -27, -46 + by, -17, -35 + by, -1, null);
  disegnaArmaMischia(ctx, s.mischia, hx, hy, ang);
  braccio(ctx, 16, sy, (sx + hx) / 2 + Math.cos(ang + lato * 1.2) * 6, (sy + hy) / 2 + 6, hx, hy, 1, null);
}

// Braccia senza arma (da morto: si agitano)
function bracciaLibere(ctx, by, passo, mov, costume) {
  const manica = costume.maglia === 'tuta' ? costume.colore : null;
  for (const lato of [-1, 1]) {
    const agita = Math.sin(passo * 3 + lato) * 6 * mov;
    braccio(ctx, lato * 16, -58 + by, lato * 28, -48 + by + agita,
      lato * 24, -34 + by - agita, lato, manica);
  }
}

// Braccia degli NPC: tengono il loro oggetto o gesticolano (coordinate locali: +x = davanti)
function bracciaNpc(ctx, s, by, passo, mov) {
  const c = s.costume;
  const manica = ['tuta', 'completo', 'divisa', 'camicia'].includes(c.maglia) ? c.colore
    : c.maglia === 'camice' ? '#f2f3f1' : null;
  const sh = -58 + by;                                       // spalle
  const osc = passo * 4 * mov;
  if (s.inMano === 'scatolaLancio') {
    // il Bullo: scatolone davanti alla pancia, poi su sopra la testa (s.colpo) e via; dopo, pugni sui fianchi
    if (s.vuoto > 0) {
      braccio(ctx, -16, sh, -28, sh + 8, -21, sh + 22, -1, manica);
      braccio(ctx, 16, sh, 29, sh + 8, 22, sh + 22, 1, manica);
      return;
    }
    const t = s.colpo || 0;
    const bx = lerp(16, 2, t), byy = lerp(-46, -122, t) + by;
    if (t > 0.3) {
      braccio(ctx, -16, sh, -20, sh - 18, bx - 16, byy + 12, -1, manica);
      braccio(ctx, 16, sh, 26, sh - 18, bx + 16, byy + 12, 1, manica);
      scatolone(ctx, bx, byy);
    } else {
      scatolone(ctx, bx, byy);
      braccio(ctx, -16, sh, -8, sh + 16, -4, byy + 2, -1, manica);
      braccio(ctx, 16, sh, 32, sh + 12, 36, byy + 2, 1, manica);
    }
  } else if (s.inMano === 'megafono') {
    // il Caporale: una mano sul fianco; il megafono giù, o alla bocca quando urla
    braccio(ctx, -16, sh, -27, sh + 12, -17, sh + 23, -1, manica);
    const urla = s.urla > 0;
    const mx = urla ? 9 : 24, my = (urla ? -74 : -34) + by, ang = urla ? -0.08 : 1.25;
    const presa = { x: mx + Math.cos(ang) * 7 - Math.sin(ang) * 6, y: my + Math.sin(ang) * 7 + Math.cos(ang) * 6 };
    braccio(ctx, 16, sh, 30, sh + (urla ? 4 : 12), presa.x, presa.y, 1, manica);
    megafono(ctx, mx, my, ang, urla ? s.tempo : null);
  } else if (s.inMano === 'siringa') {
    // il Dottore losco: siringone puntato in su, minaccioso; affondo quando punge o cura (s.colpo)
    const t = s.colpo || 0;
    braccio(ctx, -16, sh, -24, sh + 10, -8, sh + 16, -1, manica);           // mano che si sfrega il mento... quasi
    const hx = 22 + t * 12, hy = (s.chino ? -36 : -60 + t * 10) + by;
    const ang = s.chino ? 0.6 : lerp(-1.05, 0.15, t);
    siringa(ctx, hx, hy, ang);
    braccio(ctx, 16, sh, 28, sh + 12, hx, hy, 1, manica);
  } else if (s.inMano === 'cartelline') {
    // l'Infermiera: pila di cartelline sottobraccio, la destra lancia (s.colpo = braccio teso)
    pilaCartelline(ctx, -14, -50 + by);
    braccio(ctx, -16, sh, -26, sh + 8, -16, sh + 14, -1, manica);
    const t = s.colpo || 0;
    const hx = lerp(20, 40, t), hy = lerp(-42, -66, t) + by;
    braccio(ctx, 16, sh, lerp(28, 30, t), lerp(sh + 12, sh - 6, t), hx, hy, 1, manica);
    if (t < 0.3) cartellina(ctx, hx + 2, hy - 2, 0.3);
  } else if (s.inMano === 'mazzetta') {
    // il Riccone: mano sul fianco, nell'altra la mazzetta di banconote (la sventola quando paga)
    braccio(ctx, -16, sh, -27, sh + 12, -17, sh + 23, -1, manica);
    const paga = s.colpo > 0;
    const sv = paga ? Math.sin(s.tempo * 16) * 5 : Math.sin(s.tempo * 2) * 1.5;
    const hx = 26, hy = (paga ? -90 : -50) + by + sv;
    braccio(ctx, 16, sh, 32, sh + (paga ? -8 : 10), hx, hy, 1, manica);
    mazzetta(ctx, hx, hy - 3, paga ? Math.sin(s.tempo * 16) * 0.3 : 0);
    if (c.orologio) orologio(ctx, hx - 4, hy + 6);
  } else if (c.ghigno && !s.inMano) {
    // il Viscido: si sfrega le mani; col bottino tiene il sacchetto delle tue monete
    const sf = Math.sin(s.tempo * 16) * 2.5;
    if (s.carica) {
      braccio(ctx, -16, sh, -26, sh + 12, -18, sh + 22, -1, manica);
      braccio(ctx, 16, sh, 30, sh + 4, 26, sh - 8, 1, manica);
      sacchetto(ctx, 28, sh - 16);
    } else {
      braccio(ctx, -16, sh, -6, sh + 16, 6 + sf, -46 + by, -1, manica);
      braccio(ctx, 16, sh, 24, sh + 14, 10 - sf, -44 + by, 1, manica);
    }
  } else if (s.inMano === 'borsetta') {
    braccio(ctx, -16, sh, -27, sh + 12, -17, sh + 23, -1, manica);           // mano sul fianco
    // la borsetta: giù davanti; durante la borsettata gira sopra la testa e cala in avanti
    let ang = 1.25;
    if (s.colpo > 0) {
      const t = s.colpo;
      ang = t < 0.5 ? 1.25 + (-2.0 - 1.25) * (t / 0.5) : -2.0 + 2.4 * ((t - 0.5) / 0.5);
    }
    const hx = 16 + Math.cos(ang) * 28, hy = sh + Math.sin(ang) * 28;
    braccio(ctx, 16, sh, 16 + Math.cos(ang - 0.4) * 15, sh + Math.sin(ang - 0.4) * 15, hx, hy, 1, manica);
    borsetta(ctx, hx, hy, s.colpo > 0 ? ang - 1.25 : Math.sin(s.tempo * 2) * 0.12);
  } else if (s.inMano === 'scatola') {
    scatolone(ctx, 16, -46 + by);
    braccio(ctx, -16, sh, -8, sh + 16, -4, -44 + by, -1, manica);
    braccio(ctx, 16, sh, 32, sh + 12, 36, -44 + by, 1, manica);
  } else if (s.inMano === 'cartellina') {
    // cartellina nella destra, la sinistra indica avanti (dà ordini)
    const punta = Math.sin(s.tempo * 3) * 3;
    braccio(ctx, -16, sh, 2, sh - 4, 28, sh - 14 + punta, -1, manica);
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(14, -66 + by, 18, 24);
    ctx.fillStyle = '#f6f2e6';
    ctx.fillRect(16, -62 + by, 14, 18);
    ctx.fillStyle = 'rgba(40, 40, 40, 0.5)';
    for (let y = -58; y < -46; y += 4) ctx.fillRect(18, y + by, 10, 1);
    ctx.fillStyle = '#9aa1a9';
    ctx.fillRect(19, -68 + by, 8, 4);
    braccio(ctx, 16, sh, 26, sh + 10, 22, -50 + by, 1, manica);
  } else if (s.inMano === 'cassetta') {
    if (s.chino) {                                           // cura: cassetta a terra, mani sul paziente
      cassetta(ctx, 40, -10);
      braccio(ctx, -16, sh, 4, sh + 14, 30, -26 + by, -1, manica);
      braccio(ctx, 16, sh, 30, sh + 12, 40, -22 + by, 1, manica);
    } else {
      braccio(ctx, -16, sh, -26, sh + 14 + osc, -22, sh + 30 + osc, -1, manica);
      braccio(ctx, 16, sh, 24, sh + 14, 22, -30 + by, 1, manica);
      cassetta(ctx, 22, -22 + by);
    }
  } else if (c.sorrisone) {
    // il marpione: una mano sul fianco, l'altra saluta
    braccio(ctx, -16, sh, -27, sh + 12, -17, sh + 23, -1, manica);
    const saluto = Math.sin(s.tempo * 9) * 5;
    braccio(ctx, 16, sh, 30, sh - 4, 30 + saluto, sh - 24, 1, manica);
  } else {
    // senza niente in mano (l'operaio dopo il botto): mani nei capelli... anzi sulle antenne
    braccio(ctx, -16, sh, -26, sh - 14, -10, -98 + by, -1, manica);
    braccio(ctx, 16, sh, 26, sh - 14, 10, -98 + by, 1, manica);
  }
}

// Megafono: cono con la bocca larga in avanti e il manico; quando urla escono le onde (tempo != null)
function megafono(ctx, x, y, ang, tempo) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = '#3d4148';                                // manico
  ctx.fillRect(6, 3, 4, 9);
  const g = ctx.createLinearGradient(0, -10, 0, 10);
  g.addColorStop(0, '#fff3d6');
  g.addColorStop(0.5, '#f0c94a');
  g.addColorStop(1, '#c8952a');
  ctx.fillStyle = g;
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -3.5);
  ctx.lineTo(26, -11);
  ctx.lineTo(26, 11);
  ctx.lineTo(0, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8e2d2';                                // bocca larga
  ellisse(ctx, 26, 0, 3.5, 11);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d23a2e';                                // striscia rossa
  ctx.fillRect(9, -6, 3, 12);
  if (tempo !== null) {
    ctx.strokeStyle = 'rgba(255, 245, 200, 0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const f = (tempo * 3 + i / 3) % 1;
      ctx.beginPath();
      ctx.arc(30 + f * 22, 0, 6 + f * 12, -0.7, 0.7);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Siringone del Dottore losco: cilindro con liquido verdognolo, stantuffo, ago lungo (ang = verso l'ago)
function siringa(ctx, x, y, ang) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 1.2;
  ctx.fillStyle = '#c9ced3';                                // stantuffo
  ctx.fillRect(-16, -1.5, 9, 3);
  ctx.fillRect(-18, -5, 2.5, 10);
  ctx.fillStyle = 'rgba(230, 240, 245, 0.85)';              // cilindro
  ctx.beginPath();
  ctx.roundRect(-8, -5, 24, 10, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 210, 60, 0.85)';               // liquido losco
  ctx.fillRect(-3, -3.6, 18, 7.2);
  ctx.strokeRect(-8, -5, 24, 10);
  ctx.strokeStyle = 'rgba(60, 60, 60, 0.6)';                // tacche
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-2 + i * 5, -5);
    ctx.lineTo(-2 + i * 5, -2);
    ctx.stroke();
  }
  ctx.fillStyle = '#9aa3ab';                                // ago
  ctx.fillRect(16, -1.5, 3, 3);
  ctx.strokeStyle = '#dfe5ea';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.lineTo(32, 0);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';               // riflesso
  ctx.fillRect(-6, -4, 20, 1.5);
  ctx.restore();
}

// Una cartellina (in mano, o in volo: disegnoOggetti.js usa la stessa forma)
export function cartellina(ctx, x, y, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = '#8a5a2e';
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 1;
  ctx.fillRect(-6, -8, 12, 16);
  ctx.strokeRect(-6, -8, 12, 16);
  ctx.fillStyle = '#f6f2e6';
  ctx.fillRect(-4.5, -5.5, 9, 12);
  ctx.fillStyle = 'rgba(40, 40, 40, 0.5)';
  for (let yy = -3; yy < 5; yy += 2.5) ctx.fillRect(-3.5, yy, 7, 0.8);
  ctx.fillStyle = '#9aa1a9';
  ctx.fillRect(-3, -9.5, 6, 3);
  ctx.restore();
}

function pilaCartelline(ctx, x, y) {
  for (let i = 0; i < 3; i++) cartellina(ctx, x + i * 0.8, y - i * 2.2, -0.15 + i * 0.08);
}

// Mazzetta di banconote verdi col fermasoldi (niente valute vere)
function mazzetta(ctx, x, y, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(-0.35 + i * 0.22);
    ctx.fillStyle = i % 2 ? '#7fbf5a' : '#6aa84a';
    ctx.strokeStyle = '#2f5a1e';
    ctx.lineWidth = 0.9;
    ctx.fillRect(-4, -16, 8, 15);
    ctx.strokeRect(-4, -16, 8, 15);
    ctx.strokeStyle = 'rgba(30, 70, 20, 0.6)';
    ctx.beginPath();
    ctx.arc(0, -9, 2.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#e8b830';                                // fermasoldi d'oro
  ctx.fillRect(-5, -6, 10, 3);
  ctx.restore();
}

function orologio(ctx, x, y) {
  ctx.fillStyle = '#e8b830';
  ctx.strokeStyle = '#8a6a10';
  ctx.lineWidth = 1;
  ellisse(ctx, x, y, 4, 3.2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fbf7ee';
  ellisse(ctx, x, y, 2.2, 1.8);
  ctx.fill();
}

// Sacchetto delle monete rubate (il Viscido in fuga)
function sacchetto(ctx, x, y) {
  ctx.fillStyle = '#b08a52';
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 8);
  ctx.quadraticCurveTo(x - 13, y + 8, x, y + 9);
  ctx.quadraticCurveTo(x + 13, y + 8, x + 4, y - 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#6b4a22';
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 6);
  ctx.lineTo(x + 5, y - 6);
  ctx.stroke();
  ctx.fillStyle = '#f2c230';                                // monete che spuntano
  ellisse(ctx, x - 2, y - 9, 3, 2);
  ctx.fill();
  ellisse(ctx, x + 2.5, y - 10, 3, 2);
  ctx.fill();
}

function borsetta(ctx, x, y, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = '#d9d2c0';                               // manico
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 5, 7, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#f4f1ea';
  ctx.strokeStyle = '#b9b19c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-10, 5);
  ctx.lineTo(10, 5);
  ctx.lineTo(13, 21);
  ctx.lineTo(-13, 21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e4dfd2';                                 // patta
  ctx.beginPath();
  ctx.moveTo(-10, 5);
  ctx.lineTo(10, 5);
  ctx.lineTo(8, 12);
  ctx.lineTo(-8, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8b830';                                 // fermaglio dorato
  ctx.fillRect(-2, 10, 4, 4);
  ctx.restore();
}

function cassetta(ctx, x, y) {
  ctx.fillStyle = '#f4f4f2';
  ctx.strokeStyle = '#9aa1a8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x - 13, y - 9, 26, 18, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d9342b';                                 // croce rossa
  ctx.fillRect(x - 2, y - 6, 4, 12);
  ctx.fillRect(x - 6, y - 2, 12, 4);
  ctx.strokeStyle = '#5a6068';                               // maniglia
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 5, y - 9);
  ctx.lineTo(x - 5, y - 13);
  ctx.lineTo(x + 5, y - 13);
  ctx.lineTo(x + 5, y - 9);
  ctx.stroke();
}

function braccio(ctx, sx, sy, ex, ey, hx, hy, lato, manica) {
  arto(ctx, [[sx, sy], [ex, ey], [hx, hy]], 4.4);
  if (manica) {                                          // manica: contorno, stoffa, piega
    const mx = sx + (ex - sx) * 0.8, my = sy + (ey - sy) * 0.8;
    ctx.strokeStyle = COL.inchiostro;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.strokeStyle = manica;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + (ex - sx) * 0.4 - 2, sy + (ey - sy) * 0.4 + 2);
    ctx.lineTo(sx + (ex - sx) * 0.55, sy + (ey - sy) * 0.55 + 3);
    ctx.stroke();
  } else {
    giuntura(ctx, ex, ey, 2.2);
  }
  // mano: palmo + due dita con l'uncino
  ctx.fillStyle = COL.zampa;
  ctx.strokeStyle = COL.inchiostro;
  ctx.lineWidth = 1.1;
  ellisse(ctx, hx, hy, 3.4, 3.4);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo(hx + lato * 3, hy + 1, hx + lato * 3.5, hy + 4);
  ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo(hx - lato * 0.5, hy + 3, hx - lato * 1.5, hy + 4.5);
  ctx.stroke();
}

