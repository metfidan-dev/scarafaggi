// ANTIPATICI: nemici speciali ispirati ai personaggi degli shorts (personaggi ORIGINALI, si AGGIUNGONO ai
// rivali di sempre), più gli insetti. Niente armi da fuoco: ognuno ha la sua mossa.
//  - La Sciura: ti insegue, occhiataccia e BORSETTATA (stordisce, schermo in bianco e nero)
//  - Il Viscido: velocissimo, ti sfila le monete e scappa; se sparisce i soldi sono persi, se lo abbatti li lascia
//  - Il Bullo del cantiere: lancia scatoloni a parabola (botta + stordimento)
//  - Il Caporale: urla nel megafono e mette in FURIA i rivali vicini (più veloci, meno pause tra le raffiche)
//  - Il Dottore losco: cura gli altri rivali con la siringa; se gli vai addosso ti punge (veleno)
//  - L'Infermiera furiosa: lancia cartelline a raffica; se la ferisci si infuria (raffiche lunghe, bianco e nero)
//  - Il Riccone: paga altri rivali che escono subito dalla tana; da morto lascia un mucchio di soldi
//  - Mosche (in gruppo): ti ronzano intorno e ogni tanto picchiano giù a morderti
//  - Formiche (in fila): si prendono le monete a terra e le portano nella tana; senza monete mordono
// I parametri sono in CONFIG.nemici.tipi, le comparse in CONFIG.speciali.

import { CONFIG } from './config.js';
import { creaNemico, scegliBersaglio, movimentoTiratore, pausaRaffica } from './nemici.js';
import { lineaLibera } from './collisioni.js';
import { direzioneFlusso, creaCampo, calcolaFlusso } from './navigazione.js';
import { colpisci, avvelena } from './combattimento.js';
import { creaProiettile } from './proiettili.js';
import { aggiungiTesto } from './testi.js';
import { aggiungiBriciole } from './particelle.js';
import { fumo } from './splatter.js';
import { suono } from './audio.js';

const FERMO = { x: 0, y: 0 };
const caso = (a, b) => a + Math.random() * (b - a);
const scegli = (l) => l[Math.floor(Math.random() * l.length)];

// Le battute (in italiano: si traducono quando si mostrano). Ogni gruppo ha il suo suono, che serve
// anche agli ospiti del co-op: lo ricavano dalla scritta che arriva con le istantanee.
const FRASI = {
  sciura: ['Prego?!', 'Ma come si permette?', 'Maleducato!', 'Che modi!'],
  scippo: ['GRAZIE CARO!', 'Offro io... coi tuoi!', 'Ciao bello!'],
  alVerde: ['Al verde?! Pfff.', 'Torno quando sei ricco.'],
  bullo: ['TIÈ!', 'PRENDI QUESTO!', 'CONSEGNA A DOMICILIO!'],
  caporale: ['MUOVERSI, LUMACHE!', 'SVEGLIA!', 'TUTTI ADDOSSO!', 'PIÙ VELOCI!', 'NIENTE PAUSE!'],
  cura: ['Firmi qui.', 'Come nuovo!', 'Questa la paga la mutua.'],
  puntura: ['Solo un pizzico!', 'Non fa male!'],
  infermiera: ['UFFA!', 'Il prossimo!', 'Ecco i suoi referti!'],
  furiosa: ['ADESSO BASTA!', 'NON SI FA!', 'MA IO TI...!'],
  riccone: ['PAGO IO!', "C'è da lavorare, ragazzi!", 'Tenete il resto!'],
};
const SUONO_FRASI = {
  sciura: null, scippo: 'scippo', alVerde: null, bullo: null, caporale: 'megafono',
  cura: 'cura', puntura: 'puntura', infermiera: 'sbuffo', furiosa: 'sbuffo', riccone: 'cassa',
};
// testo → suono (per gli ospiti del co-op)
export const SUONI_FRASI = {};
for (const [gruppo, lista] of Object.entries(FRASI)) {
  if (SUONO_FRASI[gruppo]) for (const f of lista) SUONI_FRASI[f] = SUONO_FRASI[gruppo];
}

function parla(mondo, n, gruppo, colore) {
  const testo = scegli(FRASI[gruppo]);
  aggiungiTesto(mondo, testo, n.x, n.y - 40 - (n.insetto ? 0 : 30), colore);
  if (SUONO_FRASI[gruppo]) suono(SUONO_FRASI[gruppo], n);
}

