// HUD in partita: vita e giubbotto, punteggio e combo, ondata e stanza, soldi, arma (con icona e colpi),
// granate e mine, banner, pulsanti toccabili. I menu (pausa, negozio, fine partita) sono in interfaccia.js.
// I pulsanti disegnati finiscono in stato.pulsanti = [{ id, x, y, w, h }] e main.js li usa per i tocchi.

import { CONFIG } from './config.js';
import { rivaliRimasti } from './ondate.js';
import { audioAttivo } from './audio.js';
import { disegnaFormaGranata, disegnaIconaMina } from './disegnoOggetti.js';
import { disegnaArma } from './disegnoArmi.js';
import { disegnaIconaC4 } from './c4.js';
import { taneAperte } from './tane.js';
import { disegnaArmaMischia } from './disegnoMischia.js';
import { tr } from './lingua.js';

// Notch e barra in basso: render.js disegna l'HUD già spostato dentro la zona sicura (schermo.js)

// il testo (in italiano) si mostra nella lingua scelta
function testo(ctx, t, x, y, { font = 'bold 15px system-ui, sans-serif', colore = '#fff6dc', allinea = 'left', bordo = 4 } = {}) {
  t = tr(String(t));
  ctx.font = font;
  ctx.textAlign = allinea;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(35, 20, 8, 0.85)';
  ctx.lineWidth = bordo;
  ctx.strokeText(t, x, y);
  ctx.fillStyle = colore;
  ctx.fillText(t, x, y);
}

function pannello(ctx, x, y, w, h, r = 10) {
  ctx.fillStyle = 'rgba(35, 20, 8, 0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function barra(ctx, x, y, w, h, frazione, colore) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  if (frazione > 0) {
    ctx.fillStyle = colore;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frazione)), h, h / 2);
    ctx.fill();
  }
}

function cuore(ctx, x, y, s) {
  ctx.fillStyle = '#e0533d';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.4, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.4, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  ctx.fill();
}

function scudo(ctx, x, y, s) {
  ctx.fillStyle = '#7fb6e6';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.6, y - s * 0.6);
  ctx.lineTo(x + s * 0.6, y - s * 0.6);
  ctx.lineTo(x + s * 0.6, y);
  ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.6, x, y + s * 0.75);
  ctx.quadraticCurveTo(x - s * 0.5, y + s * 0.6, x - s * 0.6, y);
  ctx.closePath();
  ctx.fill();
}

// Minimappa (modalità tane): stanze, tane aperte (rosse), scavi in corso (arancio), frigo, giocatori
function minimappa(ctx, stato, x, y, largo) {
  const mondo = stato.mondo;
  const mappa = mondo.mappa;
  const k = largo / mappa.larghezza;
  const alto = mappa.altezza * k;
  pannello(ctx, x - 4, y - 4, largo + 8, alto + 8, 8);
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.35)';
  ctx.lineWidth = 1;
  for (const s of mappa.stanze) ctx.strokeRect(x + s.x * k, y + s.y * k, s.w * k, s.h * k);
  const punto = (px, py, r, colore) => {
    ctx.fillStyle = colore;
    ctx.beginPath();
    ctx.arc(x + px * k, y + py * k, r, 0, Math.PI * 2);
    ctx.fill();
  };
  punto(mappa.frigo.x, mappa.frigo.y, 3, '#cfe6ff');
  for (const t of mondo.tane) if (t.aperta) punto(t.x, t.y, 3.2, '#ff4d3a');
  const lampeggia = Math.floor(stato.tempo * 4) % 2 === 0;
  for (const n of mondo.nemici) {
    if (n.scavo && !n.morto && lampeggia) punto(n.scavo.x, n.scavo.y, 3.5, '#ff9a2e');
  }
  for (const c of mondo.cariche) punto(c.x, c.y, 2, '#ffcf40');
  for (const a of mondo.alleati) if (!a.morto) punto(a.x, a.y, 2.5, '#ffe066');
  const g = mondo.giocatore;
  punto(g.x, g.y, 3.5, '#7bff6a');
}

// Pulsante rotondo con icona e numerino (touch)
function pulsanteTondo(ctx, stato, id, cx, cy, r, attivo, icona, numero) {
  ctx.globalAlpha = attivo ? 0.95 : 0.45;
  ctx.fillStyle = 'rgba(40, 25, 10, 0.55)';
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  icona();
  ctx.globalAlpha = 1;
  testo(ctx, `${numero}`, cx + r - 6, cy + r - 6, { font: 'bold 14px system-ui, sans-serif', allinea: 'center', bordo: 3 });
  stato.pulsanti.push({ id, x: cx - r, y: cy - r, w: r * 2, h: r * 2 });
}

