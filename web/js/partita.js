// Logica di una partita, indipendente da schermo e input: la usano main.js (da soli o come host
// del co-op) e dev/simulazione.html (bot), così i test girano sullo stesso identico codice.
//
// I giocatori umani sono in mondo.giocatori (1 da soli, fino a 5 in co-op); mondo.giocatore è
// quello "di questo schermo" (camera, HUD, suoni). Ogni giocatore ha soldi e inventario suoi.
//
// comandi = { [id giocatore]: comando }   (oppure direttamente un comando: vale per il primo giocatore)
// comando = {
//   dir:      { x, y } movimento, lunghezza 0..1
//   mira:     { x, y } vettore unitario, oppure null
//   fuoco:    true/false
//   scambia:  true = prendi l'arma a terra proposta (pulsante "Prendi" / tasto E)
//   granata:  null, oppure { x, y } punto a terra dove lanciarla
//   mina:     true = piazza una mina dove sei
//   c4:       true = piazza una carica di C4 dove sei     (modalità "tane")
//   detona:   true = fai scoppiare le tue cariche          (modalità "tane")
// }
// Modalità: 'ondate' (ondate + negozio tra un'ondata e l'altra) o 'tane' (chiudi tutte le tane col C4,
// negozio al frigo).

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
import { preparaTane, creaStatoTane, aggiornaTane } from './tane.js';
import { piazzaC4, detonaC4, aggiornaC4 } from './c4.js';
import { creaCamera } from './camera.js';
import { impostaAscoltatore, suono } from './audio.js';
import { fumo } from './splatter.js';
import { aggiornaFeste } from './festa.js';
import { creaNpc, aggiornaNpc } from './npc.js';
import { nuovoPercorso, aggiornaPercorso } from './percorso.js';
import { costumePer } from './aspetto.js';
import { aggiornaMischia } from './mischia.js';
import { nuovaSfida, aggiornaSfida } from './sfida.js';

const FERMO = { x: 0, y: 0 };
const COMANDO_VUOTO = { dir: FERMO, mira: null, fuoco: false };

// Un giocatore umano. info: { id, nome, profilo }; indice: 0, 1, 2... (colore della canottiera)
export function creaGiocatore(mappa, modalita, info, indice) {
  const p = mappa.partenza;
  // aspetto scelto dal giocatore (colore della corazza e tipo); la maglia resta diversa per ognuno
  const aspetto = info.aspetto || info.profilo?.aspetto;
  const g = creaScarafaggio(p.x + indice * 36 - (indice ? 72 : 0), p.y + (indice % 2) * 30, {
    vita: CONFIG.giocatore.vita,
    costume: costumePer(aspetto, CONFIG.coop.colori[indice % CONFIG.coop.colori.length]),
  });
  g.id = info.id;
  g.nome = info.nome || `Scarafaggio ${indice + 1}`;
  g.indice = indice;
  g.umano = true;
  g.soldi = 0;                   // spendibili in questa partita
  g.soldiRaccolti = 0;           // totale raccolto (per il salvadanaio)
  g.granate = CONFIG.granate.iniziali;
  g.mine = CONFIG.mine.iniziali;
  g.c4 = modalita === 'tane' ? CONFIG.c4.iniziali : 0;
  g.attesaGranata = 0;
  g.attesaMina = 0;
  g.attesaC4 = 0;
  g.armaVicina = null;           // arma diversa a terra sotto di lui (pulsante "Prendi")
  g.mischia = CONFIG.mischia.iniziale;   // arma corpo a corpo (mischia.js)
  g.attesaMischia = 0;
  g.vicinoFrigo = false;
  g.morti = 0;
  if (info.profilo) applicaPotenziamenti(g, info.profilo);
  return g;
}

