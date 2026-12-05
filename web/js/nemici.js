// Scarafaggi rivali: costume casuale, comportamento semplice e bottino alla morte.
// Comportamento: se NON ti vedono (muri in mezzo) seguono la strada tra le stanze verso di te;
// se ti vedono si tengono alla loro distanza preferita, girano di lato (cambiando verso
// ogni tanto), si allargano tra loro e sparano a raffiche.

import { CONFIG } from './config.js';
import { creaScarafaggio, aggiornaScarafaggio } from './scarafaggio.js';
import { aggiornaArma } from './armi.js';
import { creaBottino } from './bottino.js';
import { lineaLibera } from './collisioni.js';
import { calcolaFlussoMulti, direzioneFlusso } from './navigazione.js';
import { colpisci } from './combattimento.js';
import { aggiungiBriciole } from './particelle.js';
import { fumo } from './splatter.js';
import { suono } from './audio.js';
import { aggiungiTesto } from './testi.js';
import { decidiSpeciale, preparaSpeciale } from './antipatici.js';
import { decidiBoss } from './boss.js';
import { festeggiaTutti } from './festa.js';

const caso = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;

// Curva d'ingresso: 1 alla prima ondata/livello, scende a 0 dopo CONFIG.facilita.rampa ondate
export function quantoFacile(livello) {
  return Math.max(0, Math.min(1, 1 - (livello - 1) / CONFIG.facilita.rampa));
}
// Valore che va da "come all'inizio" (inizio) a "a regime" (regime)
export function conFacilita(livello, regime, inizio) {
  return lerp(regime, inizio, quantoFacile(livello));
}
const scegli = (lista) => lista[Math.floor(Math.random() * lista.length)];
const FERMO = { x: 0, y: 0 };
const COLORI_CAPPELLINO = ['#c0392b', '#f1c40f', '#ecf0f1', '#16a085', '#e67e22'];

// ondata: numero dell'ondata (più alta = rivali più tosti: vita, mira, giubbotto)
export function creaNemico(tipo, x, y, ondata = 1) {
  const T = CONFIG.nemici.tipi[tipo];
  const C = CONFIG.nemici.crescita;
  const v = T.vestiti;
  const probGiubbotto = ondata < C.giubbottoDa || T.insetto ? 0
    : Math.min(C.probGiubbottoMax, (ondata - C.giubbottoDa + 1) * C.probGiubbottoPerOndata);
  const armatura = (T.armatura || 0) + (Math.random() < probGiubbotto
    ? Math.round(C.armaturaGiubbotto + (ondata - C.giubbottoDa) * C.armaturaPerOndata) : 0);
  // gli antipatici hanno il loro costume fisso; i rivali di sempre uno a caso
  const costume = T.costume ? { ...T.costume } : {
    maglia: 'tuta',
    colore: scegli(v.colori),
    cappellino: Math.random() < v.cappellino ? scegli(COLORI_CAPPELLINO) : null,
    occhiali: Math.random() < v.occhiali,
    elmetto: Math.random() < (v.elmetto || 0),
    casco: Math.random() < (v.casco || 0),
  };
  const n = creaScarafaggio(x, y, {
    squadra: 'nemici',
    vita: Math.round(T.vita * (1 + (ondata - 1) * C.vitaPerOndata)),
    armatura,
    armaturaMax: armatura,
    velocita: T.velocita,
    arma: T.arma || 'fionda',                  // (gli antipatici non sparano: l'arma non si usa)
    costume,
    comparsa: 0,
  });
  n.tipoNemico = tipo;
  n.livello = ondata;
  n.velocitaBase = T.velocita;
  if (T.speciale) {
    n.speciale = true;
    n.colpo = 0;                               // 0..1: animazione della mossa (borsettata, lancio, puntura...)
    n.rubati = 0;                              // monete sfilate dal Viscido
    n.carica = 0;                              // formica con la moneta in bocca
    if (T.inMano !== undefined) n.inMano = T.inMano;
    if (T.raggio) n.raggio = T.raggio;
    if (T.insetto) n.insetto = true;
    if (T.vola) n.vola = true;
  }
  const F = CONFIG.facilita;
  n.imprecisione = CONFIG.nemici.imprecisione * Math.max(C.precisioneMinima, 1 - (ondata - 1) * C.precisionePerOndata)
    * conFacilita(ondata, 1, F.imprecisione);
  n.moltDanno = conFacilita(ondata, 1, F.danno);       // (combattimento.js) danno che fa ai giocatori
  n.moltPausa = conFacilita(ondata, 1, F.pausa);
  n.ia = {
    lato: Math.random() < 0.5 ? -1 : 1,       // verso in cui gira intorno al giocatore
    cambioLato: caso(1.5, 3.5),
    pausa: CONFIG.nemici.ritardoPrimoColpo + Math.random() + F.primoColpo * quantoFacile(ondata),
    colpi: 0,                                  // colpi rimasti nella raffica in corso
    deriva: Math.random() * 10,                // per il "tremolio" della mira
    vedeva: false,
  };
  if (T.speciale) preparaSpeciale(n, T);
  return n;
}