export function disegnaHud(ctx, W, H, stato, touch, pad = false) {
  // tasti da mostrare: tastiera e mouse, oppure joypad
  const K = pad
    ? { mischia: '[RB]', granata: '[LT]', mina: '[LB]', c4: '[Y]', detona: '[B]', prendi: '[X]' }
    : { mischia: '[tasto destro]', granata: '[Spazio]', mina: '[Q]', c4: '[F]', detona: '[G]', prendi: '[E]' };
  const g = stato.mondo.giocatore;
  const top = 10;
  stato.pulsanti = [];
  if (stato.finita) return;                    // la schermata finale è in interfaccia.js

  // ---------- in alto a sinistra: pausa, vita, giubbotto, punteggio ----------
  pannello(ctx, 8, top, 34, 34, 9);
  ctx.fillStyle = '#fff6dc';
  ctx.fillRect(19, top + 9, 4, 16);
  ctx.fillRect(27, top + 9, 4, 16);
  stato.pulsanti.push({ id: 'pausa', x: 4, y: top - 4, w: 42, h: 42 });

  const bw = Math.min(160, W * 0.32);
  const x0 = 50;
  pannello(ctx, x0, top, bw + 52, 34);
  cuore(ctx, x0 + 14, top + 11, 8);
  const rv = g.vita / g.vitaMax;
  barra(ctx, x0 + 26, top + 5, bw, 11, rv, rv > 0.5 ? '#7bc043' : rv > 0.25 ? '#f0b429' : '#e0533d');
  testo(ctx, `${Math.ceil(g.vita)}`, x0 + 30 + bw, top + 10, { font: 'bold 12px system-ui, sans-serif', bordo: 3 });
  scudo(ctx, x0 + 14, top + 25, 9);
  barra(ctx, x0 + 26, top + 21, bw, 8, g.armatura / g.armaturaMax, '#7fb6e6');
  if (g.armatura > 0) testo(ctx, `${Math.ceil(g.armatura)}`, x0 + 30 + bw, top + 25, { font: 'bold 11px system-ui, sans-serif', bordo: 3, colore: '#cfe6ff' });

  testo(ctx, `${stato.punteggio} punti`, x0 + 4, top + 50, { font: 'bold 14px system-ui, sans-serif' });
  if (stato.combo.n >= 2) {
    const pulsa = 1 + Math.sin(stato.tempo * 14) * 0.08;
    ctx.save();
    ctx.translate(x0 + 4, top + 72);
    ctx.scale(pulsa, pulsa);
    testo(ctx, `COMBO x${stato.combo.n}`, 0, 0, { font: '900 16px system-ui, sans-serif', colore: '#ffcf40' });
    ctx.restore();
    barra(ctx, x0 + 4, top + 84, 80, 4, stato.combo.timer / CONFIG.punteggio.combo, '#ffcf40');
  }

  // ---------- in alto al centro: ondata (o tane aperte), rivali, stanza ----------
  const o = stato.ondate;
  if (stato.modalita === 'tane') {
    const t = stato.tane;
    const mm = Math.floor(t.tempo / 60);
    const ss = String(Math.floor(t.tempo % 60)).padStart(2, '0');
    testo(ctx, `Tane aperte: ${taneAperte(stato.mondo)}`, W / 2, top + 9, {
      font: 'bold 15px system-ui, sans-serif', allinea: 'center', colore: '#ffb38a',
    });
    testo(ctx, `${mm}:${ss} · livello ${t.livello}`, W / 2, top + 28, { font: '12px system-ui, sans-serif', allinea: 'center', bordo: 3 });
    if (t.avviso) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.avviso.vita * 2);
      testo(ctx, t.avviso.testo, W / 2, H * 0.24, { font: '900 17px system-ui, sans-serif', allinea: 'center', colore: '#ffcf40', bordo: 5 });
      ctx.restore();
    }
    minimappa(ctx, stato, 50, top + 96, Math.min(130, W * 0.3));
  } else if (o.numero > 0) {
    testo(ctx, `Ondata ${o.numero}`, W / 2, top + 9, { font: 'bold 15px system-ui, sans-serif', allinea: 'center' });
    if (o.fase === 'combattimento') {
      testo(ctx, `rivali: ${rivaliRimasti(stato)}`, W / 2, top + 28, { font: '12px system-ui, sans-serif', allinea: 'center', bordo: 3 });
    }
  }
  if (stato.bannerStanza) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, stato.bannerStanza.vita * 2);
    testo(ctx, stato.bannerStanza.nome.toUpperCase(), W / 2, top + 52, {   // (testo() la traduce già)
      font: '900 18px system-ui, sans-serif', allinea: 'center', colore: '#ffe9b0', bordo: 5,
    });
    ctx.restore();
  }

  // ---------- in alto a destra: soldi, arma, granate/mine, audio ----------
  ctx.fillStyle = '#f2c230';
  ctx.strokeStyle = '#9a6c08';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(W - 22, top + 10, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  testo(ctx, `${g.soldi}`, W - 36, top + 10, { font: 'bold 18px system-ui, sans-serif', allinea: 'right' });

  const A = CONFIG.armi[g.arma.tipo];
  const colpi = Number.isFinite(g.arma.colpi) ? g.arma.colpi : '∞';
  const scarso = Number.isFinite(g.arma.colpi) && g.arma.colpi <= 5;
  pannello(ctx, W - 150, top + 24, 142, 30, 8);
  disegnaArma(ctx, g.arma.tipo, W - 124, top + 41, 0, 1, 0);
  testo(ctx, `${colpi}`, W - 14, top + 39, {
    font: 'bold 16px system-ui, sans-serif', allinea: 'right', colore: scarso ? '#ffb0a0' : '#fff6dc',
  });
  testo(ctx, A.nome, W - 14, top + 64, { font: 'bold 11px system-ui, sans-serif', allinea: 'right', bordo: 3 });

  if (!touch) {
    // su PC: arma corpo a corpo, granate e mine con i tasti
    if (g.mischia) {
      disegnaArmaMischia(ctx, g.mischia, W - 141, top + 90, -0.5);
      testo(ctx, K.mischia, W - 120, top + 86, {
        font: 'bold 12px system-ui, sans-serif', bordo: 3, colore: '#ffd9a8',
      });
    }
    disegnaFormaGranata(ctx, W - 136, top + 108, 0);
    testo(ctx, `${g.granate} ${K.granata}`, W - 126, top + 108, { font: 'bold 12px system-ui, sans-serif', bordo: 3, colore: g.granate ? '#d8f0b0' : '#9a8f80' });
    disegnaIconaMina(ctx, W - 136, top + 130, 0.7);
    testo(ctx, `${g.mine} ${K.mina}`, W - 126, top + 130, { font: 'bold 12px system-ui, sans-serif', bordo: 3, colore: g.mine ? '#d8f0b0' : '#9a8f80' });
    if (stato.modalita === 'tane') {
      const piazzate = stato.mondo.cariche.filter((c) => c.autore === g).length;
      disegnaIconaC4(ctx, W - 136, top + 154, 0.6);
      testo(ctx, `${g.c4} ${K.c4}${piazzate ? ` · ${piazzate} piazzate ${K.detona}` : ''}`, W - 126, top + 154, {
        font: 'bold 12px system-ui, sans-serif', bordo: 3, colore: g.c4 || piazzate ? '#ffcf40' : '#9a8f80',
      });
    }
  }

  // pulsante audio
  {
    const x = W - 34;
    const y = touch ? top + 76 : stato.modalita === 'tane' ? top + 170 : top + 146;
    pannello(ctx, x - 2, y, 24, 22, 6);
    ctx.fillStyle = '#fff6dc';
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 8); ctx.lineTo(x + 7, y + 8); ctx.lineTo(x + 12, y + 4);
    ctx.lineTo(x + 12, y + 18); ctx.lineTo(x + 7, y + 14); ctx.lineTo(x + 3, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff6dc';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (audioAttivo()) {
      ctx.arc(x + 13, y + 11, 4, -0.9, 0.9);
      ctx.moveTo(x + 17.5, y + 4.5);
      ctx.arc(x + 13, y + 11, 7.5, -0.9, 0.9);
    } else {
      ctx.moveTo(x + 14, y + 7); ctx.lineTo(x + 20, y + 15);
      ctx.moveTo(x + 20, y + 7); ctx.lineTo(x + 14, y + 15);
    }
    ctx.stroke();
    stato.pulsanti.push({ id: 'audio', x: x - 8, y: y - 4, w: 36, h: 30 });
  }

  // ---------- pulsanti touch: granata e mina, sopra la zona di mira ----------
  if (touch) {
    const cy = H - 250;
    pulsanteTondo(ctx, stato, 'granata', W - 52, cy, 30, g.granate > 0 && g.attesaGranata <= 0, () => {
      ctx.save();
      ctx.translate(W - 52, cy + 2);
      ctx.scale(2, 2);
      disegnaFormaGranata(ctx, 0, 0, 0);
      ctx.restore();
    }, g.granate);
    pulsanteTondo(ctx, stato, 'mina', W - 124, cy, 30, g.mine > 0 && g.attesaMina <= 0, () => {
      disegnaIconaMina(ctx, W - 124, cy + 3, 1.5);
    }, g.mine);
    // arma corpo a corpo: sopra la granata (nelle tane ancora più su, sopra C4 e detonatore)
    if (g.mischia) {
      const my = stato.modalita === 'tane' ? cy - 144 : cy - 72;
      pulsanteTondo(ctx, stato, 'mischia', W - 52, my, 30, (g.attesaMischia || 0) <= 0, () => {
        disegnaArmaMischia(ctx, g.mischia, W - 68, my + 14, -0.8);
      }, '');
    }
    if (stato.modalita === 'tane') {
      const piazzate = stato.mondo.cariche.filter((c) => c.autore === g && c.detonazione === undefined).length;
      pulsanteTondo(ctx, stato, 'c4', W - 124, cy - 72, 30, g.c4 > 0 && g.attesaC4 <= 0, () => {
        disegnaIconaC4(ctx, W - 124, cy - 70, 1.4);
      }, g.c4);
      if (piazzate) {
        pulsanteTondo(ctx, stato, 'detona', W - 52, cy - 72, 30, true, () => {
          ctx.fillStyle = '#d9342b';                         // pulsantone rosso del detonatore
          ctx.strokeStyle = '#5a0f0a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(W - 52, cy - 72, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff6dc';
          ctx.font = '900 9px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('BOOM', W - 52, cy - 72);
        }, piazzate);
      }
    }
  }

  // ---------- boss: nome e barra della vita in basso al centro (in alto c'è già troppa roba) ----------
  const boss = stato.mondo.nemici.find((n) => n.boss && !n.morto);
  if (boss) {
    const w = Math.min(320, W * 0.5);
    const x = (W - w) / 2, y = H - 34;
    pannello(ctx, x - 8, y - 24, w + 16, 40, 10);
    testo(ctx, tr(CONFIG.nemici.tipi.topo.nome).toUpperCase(), W / 2, y - 12, {
      font: '900 13px system-ui, sans-serif', allinea: 'center', colore: boss.furiosa ? '#ff7a6a' : '#ffcf8a', bordo: 3,
    });
    const lampeggia = boss.furiosa && Math.floor(stato.tempo * 6) % 2 === 0;
    barra(ctx, x, y - 2, w, 10, boss.vita / boss.vitaMax, lampeggia ? '#ff8a5a' : '#e0533d');
  }

  // ---------- pulsante "Prendi <arma>" / "Apri il frigo" ----------
  if (stato.armaVicina || stato.vicinoFrigo) {
    const nome = stato.armaVicina
      ? tr('Prendi {arma}', { arma: tr(CONFIG.armi[stato.armaVicina.arma].nome).toUpperCase() })
      : tr('Apri il frigo 🛒');
    const etichetta = touch ? nome : `${nome}  ${K.prendi}`;
    ctx.font = 'bold 16px system-ui, sans-serif';
    const w = ctx.measureText(etichetta).width + 36;
    const h = 46;
    const r = { x: W / 2 - w / 2, y: H - 130, w, h };
    const pulsa = 0.85 + Math.sin(stato.tempo * 6) * 0.15;
    ctx.fillStyle = `rgba(255, 214, 90, ${pulsa})`;
    ctx.strokeStyle = '#5a3a0a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 23);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3a2408';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(etichetta, W / 2, r.y + h / 2 + 1);
    stato.pulsanti.push({ id: stato.armaVicina ? 'scambia' : 'frigo', ...r });
  }

  // ---------- banner centrale (inizio/fine ondata) ----------
  const b = o.banner;
  if (b) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, b.vita * 2, (b.durata - b.vita) * 5);
    const grande = Math.min(40, W / 11);
    testo(ctx, b.titolo, W / 2, H * 0.3, { font: `900 ${grande}px system-ui, sans-serif`, allinea: 'center', bordo: 7 });
    if (b.sotto) testo(ctx, b.sotto, W / 2, H * 0.3 + grande * 0.9, { font: 'bold 16px system-ui, sans-serif', allinea: 'center' });
    ctx.restore();
  }
  // co-op: steso, ma si rinasce accanto a un compagno
  if (stato.coop && g.morto) {
    const mancano = Math.max(0, Math.ceil(CONFIG.coop.rinascita - g.tempoMorte));
    testo(ctx, 'TI HANNO STESO!', W / 2, H * 0.42, { font: '900 28px system-ui, sans-serif', allinea: 'center', colore: '#ff8a5c', bordo: 6 });
    testo(ctx, `torni in gioco tra ${mancano} s, se resta in piedi qualcuno`, W / 2, H * 0.42 + 30, { font: 'bold 15px system-ui, sans-serif', allinea: 'center' });
  }
  if (stato.aiutanteInArrivo && o.fase === 'pausa') {
    testo(ctx, `${CONFIG.alleato.nome} arriva con la prossima ondata!`, W / 2, H * 0.3 + 60, {
      font: 'bold 14px system-ui, sans-serif', allinea: 'center', colore: '#ffe066',
    });
  }
}