// profilo: dati permanenti (potenziamenti) del giocatore di questo schermo.
// giocatori (co-op): [{ id, nome, profilo }]; senza = partita da soli.
export function nuovaPartita(aiuti = { mosso: true, sparato: true }, profilo = null, modalita = 'ondate', giocatori = null, mappaId = 'appartamento') {
  // la modalità Percorso (piattaforme 2D) ha una partita tutta sua: percorso.js
  if (modalita === 'percorso') {
    const sbloccati = profilo?.percorsoSbloccati ?? 1;
    return nuovoPercorso(aiuti, profilo, Math.min(profilo?.livelloPercorso ?? 0, sbloccati - 1));
  }
  // la Sfida a turni (vista di lato, terreno che si sbriciola) anche: sfida.js. Una squadra per giocatore;
  // da soli: due squadre sullo stesso telefono, a turno
  if (modalita === 'turni') {
    const squadre = giocatori
      ? giocatori.map((g) => ({ id: g.id, nome: g.nome, aspetto: g.aspetto || g.profilo?.aspetto }))
      : [{ id: 0, nome: 'Squadra Rossa', aspetto: { colore: 'rosso', tipo: profilo?.aspetto?.tipo || 'classico' } },
        { id: 1, nome: 'Squadra Blu', aspetto: { colore: 'blu', tipo: 'tamarro' } }];
    const st = nuovaSfida({ squadre, coop: !!giocatori, aiuti });
    if (giocatori) st.mioId = 0;                         // l'host
    return st;
  }
  const mappa = creaMappa(mappaId);
  const infos = giocatori || [{ id: 0, nome: 'Tu', profilo }];
  const lista = infos.map((info, i) => creaGiocatore(mappa, modalita, info, i));
  const tane = modalita === 'tane'
    ? preparaTane(mappa)
    : mappa.tane.map((t) => ({ ...t, aperta: true }));
  return {
    modalita,
    coop: !!giocatori,
    tane: modalita === 'tane' ? creaStatoTane() : null,
    vittoria: false,
    vicinoFrigo: false,          // del giocatore di questo schermo (per l'HUD)
    armaVicina: null,            // idem
    tempo: 0,
    aiuti,
    punteggio: 0,                // di squadra
    combo: { n: 0, timer: 0 },
    finita: false,
    timerFine: 0,
    negozioAperto: false,
    aiutanteInArrivo: null,      // giocatore che l'ha comprato (arriva all'ondata dopo)
    stanza: null,                // stanza in cui si trova il giocatore di questo schermo
    bannerStanza: null,          // { nome, vita }
    camera: creaCamera(),
    ondate: creaOndate(),
    mondo: {
      modalita,
      mappa,
      giocatori: lista,
      giocatore: lista[0],
      nemici: [],
      alleati: [],
      npc: creaNpc(mappa),       // scarafaggi del quartiere (npc.js)
      biancoNero: 0,             // >0 = schermo in bianco e nero (borsettata della signora)
      ostacoli: mappa.ostacoli,
      tane,                      // { x, y, aperta, timer }
      taneChiuse: [],            // eventi del tick (C4)
      taneAperteOra: [],         // eventi del tick (scavatori)
      cariche: [],               // C4 piazzato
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

// Co-op: un amico entra a partita in corso
export function aggiungiGiocatore(stato, info) {
  const mondo = stato.mondo;
  const g = creaGiocatore(mondo.mappa, stato.modalita, info, mondo.giocatori.length);
  const vivo = mondo.giocatori.find((x) => !x.morto);
  if (vivo) { g.x = vivo.x + 30; g.y = vivo.y + 10; }
  mondo.giocatori.push(g);
  aggiungiTesto(mondo, `${g.nome} è arrivato!`, g.x, g.y, '#ffe066');
  return g;
}

export function rimuoviGiocatore(stato, id) {
  const mondo = stato.mondo;
  const g = mondo.giocatori.find((x) => x.id === id);
  if (!g || g === mondo.giocatore) return;
  mondo.giocatori = mondo.giocatori.filter((x) => x !== g);
  mondo.cariche = mondo.cariche.filter((c) => c.autore !== g);
  fumo(mondo, g.x, g.y, 20, 8, 1.5);
  aggiungiTesto(mondo, `${g.nome} se n'è andato`, g.x, g.y, '#ffb0a0');
}

// Punti per le uccisioni: le vostre (anche col veleno o le mine) fanno salire la combo di squadra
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

// Co-op: dopo un po' si rinasce accanto a un compagno vivo
// qui = rianimato dal dottore: si rialza dov'è
function rinasci(mondo, g, qui = false) {
  if (!qui) {
    const vivo = mondo.giocatori.find((x) => !x.morto && x !== g);
    const p = vivo || mondo.mappa.partenza;
    g.x = p.x + 30;
    g.y = p.y + 10;
  }
  g.rianimaQui = false;
  g.vx = 0;
  g.vy = 0;
  g.morto = false;
  g.mortoEsplosione = false;
  g.stordito = 0;
  g.tempoMorte = 0;
  g.vita = Math.round(g.vitaMax * CONFIG.coop.vitaRinascita);
  g.veleno = 0;
  g.comparsa = 0;
  g.arma = creaArma('fionda');
  fumo(mondo, g.x, g.y, 20, 8, 1.5);
  aggiungiTesto(mondo, `${g.nome} è tornato!`, g.x, g.y, '#9cff8a');
}

function aggiornaGiocatore(stato, g, cmd, dt) {
  const mondo = stato.mondo;
  const vivo = !g.morto;
  const dir = vivo ? cmd.dir || FERMO : FERMO;
  const mira = vivo ? cmd.mira : null;
  const fuoco = vivo && cmd.fuoco;
  if (vivo && cmd.scambia) scambiaArma(stato, g);
  aggiornaScarafaggio(g, dt, dir, mira, fuoco, mondo);
  aggiornaMischia(mondo, g, cmd, dt);                  // arma corpo a corpo (mischia.js)
  if (g.colpoMischia > 0) g.verso = g.versoMischia;   // durante il fendente non si gira
  if (vivo && aggiornaArma(g.arma, g, fuoco, mondo, dt)) {
    if (g === mondo.giocatore) stato.aiuti.sparato = true;
    if (g.arma.colpi <= 0) {
      g.arma = creaArma('fionda');
      aggiungiTesto(mondo, 'Munizioni finite!', g.x, g.y, '#ffb0a0');
    }
  }
  // rigenerazione lenta: se non ti colpiscono per un po', recuperi vita (fino a una parte del massimo)
  const R = CONFIG.giocatore.rigenera;
  if (vivo) {
    g.senzaColpi = (g.senzaColpi || 0) + dt;
    if (g.senzaColpi > R.dopo && g.vita < g.vitaMax * R.finoA) {
      g.tickRigenera = (g.tickRigenera || 0) + dt;
      if (g.tickRigenera >= R.ogni) {
        g.tickRigenera = 0;
        g.vita = Math.min(g.vitaMax * R.finoA, g.vita + 1);
      }
    }
  }
  g.attesaGranata = Math.max(0, g.attesaGranata - dt);
  g.attesaMina = Math.max(0, g.attesaMina - dt);
  g.attesaC4 = Math.max(0, g.attesaC4 - dt);
  if (vivo && cmd.granata && g.granate > 0 && g.attesaGranata <= 0) {
    lanciaGranata(mondo, g, cmd.granata.x, cmd.granata.y);
    g.granate--;
    g.attesaGranata = CONFIG.granate.attesa;
  }
  if (vivo && cmd.mina) piazzaMina(mondo, g);
  if (vivo && cmd.c4) piazzaC4(mondo, g);
  if (vivo && cmd.detona) detonaC4(mondo, g);
  // vicino al frigo (negozio della modalità tane)?
  const f = mondo.mappa.frigo;
  g.vicinoFrigo = stato.modalita === 'tane' && vivo && Math.hypot(g.x - f.x, g.y - f.y) < CONFIG.frigo.raggio;
  // co-op: rinascita
  if (g.morto && stato.coop && g.rianimaQui) {
    rinasci(mondo, g, true);                         // il dottore l'ha rimesso in piedi
  } else if (g.morto && stato.coop && g.tempoMorte > CONFIG.coop.rinascita && mondo.giocatori.some((x) => !x.morto)) {
    rinasci(mondo, g);
  }
}

export function aggiornaPartita(stato, comandi, dt) {
  if (stato.modalita === 'percorso') return aggiornaPercorso(stato, comandi, dt);
  if (stato.modalita === 'turni') return aggiornaSfida(stato, comandi, dt);
  stato.tempo += dt;
  const mondo = stato.mondo;
  const io = mondo.giocatore;
  if (stato.finita) stato.timerFine += dt;

  // --- giocatori ---
  const unico = comandi && 'dir' in comandi;           // compatibilità: un comando solo = primo giocatore
  for (const g of mondo.giocatori) {
    const cmd = unico ? (g === mondo.giocatori[0] ? comandi : COMANDO_VUOTO) : (comandi[g.id] || COMANDO_VUOTO);
    aggiornaGiocatore(stato, g, cmd, dt);
  }
  impostaAscoltatore(io.x, io.y);

  // --- resto del mondo ---
  const faseprima = stato.ondate.fase;
  const personaggi = [...mondo.giocatori, ...mondo.alleati, ...mondo.nemici];
  aggiornaNemici(mondo, dt);
  aggiornaAlleati(mondo, dt);
  aggiornaNpc(mondo, dt, stato.coop);
  mondo.biancoNero = Math.max(0, mondo.biancoNero - dt);
  separaPersonaggi([...personaggi, ...mondo.npc]);
  aggiornaVeleno(mondo, personaggi, dt);
  aggiornaProiettili(mondo, dt);
  aggiornaGranate(mondo, dt);
  aggiornaMine(mondo, dt);
  aggiornaC4(mondo, dt);
  aggiornaEsplosioni(mondo, dt);
  aggiornaParticelle(mondo, dt);
  aggiornaOstacoli(mondo.ostacoli, dt);
  aggiornaBottino(stato, dt);
  aggiornaTesti(mondo, dt);
  if (stato.modalita === 'tane') aggiornaTane(stato, dt);
  else aggiornaOndate(stato, dt);
  aggiornaFeste(mondo, dt);
  contaUccisioni(stato, dt);
  if (faseprima === 'pausa' && stato.ondate.fase === 'combattimento') consegnaAiutante(stato);

  // --- per l'HUD di questo schermo ---
  stato.vicinoFrigo = io.vicinoFrigo;
  stato.armaVicina = io.armaVicina;
  const s = stanzaDi(mondo.mappa, io.x, io.y);
  if (s && s !== stato.stanza) {
    if (stato.stanza) stato.bannerStanza = { nome: s.nome, vita: 1.8 };
    stato.stanza = s;
  }
  if (stato.bannerStanza && (stato.bannerStanza.vita -= dt) <= 0) stato.bannerStanza = null;

  // --- effetti a schermo raccolti dal mondo ---
  stato.camera.scossa = Math.max(stato.camera.scossa, mondo.scossa);
  mondo.scossa = 0;
  mondo.dolore = Math.max(0, mondo.dolore - dt * 2.5);

  // fine: tutti a terra (da soli: sei a terra)
  if (!stato.finita && mondo.giocatori.every((g) => g.morto && g.tempoMorte > 1.2)) {
    stato.finita = true;
    stato.timerFine = 0;
  }
  // modalità tane: tutte chiuse = vittoria (con un attimo per goderselo)
  if (stato.tane?.vinta && !stato.finita) {
    stato.finita = true;
    stato.vittoria = true;
    stato.timerFine = -1;
  }
}