// ---------------- comparse ----------------

// Un antipatico al posto di un rivale normale? (null = no). Ogni tipo appena sbloccato esce quasi subito
// (è la novità dell'ondata), poi a caso con una probabilità che cresce. Limiti: un antipatico per tipo,
// due gruppi di insetti per tipo.
export function scegliSpeciale(livello, mondo) {
  const S = CONFIG.speciali;
  const vivi = (t) => mondo.nemici.filter((n) => n.tipoNemico === t && !n.morto);
  const libero = (t) => (S.gruppi[t]
    ? new Set(vivi(t).map((n) => n.gruppo)).size < S.maxGruppi
    : vivi(t).length < S.maxVivi);
  const sbloccati = Object.keys(S.da).filter((t) => livello >= S.da[t] && libero(t));
  if (!sbloccati.length) return null;
  mondo.specialiUsciti ??= new Set();
  const nuovi = sbloccati.filter((t) => !mondo.specialiUsciti.has(t));
  let tipo = null;
  if (nuovi.length && Math.random() < 0.5) tipo = scegli(nuovi);
  else {
    const primo = Math.min(...Object.values(S.da));
    const p = Math.min(S.probMax, S.probabilita + (livello - primo) * S.probPerOndata);
    if (Math.random() < p) tipo = scegli(sbloccati);
  }
  if (tipo) mondo.specialiUsciti.add(tipo);
  return tipo;
}

// I rivali che escono dalla tana (x, y): uno, oppure un gruppo di insetti che escono uno dopo l'altro
export function generaRivali(tipo, x, y, livello) {
  const S = CONFIG.speciali;
  const quanti = S.gruppi[tipo] || 1;
  const gruppo = quanti > 1 ? { tana: { x, y }, campo: null } : null;
  const lista = [];
  for (let i = 0; i < quanti; i++) {
    const n = creaNemico(tipo, x + (i ? caso(-10, 10) : 0), y + (i ? caso(-6, 6) : 0), livello);
    n.comparsa = -i * S.sfasamento * 1.6;          // la comparsa sale di 1,6 al secondo
    if (gruppo) n.gruppo = gruppo;
    lista.push(n);
  }
  return lista;
}

// Valori iniziali della "testa" di ogni antipatico (creaNemico)
export function preparaSpeciale(n, T) {
  const ia = n.ia;
  ia.fase = null;
  ia.timer = 0;
  ia.pausa = 1 + Math.random();
  if (n.tipoNemico === 'caporale') ia.prossimoUrlo = caso(2, 3.5);
  if (n.tipoNemico === 'riccone') { ia.prossimaChiamata = caso(2.5, 4); ia.chiamate = 0; }
  if (n.tipoNemico === 'infermiera') ia.vitaPrima = n.vita;
  if (n.tipoNemico === 'mosca') {
    ia.angolo = Math.random() * Math.PI * 2;
    ia.raggioGiro = caso(T.giro[0], T.giro[1]);
    ia.prossima = caso(T.picchiata[0], T.picchiata[1]);
    ia.ritirata = 0;
  }
  if (n.tipoNemico === 'formica') { ia.morso = 0; ia.cerca = 0; ia.moneta = null; }
  if (T.boss) {
    n.boss = true;
    ia.fase = 'avvicina';
    ia.timer = 2;
    ia.soglie = [...T.rinforzi.soglie];
  }
}

// ---------------- aiuti ----------------

// Bersaglio, distanza, direzione e se lo vede (muri in mezzo / troppo lontano)
export function punta(n, mondo, soloUmani = false) {
  let b;
  if (soloUmani) {
    const vivi = mondo.giocatori.filter((g) => !g.morto);
    b = (vivi.length ? vivi : mondo.giocatori)
      .reduce((a, c) => (Math.hypot(a.x - n.x, a.y - n.y) < Math.hypot(c.x - n.x, c.y - n.y) ? a : c));
  } else {
    b = scegliBersaglio(n, mondo);
  }
  const dx = b.x - n.x;
  const dy = b.y - n.y;
  const d = Math.hypot(dx, dy) || 1;
  const vede = d < mondo.mappa.ambiente.raggio && lineaLibera(n.x, n.y, b.x, b.y, mondo.mappa.muri);
  return { b, d, ux: dx / d, uy: dy / d, vede };
}