// Bersaglio: il giocatore vivo più vicino; un aiutante (o un altro giocatore) se è più vicino e visibile
export function scegliBersaglio(n, mondo) {
  const muri = mondo.mappa.muri;
  const vivi = mondo.giocatori.filter((g) => !g.morto);
  let migliore = vivi[0] || mondo.giocatori[0];
  let dMin = Math.hypot(migliore.x - n.x, migliore.y - n.y);
  for (const g of vivi) {
    const d = Math.hypot(g.x - n.x, g.y - n.y);
    if (d < dMin) { dMin = d; migliore = g; }
  }
  for (const a of mondo.alleati) {
    if (a.morto) continue;
    const d = Math.hypot(a.x - n.x, a.y - n.y);
    if (d < dMin && lineaLibera(n.x, n.y, a.x, a.y, muri)) { dMin = d; migliore = a; }
  }
  return migliore;
}

// Scavatore: va al punto da scavare seguendo la sua strada, scava, e intanto prende a palate
// chi gli si avvicina. Finito lo scavo si apre una nuova tana e lui ci si tuffa dentro.
function decidiScavatore(n, mondo, dt) {
  const s = n.scavo;
  const P = CONFIG.armi.pala;
  const ia = n.ia;
  n.scavando = false;
  if (n.comparsa < 1) return { dir: FERMO, mira: null };

  // palata a chi è a portata
  ia.pausa -= dt;
  const b = scegliBersaglio(n, mondo);
  const db = Math.hypot(b.x - n.x, b.y - n.y) || 1;
  if (!b.morto && db < P.portata + CONFIG.giocatore.raggio) {
    const mira = { x: (b.x - n.x) / db, y: (b.y - n.y) / db };
    if (ia.pausa <= 0) {
      ia.pausa = P.cadenza;
      n.arma.rinculo = 1;
      colpisci(mondo, b, P.danno, mira.x, mira.y, { spinta: 220, autore: n });
      suono('pala', n);
    }
    return { dir: FERMO, mira };
  }

  const d = Math.hypot(s.x - n.x, s.y - n.y);
  if (d > 14) {
    const via = direzioneFlusso(mondo.mappa.griglia, n.x, n.y, s.campo);
    return { dir: via || { x: (s.x - n.x) / d, y: (s.y - n.y) / d }, mira: null };
  }

  // scava: la pala va su e giù, la terra vola
  n.scavando = true;
  s.progresso += dt;
  s.suono -= dt;
  if (s.suono <= 0) {
    s.suono = 0.55;
    suono('scavo', n);
    aggiungiBriciole(mondo, s.x + n.verso * 18, s.y, 6, '#6b4a2b', 5, 110);
  }
  const a = 1.15 + Math.sin(n.tempo * 7) * 0.55;
  if (s.progresso >= CONFIG.tane.scavatore.durataScavo) {
    const tana = { x: s.x, y: s.y, aperta: true, timer: caso(2, 4) };
    mondo.tane.push(tana);
    mondo.taneAperteOra.push(tana);
    fumo(mondo, s.x, s.y, 10, 10, 1.8);
    n.rimuovi = true;                           // si tuffa nella tana
  }
  return { dir: FERMO, mira: { x: Math.cos(a) * n.verso, y: Math.sin(a) } };
}

// Movimento di chi tiene le distanze (rivali armati, e gli antipatici che lanciano/urlano):
// si avvicina o si allontana fino alla sua distanza preferita, gira di lato e non si ammucchia
export function movimentoTiratore(n, mondo, dt, distanza, ux, uy, d) {
  const ia = n.ia;
  ia.cambioLato -= dt;
  if (ia.cambioLato <= 0) {
    ia.lato *= -1;
    ia.cambioLato = caso(1.5, 3.5);
  }
  let avanti = 0;
  if (d > distanza + 50) avanti = 1;
  else if (d < distanza - 60) avanti = -0.8;
  const dir = {
    x: ux * avanti - uy * ia.lato * 0.6,
    y: uy * avanti + ux * ia.lato * 0.6,
  };
  for (const m of mondo.nemici) {
    if (m === n || m.morto || m.vola) continue;
    const sx = n.x - m.x;
    const sy = n.y - m.y;
    const sd = Math.hypot(sx, sy);
    if (sd > 0 && sd < 80) {
      dir.x += (sx / sd) * ((80 - sd) / 80) * 1.2;
      dir.y += (sy / sd) * ((80 - sd) / 80) * 1.2;
    }
  }
  const m = Math.hypot(dir.x, dir.y);
  if (m > 1) { dir.x /= m; dir.y /= m; }
  return dir;
}

