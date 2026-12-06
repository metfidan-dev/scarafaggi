// Disegno della Sfida a turni: cucina sullo sfondo, la torta (tela del terreno), scarafaggi delle squadre
// con nome e vita, proiettili, mine, esplosioni, acqua del lavello davanti; poi l'HUD: di chi è il turno,
// tempo, vento, squadre, barra delle armi, potenza, pulsanti.
// stato.anteprima (main.js): la mira che sto preparando sul mio schermo (si vede subito, anche online).

import { CONFIG } from './config.js';
import { disegnaScarafaggio } from './disegnoScarafaggio.js';
import { disegnaArma } from './disegnoArmi.js';
import { disegnaArmaMischia } from './disegnoMischia.js';
import { disegnaFormaGranata, disegnaIconaMina } from './disegnoOggetti.js';
import { eSolido } from './terreno.js';
import { ARMI_TURNI } from './sfida.js';
import { dentroZonaSicura } from './schermo.js';
import { audioAttivo } from './audio.js';
import { tr } from './lingua.js';

const T = () => CONFIG.turni;

export function disegnaSfida(schermo, stato, input, joystick, stat, soloScena) {
  const { ctx, larghezza: W, altezza: H } = schermo;
  const C = T();
  const cam = stato.camera;
  const z = cam.zoom;
  const tempo = stato.tempo;
  sfondo(ctx, W, H, cam, tempo);

  ctx.save();
  ctx.scale(z, z);
  ctx.translate(-cam.x + cam.ox, -cam.y + cam.oy);
  const vx0 = cam.x - 100, vx1 = cam.x + W / z + 100;
  // terreno: solo la parte inquadrata della tela
  const t = stato.terreno;
  const sx = Math.max(0, Math.floor(cam.x)), sy = Math.max(0, Math.floor(cam.y));
  const ex = Math.min(t.L, Math.ceil(cam.x + W / z) + 1), ey = Math.min(t.A, Math.ceil(cam.y + H / z) + 1);
  if (ex > sx && ey > sy) ctx.drawImage(t.tela, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
  // fiammelle delle candeline (se la candela c'è ancora)
  for (const [x, y] of t.decori.candeline) {
    if (!eSolido(t, x, y + 6)) continue;
    fiamma(ctx, x, y, tempo);
  }

  for (const m of stato.mine) mina(ctx, m, tempo);
  for (const p of stato.proiettili) proiettile(ctx, p, tempo);

  // scarafaggi (gli annegati spariscono sott'acqua)
  const tr0 = stato.turno;
  for (const c of stato.personaggi) {
    if (c.x < vx0 || c.x > vx1) continue;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(C.scala, C.scala);
    ctx.translate(-c.x, -c.y);
    disegnaScarafaggio(ctx, c);
    ctx.restore();
  }
  // mira: freccia dallo scarafaggio di turno (la mia, se sto mirando io)
  const p = tr0.attivo;
  if (!stato.finita && tr0.fase === 'gioco' && !p.morto) freccia(ctx, stato, p);
  // traccianti, lampi, particelle
  ctx.lineCap = 'round';
  for (const l of stato.traccianti) {
    ctx.strokeStyle = `rgba(255, 230, 150, ${l.vita / 0.12})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(l.x0, l.y0);
    ctx.lineTo(l.x1, l.y1);
    ctx.stroke();
  }
  for (const q of stato.particelle) particella(ctx, q);
  for (const l of stato.lampi) {
    const k = l.vita / l.durata;
    const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * (1.6 - k * 0.6));
    g.addColorStop(0, `rgba(255, 250, 220, ${k})`);
    g.addColorStop(0.4, `rgba(255, 180, 60, ${k * 0.8})`);
    g.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  etichette(ctx, stato);
  acqua(ctx, W / z, H / z, cam, tempo);
  testi(ctx, stato);
  ctx.restore();

  if (soloScena) return;
  dentroZonaSicura(schermo, stato, (w, h) => hud(ctx, w, h, stato, input));
}

// ---------------- mondo ----------------

// cucina sullo sfondo: piastrelle, finestra con la luce, si muove più piano della torta (parallasse)
function sfondo(ctx, W, H, cam, tempo) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f3e3c3');
  g.addColorStop(1, '#d8bf94');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const k = 0.35 * cam.zoom;
  const ox = -cam.x * k, oy = -cam.y * k;
  const lato = 120 * cam.zoom;
  ctx.strokeStyle = 'rgba(150, 120, 80, 0.22)';
  ctx.lineWidth = 2;
  for (let x = ((ox % lato) + lato) % lato; x < W; x += lato) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = ((oy % lato) + lato) % lato; y < H; y += lato) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // finestra con la luce del pomeriggio
  const fx = ox + 300 * cam.zoom, fy = oy + 120 * cam.zoom, fw = 420 * cam.zoom, fh = 300 * cam.zoom;
  ctx.fillStyle = 'rgba(190, 225, 245, 0.85)';
  ctx.fillRect(fx, fy, fw, fh);
  ctx.strokeStyle = '#a07a4a';
  ctx.lineWidth = 10 * cam.zoom;
  ctx.strokeRect(fx, fy, fw, fh);
  ctx.beginPath();
  ctx.moveTo(fx + fw / 2, fy);
  ctx.lineTo(fx + fw / 2, fy + fh);
  ctx.moveTo(fx, fy + fh / 2);
  ctx.lineTo(fx + fw, fy + fh / 2);
  ctx.stroke();
  const luce = ctx.createLinearGradient(fx, fy, fx + fw * 1.4, fy + fh * 2.5);
  luce.addColorStop(0, 'rgba(255, 245, 210, 0.25)');
  luce.addColorStop(1, 'rgba(255, 245, 210, 0)');
  ctx.fillStyle = luce;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx + fw, fy);
  ctx.lineTo(fx + fw * 2, fy + fh * 3);
  ctx.lineTo(fx + fw * 0.6, fy + fh * 3);
  ctx.closePath();
  ctx.fill();
  // rubinetto del lavello a destra
  const rx = ox + 1900 * cam.zoom, ry = oy + 260 * cam.zoom, s = cam.zoom;
  ctx.strokeStyle = '#b9c3cc';
  ctx.lineWidth = 34 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rx, ry + 400 * s);
  ctx.lineTo(rx, ry);
  ctx.quadraticCurveTo(rx, ry - 90 * s, rx - 110 * s, ry - 90 * s);
  ctx.lineTo(rx - 160 * s, ry - 90 * s);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 8 * s;
  ctx.stroke();
  // una goccia che cade ogni tanto
  const f = (tempo * 0.5) % 1;
  ctx.fillStyle = 'rgba(170, 215, 240, 0.8)';
  ctx.beginPath();
  ctx.ellipse(rx - 160 * s, ry - 70 * s + f * f * 900 * s, 6 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function fiamma(ctx, x, y, tempo) {
  const t = tempo * 9 + x;
  const h = 18 + Math.sin(t) * 3;
  const g = ctx.createRadialGradient(x, y - h * 0.5, 1, x, y - h * 0.5, h);
  g.addColorStop(0, 'rgba(255, 250, 200, 0.9)');
  g.addColorStop(1, 'rgba(255, 200, 80, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y - h * 0.5, h * 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.moveTo(x, y - h - Math.sin(t * 1.3) * 2);
  ctx.quadraticCurveTo(x + 7, y - 6, x, y);
  ctx.quadraticCurveTo(x - 7, y - 6, x, y - h - Math.sin(t * 1.3) * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6c8';
  ctx.beginPath();
  ctx.ellipse(x, y - 5, 2.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function mina(ctx, m, tempo) {
  disegnaIconaMina(ctx, m.x, m.y - 4, 0.8);
  const accesa = m.innesco !== undefined ? Math.sin(tempo * 30) > 0 : m.armamento <= 0 && Math.sin(tempo * 4) > 0.6;
  if (accesa) {
    ctx.fillStyle = m.innesco !== undefined ? '#ff3b2e' : '#ff9a2e';
    ctx.beginPath();
    ctx.arc(m.x, m.y - 9, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function disegnaCiabatta(ctx, x, y, scala = 1, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scala, scala);
  ctx.fillStyle = '#5aa9c9';                                    // suola
  ctx.strokeStyle = '#1f3d4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e8f4f8';
  ctx.beginPath();
  ctx.ellipse(0, -2, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c230';                                    // fascia sopra
  ctx.beginPath();
  ctx.ellipse(10, -6, 14, 9, 0, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function proiettile(ctx, p, tempo) {
  if (p.tipo === 'lanciarazzi') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = Math.random() < 0.5 ? '#ffb02e' : '#ffe27a';
    ctx.beginPath();
    ctx.moveTo(-9, -3);
    ctx.lineTo(-18 - Math.random() * 7, 0);
    ctx.lineTo(-9, 3);
    ctx.fill();
    ctx.fillStyle = '#8c9a64';
    ctx.strokeStyle = '#2f3720';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-9, -3.5, 15, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(6, -3.5);
    ctx.lineTo(12, 0);
    ctx.lineTo(6, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (p.tipo === 'granata') {
    disegnaFormaGranata(ctx, p.x, p.y, p.rot, p.miccia < 1 && Math.sin(tempo * 30) > 0);
    if (p.miccia !== undefined) {
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff6dc';
      ctx.strokeStyle = 'rgba(30, 15, 5, 0.8)';
      ctx.lineWidth = 3;
      const s = String(Math.max(1, Math.ceil(p.miccia)));
      ctx.strokeText(s, p.x, p.y - 14);
      ctx.fillText(s, p.x, p.y - 14);
    }
  } else if (p.tipo === 'ciabatta') {
    disegnaCiabatta(ctx, p.x, p.y, 1.3, Math.sin(tempo * 6) * 0.15);
  }
}

function particella(ctx, q) {
  const a = Math.max(0, Math.min(1, (q.vita / q.durata) * 1.5));
  if (q.tipo === 'fumo') {
    ctx.fillStyle = `rgba(90, 80, 72, ${0.35 * a})`;
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.globalAlpha = a;
  ctx.fillStyle = q.colore;
  ctx.beginPath();
  ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// freccia della mira (lunga quanto la potenza) e, per la ciabatta, il punto dove cadrà
function freccia(ctx, stato, p) {
  const tr0 = stato.turno;
  const a = stato.anteprima;                                   // la mia mira locale, se sto giocando io
  const mira = a?.mira || tr0.mira;
  const carica = a ? a.carica : tr0.carica;
  const arma = tr0.arma;
  const col = stato.squadre[p.squadra].colore;
  const x0 = p.x, y0 = p.y - T().centro - 6;
  if (arma === 'ciabatta') {
    const C = T();
    const tx = Math.max(30, Math.min(C.larghezza - 30, p.x + Math.sign(mira.x || 1) * C.armi.ciabatta.gittata * Math.max(0.12, carica || 0.5)));
    ctx.strokeStyle = 'rgba(255, 60, 40, 0.8)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(tx, cameraSu(stato));
    ctx.lineTo(tx, stato.terreno.A);
    ctx.stroke();
    ctx.setLineDash([]);
    disegnaCiabatta(ctx, tx, cameraSu(stato) + 30, 0.7);
    return;
  }
  const lung = 34 + (carica || 0) * 90;
  ctx.strokeStyle = 'rgba(30, 15, 5, 0.6)';
  ctx.lineWidth = 7;
  ctx.setLineDash([2, 9]);
  ctx.beginPath();
  ctx.moveTo(x0 + mira.x * 20, y0 + mira.y * 20);
  ctx.lineTo(x0 + mira.x * (20 + lung), y0 + mira.y * (20 + lung));
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  // mirino
  const mx = x0 + mira.x * (26 + lung), my = y0 + mira.y * (26 + lung);
  ctx.strokeStyle = '#ff3b2e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(mx, my, 7, 0, Math.PI * 2);
  ctx.moveTo(mx - 11, my);
  ctx.lineTo(mx + 11, my);
  ctx.moveTo(mx, my - 11);
  ctx.lineTo(mx, my + 11);
  ctx.stroke();
}
const cameraSu = (stato) => stato.camera.y + 10;

// nome e vita sopra ogni scarafaggio; una freccia che saltella su quello di turno
function etichette(ctx, stato) {
  const tr0 = stato.turno;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of stato.personaggi) {
    if (c.annegato || (c.morto && c.tempoMorte > 2)) continue;
    const col = stato.squadre[c.squadra].colore;
    const y = c.y - 74;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(30, 15, 5, 0.85)';
    ctx.strokeText(c.nome, c.x, y - 12);
    ctx.fillStyle = col;
    ctx.fillText(c.nome, c.x, y - 12);
    if (!c.morto) {
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.strokeText(String(Math.ceil(c.vita)), c.x, y + 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(Math.ceil(c.vita)), c.x, y + 2);
    }
    if (c === tr0.attivo && !stato.finita && !c.morto && tr0.fase !== 'attesa') {
      const b = Math.abs(Math.sin(stato.tempo * 5)) * 6;
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(30, 15, 5, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x - 8, y - 36 - b);
      ctx.lineTo(c.x + 8, y - 36 - b);
      ctx.lineTo(c.x, y - 25 - b);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

// acqua del lavello, davanti a tutto: onde, riflessi
function acqua(ctx, Wv, Hv, cam, tempo) {
  const y0 = T().acqua;
  const x0 = cam.x - 50, x1 = cam.x + Wv + 50;
  if (cam.y + Hv < y0 - 20) return;
  const g = ctx.createLinearGradient(0, y0 - 10, 0, y0 + 160);
  g.addColorStop(0, 'rgba(120, 190, 230, 0.75)');
  g.addColorStop(1, 'rgba(40, 90, 140, 0.95)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + 400);
  for (let x = x0; x <= x1; x += 16) ctx.lineTo(x, y0 + Math.sin(x * 0.02 + tempo * 2) * 4 + Math.sin(x * 0.051 - tempo * 1.3) * 2.5);
  ctx.lineTo(x1, y0 + 400);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 248, 255, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = x0; x <= x1; x += 16) ctx.lineTo(x, y0 + Math.sin(x * 0.02 + tempo * 2) * 4 + Math.sin(x * 0.051 - tempo * 1.3) * 2.5);
  ctx.stroke();
}

function testi(ctx, stato) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const x of stato.testi) {
    const a = Math.min(1, x.vita / 0.3);
    ctx.globalAlpha = a;
    ctx.font = x.grande ? '900 30px system-ui, sans-serif' : 'bold 17px system-ui, sans-serif';
    ctx.lineWidth = x.grande ? 6 : 4;
    ctx.strokeStyle = 'rgba(30, 15, 5, 0.85)';
    const s = tr(x.testo, x.nome ? { nome: x.nome } : undefined);
    ctx.strokeText(s, x.x, x.y);
    ctx.fillStyle = x.colore;
    ctx.fillText(s, x.x, x.y);
  }
  ctx.globalAlpha = 1;
}

// ---------------- HUD ----------------

function scritta(ctx, t, x, y, { font = 'bold 16px system-ui, sans-serif', colore = '#fff6dc', allinea = 'center', bordo = 4, valori } = {}) {
  t = tr(String(t), valori);
  ctx.font = font;
  ctx.textAlign = allinea;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = bordo;
  ctx.strokeStyle = 'rgba(35, 20, 8, 0.85)';
  ctx.strokeText(t, x, y);
  ctx.fillStyle = colore;
  ctx.fillText(t, x, y);
}

function pannello(ctx, x, y, w, h, r = 10, a = 0.55) {
  ctx.fillStyle = `rgba(35, 20, 8, ${a})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

// tocca a me? (online: la squadra del mio id; sullo stesso telefono: sempre)
export function toccaAMe(stato) {
  if (stato.mioId === undefined || stato.mioId === null) return true;
  return stato.squadre[stato.turno.squadra].id === stato.mioId;
}

function hud(ctx, W, H, stato, input) {
  const C = T();
  const tr0 = stato.turno;
  const sq = stato.squadre[tr0.squadra];
  const touch = input.ultimoTipo === 'touch' || input.ultimoTipo === 'pen';
  const mio = toccaAMe(stato);
  stato.pulsanti = [{ id: 'pausa', x: 8, y: 8, w: 44, h: 44 }, { id: 'audio', x: W - 52, y: 8, w: 44, h: 44 }];
  pannello(ctx, 8, 8, 44, 44);
  ctx.fillStyle = '#fff6dc';
  ctx.fillRect(22, 20, 6, 20);
  ctx.fillRect(33, 20, 6, 20);
  scritta(ctx, audioAttivo() ? '🔊' : '🔇', W - 30, 30, { font: '20px system-ui, sans-serif' });

  // in alto al centro: di chi è il turno, tempo, vento
  const nomeTurno = stato.mioId !== undefined && stato.mioId !== null && mio ? 'Tocca a te!' : 'Tocca a {nome}';
  pannello(ctx, W / 2 - 120, 8, 240, 64, 12);
  scritta(ctx, nomeTurno, W / 2, 24, { font: 'bold 16px system-ui, sans-serif', colore: sq.colore, valori: { nome: sq.nome } });
  const secondi = Math.max(0, Math.ceil(tr0.fase === 'inizio' ? C.tempoTurno : tr0.tempo));
  const corsa = tr0.fase === 'gioco' || tr0.fase === 'inizio';
  scritta(ctx, tr0.fase === 'ritirata' ? `🏃 ${Math.ceil(tr0.timer)}` : corsa ? `⏱ ${secondi}` : '…', W / 2 - 58, 52, {
    font: 'bold 16px system-ui, sans-serif', colore: secondi <= 5 && corsa ? '#ff7a6a' : '#fff6dc',
  });
  vento(ctx, W / 2 + 40, 52, tr0.vento, stato.tempo);

  // squadre: nome e vita totale (la barra parte dopo il nome più lungo)
  ctx.font = 'bold 12px system-ui, sans-serif';
  const largNome = Math.min(130, Math.max(...stato.squadre.map((s) => ctx.measureText(tr(s.nome)).width)));
  stato.squadre.forEach((s, i) => {
    const y = H - 34 - (stato.squadre.length - 1 - i) * 24;
    const vita = s.membri.reduce((a, c) => a + (c.morto ? 0 : c.vita), 0);
    const max = s.membri.length * C.vita;
    const bx = 18 + largNome;
    pannello(ctx, 8, y - 10, largNome + 92, 20, 8, 0.5);
    scritta(ctx, s.nome, 14, y, { font: 'bold 12px system-ui, sans-serif', colore: s.colore, allinea: 'left', bordo: 3 });
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(bx, y - 5, 74, 10);
    ctx.fillStyle = s.colore;
    ctx.fillRect(bx, y - 5, 74 * (vita / max), 10);
  });

  if (stato.finita) {
    const v = stato.vincitore !== null ? stato.squadre[stato.vincitore] : null;
    scritta(ctx, v ? '{nome} HA VINTO!' : 'PAREGGIO!', W / 2, H * 0.3, { font: '900 34px system-ui, sans-serif', colore: v ? v.colore : '#fff6dc', bordo: 7, valori: v ? { nome: v.nome } : undefined });
    return;
  }
  // banner a inizio turno
  if (tr0.fase === 'inizio') {
    const a = Math.min(1, tr0.timer * 3);
    ctx.globalAlpha = a;
    scritta(ctx, nomeTurno, W / 2, H * 0.28, { font: '900 32px system-ui, sans-serif', colore: sq.colore, bordo: 7, valori: { nome: sq.nome } });
    scritta(ctx, '{nome} va in campo', W / 2, H * 0.28 + 34, { font: 'bold 16px system-ui, sans-serif', valori: { nome: tr0.attivo.nome } });
    ctx.globalAlpha = 1;
  }

  // barra delle armi (in basso al centro): si sceglie toccando (o coi tasti 1-7 / Q E)
  const n = ARMI_TURNI.length, lato = Math.min(48, (W - 40) / (n + 0.5));
  const bx = W / 2 - (n * lato) / 2, by = H - lato - 10 - (touch ? 0 : 0);
  const puoScegliere = mio && !tr0.sparato && (tr0.fase === 'gioco' || tr0.fase === 'inizio');
  ARMI_TURNI.forEach((id, i) => {
    const x = bx + i * lato;
    const scorta = sq.scorta[id];
    const scelta = tr0.arma === id;
    ctx.globalAlpha = puoScegliere ? (scorta > 0 ? 1 : 0.35) : (scelta ? 0.9 : 0.4);
    pannello(ctx, x + 2, by, lato - 4, lato - 4, 9, scelta ? 0.85 : 0.5);
    if (scelta) {
      ctx.strokeStyle = sq.colore;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x + 2, by, lato - 4, lato - 4, 9);
      ctx.stroke();
    }
    iconaArma(ctx, id, x + lato / 2, by + lato / 2 - 2, lato / 48);
    if (scorta !== Infinity) scritta(ctx, String(scorta), x + lato - 9, by + lato - 12, { font: 'bold 11px system-ui, sans-serif', bordo: 3 });
    ctx.globalAlpha = 1;
    if (puoScegliere && scorta > 0) stato.pulsanti.push({ id: `arma:${id}`, x: x + 2, y: by, w: lato - 4, h: lato - 4 });
  });
  scritta(ctx, C.armi[tr0.arma].nome, W / 2, by - 12, { font: 'bold 13px system-ui, sans-serif', bordo: 3 });

  // potenza mentre carichi
  const carica = stato.anteprima?.carica ?? tr0.carica;
  if (carica > 0 && tr0.fase === 'gioco') {
    const w = Math.min(260, W * 0.6);
    pannello(ctx, W / 2 - w / 2 - 4, by - 42, w + 8, 18, 8);
    const g = ctx.createLinearGradient(W / 2 - w / 2, 0, W / 2 + w / 2, 0);
    g.addColorStop(0, '#9cff8a');
    g.addColorStop(0.6, '#ffe14d');
    g.addColorStop(1, '#ff5a3a');
    ctx.fillStyle = g;
    ctx.fillRect(W / 2 - w / 2, by - 38, w * carica, 10);
  }

  // telefono: pulsante SALTA (a destra, sopra la barra delle armi)
  if (touch && mio && (tr0.fase === 'gioco' || tr0.fase === 'ritirata')) {
    const r = 32, cx = W - 50, cy = by - 60;
    pannello(ctx, cx - r, cy - r, r * 2, r * 2, r, 0.55);
    scritta(ctx, 'SALTA', cx, cy, { font: 'bold 13px system-ui, sans-serif', bordo: 3 });
    stato.pulsanti.push({ id: 'salta', x: cx - r, y: cy - r, w: r * 2, h: r * 2 });
  }
  // suggerimenti (finché non hai mosso/sparato la prima volta)
  if (mio && tr0.fase === 'gioco' && (!stato.aiuti.mosso || !stato.aiuti.sparato)) {
    const riga = input.ultimoTipo === 'pad'
      ? (!stato.aiuti.sparato ? 'levetta destra mira · tieni RT per caricare · lascia per sparare' : 'levetta sinistra cammina · A salta · LB/RB cambia arma')
      : touch
      ?(!stato.aiuti.sparato ? 'trascina col dito a destra per mirare: più lungo = più forte · lascia per sparare' : 'sinistra: cammina · SALTA per saltare')
      : (!stato.aiuti.sparato ? 'mouse per mirare · tieni premuto il tasto sinistro per caricare · lascia per sparare' : 'A/D cammina · Invio salta · 1-7 o Q/E cambia arma');
    pannello(ctx, W / 2 - Math.min(W - 20, 560) / 2, 82, Math.min(W - 20, 560), 30, 12);
    scritta(ctx, riga, W / 2, 97, { font: 'bold 12px system-ui, sans-serif', bordo: 3 });
  }
}

function vento(ctx, x, y, v, tempo) {
  // freccia lunga quanto il vento, verso dove soffia
  const L = 60;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(x, y - 5, L, 10);
  const w = Math.abs(v) * (L / 2);
  const cx = x + L / 2;
  const ondeggia = Math.sin(tempo * 6) * 1.5;
  ctx.fillStyle = '#8fd3ff';
  if (v > 0) ctx.fillRect(cx, y - 5, w + ondeggia, 10);
  else if (v < 0) ctx.fillRect(cx - w - ondeggia, y - 5, w + ondeggia, 10);
  ctx.fillStyle = '#fff6dc';
  ctx.fillRect(cx - 1, y - 7, 2, 14);
  scritta(ctx, v === 0 ? '💨 0' : v > 0 ? '💨 →' : '← 💨', x + L / 2, y - 14, { font: 'bold 10px system-ui, sans-serif', bordo: 2 });
}

export function iconaArma(ctx, id, x, y, k = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  if (id === 'lanciarazzi') { ctx.scale(0.62, 0.62); disegnaArma(ctx, 'lanciarazzi', -18, 2, -0.35, 1, 0); }
  else if (id === 'granata') { ctx.scale(1.7, 1.7); disegnaFormaGranata(ctx, 0, 2, -0.3); }
  else if (id === 'fucile') fucile(ctx);
  else if (id === 'mitra') { ctx.scale(0.68, 0.68); disegnaArma(ctx, 'mitra', -16, 4, -0.3, 1, 0); }
  else if (id === 'mazza') disegnaArmaMischia(ctx, 'mazza', -15, 13, -0.75);
  else if (id === 'mina') disegnaIconaMina(ctx, 0, 6, 1.3);
  else if (id === 'ciabatta') disegnaCiabatta(ctx, 0, 2, 0.55, -0.3);
  ctx.restore();
}

// fucile a pompa (icona): canna lunga, pompa, calcio di legno
function fucile(ctx) {
  ctx.rotate(-0.35);
  ctx.fillStyle = '#7a4a24';
  ctx.strokeStyle = '#241208';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.lineTo(-8, -3);
  ctx.lineTo(-8, 3);
  ctx.lineTo(-20, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2c3036';
  ctx.fillRect(-8, -3.5, 12, 6);
  ctx.strokeRect(-8, -3.5, 12, 6);
  ctx.fillRect(4, -3, 18, 3);
  ctx.fillStyle = '#5a3620';
  ctx.fillRect(6, 0.5, 9, 4);
}