// Verso il bersaglio: dritto se lo vede, altrimenti per la strada tra le stanze
export function avvicina(n, mondo, ux, uy, vede) {
  if (vede) return { x: ux, y: uy };
  return direzioneFlusso(mondo.mappa.griglia, n.x, n.y) || { x: ux, y: uy };
}

function verso(n, x, y, frazione = 1) {
  const dx = x - n.x, dy = y - n.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: (dx / d) * frazione, y: (dy / d) * frazione };
}

const ferma = (ux, uy) => ({ dir: FERMO, mira: { x: ux, y: uy }, fuoco: false });
const vai = (dir, mira = null) => ({ dir, mira, fuoco: false });

// ---------------- i comportamenti ----------------

function sciura(n, mondo, dt, T) {
  const ia = n.ia;
  const { b, d, ux, uy, vede } = punta(n, mondo);
  ia.pausa = Math.max(0, ia.pausa - dt);
  if (ia.fase === 'occhiataccia') {
    ia.timer -= dt;
    if (ia.timer <= 0) { ia.fase = 'colpo'; ia.timer = T.durataColpo; ia.colpito = false; }
    return ferma(ux, uy);
  }
  if (ia.fase === 'colpo') {
    ia.timer -= dt;
    n.colpo = 1 - Math.max(0, ia.timer) / T.durataColpo;
    if (n.colpo > 0.55 && !ia.colpito) {
      ia.colpito = true;
      if (!b.morto && d < T.portata * 1.6) borsettata(mondo, n, b, T, ux, uy);
    }
    if (ia.timer <= 0) { ia.fase = null; n.colpo = 0; n.espressione = null; ia.pausa = T.pausa; }
    return ferma(ux, uy);
  }
  if (vede && !b.morto && d < T.portata && ia.pausa <= 0) {
    ia.fase = 'occhiataccia';
    ia.timer = T.occhiataccia;
    n.espressione = 'arrabbiata';
    if (Math.random() < 0.6) parla(mondo, n, 'sciura', '#ffb0c8');
    return ferma(ux, uy);
  }
  // dopo una borsettata si allontana un attimo, impettita, poi torna alla carica
  if (vede && ia.pausa > T.pausa * 0.5) return vai({ x: -ux * 0.45, y: -uy * 0.45 }, { x: ux, y: uy });
  return vai(avvicina(n, mondo, ux, uy, vede));
}

function borsettata(mondo, n, c, T, ux, uy) {
  colpisci(mondo, c, T.danno, ux, uy, { spinta: T.spinta, autore: n });
  if (!c.morto) c.stordito = Math.max(c.stordito || 0, T.stordimento);
  if (c.umano && !c.morto) {
    c.borsettato = 0.9;                              // co-op: anche gli ospiti vedono in bianco e nero
    if (c === mondo.giocatore) mondo.biancoNero = 0.9;
  }
  aggiungiTesto(mondo, 'SBAM!', c.x, c.y - 20, '#ffffff');
  suono('borsettata', c);
}

function viscido(n, mondo, dt, T) {
  const ia = n.ia;
  if (ia.fase === 'fuga') {
    ia.timer += dt;
    const muri = mondo.mappa.muri;
    const visto = mondo.giocatori.some((g) => !g.morto && Math.hypot(g.x - n.x, g.y - n.y) < mondo.mappa.ambiente.raggio
      && lineaLibera(g.x, g.y, n.x, n.y, muri));
    if (n.rubati > 0 && ((ia.timer > T.fuga && !visto) || ia.timer > T.fugaMax)) {
      // se l'è svignata: i soldi sono persi
      n.rimuovi = true;
      fumo(mondo, n.x, n.y, 30, 8, 1.2);
      aggiungiTesto(mondo, "Se l'è svignata coi tuoi soldi!", n.x, n.y - 40, '#ff9a8a');
      return ferma(0, 1);
    }
    if (!n.rubati && ia.timer > T.fuga) ia.fase = null;          // al verde: torna a provarci
    // scappa: al contrario della strada verso i giocatori, a zig-zag
    const { ux, uy } = punta(n, mondo, true);
    const via = direzioneFlusso(mondo.mappa.griglia, n.x, n.y);
    let fx = via ? -via.x : -ux;
    let fy = via ? -via.y : -uy;
    const zz = Math.sin(n.tempo * 4) * 0.5;
    fx += -fy * zz;
    fy += fx * zz;
    const m = Math.hypot(fx, fy) || 1;
    return vai({ x: fx / m, y: fy / m });
  }
  // insegue il giocatore più vicino (solo gli umani hanno i soldi)
  const { b, d, ux, uy, vede } = punta(n, mondo, true);
  if (!b.morto && vede && d < CONFIG.giocatore.raggio * 2 + 6) {
    const k = Math.min(T.furto, Math.floor(b.soldi || 0));
    if (k > 0) {
      b.soldi -= k;
      b.soldiRaccolti = Math.max(0, (b.soldiRaccolti || 0) - k);
      n.rubati += k;
      n.carica = 1;
      aggiungiTesto(mondo, `-${k}`, b.x, b.y - 30, '#ff6a5a');
      parla(mondo, n, 'scippo', '#d9b3ff');
    } else {
      parla(mondo, n, 'alVerde', '#d9b3ff');
    }
    ia.fase = 'fuga';
    ia.timer = 0;
    return ferma(ux, uy);
  }
  return vai(avvicina(n, mondo, ux, uy, vede));
}

