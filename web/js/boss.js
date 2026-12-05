// BOSS: il Sergente Sorcio, un topo commando (personaggio ORIGINALE: bandana, cinturone, sigaro, cicatrice).
// Per degli scarafaggi è un gigante. Arriva A CASO durante un'ondata (o a un nuovo livello delle tane) con
// l'allarme; ha tantissima vita (barra in basso, hud.js) e attacca a turno:
//  - SPAZZATA: si pianta e ruota il mitragliatore da un lato all'altro sparando
//  - CARICA: si abbassa col "!" sopra la testa (preavviso), poi corre dritto e travolge chi trova;
//    se sbatte contro un muro resta stordito per un po' (è il momento di colpirlo!)
//  - GRANATE: ne lancia tre intorno a te
//  - RINFORZI: quando la vita scende sotto 2/3 e 1/3 chiama aiuto dalle tane
// Sotto 1/3 si infuria: più veloce, quasi senza pause. Le esplosioni lo stordiscono solo per un attimo.
// Parametri: CONFIG.nemici.tipi.topo e CONFIG.boss.

import { CONFIG } from './config.js';
import { creaNemico, movimentoTiratore } from './nemici.js';
import { punta, avvicina } from './antipatici.js';
import { scegliTipo, scegliTana } from './ondate.js';
import { lineaLibera } from './collisioni.js';
import { colpisci } from './combattimento.js';
import { lanciaGranata } from './esplosioni.js';
import { aggiungiTesto } from './testi.js';
import { aggiungiBriciole } from './particelle.js';
import { fumo } from './splatter.js';
import { suono } from './audio.js';

const FERMO = { x: 0, y: 0 };
const caso = (a, b) => a + Math.random() * (b - a);
const scegli = (l) => l[Math.floor(Math.random() * l.length)];
const T = () => CONFIG.nemici.tipi.topo;

// Le battute (si traducono quando si mostrano)
export const FRASI_BOSS = {
  arrivo: ['ATTENTI, VERMI!', 'CHI HA TOCCATO IL MIO FORMAGGIO?'],
  rinforzi: ['RAGAZZI, A ME!', 'RINFORZI!'],
  carica: ['TRAVOLGO TUTTO!', 'LEVATEVI!'],
  sbatte: ['...chi ha messo qui il muro?'],
};

export function bossVivo(mondo) {
  return mondo.nemici.find((n) => n.boss && !n.morto);
}

// Il boss esce da una tana lontana e fuori dalla vista dei giocatori
export function arrivaBoss(stato) {
  const mondo = stato.mondo;
  if (bossVivo(mondo) || !mondo.tane.length) return null;
  const t = scegliTana(mondo);
  const livello = stato.modalita === 'tane' ? stato.tane.livello : stato.ondate.numero;
  const n = creaNemico('topo', t.x, t.y, livello);
  const k = 1 + (mondo.giocatori.length - 1) * CONFIG.boss.vitaPerGiocatore;
  n.vita = n.vitaMax = Math.round(n.vitaMax * k);
  mondo.nemici.push(n);
  fumo(mondo, t.x, t.y, 30, 16, 2.5);
  const titolo = 'ARRIVA IL SERGENTE SORCIO!';
  if (stato.modalita === 'tane') stato.tane.avviso = { testo: titolo, vita: 4, durata: 4 };
  else stato.ondate.banner = { titolo, sotto: 'Il boss: tanta vita e attacchi tosti', vita: 3.2, durata: 3.2 };
  suono('allarme');
  suono('squittio', null, 0.35);
  mondo.scossa = Math.max(mondo.scossa, 0.5);
  return n;
}

// Ondate: all'inizio di ogni ondata si decide se (e quando) arriva il boss
export function preparaBossOndata(o) {
  const B = CONFIG.boss;
  o.boss = null;
  if (o.numero < B.da) return;
  o.senzaBoss = (o.senzaBoss ?? 1) + 1;                 // ondate di fila senza boss
  if (o.senzaBoss < 2) return;                          // mai due ondate di fila
  if (Math.random() < B.probabilita || o.senzaBoss > B.garantitoOgni) {
    o.boss = { quando: caso(B.dopo[0], B.dopo[1]), arrivato: false };
    o.senzaBoss = 0;
  }
}

