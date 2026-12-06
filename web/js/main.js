// Avvio del gioco: collega schermo, input (touch, mouse, tastiera), audio, menu, rete e disegno
// alla logica della partita (partita.js).
//
// Modalità (schermate): 'menu' → 'gioco' ⇄ 'pausa' / 'negozio' → 'fine'; co-op: 'collegamento', 'lobby'.
// Ruoli: 'solo'   = partita da soli (partita.js gira qui)
//        'host'   = hai creato la partita co-op: partita.js gira qui e mandi le istantanee agli amici
//        'ospite' = sei entrato con un codice: mandi i comandi e disegni la "vista" (sincro.js)

import { CONFIG } from './config.js';
import { avviaCiclo } from './ciclo.js';
import { creaSchermo, chiediSchermoIntero } from './schermo.js';
import { creaInput } from './input.js';
import { creaJoystick } from './joystick.js';
import { nuovaPartita, aggiornaPartita, aggiungiGiocatore, rimuoviGiocatore } from './partita.js';
import { chiudiNegozio } from './ondate.js';
import { compra } from './negozio.js';
import { aggiornaCamera, schermoAMondo } from './camera.js';
import { sbloccaAudio, alternaAudio } from './audio.js';
import { caricaProfilo, salvaProfilo } from './salvataggio.js';
import { creaInterfaccia } from './interfaccia.js';
import { disegnaScena } from './render.js';
import { indirizzoServer, svegliaServer, connetti } from './rete.js';
import { aspettoValido } from './aspetto.js';
import {
  creaIstantanea, creaMemoria, azzeraMemoria, leggiComando, consumaComando, creaVista, applicaIstantanea, aggiornaVista, preparaInput,
} from './sincro.js';
import {
  inizioSfida, creaMemoriaSfida, istantaneaSfida, leggiComandoSfida, consumaComandoSfida, creaVistaSfida, applicaSfida,
  aggiornaVistaSfida, preparaInputSfida,
} from './sincroSfida.js';
import { ritiraSquadra, ARMI_TURNI } from './sfida.js';
import { toccaAMe } from './disegnoSfida.js';
import { navigaMenu, nascondiSelezione } from './joypadMenu.js';

const schermo = creaSchermo(document.getElementById('gioco'));
// Schermo intero solo da telefono: sul PC sarebbe un fastidio
const input = creaInput(schermo.canvas, {
  alPrimoTocco: (tipo) => { if (tipo === 'touch') chiediSchermoIntero(); },
});
// L'audio parte solo dopo un gesto dell'utente (regola dei browser)
window.addEventListener('pointerdown', sbloccaAudio);
window.addEventListener('keydown', sbloccaAudio);

const profilo = caricaProfilo();
// Suggerimenti sui comandi: una volta imparati non tornano, nemmeno dopo il riavvio
const aiuti = { mosso: false, sparato: false };
let stato = nuovaPartita(aiuti, profilo, profilo.modalita, null, profilo.mappa);    // sullo sfondo del menu si vede già la casa
let modalita = 'menu';
let ruolo = 'solo';
let rete = null;
let lobby = null;            // { codice, mioId, modalita, giocatori: [{ id, nome, profilo }] }
let tempoFine = 0;
let fineMostrata = false;
// host: ultimi comandi degli ospiti, memoria delle istantanee (cosa è già stato mandato), chi è pronto al negozio
const host = { comandi: {}, memoria: creaMemoria(), memoriaSfida: creaMemoriaSfida(), timerIst: 0, pronti: new Set(), timerNegozio: 0, negozioMostrato: false };
// ospite: invio dei comandi e azioni "una tantum" accumulate tra un invio e l'altro
const ospite = { timerInput: 0, azioni: {}, azioniSfida: {}, seq: 0, prontoInviato: false, timerNegozioUi: 0 };

// ---------- menu ----------
const ui = creaInterfaccia(document.getElementById('interfaccia'), {
  gioca: () => avviaPartita(),
  ricomincia: () => (ruolo === 'host' ? iniziaCoop() : avviaPartita()),
  riprendi: () => { ui.chiudi(); modalita = 'gioco'; },
  menu: () => tornaAlMenu(),
  // Percorso: a fine livello si passa al successivo
  prossimoLivello: () => {
    if (stato.prossimo === null || stato.prossimo === undefined) return;
    profilo.livelloPercorso = stato.prossimo;
    salvaProfilo(profilo);
    avviaPartita();
  },
  chiudiNegozio: () => chiudiNegozioLocale(),
  compra: (id) => compraLocale(id),
  creaCoop: (nome) => collegati(() => rete.invia({ t: 'crea', dati: { nome } })),
  entraCoop: (codice, nome) => collegati(() => rete.invia({ t: 'entra', codice, dati: { nome, profilo: datiProfilo(), aspetto: aspettoValido(profilo.aspetto) } })),
  cambiaAspetto: (nome, aspetto) => cambiaAspetto(nome, aspetto),
  iniziaCoop: () => iniziaCoop(),
  esciCoop: () => tornaAlMenu(),
  // nel menu: cambiando ambiente, sullo sfondo si vede subito quello nuovo
  anteprima: (id) => {
    stato = nuovaPartita(aiuti, profilo, profilo.modalita, null, id);
    aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa);
    ui.imposta(profilo, stato);
  },
  mappaCoop: (id) => {
    lobby.mappa = id;
    profilo.mappa = id;
    salvaProfilo(profilo);
    inviaLobby();
    mostraLobby();
  },
  modalitaCoop: (id) => {
    lobby.modalita = id;
    profilo.modalita = id;
    salvaProfilo(profilo);
    inviaLobby();
    mostraLobby();
  },
});
ui.imposta(profilo, stato);
// link d'invito: ?stanza=ABCD apre direttamente la schermata per entrare
const stanzaInvito = new URLSearchParams(location.search).get('stanza');
if (stanzaInvito) ui.mostra('coop', { codice: stanzaInvito.toUpperCase().slice(0, 4) });
else ui.mostra('menu');