function bullo(n, mondo, dt, T) {
  const ia = n.ia;
  const { b, d, ux, uy, vede } = punta(n, mondo);
  n.vuoto = Math.max(0, (n.vuoto || 0) - dt);
  if (!vede) {
    ia.fase = null;
    n.colpo = 0;
    return vai(avvicina(n, mondo, ux, uy, vede));
  }
  if (ia.fase === 'carica') {
    // scatolone sopra la testa... e via
    ia.timer += dt;
    n.colpo = Math.min(1, ia.timer / T.carica);
    if (ia.timer >= T.carica) {
      lanciaScatola(mondo, n, b, T.lancio);
      ia.fase = null;
      n.colpo = 0;
      n.vuoto = T.mani;
      ia.pausa = pausaRaffica(n, T.pausa);
    }
    return ferma(ux, uy);
  }
  ia.pausa -= dt;
  if (ia.pausa <= 0 && n.vuoto <= 0 && d < 470 && !b.morto) {
    ia.fase = 'carica';
    ia.timer = 0;
    if (Math.random() < 0.4) parla(mondo, n, 'bullo', '#ffd0a0');
  }
  return vai(movimentoTiratore(n, mondo, dt, T.distanza, ux, uy, d), { x: ux, y: uy });
}

// Scatolone a parabola verso dove sarà il bersaglio (un po' di anticipo), arriva in 0,45-1,1 s
function lanciaScatola(mondo, n, b, L) {
  const g = CONFIG.proiettili.gravita;
  const tx = b.x + (b.vx || 0) * 0.3;
  const ty = b.y + (b.vy || 0) * 0.3;
  const dx = tx - n.x, dy = ty - n.y;
  const d = Math.hypot(dx, dy) || 1;
  const volo = Math.max(0.45, Math.min(1.1, d / L.velocita));
  const h0 = 95;
  const p = creaProiettile(L, n.x + (dx / d) * 16, n.y + (dy / d) * 16, h0, dx / d, dy / d, n);
  p.vx = dx / volo;
  p.vy = dy / volo;
  p.vh = (0.5 * g * volo * volo - h0) / volo;      // tocca terra proprio dopo "volo" secondi
  p.parabola = true;
  p.stordimento = L.stordimento;
  p.spinta = 260;
  mondo.proiettili.push(p);
  suono('lancio', n);
}

function caporale(n, mondo, dt, T) {
  const ia = n.ia;
  n.urla = Math.max(0, (n.urla || 0) - dt);
  const { d, ux, uy, vede } = punta(n, mondo);
  ia.prossimoUrlo -= dt;
  if (ia.prossimoUrlo <= 0) {
    // urla solo se c'è qualcuno da spronare
    const muri = mondo.mappa.muri;
    const sentono = mondo.nemici.filter((m) => m !== n && !m.morto && m.comparsa >= 1 && !m.insetto
      && Math.hypot(m.x - n.x, m.y - n.y) < T.raggioUrlo && lineaLibera(n.x, n.y, m.x, m.y, muri));
    if (sentono.length) {
      ia.prossimoUrlo = caso(T.ogni[0], T.ogni[1]);
      n.urla = T.durataUrlo;
      for (const m of sentono) m.furia = T.furia;
      parla(mondo, n, 'caporale', '#e9ff8a');
    } else {
      ia.prossimoUrlo = 1;
    }
  }
  if (!vede) return vai(avvicina(n, mondo, ux, uy, vede));
  if (n.urla > 0) return ferma(ux, uy);
  return vai(movimentoTiratore(n, mondo, dt, T.distanza, ux, uy, d), { x: ux, y: uy });
}

