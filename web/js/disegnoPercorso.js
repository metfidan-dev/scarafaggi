// Disegno della modalità "Percorso" (piattaforme 2D di lato): sfondo a strati (parallasse),
// piastrelle del livello, oggetti, personaggi, proiettili, interfaccia e pulsanti touch.

import { CONFIG } from './config.js';
import { disegnaScarafaggio } from './disegnoScarafaggio.js';
import { disegnaJoystick } from './joystick.js';
import { disegnaTesti } from './testi.js';
import { tile } from './percorso.js';
import { audioAttivo } from './audio.js';
import { tr } from './lingua.js';

const SOLIDI = new Set(['#', 'B', '?', '!', 'x']);

function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ---------------- sfondo (coordinate schermo) ----------------

function sfondo(ctx, W, H, cam, tempo) {
  const z = cam.zoom;
  // muro della cucina: piastrelle grandi che scorrono lente (lontane)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#e9dcc0');
  g.addColorStop(1, '#cdb894');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const lato = 150 * z;
  const ox = -((cam.x * 0.3 * z) % lato);
  const oy = -((cam.y * 0.3 * z) % lato);
  ctx.strokeStyle = 'rgba(150, 125, 90, 0.35)';
  ctx.lineWidth = Math.max(1, 3 * z);
  for (let x = ox; x < W + lato; x += lato) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = oy; y < H + lato; y += lato) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  // fascia decorativa di piastrelle blu
  const fy = (260 - cam.y * 0.3) * z;
  ctx.fillStyle = 'rgba(70, 120, 170, 0.35)';
  ctx.fillRect(0, fy, W, 26 * z);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let x = ox; x < W + lato; x += lato / 2) {
    ctx.beginPath();
    ctx.arc(x + lato / 4, fy + 13 * z, 6 * z, 0, Math.PI * 2);
    ctx.fill();
  }

  // oggetti giganti a metà distanza (barattoli, bottiglie, pentole): scorrono a velocità media
  const par = 0.55;
  const passo = 620;
  const i0 = Math.floor((cam.x * par) / passo) - 1;
  for (let i = i0; i < i0 + Math.ceil(W / z / passo) + 3; i++) {
    const tipo = Math.floor(hash(i) * 4);
    const x = (i * passo + hash(i + 7) * 200 - cam.x * par) * z;
    const base = (700 - cam.y * par) * z;
    ctx.save();
    ctx.translate(x, base);
    ctx.scale(z, z);
    ctx.globalAlpha = 0.32;
    oggettoSfondo(ctx, tipo, i);
    ctx.restore();
  }
  // velo che li fa sembrare più lontani
  ctx.fillStyle = 'rgba(233, 220, 192, 0.25)';
  ctx.fillRect(0, 0, W, H);
}

function oggettoSfondo(ctx, tipo, i) {
  if (tipo === 0) {                                     // barattolo di vetro con la pasta
    ctx.fillStyle = '#c9d6d8';
    ctx.beginPath();
    ctx.roundRect(-90, -380, 180, 380, 24);
    ctx.fill();
    ctx.fillStyle = '#e8c36a';
    ctx.fillRect(-80, -230, 160, 220);
    ctx.fillStyle = '#b5302a';
    ctx.fillRect(-96, -410, 192, 40);
  } else if (tipo === 1) {                              // bottiglia d'olio
    ctx.fillStyle = '#9db04a';
    ctx.beginPath();
    ctx.roundRect(-60, -420, 120, 420, 30);
    ctx.fill();
    ctx.fillRect(-22, -540, 44, 140);
    ctx.fillStyle = '#e9e1c6';
    ctx.fillRect(-60, -300, 120, 90);
  } else if (tipo === 2) {                              // pentola
    ctx.fillStyle = '#8f969e';
    ctx.beginPath();
    ctx.roundRect(-170, -260, 340, 260, 20);
    ctx.fill();
    ctx.fillRect(-210, -230, 40, 18);
    ctx.fillRect(170, -230, 40, 18);
    ctx.fillStyle = '#6c737b';
    ctx.fillRect(-180, -280, 360, 26);
  } else {                                              // scatola di cereali
    ctx.fillStyle = ['#e0703a', '#d9a23b', '#5a8fd1'][i % 3];
    ctx.fillRect(-110, -460, 220, 460);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.arc(0, -300, 60, 0, Math.PI * 2);
    ctx.fill();
  }
}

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
      if (t === '#') mobile(ctx, mappa, c, r, x, y, T);
      else if (t === '=') mensola(ctx, mappa, c, r, x, y, T);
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

function mensola(ctx, mappa, c, r, x, y, T) {
  ctx.fillStyle = '#b07a45';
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

  sfondo(ctx, W, H, cam, tempo);

  ctx.save();
  ctx.scale(z, z);
  ctx.translate(-cam.x + cam.ox, -cam.y + cam.oy);
  const c0 = Math.floor(cam.x / T) - 1, c1 = Math.ceil((cam.x + W / z) / T) + 1;
  const r0 = Math.floor(cam.y / T) - 1, r1 = Math.ceil((cam.y + H / z) / T) + 1;
  const inVista = (x) => x > cam.x - 200 && x < cam.x + W / z + 200;

  if (mondo.traguardo && inVista(mondo.traguardo.x)) zuccheriera(ctx, mondo.traguardo, tempo);
  for (const c of mondo.checkpoint) if (inVista(c.x)) checkpoint(ctx, c, tempo);
  disegnaPiastrelle(ctx, stato, c0, c1, r0, r1, tempo);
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
  disegnaTesti(ctx, mondo);
  ctx.restore();

  // bordo rosso quando ti colpiscono
  if (mondo.dolore > 0) {
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
    v.addColorStop(0, 'rgba(200, 0, 0, 0)');
    v.addColorStop(1, `rgba(200, 0, 0, ${0.45 * mondo.dolore})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }
  if (soloScena) return;
  hud(ctx, W, H, stato, input, joystick);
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

function hud(ctx, W, H, stato, input, joystick) {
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
  scritta(ctx, stato.mondo.mappa.nome, W - 64, 32, { allinea: 'right', font: 'italic bold 13px system-ui, sans-serif' });

  // comandi touch: joystick a sinistra (solo avanti/indietro), SALTA e SPARA a destra
  stato.pulsantiTenuti = [];
  if (touch) {
    disegnaJoystick(ctx, joystick, !stato.aiuti.mosso ? { x: W * 0.18, y: H - 120 } : null, 'corri');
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
    scritta(ctx, 'A/D o frecce: corri · Spazio/W: salta (tieni premuto per saltare più in alto) · J o clic: spara',
      W / 2, H - 40, { allinea: 'center', font: 'bold 15px system-ui, sans-serif' });
  }
}