// Statistiche (GoatCounter, vedi index.html): conta un evento, es. "partita-ondate". Senza rete: niente.
function contaEvento(nome) {
  try { window.goatcounter?.count?.({ path: nome, title: nome, event: true }); } catch { /* pazienza */ }
}

function avviaPartita() {
  contaEvento(`partita-${profilo.modalita}`);
  stato = nuovaPartita(aiuti, profilo, profilo.modalita, null, profilo.mappa);
  aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa);
  ui.imposta(profilo, stato);
  ui.chiudi();
  input.tasti.clear();
  fineMostrata = false;
  modalita = 'gioco';
}

function tornaAlMenu(errore) {
  if (rete) { rete.chiudi(); rete = null; }
  ruolo = 'solo';
  lobby = null;
  stato = nuovaPartita(aiuti, profilo, profilo.modalita, null, profilo.mappa);
  aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa);
  ui.imposta(profilo, stato);
  modalita = 'menu';
  if (errore) ui.mostra('coop', { errore });
  else ui.mostra('menu');
}

function pausa() {
  if (modalita !== 'gioco') return;
  modalita = 'pausa';
  ui.mostra('pausa');
}

// A fine partita: salvadanaio e record (separati per modalità)
function finePartita() {
  modalita = 'fine';
  fineMostrata = true;
  if (stato.modalita === 'turni') {
    // Sfida a turni: chi ha vinto (online: la mia squadra? sullo stesso telefono: il nome della squadra)
    const v = stato.vincitore;
    const sq = v !== null && v !== undefined ? stato.squadre[v] : null;
    const conAmici = stato.mioId !== undefined && stato.mioId !== null;
    profilo.partite++;
    salvaProfilo(profilo);
    ui.mostra('fine', {
      modalita: 'turni', vincitore: sq ? sq.nome : null, vittoria: !!sq && (!conAmici || sq.id === stato.mioId),
      stessoTelefono: !conAmici, coop: ruolo !== 'solo', host: ruolo === 'host',
    });
    return;
  }
  const io = stato.mondo.giocatore;
  let salvato = Math.floor(io.soldiRaccolti * CONFIG.salvadanaio.quota);
  if (stato.vittoria) salvato += CONFIG.tane.salvadanaioVittoria;
  profilo.salvadanaio += salvato;
  profilo.partite++;
  let nuovoRecord;
  if (stato.modalita === 'percorso') {
    const r = profilo.recordPercorso;
    nuovoRecord = stato.punteggio > r.punteggio;
    r.punteggio = Math.max(r.punteggio, stato.punteggio);
    if (stato.vittoria) {
      r.vittorie++;
      if (!r.tempoMigliore || stato.tempo < r.tempoMigliore) r.tempoMigliore = Math.round(stato.tempo);
      // finito un livello: si sblocca il successivo
      if (stato.prossimo !== null) profilo.percorsoSbloccati = Math.max(profilo.percorsoSbloccati || 1, stato.prossimo + 1);
    }
  } else if (stato.modalita === 'tane') {
    const r = profilo.recordTane;
    nuovoRecord = stato.punteggio > r.punteggio;
    r.punteggio = Math.max(r.punteggio, stato.punteggio);
    if (stato.vittoria) {
      r.vittorie++;
      if (!r.tempoMigliore || stato.tane.tempo < r.tempoMigliore) r.tempoMigliore = Math.round(stato.tane.tempo);
    }
  } else {
    const r = profilo.record;
    nuovoRecord = stato.punteggio > r.punteggio;
    r.punteggio = Math.max(r.punteggio, stato.punteggio);
    r.ondata = Math.max(r.ondata, stato.ondate.numero);
    r.uccisi = Math.max(r.uccisi, stato.mondo.uccisi);
  }
  salvaProfilo(profilo);
  ui.imposta(profilo, stato);
  ui.mostra('fine', {
    modalita: stato.modalita, vittoria: stato.vittoria, coop: ruolo !== 'solo', host: ruolo === 'host',
    punteggio: stato.punteggio, ondata: stato.ondate.numero, uccisi: stato.mondo.uccisi,
    tempo: stato.modalita === 'percorso' ? stato.tempo : stato.tane?.tempo || 0,
    taneAperte: stato.mondo.tane.filter((t) => t.aperta).length,
    vite: io.vite, briciole: io.briciole,
    livello: stato.modalita === 'percorso' ? stato.livello + 1 : null,
    nomeLivello: stato.modalita === 'percorso' ? stato.mondo.mappa.nome : null,
    prossimo: stato.modalita === 'percorso' && stato.vittoria ? stato.prossimo : null,
    soldiRaccolti: io.soldiRaccolti, salvato, nuovoRecord,
  });
}

