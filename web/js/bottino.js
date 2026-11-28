// Bottino a terra: monete, armi, munizioni e granate. Saltella fuori dal nemico, si raccoglie
// passandoci sopra. Le monete vicine ti vengono incontro.
// Armi: con la fionda o con la stessa arma si raccolgono passandoci sopra (stessa arma = più colpi).
// Arma DIVERSA da quella che hai: niente scambio automatico, compare il pulsante "Prendi"
// (stato.armaVicina) e si scambia con scambiaArma(): la tua resta a terra con i colpi rimasti.

import { CONFIG } from './config.js';
import { creaArma } from './armi.js';
import { aggiungiTesto } from './testi.js';
import { disegnaArma } from './disegnoArmi.js';
import { disegnaFormaGranata, disegnaIconaMina, disegnaStimpack } from './disegnoOggetti.js';
import { disegnaIconaC4 } from './c4.js';
import { spingiFuoriMuri } from './collisioni.js';
import { suono } from './audio.js';
import { nuovoUid } from './uid.js';

export function creaBottino(tipo, x, y, extra = {}) {
  const a = Math.random() * Math.PI * 2;
  const v = 40 + Math.random() * 90;
  return {
    uid: nuovoUid(),
    tipo, x, y,
    h: 20,
    vx: Math.cos(a) * v,
    vy: Math.sin(a) * v * 0.6,
    vh: 160 + Math.random() * 100,
    vita: CONFIG.bottino.durata,
    attesa: 0.4,               // appena uscito non si raccoglie subito
    fase: Math.random() * 6,
    ...extra,
  };
}

// Suoni di raccolta: solo per il giocatore di questo schermo (gli altri li sentono sul loro)
function suonaPer(mondo, g, nome) {
  if (g === mondo.giocatore) suono(nome);
}