// Pausa tra due raffiche (meno pausa se il Caporale li ha messi in furia)
export function pausaRaffica(n, intervallo) {
  return caso(intervallo[0], intervallo[1]) * (n.moltPausa || 1)
    * (n.furia > 0 ? CONFIG.nemici.tipi.caporale.pausaFuria : 1);
}

function decidi(n, mondo, dt) {
  const T = CONFIG.nemici.tipi[n.tipoNemico];
  const ia = n.ia;
  if (n.scavo) return { ...decidiScavatore(n, mondo, dt), fuoco: false };
  if (n.comparsa < 1 || mondo.giocatori.every((g) => g.morto)) return { dir: FERMO, mira: null, fuoco: false };
  if (T.boss) return decidiBoss(n, mondo, dt);
  if (T.speciale) return decidiSpeciale(n, mondo, dt, T);

  const b = scegliBersaglio(n, mondo);
  const dx = b.x - n.x;
  const dy = b.y - n.y;
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;

  // Ti vede? (stessa distanza della tua vista e nessun muro in mezzo)
  const vede = d < mondo.mappa.ambiente.raggio && lineaLibera(n.x, n.y, b.x, b.y, mondo.mappa.muri);
  if (!vede) {
    ia.vedeva = false;
    ia.colpi = 0;
    const via = direzioneFlusso(mondo.mappa.griglia, n.x, n.y);
    return { dir: via || { x: ux, y: uy }, mira: null, fuoco: false };
  }
  if (!ia.vedeva) {
    // ti ha appena visto: un attimo di reazione prima di sparare
    ia.vedeva = true;
    ia.pausa = Math.max(ia.pausa, 0.4 + Math.random() * 0.4);
  }

  // avvicinati / allontanati / gira di lato, senza ammucchiarsi
  const dir = movimentoTiratore(n, mondo, dt, T.distanza, ux, uy, d);

  // mira verso il giocatore, con un po' di tremolio
  const ang = Math.atan2(uy, ux) + Math.sin(n.tempo * 2 + ia.deriva) * 0.08;
  const mira = { x: Math.cos(ang), y: Math.sin(ang) };

  // raffiche: spara solo se il giocatore è a tiro
  const A = CONFIG.armi[n.arma.tipo];
  const gittata = A.velocita * A.durata * 0.9;
  let fuoco = false;
  if (ia.colpi > 0) {
    fuoco = true;
  } else {
    ia.pausa -= dt;
    if (ia.pausa <= 0 && d < gittata) {
      ia.colpi = Math.round(caso(T.raffica[0], T.raffica[1]));
      ia.pausa = pausaRaffica(n, T.pausa);
    }
  }
  return { dir, mira, fuoco };
}

