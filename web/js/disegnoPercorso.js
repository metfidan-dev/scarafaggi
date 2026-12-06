// Disegno della modalità "Percorso" (piattaforme 2D di lato): sfondo a strati (parallasse),
// piastrelle del livello, oggetti, personaggi, proiettili, interfaccia e pulsanti touch.

import { CONFIG } from './config.js';
import { disegnaScarafaggio } from './disegnoScarafaggio.js';
import { disegnaJoystick } from './joystick.js';
import { dentroZonaSicura } from './schermo.js';
import { disegnaTesti } from './testi.js';
import { tile, fuocoAttivo, fuocoInArrivo } from './percorso.js';
import { audioAttivo } from './audio.js';
import { tr } from './lingua.js';

const SOLIDI = new Set(['#', 'B', '?', '!', 'x']);

function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ---------------- temi dei livelli ----------------
// Ogni livello ha il suo aspetto: muro di fondo, oggetti giganti dietro, blocchi, mensole, piattaforme.
export const TEMI = {
  cucina: {
    cielo: ['#e9dcc0', '#cdb894'], griglia: 150, linee: 'rgba(150, 125, 90, 0.35)', fascia: 'rgba(70, 120, 170, 0.35)',
    velo: 'rgba(233, 220, 192, 0.25)', oggetti: ['barattolo', 'olio', 'pentola', 'cereali'],
    blocco: 'legno', mensola: '#b07a45', piattaforma: 'tagliere',
  },
  bagno: {
    cielo: ['#e2f1f5', '#b9d8e1'], griglia: 70, linee: 'rgba(110, 160, 180, 0.45)', fascia: 'rgba(40, 110, 160, 0.35)',
    velo: 'rgba(226, 241, 245, 0.3)', oggetti: ['shampoo', 'spazzolino', 'paperella', 'rotolo'],
    blocco: 'piastrelle', mensola: '#e9eef0', piattaforma: 'saponetta',
  },
  pizzeria: {
    cielo: ['#ecc79a', '#c98f58'], mattoni: 'rgba(150, 70, 35, 0.35)', fascia: null,
    velo: 'rgba(236, 199, 154, 0.25)', oggetti: ['pomodoro', 'olio', 'farina', 'mattarello'],
    blocco: 'mattoni', mensola: '#8a5a2e', piattaforma: 'pala',
  },
  cantina: {
    cielo: ['#4f453c', '#29211b'], mattoni: 'rgba(0, 0, 0, 0.3)', fascia: null,
    velo: 'rgba(25, 20, 16, 0.35)', oggetti: ['botte', 'vino', 'scatolone', 'botte'],
    blocco: 'pietra', mensola: '#6e5a44', piattaforma: 'tagliere', buio: 0.55,
  },
  tetto: {
    cielo: ['#0b1230', '#2e2a55'], notte: true, fascia: null, velo: null,
    oggetti: ['palazzo', 'comignolo', 'antenna', 'palazzo'],
    blocco: 'tegole', mensola: '#7d858d', piattaforma: 'tegola', buio: 0.3,
  },
};
const temaDi = (mappa) => TEMI[mappa.tema] || TEMI.cucina;

// ---------------- sfondo (coordinate schermo) ----------------