// Ondate: arriva quando è uscita la parte giusta dei rivali dell'ondata
export function controllaBossOndata(stato) {
  const o = stato.ondate;
  if (!o.boss || o.boss.arrivato || !o.totale) return;
  if ((o.totale - o.daGenerare) / o.totale >= o.boss.quando) {
    o.boss.arrivato = true;
    arrivaBoss(stato);
  }
}

// Tane: a ogni nuovo livello (dal livello daLivello) può arrivare
export function controllaBossTane(stato, livelloPrima) {
  const B = CONFIG.boss;
  const s = stato.tane;
  if (s.livello > livelloPrima && s.livello >= B.daLivello && Math.random() < B.probLivello) arrivaBoss(stato);
}

function parla(mondo, n, gruppo, colore = '#ffd27a') {
  aggiungiTesto(mondo, scegli(FRASI_BOSS[gruppo]), n.x, n.y - 150, colore);
}

function chiamaRinforzi(mondo, n) {
  const aperte = mondo.tane.filter((t) => t.aperta);
  if (!aperte.length) return;
  const vicine = [...aperte].sort((a, b) => Math.hypot(a.x - n.x, a.y - n.y) - Math.hypot(b.x - n.x, b.y - n.y));
  for (let i = 0; i < T().rinforzi.quanti; i++) {
    const t = vicine[i % vicine.length];
    const m = creaNemico(scegliTipo(n.livello || 1), t.x, t.y, n.livello || 1);
    m.comparsa = -i * 0.5;
    m.furia = 5;
    mondo.nemici.push(m);
  }
  parla(mondo, n, 'rinforzi');
  suono('squittio', n);
}

function fineAttacco(n, infuriato) {
  const ia = n.ia;
  ia.fase = 'avvicina';
  ia.timer = infuriato ? caso(0.2, 0.5) : caso(T().pausa[0], T().pausa[1]) * (n.moltPausa || 1);
  n.colpo = 0;
  n.inCarica = false;
  n.preavviso = false;
}

