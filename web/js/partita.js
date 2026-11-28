// Logica di una partita, indipendente da schermo e input: la usano sia main.js (gioco vero)
// sia dev/simulazione.html (bot), così i test girano sullo stesso identico codice.
//
// comandi = {
//   dir:      { x, y } movimento, lunghezza 0..1
//   mira:     { x, y } vettore unitario, oppure null
//   fuoco:    true/false
//   scambia:  true = prendi l'arma a terra proposta (pulsante "Prendi" / tasto E)
//   granata:  null, oppure { x, y } punto a terra dove lanciarla
//   mina:     true = piazza una mina dove sei
// }

import { CONFIG } from './config.js';
import { creaMappa, stanzaDi, aggiornaOstacoli } from './mappa.js';
import { creaScarafaggio, aggiornaScarafaggio } from './scarafaggio.js';
import { creaArma, aggiornaArma } from './armi.js';
import { aggiornaProiettili } from './proiettili.js';
import { aggiornaParticelle } from './particelle.js';
import { aggiornaNemici } from './nemici.js';
import { aggiornaAlleati } from './alleati.js';
import { separaPersonaggi, aggiornaVeleno } from './combattimento.js';
import { aggiornaBottino, scambiaArma } from './bottino.js';
import { aggiungiTesto, aggiornaTesti } from './testi.js';
import { creaOndate, aggiornaOndate } from './ondate.js';
import { lanciaGranata, aggiornaGranate, aggiornaEsplosioni } from './esplosioni.js';
import { piazzaMina, aggiornaMine } from './mine.js';
import { applicaPotenziamenti, consegnaAiutante } from './negozio.js';
import { creaCamera } from './camera.js';
import { impostaAscoltatore, suono } from './audio.js';

const FERMO = { x: 0, y: 0 };

// profilo: dati permanenti (potenziamenti); senza profilo si parte "nudi"
export function nuovaPartita(aiuti = { mosso: true, sparato: true }, profilo = null) {
  const mappa = creaMappa();
  const giocatore = creaScarafaggio(mappa.partenza.x, mappa.partenza.y, { vita: CONFIG.giocatore.vita });
  giocatore.granate = CONFIG.granate.iniziali;
  giocatore.mine = CONFIG.mine.iniziali;
  giocatore.attesaGranata = 0;
  giocatore.attesaMina = 0;
  if (profilo) applicaPotenziamenti(giocatore, profilo);
  return {
    tempo: 0,
    aiuti,
    soldi: 0,                    // spendibili in questa partita
    soldiRaccolti: 0,            // totale raccolto (per il salvadanaio)
    punteggio: 0,
    combo: { n: 0, timer: 0 },
    finita: false,
    timerFine: 0,
    negozioAperto: false,
    aiutanteInArrivo: false,
    armaVicina: null,
    stanza: null,                // stanza in cui si trova il giocatore
    bannerStanza: null,          // { nome, vita }
    camera: creaCamera(),
    ondate: creaOndate(),
    mondo: {
      mappa,
      giocatore,
      nemici: [],
      alleati: [],
      ostacoli: mappa.ostacoli,
      tane: mappa.tane,
      proiettili: [],
      granate: [],
      mine: [],
      esplosioni: [],
      particelle: [],
      bottino: [],
      testi: [],
      uccisioni: [],             // eventi del tick (per punteggio e combo)
      uccisi: 0,
      armiLasciate: 0,
      scossa: 0,
      dolore: 0,                 // 1 = appena colpito (bordo rosso), cala da solo
      timerPercorso: 0,
    },
  };
}