// Frigo (modalità tane): apre il negozio; da soli la partita si ferma mentre fai la spesa
function apriFrigo() {
  if (!stato.vicinoFrigo || modalita !== 'gioco') return;
  modalita = 'negozio';
  ui.mostra('negozio');
}

function compraLocale(id) {
  if (ruolo === 'ospite') rete.invia({ t: 'h', d: { k: 'compra', id } });
  else compra(stato, id);
}

function chiudiNegozioLocale() {
  if (stato.modalita === 'ondate') {
    if (ruolo === 'solo') chiudiNegozio(stato);
    else if (ruolo === 'host') host.pronti.add(0);
    else { rete.invia({ t: 'h', d: { k: 'pronto' } }); ospite.prontoInviato = true; }
  }
  ui.chiudi();
  modalita = 'gioco';
}

// ---------- co-op ----------

const datiProfilo = () => ({ livelli: profilo.livelli, armiSbloccate: profilo.armiSbloccate, armaIniziale: profilo.armaIniziale });

// Nome e aspetto cambiati nella sala d'attesa (o prima di entrare): si salvano e si avvisano gli altri
function cambiaAspetto(nome, aspetto) {
  if (nome !== undefined) profilo.nome = String(nome).trim().slice(0, 14) || profilo.nome || 'Scarafaggio';
  if (aspetto) profilo.aspetto = aspettoValido(aspetto);
  salvaProfilo(profilo);
  if (!lobby || !rete) return;
  const io = lobby.giocatori.find((g) => g.id === lobby.mioId);
  if (io) { io.nome = profilo.nome; io.aspetto = profilo.aspetto; }
  if (ruolo === 'host') inviaLobby();
  else rete.invia({ t: 'h', d: { k: 'aspetto', nome: profilo.nome, aspetto: profilo.aspetto } });
  if (modalita === 'lobby') mostraLobby();
}

async function collegati(dopo) {
  modalita = 'collegamento';
  ui.mostra('collegamento', { testo: 'Cerco il server…' });
  const url = indirizzoServer();
  const ok = await svegliaServer(url, (s) => {
    if (modalita === 'collegamento') ui.mostra('collegamento', { testo: `Sveglio il server (la prima volta può volerci fino a un minuto)… ${s} s` });
  });
  if (modalita !== 'collegamento') return;                    // annullato
  if (!ok) { tornaAlMenu('Il server non risponde. Riprova tra poco.'); return; }
  const connessione = connetti(url);
  try { await connessione.pronto; } catch { tornaAlMenu('Non riesco a collegarmi al server.'); return; }
  if (modalita !== 'collegamento') { connessione.chiudi(); return; }
  rete = connessione;
  rete.suMessaggio(gestisciMessaggio);
  rete.suChiusura(() => { rete = null; tornaAlMenu('Collegamento perso.'); });
  dopo();
}

function mostraLobby() {
  modalita = 'lobby';
  ui.imposta(profilo, stato);
  ui.mostra('lobby', { ...lobby, host: ruolo === 'host' });
}

function inviaLobby() {
  if (ruolo !== 'host') return;
  rete.invia({ t: 'a', a: 'tutti', d: { k: 'lobby', codice: lobby.codice, modalita: lobby.modalita, mappa: lobby.mappa, giocatori: lobby.giocatori.map(({ id, nome, aspetto }) => ({ id, nome, aspetto })) } });
}

const partitaInCorso = () => ruolo === 'host' && stato.coop && ['gioco', 'pausa', 'negozio'].includes(modalita);
const infoGiocatori = () => stato.mondo.giocatori.map((g) => ({ id: g.id, nome: g.nome, indice: g.indice }));

function inviaInizio(a = 'tutti') {
  if (stato.modalita === 'turni') { rete.invia({ t: 'a', a, d: inizioSfida(stato) }); return; }
  rete.invia({ t: 'a', a, d: { k: 'inizia', modalita: stato.modalita, mappa: stato.mondo.mappa.id, giocatori: infoGiocatori() } });
}

function iniziaCoop() {
  contaEvento(`coop-${lobby.modalita}-${lobby.giocatori.length}giocatori`);
  stato = nuovaPartita(aiuti, profilo, lobby.modalita,
    lobby.giocatori.map((g) => ({ id: g.id, nome: g.nome, profilo: g.id === 0 ? profilo : g.profilo, aspetto: g.id === 0 ? profilo.aspetto : g.aspetto })), lobby.mappa);
  host.comandi = {};
  azzeraMemoria(host.memoria);
  host.memoriaSfida = creaMemoriaSfida();
  host.pronti.clear();
  host.timerIst = 0;
  host.negozioMostrato = false;
  fineMostrata = false;
  aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa);
  ui.imposta(profilo, stato);
  ui.chiudi();
  input.tasti.clear();
  modalita = 'gioco';
  inviaInizio();
}

function avviaVista(d) {
  stato = d.modalita === 'turni' ? creaVistaSfida(d, lobby.mioId) : creaVista(d.modalita, lobby.mioId, d.giocatori, d.mappa);
  ospite.azioniSfida = {};
  ospite.azioni = {};
  ospite.prontoInviato = false;
  fineMostrata = false;
  aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa);
  ui.imposta(profilo, stato);
  ui.chiudi();
  input.tasti.clear();
  modalita = 'gioco';
}

