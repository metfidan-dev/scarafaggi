// Avvio del gioco: collega schermo, input (touch, mouse, tastiera), audio, menu e disegno
// alla logica della partita (partita.js).
// Modalità: 'menu' → 'gioco' ⇄ 'pausa' / 'negozio' → 'fine' → 'gioco' o 'menu'

import { CONFIG } from './config.js';
import { avviaCiclo } from './ciclo.js';
import { creaSchermo, chiediSchermoIntero } from './schermo.js';
import { creaInput } from './input.js';
import { creaJoystick } from './joystick.js';
import { nuovaPartita, aggiornaPartita } from './partita.js';
import { chiudiNegozio } from './ondate.js';
import { aggiornaCamera, schermoAMondo } from './camera.js';
import { sbloccaAudio, alternaAudio } from './audio.js';
import { caricaProfilo, salvaProfilo } from './salvataggio.js';
import { creaInterfaccia } from './interfaccia.js';
import { disegnaScena } from './render.js';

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
let stato = nuovaPartita(aiuti, profilo, profilo.modalita);    // sullo sfondo del menu si vede già la casa
let modalita = 'menu';

// ---------- menu ----------
const ui = creaInterfaccia(document.getElementById('interfaccia'), {
  gioca: () => avviaPartita(),
  ricomincia: () => avviaPartita(),
  riprendi: () => { ui.chiudi(); modalita = 'gioco'; },
  menu: () => { modalita = 'menu'; ui.imposta(profilo, stato); ui.mostra('menu'); },
  // con le ondate si passa all'ondata dopo; al frigo (modalità tane) si torna semplicemente a giocare
  chiudiNegozio: () => {
    if (stato.modalita === 'ondate') chiudiNegozio(stato);
    ui.chiudi();
    modalita = 'gioco';
  },
});
ui.imposta(profilo, stato);
ui.mostra('menu');

function avviaPartita() {
  stato = nuovaPartita(aiuti, profilo, profilo.modalita);
  aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa);
  ui.imposta(profilo, stato);
  ui.chiudi();
  input.tasti.clear();
  modalita = 'gioco';
}

function pausa() {
  if (modalita !== 'gioco') return;
  modalita = 'pausa';
  ui.mostra('pausa');
}

// A fine partita: salvadanaio e record (separati per modalità)
function finePartita() {
  modalita = 'fine';
  let salvato = Math.floor(stato.soldiRaccolti * CONFIG.salvadanaio.quota);
  if (stato.vittoria) salvato += CONFIG.tane.salvadanaioVittoria;
  profilo.salvadanaio += salvato;
  profilo.partite++;
  let nuovoRecord;
  if (stato.modalita === 'tane') {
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
  ui.mostra('fine', {
    modalita: stato.modalita, vittoria: stato.vittoria,
    punteggio: stato.punteggio, ondata: stato.ondate.numero, uccisi: stato.mondo.uccisi,
    tempo: stato.tane?.tempo || 0, taneAperte: stato.mondo.tane.filter((t) => t.aperta).length,
    soldiRaccolti: stato.soldiRaccolti, salvato, nuovoRecord,
  });
}

// Frigo (modalità tane): apre il negozio; da soli la partita si ferma mentre fai la spesa
function apriFrigo() {
  if (!stato.vicinoFrigo || modalita !== 'gioco') return;
  modalita = 'negozio';
  ui.mostra('negozio');
}

// ---------- input ----------

// Richieste "una tantum" arrivate dai tocchi, consumate al prossimo tick
const richieste = { scambia: false, granata: false, mina: false, c4: false, detona: false };

// Pulsanti dell'HUD (pausa, granata, mina, audio, prendi): hanno la precedenza sui joystick
const toccoInterfaccia = {
  giu: (t) => {
    if (modalita !== 'gioco') return false;
    const p = (stato.pulsanti || []).find((b) => t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h);
    if (!p) return false;
    if (p.id === 'audio') alternaAudio();
    else if (p.id === 'pausa') pausa();
    else if (p.id === 'frigo') apriFrigo();
    else richieste[p.id] = true;
    return true;
  },
};

// Due joystick touch: metà sinistra = movimento, metà destra = mira e fuoco
const meta = (x) => x < schermo.larghezza * CONFIG.joystick.zonaLarghezza;
const joystick = creaJoystick({ zona: (x) => meta(x) });
const joyMira = creaJoystick({ zona: (x) => !meta(x) });
input.ascoltatori.push(toccoInterfaccia, joystick, joyMira);

let ultimaMira = { x: 1, y: 0 };          // per lanciare la granata col pulsante anche senza mirare

// Mira: joystick destro sul telefono, mouse sul PC. Ritorna { mira, fuoco }.
function leggiMira() {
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

// ---------- ciclo ----------

function aggiorna(dt) {
  const tasti = input.appenaPremuti;
  if (tasti.has('KeyM')) alternaAudio();
  if (tasti.has('KeyP') || tasti.has('Escape')) {
    if (modalita === 'gioco') pausa();
    else if (modalita === 'pausa') { ui.chiudi(); modalita = 'gioco'; }
  }
  if (modalita === 'fine' && tasti.has('Enter')) avviaPartita();

  if (modalita !== 'gioco') {
    tasti.clear();
    aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, dt, stato.mondo.mappa);
    return;
  }

  const dir = joystick.attivo ? joystick.vettore : input.direzioneTastiera();
  if (dir.x || dir.y) aiuti.mosso = true;
  const { mira, fuoco } = leggiMira();
  if (mira) ultimaMira = mira;
  else if (dir.x || dir.y) ultimaMira = { x: dir.x / Math.hypot(dir.x, dir.y), y: dir.y / Math.hypot(dir.x, dir.y) };

  let granata = null;
  if (tasti.has('Space')) granata = puntoGranata(true);
  else if (richieste.granata) granata = puntoGranata(false);

  // E: prende l'arma a terra se ce n'è una, altrimenti apre il frigo se ci sei davanti
  const tastoE = tasti.has('KeyE');
  if (tastoE && !stato.armaVicina && stato.vicinoFrigo) apriFrigo();

  aggiornaPartita(stato, {
    dir, mira, fuoco,
    scambia: (tastoE && !!stato.armaVicina) || richieste.scambia,
    granata,
    mina: tasti.has('KeyQ') || richieste.mina,
    c4: tasti.has('KeyF') || richieste.c4,
    detona: tasti.has('KeyG') || richieste.detona,
  }, dt);

  tasti.clear();
  for (const k of Object.keys(richieste)) richieste[k] = false;
  aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, dt, stato.mondo.mappa);

  if (stato.negozioAperto) {
    modalita = 'negozio';
    ui.mostra('negozio');
  } else if (stato.finita && stato.timerFine > 1.2) {
    finePartita();
  }
}

// Se l'app va in background durante la partita, si mette in pausa da sola
document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); });

// Camera già al suo posto (e con lo zoom giusto) prima del primo disegno
aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa);
window.addEventListener('resize', () => aggiornaCamera(stato.camera, stato.mondo.giocatore, schermo, 0, stato.mondo.mappa));

function disegna(alpha, stat) {
  disegnaScena(schermo, stato, input, joystick, joyMira, stat, modalita !== 'gioco');
}

avviaCiclo({ aggiorna, disegna });