function sfondo(ctx, W, H, cam, tempo, tema) {
  const z = cam.zoom;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, tema.cielo[0]);
  g.addColorStop(1, tema.cielo[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const par = 0.3;
  if (tema.griglia) {                                  // piastrelle grandi del muro, lontane
    const lato = tema.griglia * z;
    const ox = -((cam.x * par * z) % lato);
    const oy = -((cam.y * par * z) % lato);
    ctx.strokeStyle = tema.linee;
    ctx.lineWidth = Math.max(1, 3 * z);
    ctx.beginPath();
    for (let x = ox; x < W + lato; x += lato) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = oy; y < H + lato; y += lato) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  }
  if (tema.mattoni) {                                  // muro di mattoni lontano
    const bw = 120 * z, bh = 44 * z;
    const ox = -((cam.x * par * z) % bw);
    const oy = -((cam.y * par * z) % (bh * 2));
    ctx.strokeStyle = tema.mattoni;
    ctx.lineWidth = Math.max(1, 3 * z);
    ctx.beginPath();
    for (let y = oy, r = 0; y < H + bh; y += bh, r++) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      for (let x = ox - bw + (r % 2) * bw / 2; x < W + bw; x += bw) { ctx.moveTo(x, y); ctx.lineTo(x, y + bh); }
    }
    ctx.stroke();
  }
  if (tema.notte) {                                    // stelle e luna (lontanissime: quasi ferme)
    for (let i = 0; i < 70; i++) {
      const x = ((hash(i) * 3000 - cam.x * 0.05 * z) % W + W) % W;
      const y = hash(i + 99) * H * 0.7;
      ctx.fillStyle = `rgba(255, 255, 230, ${0.4 + 0.5 * Math.abs(Math.sin(tempo * 1.5 + i))})`;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = '#f6efc8';
    ctx.beginPath();
    ctx.arc(W * 0.78, H * 0.18, 34 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tema.cielo[0];
    ctx.beginPath();
    ctx.arc(W * 0.78 + 14 * z, H * 0.18 - 8 * z, 30 * z, 0, Math.PI * 2);
    ctx.fill();
  }
  if (tema.fascia) {                                   // fascia decorativa
    const fy = (260 - cam.y * par) * z;
    ctx.fillStyle = tema.fascia;
    ctx.fillRect(0, fy, W, 26 * z);
  }

  // oggetti giganti a metà distanza: scorrono a velocità media
  const parO = 0.55;
  const passo = 620;
  const i0 = Math.floor((cam.x * parO) / passo) - 1;
  for (let i = i0; i < i0 + Math.ceil(W / z / passo) + 3; i++) {
    const tipo = tema.oggetti[Math.floor(hash(i) * tema.oggetti.length)];
    const x = (i * passo + hash(i + 7) * 200 - cam.x * parO) * z;
    const base = (700 - cam.y * parO) * z;
    ctx.save();
    ctx.translate(x, base);
    ctx.scale(z, z);
    ctx.globalAlpha = tema.notte ? 0.9 : 0.32;
    (OGGETTI_SFONDO[tipo] || OGGETTI_SFONDO.barattolo)(ctx, i, tempo);
    ctx.restore();
  }
  if (tema.velo) {                                     // velo che li fa sembrare più lontani
    ctx.fillStyle = tema.velo;
    ctx.fillRect(0, 0, W, H);
  }
}

// Oggetti giganti dello sfondo (origine = base dell'oggetto, a terra)
const OGGETTI_SFONDO = {
  barattolo: (ctx) => {
    ctx.fillStyle = '#c9d6d8';
    ctx.beginPath(); ctx.roundRect(-90, -380, 180, 380, 24); ctx.fill();
    ctx.fillStyle = '#e8c36a'; ctx.fillRect(-80, -230, 160, 220);
    ctx.fillStyle = '#b5302a'; ctx.fillRect(-96, -410, 192, 40);
  },
  olio: (ctx) => {
    ctx.fillStyle = '#9db04a';
    ctx.beginPath(); ctx.roundRect(-60, -420, 120, 420, 30); ctx.fill();
    ctx.fillRect(-22, -540, 44, 140);
    ctx.fillStyle = '#e9e1c6'; ctx.fillRect(-60, -300, 120, 90);
  },
  pentola: (ctx) => {
    ctx.fillStyle = '#8f969e';
    ctx.beginPath(); ctx.roundRect(-170, -260, 340, 260, 20); ctx.fill();
    ctx.fillRect(-210, -230, 40, 18); ctx.fillRect(170, -230, 40, 18);
    ctx.fillStyle = '#6c737b'; ctx.fillRect(-180, -280, 360, 26);
  },
  cereali: (ctx, i) => {
    ctx.fillStyle = ['#e0703a', '#d9a23b', '#5a8fd1'][((i % 3) + 3) % 3];
    ctx.fillRect(-110, -460, 220, 460);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath(); ctx.arc(0, -300, 60, 0, Math.PI * 2); ctx.fill();
  },
  shampoo: (ctx, i) => {
    ctx.fillStyle = ['#e86fa0', '#5ab4e8', '#9be05a'][((i % 3) + 3) % 3];
    ctx.beginPath(); ctx.roundRect(-75, -380, 150, 380, 40); ctx.fill();
    ctx.fillStyle = '#f4f4f4'; ctx.fillRect(-35, -450, 70, 75);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; ctx.fillRect(-50, -260, 100, 70);
  },
  spazzolino: (ctx) => {
    ctx.fillStyle = '#d9eef5';
    ctx.beginPath(); ctx.roundRect(-80, -240, 160, 240, 16); ctx.fill();
    ctx.fillStyle = '#e8574a'; ctx.fillRect(-40, -520, 22, 300);
    ctx.fillStyle = '#4a9be8'; ctx.fillRect(14, -480, 22, 260);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-44, -560, 30, 50); ctx.fillRect(10, -520, 30, 50);
  },
  paperella: (ctx) => {
    ctx.fillStyle = '#f6d23a';
    ctx.beginPath(); ctx.ellipse(0, -110, 160, 110, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(90, -250, 80, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f08a2e'; ctx.beginPath(); ctx.ellipse(175, -240, 45, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1009'; ctx.beginPath(); ctx.arc(110, -275, 12, 0, Math.PI * 2); ctx.fill();
  },
  rotolo: (ctx) => {
    ctx.fillStyle = '#f7f5ef';
    ctx.fillRect(-120, -260, 240, 260);
    ctx.fillStyle = '#d8d4c8'; ctx.beginPath(); ctx.ellipse(0, -260, 120, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b5a98f'; ctx.beginPath(); ctx.ellipse(0, -260, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
  },
  pomodoro: (ctx) => {
    ctx.fillStyle = '#c9ced3'; ctx.fillRect(-110, -300, 220, 300);
    ctx.fillStyle = '#d8342b'; ctx.fillRect(-110, -250, 220, 170);
    ctx.fillStyle = '#e04a3a'; ctx.beginPath(); ctx.arc(0, -165, 55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f8a3a'; ctx.fillRect(-10, -230, 20, 18);
  },
  farina: (ctx) => {
    ctx.fillStyle = '#efe6d2';
    ctx.beginPath(); ctx.moveTo(-150, 0); ctx.lineTo(-130, -360); ctx.lineTo(130, -360); ctx.lineTo(150, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-100, -230, 200, 60);
  },
  mattarello: (ctx) => {
    ctx.fillStyle = '#c99a5e';
    ctx.beginPath(); ctx.roundRect(-260, -90, 520, 70, 35); ctx.fill();
    ctx.fillStyle = '#a8783f'; ctx.fillRect(-330, -70, 80, 30); ctx.fillRect(250, -70, 80, 30);
  },
  botte: (ctx) => {
    ctx.fillStyle = '#7a4a22';
    ctx.beginPath(); ctx.ellipse(0, -200, 170, 200, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3d3f44'; ctx.lineWidth = 16;
    for (const y of [-330, -200, -70]) { ctx.beginPath(); ctx.moveTo(-170, y); ctx.lineTo(170, y); ctx.stroke(); }
  },
  vino: (ctx) => {
    ctx.fillStyle = '#2a4a2a';
    ctx.beginPath(); ctx.roundRect(-55, -400, 110, 400, 26); ctx.fill();
    ctx.fillRect(-18, -540, 36, 160);
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-55, -260, 110, 80);
  },
  scatolone: (ctx) => {
    ctx.fillStyle = '#a8783f'; ctx.fillRect(-170, -300, 340, 300);
    ctx.fillStyle = 'rgba(230, 215, 170, 0.7)'; ctx.fillRect(-170, -170, 340, 26);
  },
  palazzo: (ctx, i) => {                               // palazzi della città, con finestre accese
    const w = 260 + hash(i) * 160, h = 500 + hash(i + 3) * 400;
    ctx.fillStyle = '#141a36';
    ctx.fillRect(-w / 2, -h, w, h);
    for (let y = -h + 40; y < -40; y += 70) {
      for (let x = -w / 2 + 30; x < w / 2 - 30; x += 60) {
        if (hash(x * 3 + y * 7 + i) < 0.45) { ctx.fillStyle = '#f2d36a'; ctx.fillRect(x, y, 26, 34); }
      }
    }
  },
  comignolo: (ctx) => {
    ctx.fillStyle = '#5a2e22'; ctx.fillRect(-60, -320, 120, 320);
    ctx.fillStyle = '#3d1e16'; ctx.fillRect(-75, -340, 150, 30);
  },
  antenna: (ctx) => {
    ctx.strokeStyle = '#8a91a0'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -460);
    for (const y of [-420, -360, -300]) { ctx.moveTo(-90, y); ctx.lineTo(90, y); }
    ctx.stroke();
  },
};
// ---------------- piastrelle (coordinate mondo) ----------------

function disegnaPiastrelle(ctx, stato, c0, c1, r0, r1, tempo) {
  const mappa = stato.mondo.mappa;
  const T = CONFIG.percorso.piastrella;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const t = tile(mappa, c, r);
      if (t === ' ' || (c < 0 || c >= mappa.colonne)) continue;
      const x = c * T, y = r * T;
      const urto = mappa.urti.find((u) => u.c === c && u.r === r);
      const dy = urto ? -Math.sin((urto.t / 0.18) * Math.PI) * 10 : 0;
      const tema = temaDi(mappa);
      if (t === '#') {
        if (tema.blocco === 'legno') mobile(ctx, mappa, c, r, x, y, T);
        else blocco(ctx, tema.blocco, mappa, c, r, x, y, T);
      } else if (t === '=') mensola(ctx, mappa, c, r, x, y, T, tema.mensola);
      else if (t === '*') fornello(ctx, x, y, T, c, tempo);
      else if (t === 'B') fiammiferi(ctx, x, y + dy, T, c);
      else if (t === '?' || t === '!') zolletta(ctx, x, y + dy, T, tempo, false);
      else if (t === 'x') zolletta(ctx, x, y + dy, T, tempo, true);
      else if (t === '^') puntine(ctx, x, y, T, c);
    }
  }
}

// Mobile della cucina: anta di legno; se sopra non c'è niente, piano di lavoro in marmo
function mobile(ctx, mappa, c, r, x, y, T) {
  const sopra = SOLIDI.has(tile(mappa, c, r - 1));
  ctx.fillStyle = '#9a6a3a';
  ctx.fillRect(x, y, T + 0.5, T + 0.5);
  // venature del legno
  ctx.strokeStyle = 'rgba(70, 40, 15, 0.22)';
  ctx.lineWidth = 1;
  for (let k = 0; k < 3; k++) {
    const yy = y + 12 + k * 18 + hash(c * 7 + r * 3 + k) * 6;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.quadraticCurveTo(x + T / 2, yy + 4 * (hash(c + k) - 0.5), x + T, yy);
    ctx.stroke();
  }
  // ante: un riquadro ogni 3 colonne, con il pomello
  if (c % 3 === 0) {
    ctx.fillStyle = 'rgba(50, 28, 10, 0.35)';
    ctx.fillRect(x, y, 2, T);
  }
  if (c % 3 === 1 && !sopra) {
    ctx.fillStyle = '#d8c48a';
    ctx.beginPath();
    ctx.arc(x + T / 2, y + 30, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!sopra) {
    // piano di lavoro in marmo, con il bordo che sporge
    ctx.fillStyle = '#e8e4dc';
    ctx.fillRect(x, y, T + 0.5, 14);
    ctx.strokeStyle = 'rgba(120, 115, 105, 0.35)';
    ctx.beginPath();
    ctx.moveTo(x, y + 4 + hash(c) * 6);
    ctx.lineTo(x + T, y + 3 + hash(c + 1) * 8);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillRect(x, y, T + 0.5, 2.5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(x, y + 14, T + 0.5, 4);
  }
  // ombra sotto il bordo inferiore del mobile se sotto è vuoto
  if (!SOLIDI.has(tile(mappa, c, r + 1)) && r + 1 < mappa.righe) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(x, y + T - 6, T + 0.5, 6);
  }
}

// Blocchi degli altri temi: piastrelle (bagno), mattoni (pizzeria), pietra (cantina), tegole (tetto)
function blocco(ctx, stile, mappa, c, r, x, y, T) {
  const sopra = SOLIDI.has(tile(mappa, c, r - 1));
  if (stile === 'piastrelle') {
    ctx.fillStyle = '#9fc3d0';
    ctx.fillRect(x, y, T + 0.5, T + 0.5);
    for (let yy = 0; yy < 2; yy++) {
      for (let xx = 0; xx < 2; xx++) {
        ctx.fillStyle = (c + r + xx + yy) % 2 ? '#e8f3f6' : '#d6eaf0';
        ctx.fillRect(x + xx * 32 + 1.5, y + yy * 32 + 1.5, 29, 29);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fillRect(x + xx * 32 + 3, y + yy * 32 + 3, 22, 2);
      }
    }
    if (!sopra) {                                        // bordo della vasca: ceramica bianca arrotondata
      ctx.fillStyle = '#fbfdfd';
      ctx.beginPath();
      ctx.roundRect(x - 0.5, y - 4, T + 1, 14, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 160, 175, 0.4)';
      ctx.fillRect(x, y + 8, T + 0.5, 2);
    }
  } else if (stile === 'mattoni' || stile === 'pietra') {
    const pietra = stile === 'pietra';
    ctx.fillStyle = pietra ? '#3e3830' : '#d8c7a8';            // malta
    ctx.fillRect(x, y, T + 0.5, T + 0.5);
    const bh = pietra ? 21 : 16;
    for (let yy = 0, k = 0; yy < T; yy += bh, k++) {
      const bw = pietra ? 30 + hash(c * 5 + r * 3 + k) * 20 : 32;
      for (let xx = -((k + c * (pietra ? 1 : 0)) % 2) * bw / 2; xx < T; xx += bw) {
        const col = pietra
          ? ['#7d7364', '#8a7f70', '#6f675a'][Math.floor(hash(c * 13 + r * 7 + k * 3 + xx) * 3)]
          : ['#b5532f', '#a84a29', '#c25e36'][Math.floor(hash(c * 13 + r * 7 + k * 3 + xx) * 3)];
        ctx.fillStyle = col;
        const x0 = Math.max(x, x + xx + 1.5), x1 = Math.min(x + T, x + xx + bw - 1.5);
        if (x1 > x0) {
          ctx.beginPath();
          ctx.roundRect(x0, y + yy + 1.5, x1 - x0, bh - 3, pietra ? 5 : 1.5);
          ctx.fill();
        }
      }
    }
    if (!sopra) {
      ctx.fillStyle = pietra ? 'rgba(160, 150, 130, 0.5)' : 'rgba(255, 230, 200, 0.35)';
      ctx.fillRect(x, y, T + 0.5, 3);
    }
  } else if (stile === 'tegole') {
    ctx.fillStyle = '#5a2a1e';
    ctx.fillRect(x, y, T + 0.5, T + 0.5);
    for (let yy = 0, k = 0; yy < T; yy += 16, k++) {             // file di coppi
      for (let xx = -(k % 2) * 16; xx < T; xx += 32) {
        ctx.fillStyle = (k + c) % 3 ? '#b4513a' : '#a3472f';
        ctx.beginPath();
        ctx.ellipse(x + xx + 16, y + yy + 12, 15, 10, 0, Math.PI, 0);
        ctx.lineTo(x + xx + 31, y + yy + 16);
        ctx.lineTo(x + xx + 1, y + yy + 16);
        ctx.fill();
      }
    }
    if (!sopra) {                                              // colmo del tetto
      ctx.fillStyle = '#7a3324';
      ctx.fillRect(x, y - 2, T + 0.5, 8);
      ctx.fillStyle = 'rgba(255, 210, 160, 0.3)';
      ctx.fillRect(x, y - 2, T + 0.5, 2);
    }
  }
  if (!SOLIDI.has(tile(mappa, c, r + 1)) && r + 1 < mappa.righe) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(x, y + T - 6, T + 0.5, 6);
  }
}

// Acqua (vasca, vino): onde in cima, bolle, schiuma. Disegnata DOPO i personaggi: chi ci cade "affonda"
function acqua(ctx, mappa, c, r, x, y, T, tempo, tema) {
  const cima = tile(mappa, c, r - 1) !== '~';
  const colore = tema === 'cantina' ? [110, 25, 45] : [110, 180, 215];
  ctx.fillStyle = `rgba(${colore.join(', ')}, 0.72)`;
  if (cima) {
    ctx.beginPath();
    ctx.moveTo(x, y + T);
    for (let k = 0; k <= 8; k++) ctx.lineTo(x + (k / 8) * T, y + 8 + Math.sin(tempo * 3 + (c * 8 + k) * 0.8) * 3);
    ctx.lineTo(x + T, y + T);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = tema === 'cantina' ? 'rgba(200, 80, 100, 0.5)' : 'rgba(255, 255, 255, 0.75)';   // schiuma
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(x + 10 + k * 22, y + 8 + Math.sin(tempo * 3 + c + k) * 3, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillRect(x, y, T + 0.5, T + 0.5);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';                // bolle che salgono
  const b = (tempo * 0.6 + hash(c)) % 1;
  ctx.beginPath();
  ctx.arc(x + 20 + hash(c + r) * 24, y + T - b * T, 3, 0, Math.PI * 2);
  ctx.fill();
}

// Fornello: corona metallica; fiammella blu di avviso, poi fiammata che scotta
function fornello(ctx, x, y, T, c, tempo) {
  const cx = x + T / 2, base = y + T;
  ctx.fillStyle = '#2e3136';
  ctx.beginPath();
  ctx.ellipse(cx, base - 6, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a5f66';
  ctx.fillRect(cx - 22, base - 12, 44, 5);
  if (fuocoAttivo(c, tempo)) {
    for (let k = 0; k < 5; k++) {
      const fx = cx - 18 + k * 9;
      const h = 34 + Math.sin(tempo * 18 + k * 1.7) * 9 + (k % 2) * 8;
      ctx.fillStyle = k % 2 ? 'rgba(255, 200, 70, 0.9)' : 'rgba(255, 110, 30, 0.9)';
      ctx.beginPath();
      ctx.moveTo(fx - 6, base - 10);
      ctx.quadraticCurveTo(fx - 4, base - h * 0.6, fx + Math.sin(tempo * 9 + k) * 4, base - h);
      ctx.quadraticCurveTo(fx + 4, base - h * 0.6, fx + 6, base - 10);
      ctx.fill();
    }
  } else if (fuocoInArrivo(c, tempo)) {
    ctx.fillStyle = 'rgba(80, 150, 255, 0.85)';
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.ellipse(cx - 18 + k * 9, base - 13, 3, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Piattaforme mobili, una per tema: saponetta, tagliere, pala della pizza, tegola
function piattaforma(ctx, p, stile, tempo) {
  const x = p.x - p.w / 2, y = p.y, w = p.w;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(p.x, y + 34, w * 0.4, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (stile === 'saponetta') {
    ctx.fillStyle = '#f2a7c3';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 24, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(x + 14, y + 4, w - 28, 4);
    for (let k = 0; k < 3; k++) {                               // bollicine che si staccano
      const f = (tempo * 0.7 + k / 3) % 1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - f)})`;
      ctx.beginPath();
      ctx.arc(x + 30 + k * 60, y - f * 40, 4 + f * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (stile === 'pala') {
    ctx.fillStyle = '#c9a26a';
    ctx.beginPath();
    ctx.roundRect(x, y, w - 40, 14, 6);
    ctx.fill();
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(x + w - 44, y + 4, 44, 7);
  } else if (stile === 'tegola') {
    ctx.fillStyle = '#b4513a';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 18, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 210, 160, 0.3)';
    ctx.fillRect(x + 6, y + 2, w - 12, 3);
  } else {                                                      // tagliere di legno col buco
    ctx.fillStyle = '#b5803f';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 16, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(60, 30, 10, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x + w - 20, y + 8, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function mensola(ctx, mappa, c, r, x, y, T, colore = '#b07a45') {
  ctx.fillStyle = colore;
  ctx.fillRect(x, y, T + 0.5, 14);
  ctx.fillStyle = 'rgba(255, 230, 190, 0.35)';
  ctx.fillRect(x, y, T + 0.5, 3);
  ctx.fillStyle = 'rgba(60, 30, 10, 0.4)';
  ctx.fillRect(x, y + 12, T + 0.5, 2);
  // staffa sotto le estremità
  const sx = tile(mappa, c - 1, r) !== '=', dx = tile(mappa, c + 1, r) !== '=';
  ctx.fillStyle = '#7d858d';
  for (const [bordo, lato] of [[sx, 1], [dx, -1]]) {
    if (!bordo) continue;
    const bx = lato === 1 ? x + 10 : x + T - 10;
    ctx.beginPath();
    ctx.moveTo(bx, y + 14);
    ctx.lineTo(bx + lato * 18, y + 14);
    ctx.lineTo(bx, y + 34);
    ctx.closePath();
    ctx.fill();
  }
}

function fiammiferi(ctx, x, y, T, c) {
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
  ctx.fillStyle = '#2e5aa8';                                    // fascia blu
  ctx.fillRect(x + 1, y + T * 0.38, T - 2, T * 0.26);
  ctx.fillStyle = '#f4ead2';
  ctx.font = '900 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tr('FIAMMIFERI'), x + T / 2, y + T / 2);
  ctx.fillStyle = '#5a3a2a';                                    // striscia per accenderli
  ctx.fillRect(x + 1, y + T - 9, T - 2, 6);
  ctx.strokeStyle = 'rgba(40, 10, 5, 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, T - 2, T - 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(x + 3, y + 3, T - 6, 3);
}

function zolletta(ctx, x, y, T, tempo, usata) {
  ctx.fillStyle = usata ? '#bdb6a8' : '#fbfaf5';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, T - 4, T - 4, 8);
  ctx.fill();
  ctx.strokeStyle = usata ? '#8a8478' : '#cfc9bb';
  ctx.lineWidth = 2;
  ctx.stroke();
  // granelli di zucchero
  ctx.fillStyle = usata ? 'rgba(90, 85, 75, 0.25)' : 'rgba(200, 190, 170, 0.6)';
  for (let k = 0; k < 10; k++) ctx.fillRect(x + 8 + hash(x + k) * (T - 16), y + 8 + hash(y + k * 3) * (T - 16), 2, 2);
  if (!usata) {
    ctx.fillStyle = '#b08a2a';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', x + T / 2, y + T / 2 + 2);
    // luccichio che passa
    const f = (tempo * 0.8 + x * 0.001) % 1;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.8 * Math.sin(f * Math.PI)})`;
    ctx.beginPath();
    ctx.arc(x + 14 + f * (T - 28), y + 14, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function puntine(ctx, x, y, T, c) {
  const colori = ['#d9342b', '#2e6bd1', '#f2c230', '#2f9e5b'];
  for (let k = 0; k < 2; k++) {
    const px = x + 16 + k * 32, py = y + T;
    ctx.strokeStyle = '#c9ced3';                                // ago
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py - 14);
    ctx.lineTo(px, py - 34);
    ctx.stroke();
    ctx.fillStyle = colori[(c + k) % colori.length];           // testa (rovesciata, ago in su)
    ctx.beginPath();
    ctx.ellipse(px, py - 8, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.beginPath();
    ctx.ellipse(px - 4, py - 10, 4, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------- oggetti ----------------

function briciolaOro(ctx, x, y, tempo) {
  const giro = Math.cos(tempo * 4 + x * 0.05);                 // ruota su se stessa
  const su = Math.sin(tempo * 3 + x * 0.02) * 3;
  ctx.save();
  ctx.translate(x, y + su);
  ctx.scale(0.35 + 0.65 * Math.abs(giro), 1);
  const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, 13);
  g.addColorStop(0, '#fff3b0');
  g.addColorStop(0.6, '#f2c230');
  g.addColorStop(1, '#b8860b');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, r = k % 2 ? 10 : 13;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6200';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function cuore(ctx, x, y, r, colore = '#e0475b') {
  ctx.fillStyle = colore;
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.3, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.6, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
  ctx.fill();
}

function checkpoint(ctx, c, tempo) {
  // tappo di bottiglia con uno stuzzicadenti e un post-it come bandierina
  ctx.fillStyle = '#c9ced3';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y - 6, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(c.x - 26, c.y - 16, 52, 10);
  ctx.fillStyle = '#9aa1a9';
  for (let k = -24; k <= 24; k += 6) ctx.fillRect(c.x + k, c.y - 16, 2, 10);
  ctx.strokeStyle = '#d9b37a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - 14);
  ctx.lineTo(c.x, c.y - 120);
  ctx.stroke();
  const onda = Math.sin(tempo * 4) * 4;
  ctx.fillStyle = c.attivo ? '#7ddf64' : '#ffe066';
  ctx.beginPath();
  ctx.moveTo(c.x + 2, c.y - 120);
  ctx.lineTo(c.x + 46, c.y - 112 + onda);
  ctx.lineTo(c.x + 44, c.y - 82 + onda);
  ctx.lineTo(c.x + 2, c.y - 88);
  ctx.closePath();
  ctx.fill();
}

function zuccheriera(ctx, f, tempo) {
  // ciotola di vetro piena di zucchero con il cucchiaino: il traguardo
  ctx.fillStyle = 'rgba(190, 225, 235, 0.55)';
  ctx.beginPath();
  ctx.moveTo(f.x - 80, f.y - 110);
  ctx.quadraticCurveTo(f.x - 84, f.y, f.x - 40, f.y);
  ctx.lineTo(f.x + 40, f.y);
  ctx.quadraticCurveTo(f.x + 84, f.y, f.x + 80, f.y - 110);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fbfaf5';                                    // montagnola di zucchero
  ctx.beginPath();
  ctx.moveTo(f.x - 76, f.y - 100);
  ctx.quadraticCurveTo(f.x, f.y - 150, f.x + 76, f.y - 100);
  ctx.lineTo(f.x + 70, f.y - 30);
  ctx.lineTo(f.x - 70, f.y - 30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 160, 175, 0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(f.x - 80, f.y - 110);
  ctx.quadraticCurveTo(f.x - 84, f.y, f.x - 40, f.y);
  ctx.lineTo(f.x + 40, f.y);
  ctx.quadraticCurveTo(f.x + 84, f.y, f.x + 80, f.y - 110);
  ctx.stroke();
  ctx.strokeStyle = '#c9ced3';                                  // cucchiaino
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(f.x + 20, f.y - 120);
  ctx.lineTo(f.x + 60, f.y - 210);
  ctx.stroke();
  // scintille
  for (let k = 0; k < 4; k++) {
    const a = tempo * 2 + k * 1.6;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.5 + 0.5 * Math.sin(a * 2)})`;
    ctx.beginPath();
    ctx.arc(f.x - 50 + k * 33, f.y - 125 + Math.sin(a) * 8, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#7a4a1c';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(tr('ZUCCHERO'), f.x, f.y - 60);
}

// ---------------- scena ----------------

export function disegnaPercorso(schermo, stato, input, joystick, stat, soloScena) {
  const { ctx, larghezza: W, altezza: H } = schermo;
  const cam = stato.camera;
  const z = cam.zoom;
  const mondo = stato.mondo;
  const mappa = mondo.mappa;
  const g = mondo.giocatore;
  const T = CONFIG.percorso.piastrella;
  const tempo = stato.tempo;

  const tema = temaDi(mappa);
  sfondo(ctx, W, H, cam, tempo, tema);

  ctx.save();
  ctx.scale(z, z);
  ctx.translate(-cam.x + cam.ox, -cam.y + cam.oy);
  const c0 = Math.floor(cam.x / T) - 1, c1 = Math.ceil((cam.x + W / z) / T) + 1;
  const r0 = Math.floor(cam.y / T) - 1, r1 = Math.ceil((cam.y + H / z) / T) + 1;
  const inVista = (x) => x > cam.x - 200 && x < cam.x + W / z + 200;

  if (mondo.traguardo && inVista(mondo.traguardo.x)) zuccheriera(ctx, mondo.traguardo, tempo);
  for (const c of mondo.checkpoint) if (inVista(c.x)) checkpoint(ctx, c, tempo);
  disegnaPiastrelle(ctx, stato, c0, c1, r0, r1, tempo);
  for (const p of mappa.piattaforme) if (inVista(p.x)) piattaforma(ctx, p, tema.piattaforma, tempo);
  for (const b of mondo.briciole) if (!b.presa && inVista(b.x)) briciolaOro(ctx, b.x, b.y, tempo);
  for (const h of mondo.cuori) {
    if (h.preso || !inVista(h.x)) continue;
    cuore(ctx, h.x, h.y + Math.sin(tempo * 3) * 3, 13);
  }

  for (const n of mondo.nemici) if (inVista(n.x)) disegnaScarafaggio(ctx, n);
  // il giocatore lampeggia mentre è invulnerabile
  if (!(g.invulnerabile > 0 && !g.morto && Math.floor(g.invulnerabile * 12) % 2 === 0)) disegnaScarafaggio(ctx, g);

  // proiettili: briciole tue, pallottole dei rivali
  for (const p of mondo.proiettili) {
    if (p.amico) {
      ctx.fillStyle = '#e8c27a';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255, 220, 120, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - Math.sign(p.vx) * 22, p.y);
      ctx.stroke();
      ctx.fillStyle = '#ffd866';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const q of mondo.particelle) {
    if (q.tipo === 'briciola') briciolaOro(ctx, q.x, q.y, tempo);
    else if (q.tipo === 'scintilla') {
      ctx.fillStyle = `rgba(255, 230, 150, ${q.vita * 3})`;
      ctx.fillRect(q.x - 2, q.y - 2, 4, 4);
    } else {
      ctx.fillStyle = q.colore;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // l'acqua si disegna davanti: chi ci cade dentro "affonda"
  for (let r = Math.max(0, r0); r <= Math.min(mappa.righe - 1, r1); r++) {
    for (let c = Math.max(0, c0); c <= Math.min(mappa.colonne - 1, c1); c++) {
      if (tile(mappa, c, r) === '~') acqua(ctx, mappa, c, r, c * T, r * T, T, tempo, mappa.tema);
    }
  }
  disegnaTesti(ctx, mondo);
  ctx.restore();

  // cantina e tetto: buio intorno, si vede bene solo vicino allo scarafaggio
  if (tema.buio) {
    const px = (g.x - cam.x) * z, py = (g.y - 50 - cam.y) * z;
    const lu = ctx.createRadialGradient(px, py, 120 * z, px, py, 560 * z);
    lu.addColorStop(0, 'rgba(5, 4, 10, 0)');
    lu.addColorStop(1, `rgba(5, 4, 10, ${tema.buio})`);
    ctx.fillStyle = lu;
    ctx.fillRect(0, 0, W, H);
  }

  // bordo rosso quando ti colpiscono
  if (mondo.dolore > 0) {
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
    v.addColorStop(0, 'rgba(200, 0, 0, 0)');
    v.addColorStop(1, `rgba(200, 0, 0, ${0.45 * mondo.dolore})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }
  if (soloScena) return;
  dentroZonaSicura(schermo, stato, (w, h, z) => hud(ctx, w, h, stato, input, joystick, z));   // lontano da notch e barra
}

// ---------------- interfaccia ----------------

function scritta(ctx, t, x, y, { font = 'bold 16px system-ui, sans-serif', colore = '#fff6dc', allinea = 'left' } = {}) {
  t = tr(String(t));
  ctx.font = font;
  ctx.textAlign = allinea;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(40, 20, 5, 0.85)';
  ctx.strokeText(t, x, y);
  ctx.fillStyle = colore;
  ctx.fillText(t, x, y);
}

// W, H = zona sicura; il disegno è già spostato di (z.sx, z.alto)
function hud(ctx, W, H, stato, input, joystick, z) {
  const g = stato.mondo.giocatore;
  const P = CONFIG.percorso;
  const touch = input.ultimoTipo === 'touch' || input.ultimoTipo === 'pen';
  // pausa e audio (stessi id delle altre modalità: li gestisce main.js)
  stato.pulsanti = [{ id: 'pausa', x: 10, y: 10, w: 44, h: 44 }, { id: 'audio', x: W - 54, y: 10, w: 44, h: 44 }];
  ctx.fillStyle = 'rgba(30, 18, 8, 0.55)';
  ctx.beginPath();
  ctx.roundRect(10, 10, 44, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fff6dc';
  ctx.fillRect(24, 22, 6, 20);
  ctx.fillRect(35, 22, 6, 20);
  scritta(ctx, audioAttivo() ? '🔊' : '🔇', W - 32, 32, { allinea: 'center', font: '20px system-ui, sans-serif' });

  // cuori, vite, briciole, punti, tempo
  for (let i = 0; i < Math.max(P.cuori, g.cuori); i++) cuore(ctx, 78 + i * 30, 30, 11, i < g.cuori ? '#e0475b' : 'rgba(60, 30, 20, 0.5)');
  scritta(ctx, `🪳 x${g.vite}`, 66, 62);
  scritta(ctx, `🍪 ${g.briciole}`, 150, 62, { colore: '#ffe066' });
  scritta(ctx, `${stato.punteggio} punti`, W / 2, 24, { allinea: 'center' });
  const s = Math.floor(stato.tempo);
  scritta(ctx, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, W / 2, 48, { allinea: 'center', font: 'bold 13px system-ui, sans-serif' });
  scritta(ctx, tr('Livello {n}: {nome}', { n: stato.mondo.mappa.numero, nome: stato.mondo.mappa.nome }), W - 64, 32, { allinea: 'right', font: 'italic bold 13px system-ui, sans-serif' });

  // comandi touch: joystick a sinistra (solo avanti/indietro), SALTA e SPARA a destra
  stato.pulsantiTenuti = [];
  if (touch) {
    // il joystick sta dove tocchi (coordinate dello schermo intero): si annulla lo spostamento
    ctx.save();
    ctx.translate(-z.sx, -z.alto);
    disegnaJoystick(ctx, joystick, !stato.aiuti.mosso ? { x: z.sx + W * 0.18, y: z.alto + H - 120 } : null, 'corri');
    ctx.restore();
    const salta = { id: 'salta', x: W - 92, y: H - 96, r: 54 };
    const spara = { id: 'spara', x: W - 214, y: H - 70, r: 44 };
    for (const b of [salta, spara]) {
      stato.pulsantiTenuti.push(b);
      ctx.fillStyle = b.id === 'salta' ? 'rgba(120, 200, 90, 0.35)' : 'rgba(230, 120, 60, 0.35)';
      ctx.strokeStyle = 'rgba(255, 246, 220, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      scritta(ctx, b.id === 'salta' ? 'SALTA' : 'SPARA', b.x, b.y, { allinea: 'center', font: 'bold 15px system-ui, sans-serif' });
    }
  } else if (!stato.aiuti.mosso || !stato.aiuti.sparato) {
    scritta(ctx, input.ultimoTipo === 'pad'
      ? 'levetta sinistra: corri · A: salta (tieni premuto per saltare più in alto) · X o RT: spara'
      : 'A/D o frecce: corri · Spazio/W: salta (tieni premuto per saltare più in alto) · J o clic: spara',
      W / 2, H - 40, { allinea: 'center', font: 'bold 15px system-ui, sans-serif' });
  }
}
