// Modalità "Chiudi le tane": all'inizio alcune tane sono aperte e sputano rivali di continuo;
// gli scavatori (casco giallo e pala) vanno a scavarne di nuove; il C4 le chiude (c4.js).
// Vinci quando sono tutte chiuse. Più passa il tempo (livello), più i rivali sono tosti.

import { CONFIG } from './config.js';
import { creaNemico, conFacilita } from './nemici.js';
import { scegliTipo } from './ondate.js';
import { scegliSpeciale, generaRivali } from './antipatici.js';
import { controllaBossTane } from './boss.js';
import { creaCampo, calcolaFlusso, cellaLiberaCasuale } from './navigazione.js';
import { stanzaDi } from './mappa.js';
import { suono } from './audio.js';
import { fumo } from './splatter.js';
import { festeggiaTutti } from './festa.js';

const caso = (a, b) => a + Math.random() * (b - a);
const mescola = (lista) => lista.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

// Tane iniziali: scelte a caso tra le crepe della casa, lontane dal punto di partenza
export function preparaTane(mappa) {
  const T = CONFIG.tane;
  const p = mappa.partenza;
  const lontane = mescola(mappa.tane.filter((t) => Math.hypot(t.x - p.x, t.y - p.y) > T.distanzaPartenza));
  return lontane.slice(0, T.iniziali).map((t) => ({
    x: t.x, y: t.y, aperta: true, timer: caso(2, 5),
  }));
}

export function creaStatoTane() {
  return { tempo: 0, livello: 1, prossimoScavatore: CONFIG.tane.scavatore.primo, vinta: false, avviso: null };
}

export function taneAperte(mondo) {
  return mondo.tane.filter((t) => t.aperta).length;
}

function avvisa(stato, testo, durata = 3.5) {
  stato.tane.avviso = { testo, vita: durata, durata };
}

// Un punto dove scavare: libero, in una stanza, lontano dai giocatori e dalle altre tane
function puntoDiScavo(mondo) {
  const S = CONFIG.tane.scavatore;
  const giocatori = [...mondo.giocatori, ...mondo.alleati].filter((g) => !g.morto);
  for (let i = 0; i < 60; i++) {
    const p = cellaLiberaCasuale(mondo.mappa.griglia);
    if (!p || !stanzaDi(mondo.mappa, p.x, p.y)) continue;
    if (giocatori.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < S.distanzaMinima)) continue;
    if (mondo.tane.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < S.distanzaTane)) continue;
    if (mondo.nemici.some((n) => n.scavo && Math.hypot(n.scavo.x - p.x, n.scavo.y - p.y) < S.distanzaTane)) continue;
    return p;
  }
  return null;
}

function lanciaScavatore(stato, aperte) {
  const mondo = stato.mondo;
  const punto = puntoDiScavo(mondo);
  if (!punto) return;
  // esce dalla tana aperta più vicina al punto da scavare
  const da = aperte.reduce((a, b) =>
    (Math.hypot(a.x - punto.x, a.y - punto.y) < Math.hypot(b.x - punto.x, b.y - punto.y) ? a : b));
  const n = creaNemico('scavatore', da.x, da.y, stato.tane.livello);
  n.scavo = { x: punto.x, y: punto.y, progresso: 0, campo: creaCampo(mondo.mappa.griglia), suono: 0 };
  calcolaFlusso(mondo.mappa.griglia, punto.x, punto.y, n.scavo.campo);
  mondo.nemici.push(n);
  const stanza = stanzaDi(mondo.mappa, punto.x, punto.y);
  avvisa(stato, `Uno scavatore va a scavare: ${stanza ? stanza.nome : 'da qualche parte'}!`);
  suono('allarme');
}

export function aggiornaTane(stato, dt) {
  const T = CONFIG.tane;
  const s = stato.tane;
  const mondo = stato.mondo;
  if (s.avviso && (s.avviso.vita -= dt) <= 0) s.avviso = null;

  // tane chiuse dal C4 in questo tick: punti
  for (const c of mondo.taneChiuse) {
    stato.punteggio += T.punteggioChiusura;
    const rimaste = taneAperte(mondo);
    if (rimaste > 0) avvisa(stato, `Tana chiusa! Ne restano ${rimaste}`, 2.5);
  }
  mondo.taneChiuse.length = 0;
  // tane nuove aperte dagli scavatori
  for (const t of mondo.taneAperteOra) avvisa(stato, `Si è aperta una nuova tana: ${stanzaDi(mondo.mappa, t.x, t.y)?.nome || ''}!`);
  mondo.taneAperteOra.length = 0;

  if (s.vinta || mondo.giocatori.every((g) => g.morto)) return;
  s.tempo += dt;
  const livelloPrima = s.livello;
  s.livello = 1 + Math.floor(s.tempo / T.livelloOgni);
  controllaBossTane(stato, livelloPrima);            // a un nuovo livello può arrivare il boss (boss.js)

  const aperte = mondo.tane.filter((t) => t.aperta);
  if (!aperte.length) {
    s.vinta = true;
    stato.punteggio += T.bonusVittoria;
    suono('vittoria');
    for (const g of mondo.giocatori) g.attesaFesta = 0;   // la vittoria si festeggia sempre
    festeggiaTutti(mondo, 0.9);
    // gli scavatori rimasti scappano (niente tane riaperte dopo la vittoria)
    for (const n of mondo.nemici) {
      if (n.scavo && !n.morto) { n.rimuovi = true; fumo(mondo, n.x, n.y, 20, 8, 1.5); }
    }
    return;
  }

  // ogni tana aperta sputa rivali (più spesso col passare del tempo, e molto di più se ti avvicini);
  // ogni tanto un antipatico o un gruppo di insetti (che non contano per il limite)
  let vivi = mondo.nemici.filter((n) => !n.morto && !n.insetto).length;
  const F = CONFIG.facilita;
  const fattore = conFacilita(s.livello, 1, F.taneIntervallo) / (1 + (s.livello - 1) * T.accelerazione);
  const maxNemici = Math.round(conFacilita(s.livello, T.maxNemici, F.taneMax));
  const difesa = conFacilita(s.livello, T.difesa.fattore, F.taneDifesa);
  const giocatori = [...mondo.giocatori, ...mondo.alleati].filter((g) => !g.morto);
  for (const t of aperte) {
    const minacciata = giocatori.some((g) => Math.hypot(g.x - t.x, g.y - t.y) < T.difesa.raggio);
    t.timer -= dt * (minacciata ? difesa : 1);
    if (t.timer > 0) continue;
    t.timer = caso(T.intervalloComparsa[0], T.intervalloComparsa[1]) * fattore;
    if (vivi >= maxNemici) continue;
    const tipo = scegliSpeciale(s.livello, mondo) || scegliTipo(s.livello);
    mondo.nemici.push(...generaRivali(tipo, t.x, t.y, s.livello));
    vivi++;
  }

  // scavatori
  s.prossimoScavatore -= dt;
  if (s.prossimoScavatore <= 0) {
    s.prossimoScavatore = caso(T.scavatore.ogni[0], T.scavatore.ogni[1]);
    lanciaScavatore(stato, aperte);
  }
}