function lasciaBottino(mondo, n) {
  const T = CONFIG.nemici.tipi[n.tipoNemico];
  const B = CONFIG.bottino;
  // (più le monete rubate dal Viscido o portate via da una formica: tornano a terra)
  const monete = Math.round(caso(T.soldi[0], T.soldi[1])) + (n.rubati || 0) + (n.carica ? 1 : 0);
  for (let i = 0; i < monete; i++) mondo.bottino.push(creaBottino('soldi', n.x, n.y));
  if (T.speciale) {
    // antipatici e insetti: niente armi né munizioni (non ne hanno), ogni tanto granate o uno stimpack
    if (n.tipoNemico === 'riccone') {
      aggiungiTesto(mondo, 'JACKPOT!', n.x, n.y - 30, '#ffd84a', undefined, true);
      suono('cassa', n);
    }
    if (n.rubati > 0) aggiungiTesto(mondo, 'Soldi recuperati!', n.x, n.y - 30, '#9cff8a');
    if (T.boss) {
      // boss sconfitto: scritta grande, stimpack e granate sicuri, e tutti festeggiano
      for (const tipo of ['stimpack', 'stimpack', 'granate', 'granate', 'mine']) mondo.bottino.push(creaBottino(tipo, n.x, n.y));
      aggiungiTesto(mondo, 'BOSS SCONFITTO!', n.x, n.y - 70, '#ffd84a', undefined, true);
      suono('vittoria');
      mondo.scossa = Math.max(mondo.scossa, 0.6);
      for (const g of mondo.giocatori) g.attesaFesta = 0;
      festeggiaTutti(mondo, 0.5);
      return;
    }
    if (T.insetto) return;
    if (Math.random() < B.probGranate) mondo.bottino.push(creaBottino('granate', n.x, n.y));
    if (Math.random() < B.probStimpack * 2) mondo.bottino.push(creaBottino('stimpack', n.x, n.y));
    return;
  }

  // C4 (solo modalità tane): gli scavatori lo lasciano spesso
  if (mondo.modalita === 'tane' && Math.random() < (T.probC4 ?? B.probC4)) {
    mondo.bottino.push(creaBottino('c4', n.x, n.y));
  }
  const garantita = B.primaArmaGarantita && mondo.armiLasciate === 0;
  if (n.arma.tipo === 'pala') {
    // la pala non si raccoglie
  } else if (garantita || Math.random() < B.probArma) {
    const A = CONFIG.armi[n.arma.tipo];
    mondo.bottino.push(creaBottino('arma', n.x, n.y, { arma: n.arma.tipo, colpi: A.munizioniDrop }));
    mondo.armiLasciate++;
  } else if (mondo.giocatori.some((g) => !g.morto && g.arma.tipo !== 'fionda') && Math.random() < B.probMunizioni) {
    mondo.bottino.push(creaBottino('munizioni', n.x, n.y));
  }
  if (Math.random() < B.probGranate) mondo.bottino.push(creaBottino('granate', n.x, n.y));
  if (Math.random() < B.probMine) mondo.bottino.push(creaBottino('mine', n.x, n.y));
  const ferito = mondo.giocatori.some((g) => !g.morto && g.vita < g.vitaMax * 0.4);
  if (Math.random() < (ferito ? B.probStimpackFerito : B.probStimpack)) mondo.bottino.push(creaBottino('stimpack', n.x, n.y));
}

export function aggiornaNemici(mondo, dt) {
  // strada verso i giocatori vivi ricalcolata ogni tanto (non serve a ogni tick)
  mondo.timerPercorso -= dt;
  if (mondo.timerPercorso <= 0) {
    mondo.timerPercorso = CONFIG.nemici.aggiornaPercorso;
    const vivi = mondo.giocatori.filter((g) => !g.morto);
    calcolaFlussoMulti(mondo.mappa.griglia, vivi.length ? vivi : mondo.giocatori);
  }
  for (const n of mondo.nemici) {
    if (n.morto) {
      aggiornaScarafaggio(n, dt, FERMO, null, false, mondo);
      if (!n.bottinoLasciato) {
        n.bottinoLasciato = true;
        mondo.uccisi++;
        lasciaBottino(mondo, n);
      }
      continue;
    }
    // in furia (ha sentito il Caporale): più veloce e con meno pause
    n.furia = Math.max(0, (n.furia || 0) - dt);
    n.velocitaMax = n.velocitaBase * (n.furia > 0 ? CONFIG.nemici.tipi.caporale.velocitaFuria : 1);
    // il boss: le esplosioni lo stordiscono solo per un attimo (ma se sbatte contro un muro resta intontito)
    if (n.boss && !n.ia.sbattuto) n.stordito = Math.min(n.stordito || 0, CONFIG.nemici.tipi.topo.stordimentoMax);
    // stordito da un'esplosione: barcolla sul posto, niente colpi
    if (n.stordito > 0) {
      if (n.speciale) n.colpo = 0;
      if (n.boss) { n.inCarica = false; n.preavviso = false; if (n.ia.fase !== 'avvicina') { n.ia.fase = 'avvicina'; n.ia.timer = 0.6; } }
      aggiornaScarafaggio(n, dt, FERMO, null, false, mondo);
      aggiornaArma(n.arma, n, false, mondo, dt, n.imprecisione);
      continue;
    }
    const { dir, mira, fuoco } = decidi(n, mondo, dt);
    aggiornaScarafaggio(n, dt, dir, mira, fuoco, mondo);
    if (aggiornaArma(n.arma, n, fuoco, mondo, dt, n.imprecisione)) n.ia.colpi--;
    n.arma.colpi = Infinity;                   // i rivali non restano mai a secco
  }
  // via i cadaveri svaniti e gli scavatori tuffati nella loro tana
  mondo.nemici = mondo.nemici.filter((n) => !n.rimuovi && !(n.morto && n.tempoMorte > CONFIG.nemici.durataCadavere));
}