function dottoreLosco(n, mondo, dt, T) {
  const ia = n.ia;
  const P = T.puntura;
  ia.pausa = Math.max(0, ia.pausa - dt);
  ia.punturaAttesa = Math.max(0, (ia.punturaAttesa || 0) - dt);
  const { b, d, ux, uy, vede } = punta(n, mondo);
  n.colpo = Math.max(0, n.colpo - dt * 2.5);
  // se gli vai addosso ti punge (e ti avvelena)
  if (!b.morto && d < P.portata && ia.punturaAttesa <= 0) {
    ia.punturaAttesa = P.attesa;
    n.colpo = 1;
    colpisci(mondo, b, P.danno, ux, uy, { spinta: 80, autore: n });
    avvelena(b, n);
    parla(mondo, n, 'puntura', '#c8ffb0');
  }
  if (ia.fase === 'cura') {
    const p = ia.paziente;
    ia.timer -= dt;
    n.chino = true;
    if (p.morto) { ia.fase = null; n.chino = false; }
    else if (ia.timer <= 0) {
      p.vita = Math.min(p.vitaMax, p.vita + p.vitaMax * T.cura);
      p.stordito = 0;
      n.colpo = 1;
      n.chino = false;
      aggiungiTesto(mondo, '+CURA', p.x, p.y - 50, '#9cff8a');
      aggiungiBriciole(mondo, p.x, p.y, 70, '#9cff8a', 5, 60);
      if (Math.random() < 0.5) parla(mondo, n, 'cura', '#c8ffb0');
      else suono('cura', p);
      ia.fase = null;
      ia.pausa = T.attesa;
    }
    return ferma(Math.sign(p.x - n.x) || 1, 0);
  }
  n.chino = false;
  if (ia.fase === 'corsa') {
    const p = ia.paziente;
    ia.timer -= dt;
    if (p.morto || ia.timer <= 0 || p.vita >= p.vitaMax * T.soglia && !(p.stordito > 0)) ia.fase = null;
    else if (Math.hypot(p.x - n.x, p.y - n.y) < 38) {
      ia.fase = 'cura';
      ia.timer = T.durataCura;
      return ferma(Math.sign(p.x - n.x) || 1, 0);
    } else {
      return vai(verso(n, p.x, p.y));
    }
  }
  if (ia.pausa <= 0) {
    ia.pausa = 0.4;
    const muri = mondo.mappa.muri;
    const pazienti = mondo.nemici.filter((m) => m !== n && !m.morto && m.comparsa >= 1 && !m.insetto
      && (m.vita < m.vitaMax * T.soglia || m.stordito > 0)
      && Math.hypot(m.x - n.x, m.y - n.y) < T.vista && lineaLibera(n.x, n.y, m.x, m.y, muri));
    if (pazienti.length) {
      ia.paziente = pazienti.reduce((a, c) => (a.vita / a.vitaMax < c.vita / c.vitaMax ? a : c));
      ia.fase = 'corsa';
      ia.timer = 4;
      return vai(verso(n, ia.paziente.x, ia.paziente.y));
    }
  }
  // nessuno da curare: sta alla larga, dietro ai suoi
  if (!vede) return vai(avvicina(n, mondo, ux, uy, vede));
  return vai(movimentoTiratore(n, mondo, dt, T.distanza, ux, uy, d), { x: ux, y: uy });
}