export function decidiBoss(n, mondo, dt) {
  const D = T();
  const ia = n.ia;
  ia.sbattuto = false;                                   // (se era stordito per il muro, ora è passato)
  if (!ia.salutato) { ia.salutato = true; parla(mondo, n, 'arrivo'); suono('squittio', n); }
  const infuriato = n.vita < n.vitaMax * D.infuriato;
  n.furiosa = infuriato ? 1 : 0;
  n.velocitaBase = D.velocita * (infuriato ? 1.3 : 1);
  if (ia.soglie.length && n.vita < n.vitaMax * ia.soglie[0]) {
    ia.soglie.shift();
    chiamaRinforzi(mondo, n);
  }
  const { b, d, ux, uy, vede } = punta(n, mondo);
  const mira = { x: ux, y: uy };

  if (ia.fase === 'raffica') {
    // spazzata col mitragliatore: l'arma ruota da un lato all'altro
    ia.timer -= dt;
    const k = 1 - Math.max(0, ia.timer) / D.raffica.durata;
    const a = ia.angolo + (k * 2 - 1) * D.raffica.ampiezza * ia.lato;
    if (ia.timer <= 0) fineAttacco(n, infuriato);
    return { dir: FERMO, mira: { x: Math.cos(a), y: Math.sin(a) }, fuoco: ia.timer > 0 };
  }
  if (ia.fase === 'preavviso') {
    // si abbassa, gratta il pavimento, punta il bersaglio (nella prima metà lo segue ancora)
    ia.timer -= dt;
    n.colpo = 1 - Math.max(0, ia.timer) / D.carica.preavviso;
    if (ia.timer > D.carica.preavviso * 0.5) ia.dirCarica = mira;
    if (ia.timer <= 0) {
      ia.fase = 'carica';
      ia.timer = D.carica.durata;
      ia.colpiti = new Set();
      n.inCarica = true;
      n.preavviso = false;
      suono('carica', n);
    }
    if (Math.random() < dt * 12) aggiungiBriciole(mondo, n.x - ia.dirCarica.x * 20, n.y, 4, '#8a7a66', 2, 80);
    return { dir: FERMO, mira: ia.dirCarica, fuoco: false };
  }
  if (ia.fase === 'carica') {
    ia.timer -= dt;
    const c = ia.dirCarica;
    n.velocitaMax = D.carica.velocita;
    // travolge chi trova (giocatori e aiutanti; i rivali li spinge via)
    for (const g of [...mondo.giocatori, ...mondo.alleati]) {
      if (g.morto || ia.colpiti.has(g)) continue;
      if (Math.hypot(g.x - n.x, g.y - n.y) < (n.raggio || 26) + CONFIG.giocatore.raggio + 6) {
        ia.colpiti.add(g);
        colpisci(mondo, g, D.carica.danno, c.x, c.y, { spinta: D.carica.spinta, autore: n });
        if (!g.morto) g.stordito = Math.max(g.stordito || 0, D.carica.stordimento);
        aggiungiTesto(mondo, 'SBADABAM!', g.x, g.y - 30, '#ffffff');
      }
    }
    // contro un muro: sbatte e resta stordito
    if (!lineaLibera(n.x, n.y, n.x + c.x * 36, n.y + c.y * 36, mondo.mappa.muri)) {
      fineAttacco(n, infuriato);
      ia.sbattuto = true;
      n.stordito = D.carica.sbatte;
      mondo.scossa = Math.max(mondo.scossa, 0.4);
      aggiungiTesto(mondo, 'BONK!', n.x, n.y - 120, '#ffffff');
      if (Math.random() < 0.5) parla(mondo, n, 'sbatte', '#cfd8ff');
      suono('scatolata', n);
      return { dir: FERMO, mira: null, fuoco: false };
    }
    if (ia.timer <= 0) fineAttacco(n, infuriato);
    if (Math.random() < dt * 20) aggiungiBriciole(mondo, n.x, n.y, 4, '#8a7a66', 2, 90);
    return { dir: c, mira: c, fuoco: false };
  }
  if (ia.fase === 'granate') {
    ia.timer -= dt;
    if (ia.timer <= 0 && ia.lanci > 0 && !b.morto) {
      const s = D.granate.sparpaglia;
      lanciaGranata(mondo, n, b.x + caso(-s, s), b.y + caso(-s, s) * 0.7);
      ia.lanci--;
      ia.timer = 0.3;
      n.colpo = 1;
    }
    n.colpo = Math.max(0, n.colpo - dt * 4);
    if (ia.lanci <= 0 && ia.timer <= 0) fineAttacco(n, infuriato);
    return { dir: FERMO, mira, fuoco: false };
  }

  // avvicina: si mette alla sua distanza e intanto sceglie il prossimo attacco
  if (!vede) return { dir: avvicina(n, mondo, ux, uy, vede), mira: null, fuoco: false };
  ia.timer -= dt;
  if (ia.timer <= 0 && !b.morto) {
    const opzioni = [];
    if (d < 560) opzioni.push('raffica', 'raffica');
    if (d > 110 && d < 430) opzioni.push('carica', 'carica');
    if (d > 170 && d < 420) opzioni.push('granate');
    const varie = opzioni.filter((x) => x !== ia.ultimo);
    const attacco = scegli(varie.length ? varie : opzioni.length ? opzioni : ['raffica']);
    ia.ultimo = attacco;
    if (attacco === 'raffica') {
      ia.fase = 'raffica';
      ia.timer = D.raffica.durata;
      ia.angolo = Math.atan2(uy, ux);
      ia.lato = Math.random() < 0.5 ? -1 : 1;
    } else if (attacco === 'carica') {
      ia.fase = 'preavviso';
      ia.timer = D.carica.preavviso;
      n.preavviso = true;
      ia.dirCarica = mira;
      if (Math.random() < 0.5) parla(mondo, n, 'carica');
      suono('squittio', n);
    } else {
      ia.fase = 'granate';
      ia.lanci = D.granate.quante;
      ia.timer = 0.15;
    }
    return { dir: FERMO, mira, fuoco: false };
  }
  return { dir: movimentoTiratore(n, mondo, dt, D.distanza, ux, uy, d), mira, fuoco: false };
}