function gestisciMessaggio(m) {
  if (m.t === 'creata') {
    ruolo = 'host';
    // il Percorso per ora è solo da soli: nel co-op si parte dalle Ondate
    const modoCoop = profilo.modalita === 'percorso' ? 'ondate' : profilo.modalita;
    lobby = { codice: m.codice, mioId: 0, modalita: modoCoop, mappa: profilo.mappa, giocatori: [{ id: 0, nome: profilo.nome || 'Host', profilo: datiProfilo(), aspetto: aspettoValido(profilo.aspetto) }] };
    mostraLobby();
  } else if (m.t === 'entrato') {
    contaEvento('coop-entrato-con-codice');
    ruolo = 'ospite';
    lobby = { codice: m.codice, mioId: m.id, modalita: profilo.modalita, giocatori: [] };
    mostraLobby();
  } else if (m.t === 'errore') {
    tornaAlMenu(m.motivo);
  } else if (m.t === 'chiusa') {
    tornaAlMenu('Chi aveva creato la partita se n\'è andato.');
  } else if (m.t === 'arrivato' && ruolo === 'host') {
    const info = { id: m.id, nome: String(m.dati?.nome || 'Amico').slice(0, 14), profilo: m.dati?.profilo || null, aspetto: aspettoValido(m.dati?.aspetto) };
    lobby.giocatori.push(info);
    inviaLobby();
    if (partitaInCorso() && stato.modalita === 'turni') {
      // a turni non si entra a partita iniziata: si aspetta la prossima in sala d'attesa
    } else if (partitaInCorso()) {
      aggiungiGiocatore(stato, info);
      azzeraMemoria(host.memoria);                            // così il nuovo arrivato riceve tutto
      inviaInizio(m.id);
    } else if (modalita === 'lobby') {
      mostraLobby();
    }
  } else if (m.t === 'uscito' && ruolo === 'host') {
    lobby.giocatori = lobby.giocatori.filter((g) => g.id !== m.id);
    delete host.comandi[m.id];
    host.pronti.delete(m.id);
    if (partitaInCorso()) {
      if (stato.modalita === 'turni') ritiraSquadra(stato, m.id);
      else rimuoviGiocatore(stato, m.id);
    }
    inviaLobby();
    if (modalita === 'lobby') mostraLobby();
  } else if (m.t === 'd') {
    const d = m.d;
    if (ruolo === 'host') {
      if (d.k === 'in') {
        host.comandi[m.da] = stato.modalita === 'turni' ? leggiComandoSfida(d, host.comandi[m.da]) : leggiComando(d, host.comandi[m.da]);
      }
      else if (d.k === 'compra') {
        const g = stato.mondo.giocatori.find((x) => x.id === m.da);
        if (g) compra(stato, d.id, g);
      } else if (d.k === 'pronto') host.pronti.add(m.da);
      else if (d.k === 'aspetto') {                       // un ospite ha cambiato nome o aspetto in sala d'attesa
        const g = lobby?.giocatori.find((x) => x.id === m.da);
        if (g) {
          g.nome = String(d.nome || g.nome).trim().slice(0, 14) || g.nome;
          g.aspetto = aspettoValido(d.aspetto);
          inviaLobby();
          if (modalita === 'lobby') mostraLobby();
        }
      }
    } else if (ruolo === 'ospite') {
      if (d.k === 'lobby') {
        lobby = { ...lobby, codice: d.codice, modalita: d.modalita, mappa: d.mappa, giocatori: d.giocatori };
        if (modalita === 'lobby') mostraLobby();
      } else if (d.k === 'inizia') {
        avviaVista(d);
      } else if (d.k === 'i' && stato.ospite) {
        applicaIstantanea(stato, d);
      } else if (d.k === 'si' && stato.ospite && stato.modalita === 'turni') {
        applicaSfida(stato, d);
      }
    }
  }
}

// ---------- input ----------

// Richieste "una tantum" arrivate dai tocchi, consumate al prossimo tick
const richieste = { scambia: false, granata: false, mina: false, c4: false, detona: false, mischia: false, salta: false, arma: null };
let ultimoPulsante = 0;                    // (Sfida a turni) un clic sui pulsanti non carica il colpo

// Pulsanti dell'HUD (pausa, granata, mina, audio, prendi): hanno la precedenza sui joystick
const toccoInterfaccia = {
  giu: (t) => {
    if (modalita !== 'gioco') return false;
    const p = (stato.pulsanti || []).find((b) => t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h);
    if (!p) return false;
    ultimoPulsante = performance.now();
    if (p.id === 'audio') alternaAudio();
    else if (p.id === 'pausa') pausa();
    else if (p.id === 'frigo') apriFrigo();
    else if (p.id.startsWith('arma:')) richieste.arma = p.id.slice(5);
    else richieste[p.id] = true;
    return true;
  },
};