function infermiera(n, mondo, dt, T) {
  const ia = n.ia;
  // ferita: si infuria
  if (n.vita < ia.vitaPrima - 0.01) {
    if (!(n.furiosa > 0)) parla(mondo, n, 'furiosa', '#ffb0b0');
    n.furiosa = T.furiosa;
  }
  ia.vitaPrima = n.vita;
  n.furiosa = Math.max(0, (n.furiosa || 0) - dt);
  n.sbuffo = Math.max(0, (n.sbuffo || 0) - dt);
  n.colpo = Math.max(0, n.colpo - dt * 5);
  const { b, d, ux, uy, vede } = punta(n, mondo);
  if (!vede) {
    ia.colpi = 0;
    return vai(avvicina(n, mondo, ux, uy, vede));
  }
  const mira = { x: ux, y: uy };
  if (ia.colpi > 0) {
    ia.tra -= dt;
    if (ia.tra <= 0) {
      lanciaCartellina(mondo, n, ux, uy, T.lancio);
      ia.colpi--;
      ia.tra = T.intervallo;
      n.colpo = 1;
    }
    return vai({ x: -uy * ia.lato * 0.3, y: ux * ia.lato * 0.3 }, mira);
  }
  ia.pausa -= dt * (n.furiosa > 0 ? 1.8 : 1);
  if (ia.pausa <= 0 && d < 520 && !b.morto) {
    ia.colpi = n.furiosa > 0 ? T.rafficaFuriosa : T.raffica;
    ia.tra = 0.3;
    ia.pausa = pausaRaffica(n, T.pausa);
    n.sbuffo = 0.7;                                        // sbuffa prima di lanciare
    if (Math.random() < 0.35) parla(mondo, n, 'infermiera', '#cfefff');
    else suono('sbuffo', n);
  }
  return vai(movimentoTiratore(n, mondo, dt, T.distanza, ux, uy, d), mira);
}

function lanciaCartellina(mondo, n, ux, uy, L) {
  const a = Math.atan2(uy, ux) + (Math.random() * 2 - 1) * (n.imprecisione || 0.1);
  const dx = Math.cos(a), dy = Math.sin(a);
  const p = creaProiettile(L, n.x + dx * 24, n.y + dy * 24, CONFIG.mira.altezzaSparo, dx, dy, n);
  p.biancoNero = n.furiosa > 0;
  mondo.proiettili.push(p);
  suono('carta', n);
}

function riccone(n, mondo, dt, T) {
  const ia = n.ia;
  n.colpo = Math.max(0, n.colpo - dt * 0.8);
  const { d, ux, uy, vede } = punta(n, mondo);
  ia.prossimaChiamata -= dt;
  if (ia.prossimaChiamata <= 0 && ia.chiamate < T.maxChiamate) {
    ia.prossimaChiamata = caso(T.ogni[0], T.ogni[1]);
    const aperte = mondo.tane.filter((t) => t.aperta);
    if (aperte.length) {
      // paga: escono subito altri rivali dalla tana più vicina a lui, già carichi
      const t = aperte.reduce((a, c) => (Math.hypot(a.x - n.x, a.y - n.y) < Math.hypot(c.x - n.x, c.y - n.y) ? a : c));
      for (let i = 0; i < T.quanti; i++) {
        const m = creaNemico(T.tipoChiamato, t.x, t.y, n.livello || 1);
        m.comparsa = -i * 0.6;
        m.furia = 4;
        mondo.nemici.push(m);
      }
      ia.chiamate++;
      n.colpo = 1;
      parla(mondo, n, 'riccone', '#ffe066');
      aggiungiBriciole(mondo, n.x, n.y, 80, '#7fbf5a', 8, 140);   // banconote che volano
    }
  }
  if (!vede) return vai(avvicina(n, mondo, ux, uy, vede));
  return vai(movimentoTiratore(n, mondo, dt, T.distanza, ux, uy, d), { x: ux, y: uy });
}

function mosca(n, mondo, dt, T) {
  const ia = n.ia;
  const { b, d, ux, uy, vede } = punta(n, mondo);
  if (!vede) {
    n.colpo = 0;
    return vai(avvicina(n, mondo, ux, uy, vede));
  }
  ia.ritirata = Math.max(0, ia.ritirata - dt);
  if (n.colpo > 0) {
    // in picchiata: dritta addosso
    ia.durata -= dt;
    if (!b.morto && d < (b.raggio || CONFIG.giocatore.raggio) + 12) {
      colpisci(mondo, b, T.danno, ux, uy, { spinta: 40, autore: n });
      suono('morso', b);
      n.colpo = 0;
      ia.ritirata = T.ritirata;
      ia.prossima = caso(T.picchiata[0], T.picchiata[1]);
    } else if (ia.durata <= 0) {
      n.colpo = 0;
      ia.prossima = caso(T.picchiata[0], T.picchiata[1]);
    }
    return vai({ x: ux, y: uy });
  }
  if (ia.ritirata > 0) return vai({ x: -ux, y: -uy });
  ia.prossima -= dt;
  if (ia.prossima <= 0 && d < 260 && !b.morto) {
    n.colpo = 1;
    ia.durata = 1.2;
    suono('ronzio', n);
    return vai({ x: ux, y: uy });
  }
  // ronza intorno al bersaglio, a scatti
  ia.angolo += dt * ia.lato * (1.8 + Math.sin(n.tempo * 3.1) * 0.9);
  const r = ia.raggioGiro + Math.sin(n.tempo * 5.3 + ia.deriva) * 18;
  const px = b.x + Math.cos(ia.angolo) * r;
  const py = b.y + Math.sin(ia.angolo) * r * 0.6;
  const dx = px - n.x + Math.sin(n.tempo * 11 + ia.deriva) * 25;
  const dy = py - n.y + Math.cos(n.tempo * 13 + ia.deriva) * 20;
  const m = Math.hypot(dx, dy) || 1;
  const k = Math.min(1, m / 40);
  return vai({ x: (dx / m) * k, y: (dy / m) * k });
}

