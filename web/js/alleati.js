// Aiutante comprato al negozio: uno scarafaggio in camicia hawaiana che ti segue
// e spara ai rivali che vede, per CONFIG.alleato.durata secondi (o finché non lo fanno fuori).

import { CONFIG } from './config.js';
import { creaScarafaggio, aggiornaScarafaggio } from './scarafaggio.js';
import { aggiornaArma } from './armi.js';
import { lineaLibera } from './collisioni.js';
import { direzioneFlusso } from './navigazione.js';
import { aggiungiTesto } from './testi.js';
import { fumo } from './splatter.js';
import { suono } from './audio.js';

const caso = (a, b) => a + Math.random() * (b - a);
const FERMO = { x: 0, y: 0 };

// padrone: il giocatore che l'ha comprato (lo segue; se è a terra segue un altro giocatore)
export function creaAlleato(mondo, padrone = mondo.giocatore) {
  const A = CONFIG.alleato;
  const g = padrone;
  const a = creaScarafaggio(g.x - 40, g.y + 10, {
    squadra: 'giocatore',
    vita: A.vita,
    velocita: A.velocita,
    arma: A.arma,
    costume: { maglia: 'camicia', colore: '#e8574a', fiori: '#ffe066' },
  });
  a.alleato = { scadenza: A.durata, durata: A.durata, pausa: 0.5, colpi: 0, lato: 1, cambioLato: 2, padrone };
  a.nome = A.nome;
  a.arma.colpi = Infinity;
  fumo(mondo, a.x, a.y, 20, 8, 1.5);
  aggiungiTesto(mondo, `${A.nome}: "Arrivo cugino!"`, a.x, a.y, '#ffe066');
  suono('aiutante');
  mondo.alleati.push(a);
  return a;
}

function decidi(a, mondo, dt) {
  const A = CONFIG.alleato;
  const ia = a.alleato;
  const g = !ia.padrone.morto ? ia.padrone : (mondo.giocatori.find((x) => !x.morto) || ia.padrone);
  const muri = mondo.mappa.muri;

  // il rivale visibile più vicino
  let bersaglio = null;
  let dMin = mondo.mappa.ambiente.raggio;
  for (const n of mondo.nemici) {
    if (n.morto || n.comparsa < 1) continue;
    const d = Math.hypot(n.x - a.x, n.y - a.y);
    if (d < dMin && lineaLibera(a.x, a.y, n.x, n.y, muri)) { dMin = d; bersaglio = n; }
  }

  // movimento: resta vicino al giocatore, gira un po' di lato quando combatte
  const dg = Math.hypot(g.x - a.x, g.y - a.y) || 1;
  let dir = FERMO;
  if (dg > A.distanzaDalGiocatore) {
    const vede = lineaLibera(a.x, a.y, g.x, g.y, muri);
    dir = vede ? { x: (g.x - a.x) / dg, y: (g.y - a.y) / dg } : (direzioneFlusso(mondo.mappa.griglia, a.x, a.y) || FERMO);
  } else if (bersaglio) {
    ia.cambioLato -= dt;
    if (ia.cambioLato <= 0) { ia.lato *= -1; ia.cambioLato = caso(1.5, 3); }
    const ux = (bersaglio.x - a.x) / dMin;
    const uy = (bersaglio.y - a.y) / dMin;
    dir = { x: -uy * ia.lato * 0.5, y: ux * ia.lato * 0.5 };
  }

  if (!bersaglio) { ia.colpi = 0; return { dir, mira: null, fuoco: false }; }
  const mira = { x: (bersaglio.x - a.x) / dMin, y: (bersaglio.y - a.y) / dMin };
  let fuoco = false;
  if (ia.colpi > 0) {
    fuoco = true;
  } else {
    ia.pausa -= dt;
    if (ia.pausa <= 0) {
      ia.colpi = Math.round(caso(A.raffica[0], A.raffica[1]));
      ia.pausa = caso(A.pausa[0], A.pausa[1]);
    }
  }
  return { dir, mira, fuoco };
}

export function aggiornaAlleati(mondo, dt) {
  mondo.alleati = mondo.alleati.filter((a) => {
    if (a.morto) {
      aggiornaScarafaggio(a, dt, FERMO, null, false, mondo);
      return a.tempoMorte < CONFIG.nemici.durataCadavere;
    }
    a.alleato.scadenza -= dt;
    if (a.alleato.scadenza <= 0 || mondo.giocatori.every((g) => g.morto)) {
      fumo(mondo, a.x, a.y, 20, 10, 1.5);
      aggiungiTesto(mondo, `${a.nome}: "Ciao cugino!"`, a.x, a.y, '#ffe066');
      return false;
    }
    const { dir, mira, fuoco } = decidi(a, mondo, dt);
    aggiornaScarafaggio(a, dt, dir, mira, fuoco, mondo);
    if (aggiornaArma(a.arma, a, fuoco, mondo, dt, CONFIG.alleato.imprecisione)) a.alleato.colpi--;
    return true;
  });
}