// Sfida a turni sul telefono: nella metà destra si trascina il dito per mirare (verso dove vuoi sparare;
// più lungo = più forte) e lo si lascia per sparare. Ha la precedenza sul joystick di mira.
const miraSfida = { e: 0.6, carica: 0, mouse: false, spazio: false, premutoPrima: false, trascina: null, uscita: null, pad: null };
// tasti del joypad premuti in questo passo (A, B, X, Y, LB, RB, LT, RT, Menu, Su, ...)
let padAppena = new Set();
const padGrilletto = () => input.pad.rt > 0.4;
const miraTouch = {
  giu: (t) => {
    if (modalita !== 'gioco' || stato.modalita !== 'turni' || t.tipo === 'mouse') return false;
    if (t.x < schermo.larghezza * CONFIG.joystick.zonaLarghezza) return false;
    if (!toccaAMe(stato) || stato.turno.fase !== 'gioco' || stato.finita) return false;
    miraSfida.trascina = { id: t.id, x0: t.x, y0: t.y, x: t.x, y: t.y };
    return true;
  },
  muovi: (t) => {
    const d = miraSfida.trascina;
    if (d?.id === t.id) { d.x = t.x; d.y = t.y; }
  },
  su: (t) => {
    const d = miraSfida.trascina;
    if (d?.id !== t.id) return;
    const dx = d.x - d.x0, dy = d.y - d.y0, L = Math.hypot(dx, dy);
    if (L > 25) miraSfida.uscita = { x: dx / L, y: dy / L, pot: Math.max(0.12, Math.min(1, L / 170)) };
    miraSfida.trascina = null;
  },
};

// Percorso: pulsanti da TENERE premuti (salto più alto, fuoco continuo). Metà destra dello schermo:
// sul pulsante SPARA si spara, in tutto il resto si salta (bersaglio grande, si sbaglia poco).
const tenuti = new Map();                  // id del dito -> 'salta' | 'spara'
const pulsantiTenuti = {
  giu: (t) => {
    if (modalita !== 'gioco' || stato.modalita !== 'percorso' || t.tipo === 'mouse') return false;
    if (t.x < schermo.larghezza * CONFIG.joystick.zonaLarghezza) return false;
    const spara = (stato.pulsantiTenuti || []).find((b) => b.id === 'spara' && Math.hypot(t.x - b.x, t.y - b.y) < b.r + 14);
    tenuti.set(t.id, spara ? 'spara' : 'salta');
    return true;
  },
  su: (t) => { tenuti.delete(t.id); },
};

// Due joystick touch: metà sinistra = movimento, metà destra = mira e fuoco
const meta = (x) => x < schermo.larghezza * CONFIG.joystick.zonaLarghezza;
const joystick = creaJoystick({ zona: (x) => meta(x) });
const joyMira = creaJoystick({ zona: (x) => !meta(x) && stato.modalita !== 'percorso' });
input.ascoltatori.push(toccoInterfaccia, pulsantiTenuti, miraTouch, joystick, joyMira);

let ultimaMira = { x: 1, y: 0 };          // per lanciare la granata col pulsante anche senza mirare

// Mira: joystick destro sul telefono, mouse sul PC. Ritorna { mira, fuoco }.
function leggiMira() {
  // joypad: levetta destra mira, RT spara (senza mirare: nell'ultima direzione)
  if (input.ultimoTipo === 'pad') {
    const v = input.pad.dx, m = Math.hypot(v.x, v.y);
    const fuoco = padGrilletto();
    if (m > 0.25) return { mira: { x: v.x / m, y: v.y / m }, fuoco };
    return { mira: fuoco ? ultimaMira : null, fuoco };
  }
  if (joyMira.attivo) {
    const v = joyMira.vettore;
    const m = Math.hypot(v.x, v.y);
    if (m === 0) return { mira: null, fuoco: false };
    return { mira: { x: v.x / m, y: v.y / m }, fuoco: m >= CONFIG.mira.sogliaFuoco };
  }
  if (input.mouse.presente && input.ultimoTipo !== 'touch') {
    // il proiettile vola all'altezza del petto: si punta il terreno "sotto" il cursore
    const w = schermoAMondo(stato.camera, input.mouse.x, input.mouse.y);
    const g = stato.mondo.giocatore;
    const tx = w.x - g.x;
    const ty = w.y + CONFIG.mira.altezzaSparo - g.y;
    const m = Math.hypot(tx, ty);
    if (m < 4) return { mira: null, fuoco: false };
    return { mira: { x: tx / m, y: ty / m }, fuoco: input.mouse.premuto };
  }
  return { mira: null, fuoco: false };
}

// Dove lanciare la granata: PC = punto sotto il mouse; telefono = avanti nella direzione di mira
function puntoGranata(daTastiera) {
  const g = stato.mondo.giocatore;
  if (daTastiera && input.mouse.presente) return schermoAMondo(stato.camera, input.mouse.x, input.mouse.y);
  const d = CONFIG.granate.gittataTouch;
  return { x: g.x + ultimaMira.x * d, y: g.y + ultimaMira.y * d };
}

const COMANDO_VUOTO = { dir: { x: 0, y: 0 }, mira: null, fuoco: false };

// Il comando di chi gioca su questo schermo (vuoto se c'è un menu aperto)
// Percorso: solo avanti/indietro, salto e sparo (niente mira)
function comandoPercorso() {
  if (modalita !== 'gioco') return { x: 0, salta: false, spara: false };
  const k = input.tasti;
  let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
  const dp = input.direzionePad();
  const jx = joystick.attivo ? joystick.vettore.x : dp.x;
  if (joystick.attivo || jx) x = Math.abs(jx) < 0.2 ? 0 : Math.sign(jx) * Math.min(1, Math.abs(jx) * 1.5);
  const dita = new Set(tenuti.values());
  const pad = input.pad.tenuti;
  return {
    x,
    salta: k.has('Space') || k.has('KeyW') || k.has('ArrowUp') || k.has('KeyK') || dita.has('salta') || pad.has('A'),
    spara: k.has('KeyJ') || k.has('KeyX') || (input.mouse.premuto && input.ultimoTipo !== 'touch') || dita.has('spara')
      || pad.has('X') || padGrilletto(),
  };
}