function formica(n, mondo, dt, T) {
  const ia = n.ia;
  ia.morso = Math.max(0, ia.morso - dt);
  const g = mondo.mappa.griglia;
  if (n.carica) {
    // porta la moneta nella sua tana
    const t = n.gruppo?.tana || { x: n.x, y: n.y };
    if (Math.hypot(t.x - n.x, t.y - n.y) < 24) {
      n.rimuovi = true;
      aggiungiTesto(mondo, 'Moneta rubata!', n.x, n.y - 20, '#ff9a8a');
      return ferma(0, 1);
    }
    if (n.gruppo && !n.gruppo.campo) {
      n.gruppo.campo = creaCampo(g);
      calcolaFlusso(g, t.x, t.y, n.gruppo.campo);
    }
    const via = n.gruppo ? direzioneFlusso(g, n.x, n.y, n.gruppo.campo) : null;
    return vai(via || verso(n, t.x, t.y));
  }
  // una moneta a terra da prendersi?
  if (ia.moneta && !mondo.bottino.includes(ia.moneta)) ia.moneta = null;
  if (!ia.moneta) {
    ia.cerca -= dt;
    if (ia.cerca <= 0) {
      ia.cerca = 0.4;
      ia.moneta = trovaMoneta(n, mondo, T);
      if (ia.moneta) ia.moneta.prenotata = n;
    }
  }
  if (ia.moneta) {
    const m = ia.moneta;
    if (Math.hypot(m.x - n.x, m.y - n.y) < 14 && m.h < 4) {
      mondo.bottino = mondo.bottino.filter((x) => x !== m);
      n.carica = 1;
      ia.moneta = null;
      suono('morso', n);
      return ferma(0, 1);
    }
    return vai(verso(n, m.x, m.y));
  }
  // niente monete: morde
  const { b, d, ux, uy, vede } = punta(n, mondo);
  if (vede && !b.morto && d < (b.raggio || CONFIG.giocatore.raggio) + 14) {
    if (ia.morso <= 0) {
      ia.morso = T.morsi;
      colpisci(mondo, b, T.danno, ux, uy, { spinta: 30, autore: n });
      suono('morso', b);
    }
    return ferma(ux, uy);
  }
  // in fila: un po' di zig-zag da formica
  const dir = avvicina(n, mondo, ux, uy, vede);
  const zz = Math.sin(n.tempo * 9 + ia.deriva) * 0.35;
  return vai({ x: dir.x - dir.y * zz, y: dir.y + dir.x * zz });
}

function trovaMoneta(n, mondo, T) {
  const muri = mondo.mappa.muri;
  let migliore = null;
  let dMin = T.vistaMonete;
  for (const m of mondo.bottino) {
    if (m.tipo !== 'soldi') continue;
    const altra = m.prenotata;
    if (altra && altra !== n && !altra.morto && !altra.rimuovi && altra.ia?.moneta === m) continue;
    const d = Math.hypot(m.x - n.x, m.y - n.y);
    if (d < dMin && lineaLibera(n.x, n.y, m.x, m.y, muri)) { dMin = d; migliore = m; }
  }
  return migliore;
}

const COMPORTAMENTI = { sciura, viscido, bullo, caporale, dottoreLosco, infermiera, riccone, mosca, formica };

export function decidiSpeciale(n, mondo, dt, T) {
  return COMPORTAMENTI[n.tipoNemico](n, mondo, dt, T);
}