// Punti per le uccisioni: le tue (anche col veleno o le mine) fanno salire la combo
function contaUccisioni(stato, dt) {
  const mondo = stato.mondo;
  const C = CONFIG.punteggio;
  stato.combo.timer = Math.max(0, stato.combo.timer - dt);
  if (stato.combo.timer === 0) stato.combo.n = 0;
  for (const u of mondo.uccisioni) {
    const valore = C.valori[u.tipo] || 10;
    if (u.daGiocatore) {
      stato.combo.n = stato.combo.timer > 0 ? stato.combo.n + 1 : 1;
      stato.combo.timer = C.combo;
      stato.punteggio += valore * stato.combo.n;
      if (stato.combo.n >= 2) {
        aggiungiTesto(mondo, `COMBO x${stato.combo.n}!`, u.x, u.y - 30, '#ffcf40');
        suono('combo');
      }
    } else {
      stato.punteggio += valore;
    }
  }
  mondo.uccisioni.length = 0;
}

export function aggiornaPartita(stato, cmd, dt) {
  stato.tempo += dt;
  const mondo = stato.mondo;
  const g = mondo.giocatore;
  if (stato.finita) stato.timerFine += dt;

  // --- giocatore ---
  const vivo = !g.morto;
  const dir = vivo ? cmd.dir : FERMO;
  const mira = vivo ? cmd.mira : null;
  const fuoco = vivo && cmd.fuoco;
  if (vivo && cmd.scambia) scambiaArma(stato);
  aggiornaScarafaggio(g, dt, dir, mira, fuoco, mondo);
  if (vivo && aggiornaArma(g.arma, g, fuoco, mondo, dt)) {
    stato.aiuti.sparato = true;
    if (g.arma.colpi <= 0) {
      g.arma = creaArma('fionda');
      aggiungiTesto(mondo, 'Munizioni finite!', g.x, g.y, '#ffb0a0');
    }
  }
  g.attesaGranata = Math.max(0, g.attesaGranata - dt);
  g.attesaMina = Math.max(0, g.attesaMina - dt);
  if (vivo && cmd.granata && g.granate > 0 && g.attesaGranata <= 0) {
    lanciaGranata(mondo, g, cmd.granata.x, cmd.granata.y);
    g.granate--;
    g.attesaGranata = CONFIG.granate.attesa;
  }
  if (vivo && cmd.mina) piazzaMina(mondo, g);
  impostaAscoltatore(g.x, g.y);

  // --- resto del mondo ---
  const faseprima = stato.ondate.fase;
  aggiornaNemici(mondo, dt);
  aggiornaAlleati(mondo, dt);
  separaPersonaggi([g, ...mondo.alleati, ...mondo.nemici]);
  aggiornaVeleno(mondo, [g, ...mondo.alleati, ...mondo.nemici], dt);
  aggiornaProiettili(mondo, dt);
  aggiornaGranate(mondo, dt);
  aggiornaMine(mondo, dt);
  aggiornaEsplosioni(mondo, dt);
  aggiornaParticelle(mondo, dt);
  aggiornaOstacoli(mondo.ostacoli, dt);
  aggiornaBottino(stato, dt);
  aggiornaTesti(mondo, dt);
  aggiornaOndate(stato, dt);
  contaUccisioni(stato, dt);
  if (faseprima === 'pausa' && stato.ondate.fase === 'combattimento') consegnaAiutante(stato);

  // --- stanza attuale (per il nome a schermo) ---
  const s = stanzaDi(mondo.mappa, g.x, g.y);
  if (s && s !== stato.stanza) {
    if (stato.stanza) stato.bannerStanza = { nome: s.nome, vita: 1.8 };
    stato.stanza = s;
  }
  if (stato.bannerStanza && (stato.bannerStanza.vita -= dt) <= 0) stato.bannerStanza = null;

  // --- effetti a schermo raccolti dal mondo ---
  stato.camera.scossa = Math.max(stato.camera.scossa, mondo.scossa);
  mondo.scossa = 0;
  mondo.dolore = Math.max(0, mondo.dolore - dt * 2.5);

  if (g.morto && !stato.finita && g.tempoMorte > 1.2) {
    stato.finita = true;
    stato.timerFine = 0;
  }
}