// Sfida a turni: cammina (A/D, joystick), salta (Invio/K, pulsante), arma (1-7, Q/E, barra), mira e spara:
// mouse (punta, tieni premuto il sinistro per caricare, lascia per sparare), tastiera (W/S alzano e abbassano
// la mira, Spazio tenuto carica), dito (trascina nella metà destra). Solo quando tocca a me.
function comandoSfida(tasti, dt) {
  const st = stato;
  const tr = st.turno;
  const cmd = { dir: { x: 0, y: 0 }, salta: false, mira: null, carica: 0, spara: null, arma: null };
  st.anteprima = null;
  const mio = modalita === 'gioco' && !st.finita && toccaAMe(st) && (tr.fase === 'gioco' || tr.fase === 'ritirata' || tr.fase === 'inizio');
  if (!mio) {
    Object.assign(miraSfida, { carica: 0, mouse: false, spazio: false, trascina: null, uscita: null, pad: null });
    richieste.salta = false;
    richieste.arma = null;
    return cmd;
  }
  // arma
  const sq = st.squadre[tr.squadra];
  let arma = richieste.arma;
  ARMI_TURNI.forEach((id, i) => { if (tasti.has(`Digit${i + 1}`)) arma = id; });
  if (tasti.has('KeyQ') || tasti.has('KeyE') || padAppena.has('LB') || padAppena.has('RB')) {
    const verso = tasti.has('KeyE') || padAppena.has('RB') ? 1 : -1;
    let i = ARMI_TURNI.indexOf(tr.arma);
    for (let k = 0; k < ARMI_TURNI.length; k++) {
      i = (i + verso + ARMI_TURNI.length) % ARMI_TURNI.length;
      if (sq.scorta[ARMI_TURNI[i]] > 0) break;
    }
    arma = ARMI_TURNI[i];
  }
  cmd.arma = arma;
  // movimento e salto
  const dp = input.direzionePad();
  const dir = joystick.attivo ? joystick.vettore : Math.abs(dp.x) > 0.3 ? dp : input.direzioneTastiera();
  cmd.dir = { x: dir.x, y: 0 };
  cmd.salta = tasti.has('Enter') || tasti.has('KeyK') || richieste.salta || padAppena.has('A');
  richieste.salta = false;
  richieste.arma = null;
  if (tr.fase !== 'gioco') return cmd;
  // mira e potenza
  const p = tr.attivo;
  const C = CONFIG.turni;
  let mira = null;
  const d = miraSfida.trascina;
  const premuto = input.mouse.premuto && input.ultimoTipo === 'mouse';
  if (premuto && !miraSfida.premutoPrima) miraSfida.mouse = performance.now() - ultimoPulsante > 150;   // non era un pulsante
  miraSfida.premutoPrima = premuto;
  if (d) {
    const dx = d.x - d.x0, dy = d.y - d.y0, L = Math.hypot(dx, dy);
    if (L > 12) { mira = { x: dx / L, y: dy / L }; miraSfida.carica = Math.min(1, L / 170); }
  } else if (input.mouse.presente && input.ultimoTipo === 'mouse') {
    const w = schermoAMondo(st.camera, input.mouse.x, input.mouse.y);
    const dx = w.x - p.x, dy = w.y - (p.y - C.centro - 6), L = Math.hypot(dx, dy) || 1;
    mira = { x: dx / L, y: dy / L };
    if (premuto && miraSfida.mouse) miraSfida.carica = Math.min(1, miraSfida.carica + dt / C.caricaPiena);
    else if (!premuto && miraSfida.mouse && miraSfida.carica > 0) {
      cmd.spara = { ...mira, pot: Math.max(0.12, miraSfida.carica) };
      miraSfida.carica = 0;
      miraSfida.mouse = false;
    }
  } else if (input.ultimoTipo === 'pad') {
    // joypad: la levetta destra punta (e la mira resta lì quando la lasci); camminando dall'altra parte si gira
    const v = input.pad.dx, L = Math.hypot(v.x, v.y);
    if (L > 0.35) miraSfida.pad = { x: v.x / L, y: v.y / L };
    else if (!miraSfida.pad) miraSfida.pad = { x: Math.cos(0.6) * p.verso, y: -Math.sin(0.6) };
    else if (dir.x && Math.sign(dir.x) !== Math.sign(miraSfida.pad.x)) miraSfida.pad = { x: -miraSfida.pad.x, y: miraSfida.pad.y };
    mira = miraSfida.pad;
  } else {
    const k = input.tasti;
    if (k.has('KeyW') || k.has('ArrowUp')) miraSfida.e = Math.min(1.5, miraSfida.e + 1.4 * dt);
    if (k.has('KeyS') || k.has('ArrowDown')) miraSfida.e = Math.max(-1.4, miraSfida.e - 1.4 * dt);
    const verso = dir.x ? Math.sign(dir.x) : p.verso;
    mira = { x: Math.cos(miraSfida.e) * verso, y: -Math.sin(miraSfida.e) };
  }
  // Spazio (o RT del joypad): tenuto carica, lasciato spara (con qualunque mira)
  if ((input.tasti.has('Space') || padGrilletto()) && mira) {
    miraSfida.spazio = true;
    miraSfida.carica = Math.min(1, miraSfida.carica + dt / C.caricaPiena);
  } else if (miraSfida.spazio) {
    if (mira) cmd.spara = { ...mira, pot: Math.max(0.12, miraSfida.carica) };
    miraSfida.spazio = false;
    miraSfida.carica = 0;
  }
  if (miraSfida.uscita) { cmd.spara = miraSfida.uscita; miraSfida.uscita = null; miraSfida.carica = 0; }
  cmd.mira = mira;
  cmd.carica = miraSfida.carica;
  if (mira) st.anteprima = { mira, carica: miraSfida.carica };
  return cmd;
}