export function aggiornaBottino(stato, dt) {
  const mondo = stato.mondo;
  const B = CONFIG.bottino;
  const muri = mondo.mappa.muri;
  const vivi = mondo.giocatori.filter((g) => !g.morto);
  const distVicina = new Map();
  for (const g of mondo.giocatori) g.armaVicina = null;

  mondo.bottino = mondo.bottino.filter((b) => {
    b.vita -= dt;
    if (b.vita <= 0) return false;
    b.attesa = Math.max(0, b.attesa - dt);
    b.fase += dt;

    // saltelli e attrito
    b.vh -= 900 * dt;
    b.h += b.vh * dt;
    if (b.h < 0) {
      b.h = 0;
      b.vh = Math.abs(b.vh) > 60 ? -b.vh * 0.35 : 0;
      b.vx *= 0.75;
      b.vy *= 0.75;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (spingiFuoriMuri(b, 10, muri)) { b.vx *= -0.5; b.vy *= -0.5; }

    if (!vivi.length || b.attesa > 0) return true;
    // il giocatore più vicino
    let g = vivi[0];
    let d = Math.hypot(g.x - b.x, g.y - b.y);
    for (const altro of vivi) {
      const da = Math.hypot(altro.x - b.x, altro.y - b.y);
      if (da < d) { d = da; g = altro; }
    }
    const dx = g.x - b.x;
    const dy = g.y - b.y;
    if (b.tipo === 'soldi' && d < B.raggioCalamita && d > 0) {
      const passo = Math.min(d, 380 * dt);
      b.x += (dx / d) * passo;
      b.y += (dy / d) * passo;
    }
    if (d >= B.raggioRaccolta) return true;
    // arma diversa da quella in mano: si propone lo scambio, non si raccoglie da sola
    if (b.tipo === 'arma' && g.arma.tipo !== 'fionda' && g.arma.tipo !== b.arma) {
      if (d < (distVicina.get(g) ?? Infinity)) { distVicina.set(g, d); g.armaVicina = b; }
      return true;
    }
    return !raccogli(stato, b, g);
  });
  stato.armaVicina = mondo.giocatore.armaVicina;
}

// Scambia l'arma in mano con quella a terra proposta (pulsante "Prendi" o tasto E)
export function scambiaArma(stato, g = stato.mondo.giocatore) {
  const b = g.armaVicina;
  if (!b) return;
  const mondo = stato.mondo;
  if (g.arma.tipo !== 'fionda' && g.arma.colpi > 0) {
    mondo.bottino.push(creaBottino('arma', g.x, g.y, {
      arma: g.arma.tipo, colpi: g.arma.colpi, vh: 120, attesa: 0.6,
    }));
  }
  g.arma = creaArma(b.arma, b.colpi);
  mondo.bottino = mondo.bottino.filter((x) => x !== b);
  g.armaVicina = null;
  if (g === mondo.giocatore) stato.armaVicina = null;
  aggiungiTesto(mondo, `${CONFIG.armi[b.arma].nome.toUpperCase()}!`, g.x, g.y, '#ffffff');
  suonaPer(mondo, g, 'arma');
}

// true = raccolto (sparisce da terra)
function raccogli(stato, b, g) {
  const mondo = stato.mondo;
  if (b.tipo === 'soldi') {
    g.soldi += CONFIG.bottino.valoreMoneta;
    g.soldiRaccolti += CONFIG.bottino.valoreMoneta;
    aggiungiTesto(mondo, `+${CONFIG.bottino.valoreMoneta}`, g.x, g.y, '#ffd84a');
    suonaPer(mondo, g, 'moneta');
    return true;
  }
  if (b.tipo === 'munizioni') {
    if (g.arma.tipo === 'fionda') return false;          // non servono alla fionda
    const n = CONFIG.armi[g.arma.tipo].munizioniScatola;
    g.arma.colpi += n;
    aggiungiTesto(mondo, `+${n} colpi`, g.x, g.y, '#bfe3ff');
    suonaPer(mondo, g, 'munizioni');
    return true;
  }
  if (b.tipo === 'granate') {
    const G = CONFIG.granate;
    if (g.granate >= G.massimo) return false;            // tasche piene
    const n = Math.min(CONFIG.bottino.granatePerScatola, G.massimo - g.granate);
    g.granate += n;
    aggiungiTesto(mondo, `+${n} granate`, g.x, g.y, '#c8f0a0');
    suonaPer(mondo, g, 'munizioni');
    return true;
  }
  if (b.tipo === 'mine') {
    const M = CONFIG.mine;
    if (g.mine >= M.massimo) return false;
    const n = Math.min(CONFIG.bottino.minePerScatola, M.massimo - g.mine);
    g.mine += n;
    aggiungiTesto(mondo, `+${n} mine`, g.x, g.y, '#c8f0a0');
    suonaPer(mondo, g, 'munizioni');
    return true;
  }
  if (b.tipo === 'c4') {
    if (g.c4 >= CONFIG.c4.massimo) return false;
    g.c4++;
    aggiungiTesto(mondo, '+1 C4', g.x, g.y, '#ffcf40');
    suonaPer(mondo, g, 'munizioni');
    return true;
  }
  if (b.tipo === 'stimpack') {
    if (g.vita >= g.vitaMax) return false;               // già in forma: resta a terra
    const cura = Math.min(CONFIG.stimpack.cura, g.vitaMax - g.vita);
    g.vita += cura;
    aggiungiTesto(mondo, `+${Math.round(cura)} vita`, g.x, g.y, '#9cff8a');
    suonaPer(mondo, g, 'cura');
    return true;
  }
  if (b.tipo === 'arma') {
    const nome = CONFIG.armi[b.arma].nome.toUpperCase();
    if (g.arma.tipo === b.arma) {
      g.arma.colpi += b.colpi;
      aggiungiTesto(mondo, `+${b.colpi} colpi`, g.x, g.y, '#bfe3ff');
      suonaPer(mondo, g, 'munizioni');
      return true;
    }
    g.arma = creaArma(b.arma, b.colpi);                  // avevi la fionda
    aggiungiTesto(mondo, `${nome}!`, g.x, g.y, '#ffffff');
    suonaPer(mondo, g, 'arma');
    return true;
  }
  return false;
}

export function disegnaBottino(ctx, b) {
  // lampeggia quando sta per sparire
  if (b.vita < 3 && Math.floor(b.vita * 8) % 2 === 0) return;
  const y = b.y - b.h;
  ctx.save();

  ctx.fillStyle = 'rgba(50, 30, 10, 0.25)';            // ombra
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, b.tipo === 'arma' ? 16 : 7, b.tipo === 'arma' ? 5 : 3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (b.tipo === 'soldi') {
    // moneta che gira
    const largo = Math.max(1.2, Math.abs(Math.cos(b.fase * 5)) * 6.5);
    ctx.fillStyle = '#f2c230';
    ctx.strokeStyle = '#9a6c08';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(b.x, y - 7, largo, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (largo > 3) {
      ctx.fillStyle = '#ffe68a';
      ctx.beginPath();
      ctx.ellipse(b.x - largo * 0.25, y - 8.5, largo * 0.35, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (b.tipo === 'munizioni') {
    ctx.fillStyle = '#5d6b2f';
    ctx.strokeStyle = '#2c3313';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(b.x - 9, y - 13, 18, 11, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e8c547';                          // punte dei proiettili
    for (const dx of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.roundRect(b.x + dx - 1.5, y - 18, 3, 6, 1.5);
      ctx.fill();
    }
  } else if (b.tipo === 'granate') {
    disegnaFormaGranata(ctx, b.x - 5, y - 8, -0.3);
    disegnaFormaGranata(ctx, b.x + 5, y - 7, 0.4);
  } else if (b.tipo === 'mine') {
    disegnaIconaMina(ctx, b.x, y - 6, 0.8);
  } else if (b.tipo === 'stimpack') {
    disegnaStimpack(ctx, b.x, y - 9, 1);
  } else if (b.tipo === 'c4') {
    disegnaIconaC4(ctx, b.x, y - 8, 0.8);
  } else if (b.tipo === 'arma') {
    // alone che pulsa: "raccoglimi"
    const p = 0.5 + Math.sin(b.fase * 5) * 0.5;
    ctx.fillStyle = `rgba(255, 240, 170, ${0.25 + p * 0.25})`;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y - 2, 22 + p * 4, 8 + p * 2, 0, 0, Math.PI * 2);
    ctx.fill();
    disegnaArma(ctx, b.arma, b.x - 8, y - 10 - p * 3, -0.15, 1, 0);
  }
  ctx.restore();
}