function comandoLocale(tasti, dt = 1 / 60) {
  if (stato.modalita === 'turni') return comandoSfida(tasti, dt);
  if (stato.modalita === 'percorso') return comandoPercorso();
  if (modalita !== 'gioco') return COMANDO_VUOTO;
  const dp = input.direzionePad();
  const dir = joystick.attivo ? joystick.vettore : (dp.x || dp.y) ? dp : input.direzioneTastiera();
  if (dir.x || dir.y) aiuti.mosso = true;
  const { mira, fuoco } = leggiMira();
  if (mira) ultimaMira = mira;
  else if (dir.x || dir.y) ultimaMira = { x: dir.x / Math.hypot(dir.x, dir.y), y: dir.y / Math.hypot(dir.x, dir.y) };
  if (fuoco) aiuti.sparato = true;

  // E: prende l'arma a terra se ce n'è una, altrimenti apre il frigo se ci sei davanti
  // (joypad: X = raccogli/frigo, LT granata, LB mina, Y C4, B fa saltare, RB tenuto corpo a corpo)
  const tastoE = tasti.has('KeyE') || padAppena.has('X');
  if (tastoE && !stato.armaVicina && stato.vicinoFrigo) apriFrigo();
  let granata = null;
  if (tasti.has('Space')) granata = puntoGranata(true);
  else if (richieste.granata || padAppena.has('LT')) granata = puntoGranata(false);
  const cmd = {
    dir, mira, fuoco,
    scambia: (tastoE && !!stato.armaVicina) || richieste.scambia,
    granata,
    mina: tasti.has('KeyQ') || richieste.mina || padAppena.has('LB'),
    c4: tasti.has('KeyF') || richieste.c4 || padAppena.has('Y'),
    detona: tasti.has('KeyG') || richieste.detona || padAppena.has('B'),
    // corpo a corpo: tasto destro o R tenuti = un fendente dopo l'altro; sul telefono il pulsante
    mischia: (input.mouse.destro && input.ultimoTipo !== 'touch') || input.tasti.has('KeyR') || richieste.mischia || input.pad.tenuti.has('RB'),
  };
  for (const k of Object.keys(richieste)) richieste[k] = false;
  return cmd;
}

// ---------- ciclo ----------

const radiceUi = document.getElementById('interfaccia');

function aggiorna(dt) {
  // joypad: si legge a ogni passo; nei menu croce/levetta + A/B, in gioco i comandi
  input.leggiPad();
  padAppena = new Set(input.appenaPad);
  input.appenaPad.clear();
  if (padAppena.size) sbloccaAudio();
  if (input.ultimoTipo === 'pad') {
    if (ui.aperta()) {
      const prima = modalita;
      navigaMenu(radiceUi, input, padAppena, dt, ui.aperta());
      padAppena.delete('A');                       // la A che ha premuto un pulsante non fa anche saltare
      if (prima === 'pausa' && modalita === 'pausa' && padAppena.has('B')) padAppena.add('Menu');   // B riprende
    }
  } else {
    nascondiSelezione();
  }
  const tasti = input.appenaPremuti;
  if (tasti.has('KeyM')) alternaAudio();
  if (tasti.has('KeyP') || tasti.has('Escape') || padAppena.has('Menu')) {
    if (modalita === 'gioco') pausa();
    else if (modalita === 'pausa') { ui.chiudi(); modalita = 'gioco'; }
  }
  if (modalita === 'fine' && tasti.has('Enter')) {
    if (ruolo === 'host') iniziaCoop();
    else if (ruolo === 'solo') avviaPartita();
  }

  // da soli il gioco si ferma nei menu; nel co-op va avanti (gli altri stanno giocando)
  const attivo = ruolo === 'solo'
    ? modalita === 'gioco'
    : ['gioco', 'pausa', 'negozio', 'fine'].includes(modalita) && (stato.coop || stato.ospite);
  if (!attivo) {
    tasti.clear();
    aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, dt, stato.mondo.mappa);
    return;
  }

  const cmd = comandoLocale(tasti, dt);
  tasti.clear();

  if (ruolo === 'ospite') aggiornaOspite(dt, cmd);
  else aggiornaHostOSolo(dt, cmd);
  aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, dt, stato.mondo.mappa);

  // fine partita (dopo un attimo per vedere com'è andata)
  if (stato.finita && !fineMostrata) {
    tempoFine += dt;
    if (tempoFine > (stato.modalita === 'turni' ? 3.5 : 1.5)) finePartita();   // a turni: un attimo per la festa
  } else if (!stato.finita) {
    tempoFine = 0;
  }
}

function aggiornaHostOSolo(dt, cmd) {
  if (ruolo === 'solo') {
    aggiornaPartita(stato, cmd, dt);
    if (stato.negozioAperto && modalita === 'gioco') {
      modalita = 'negozio';
      ui.mostra('negozio');
    }
    return;
  }
  // host: il mio comando + l'ultimo di ogni ospite
  if (stato.modalita === 'turni') {
    const comandi = { 0: cmd };
    for (const [id, c] of Object.entries(host.comandi)) comandi[id] = c;
    aggiornaPartita(stato, comandi, dt);
    for (const c of Object.values(host.comandi)) consumaComandoSfida(c);
    host.timerIst += dt;
    if (host.timerIst >= 1 / 12 && rete) {
      host.timerIst = 0;
      rete.agliOspiti('tutti', istantaneaSfida(stato, host.memoriaSfida));
    }
    return;
  }
  const comandi = { [stato.mondo.giocatore.id]: cmd };
  for (const [id, c] of Object.entries(host.comandi)) comandi[id] = c;
  aggiornaPartita(stato, comandi, dt);
  for (const g of stato.mondo.giocatori) {
    const c = host.comandi[g.id];
    if (c) { g.ack = c.seq; consumaComando(c); }
  }
  // istantanee agli ospiti
  host.timerIst += dt;
  if (host.timerIst >= 1 / CONFIG.coop.istantaneeAlSecondo && rete) {
    host.timerIst = 0;
    rete.agliOspiti('tutti', creaIstantanea(stato, host.memoria));
  }
  // negozio tra le ondate nel co-op: si riparte quando tutti sono pronti (o dopo un po')
  if (stato.negozioAperto) {
    if (!host.negozioMostrato && modalita === 'gioco') {
      host.negozioMostrato = true;
      modalita = 'negozio';
      ui.mostra('negozio');
    }
    host.timerNegozio += dt;
    const tutti = stato.mondo.giocatori.every((g) => host.pronti.has(g.id));
    if (tutti || host.timerNegozio > CONFIG.coop.attesaNegozio) {
      chiudiNegozio(stato);
      host.pronti.clear();
      host.timerNegozio = 0;
      host.negozioMostrato = false;
      if (modalita === 'negozio') { ui.chiudi(); modalita = 'gioco'; }
    }
  }
}

function aggiornaOspite(dt, cmd) {
  if (stato.modalita === 'turni') {
    // a turni: si vede il mondo dell'host; i comandi partono solo quando tocca a me
    aggiornaVistaSfida(stato, dt);
    const az = ospite.azioniSfida;
    if (cmd.salta) az.salta = true;
    if (cmd.spara) az.spara = cmd.spara;
    if (cmd.arma) az.arma = cmd.arma;
    ospite.timerInput += dt;
    if (ospite.timerInput >= 1 / CONFIG.coop.inputAlSecondo && rete) {
      ospite.timerInput = 0;
      if (toccaAMe(stato) || az.salta || az.spara || az.arma) rete.allHost(preparaInputSfida({ ...cmd, ...az }, ++ospite.seq));
      ospite.azioniSfida = {};
    }
    return;
  }
  aggiornaVista(stato, dt, cmd);
  // le azioni una tantum si accumulano fino al prossimo invio
  for (const k of ['granata', 'mina', 'c4', 'detona', 'scambia', 'mischia']) if (cmd[k]) ospite.azioni[k] = cmd[k];
  ospite.timerInput += dt;
  if (ospite.timerInput >= 1 / CONFIG.coop.inputAlSecondo && rete) {
    ospite.timerInput = 0;
    rete.allHost(preparaInput(stato, { ...cmd, ...ospite.azioni }));
    ospite.azioni = {};
  }
  // negozio tra le ondate: si apre per tutti, si chiude quando l'host riparte
  if (stato.modalita === 'ondate') {
    if (stato.negozioAperto && modalita === 'gioco' && !ospite.prontoInviato) {
      modalita = 'negozio';
      ui.mostra('negozio');
    }
    if (!stato.negozioAperto) {
      ospite.prontoInviato = false;
      if (modalita === 'negozio') { ui.chiudi(); modalita = 'gioco'; }
    }
  }
  // il negozio aperto si aggiorna (soldi e voci arrivano dall'host)
  if (modalita === 'negozio') {
    ospite.timerNegozioUi += dt;
    if (ospite.timerNegozioUi > 0.4) { ospite.timerNegozioUi = 0; ui.aggiorna(); }
  }
}

// Per i test automatici (dev/): uno sguardo allo stato, in sola lettura
window.__scarafaggi = {
  get stato() { return stato; },
  get ruolo() { return ruolo; },
  get modalita() { return modalita; },
  compra: (id) => compraLocale(id),
};

// Se l'app va in background durante la partita da soli, si mette in pausa da sola
document.addEventListener('visibilitychange', () => { if (document.hidden && ruolo === 'solo') pausa(); });

// Camera già al suo posto (e con lo zoom giusto) prima del primo disegno
aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa);
window.addEventListener('resize', () => aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa));

function disegna(alpha, stat) {
  // HUD e joystick solo mentre si gioca (sotto i menu si vede solo la scena)
  disegnaScena(schermo, stato, input, joystick, joyMira, stat, modalita !== 'gioco');
}

avviaCiclo({ aggiorna, disegna });
