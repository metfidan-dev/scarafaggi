// Suoni sintetizzati con la Web Audio API (nessun file audio).
// Sul telefono l'audio parte solo dopo un gesto dell'utente: sbloccaAudio() al primo tocco/tasto.
// I suoni dei rivali sono più bassi con la distanza e spostati a destra/sinistra.

import { CONFIG } from './config.js';

const CHIAVE = 'scarafaggi.audio';
let ac = null;
let uscita = null;
let rumore = null;
let attivo = localStorage.getItem(CHIAVE) !== 'muto';
let attivi = 0;                                // suoni in corso (limite per non saturare)
const ascoltatore = { x: 0, y: 0 };

// Frasi parlate (gli unici file audio: tutto il resto è sintetizzato). Generate in locale con una voce
// di serie di XTTS-v2 (nessuna voce copiata dai video), alzate di tono per la voce da scarafaggio.
const FRASI = {
  duktur: ['duktur1.mp3', 'duktur2.mp3'],      // "Düktur yokmu düktur!" quando muore un giocatore
};
const frasiCaricate = {};

function caricaFrasi() {
  for (const [nome, file] of Object.entries(FRASI)) {
    frasiCaricate[nome] = [];
    for (const f of file) {
      fetch(new URL(`../audio/${f}`, import.meta.url))
        .then((r) => r.arrayBuffer())
        .then((b) => new Promise((ok, ko) => ac.decodeAudioData(b, ok, ko)))
        .then((buf) => frasiCaricate[nome].push(buf))
        .catch(() => {});                          // senza file: semplicemente non la dice
    }
  }
}

function frase(dest, t, nome) {
  const lista = frasiCaricate[nome];
  if (!lista?.length) return null;
  const s = ac.createBufferSource();
  s.buffer = lista[Math.floor(Math.random() * lista.length)];
  s.playbackRate.value = 0.97 + Math.random() * 0.06;   // mai due volte proprio uguale
  s.connect(dest);
  s.start(t);
  return [s];
}

export function sbloccaAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    caricaFrasi();
    uscita = ac.createGain();
    uscita.gain.value = attivo ? CONFIG.audio.volume : 0;
    uscita.connect(ac.destination);
    // un secondo di rumore bianco, riusato da tutti i suoni "sporchi"
    rumore = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = rumore.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
}

export function audioAttivo() {
  return attivo;
}

export function alternaAudio() {
  attivo = !attivo;
  localStorage.setItem(CHIAVE, attivo ? 'si' : 'muto');
  if (uscita) uscita.gain.value = attivo ? CONFIG.audio.volume : 0;
}

export function impostaAscoltatore(x, y) {
  ascoltatore.x = x;
  ascoltatore.y = y;
}

// ---- mattoncini ----

// tono con frequenza che scivola da f0 a f1
function tono(dest, t, tipo, f0, f1, durata, vol) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + durata);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + durata);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + durata + 0.02);
  return o;
}

// rumore filtrato (spari, esplosioni, schizzi)
function soffio(dest, t, filtro, f0, f1, durata, vol, q = 1) {
  const s = ac.createBufferSource();
  s.buffer = rumore;
  const f = ac.createBiquadFilter();
  f.type = filtro;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + durata);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + durata);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 0.5);
  s.stop(t + durata + 0.02);
  return s;
}

// Verso di festa "lü-lü-lüüüü" come lo fanno gli scarafaggi dei video (misurato sullo short):
//  - attacco: la voce scivola su da ~270 a ~430 Hz in 60 ms
//  - 3-4 sillabe "lü" ogni 0,12 s (~8 al secondo) a 450-500 Hz, ognuna con un piccolo arco del tono;
//    la "l" tra una sillaba e l'altra = volume che cala a un terzo + un'armonica alta (la 4ª) che si accende
//  - "üüüü" finale tenuta ~0,35 s a ~395 Hz, timbro più nasale (3ª armonica forte), poi cala e sfuma.
// Tre timbri (forme d'onda con le armoniche misurate) che si danno il cambio.
let ONDE = null;
function ondeVoce() {
  if (ONDE) return ONDE;
  const crea = (armoniche) => {
    const re = new Float32Array(armoniche.length + 1);
    const im = new Float32Array(armoniche.length + 1);
    armoniche.forEach((a, i) => { im[i + 1] = a; });
    return ac.createPeriodicWave(re, im);
  };
  ONDE = {
    lu: crea([1, 0.12, 0.38, 0.06, 0.16]),    // la "ü" delle sillabe
    l: crea([1, 0.12, 0.15, 0.8, 0.05]),      // il colpo di lingua della "l"
    u: crea([0.8, 0.33, 1, 0.06, 0.02]),      // la "üüüü" finale
  };
  return ONDE;
}

function trillo(dest, t) {
  const k = 0.9 + Math.random() * 0.2;             // ogni scarafaggio ha la sua voce
  const n = Math.random() < 0.35 ? 4 : 3;          // sillabe "lü"
  const P = 0.12;
  const attacco = 0.06;
  const th = t + attacco + n * P;                  // inizio della "üüüü"
  const fine = th + 0.55;
  const O = ondeVoce();

  const vol = ac.createGain();
  vol.gain.setValueAtTime(0.0001, t);
  vol.connect(dest);
  const [lu, l, u] = ['lu', 'l', 'u'].map((nome) => {
    const o = ac.createOscillator();
    o.setPeriodicWave(O[nome]);
    const g = ac.createGain();
    g.gain.setValueAtTime(nome === 'lu' ? 1 : 0, t);
    o.connect(g).connect(vol);
    return { o, g };
  });
  const voci = [lu, l, u];
  const tono = (fn) => voci.forEach((v) => fn(v.o.frequency));
  // vibrato leggero, come una voce vera
  const lfo = ac.createOscillator();
  lfo.frequency.value = 5.5;
  const lfoG = ac.createGain();
  lfoG.gain.value = 14;                            // centesimi di semitono
  lfo.connect(lfoG);
  voci.forEach((v) => lfoG.connect(v.o.detune));

  // attacco: scivola su
  tono((f) => { f.setValueAtTime(270 * k, t); f.linearRampToValueAtTime(430 * k, t + attacco); });
  vol.gain.exponentialRampToValueAtTime(0.5, t + attacco);

  for (let i = 0; i < n; i++) {
    const ts = t + attacco + i * P;
    const fi = (455 + 15 * Math.min(i, 2)) * k;
    tono((f) => {
      f.setValueAtTime(fi * 0.95, ts);
      f.linearRampToValueAtTime(fi * 1.04, ts + 0.05);
      f.linearRampToValueAtTime(fi, ts + P - 0.03);
    });
    // la "l" a fine sillaba
    const tl = ts + P - 0.035;
    vol.gain.setValueAtTime(0.5, tl);
    vol.gain.linearRampToValueAtTime(0.18, tl + 0.018);
    vol.gain.linearRampToValueAtTime(0.5, tl + 0.04);
    lu.g.gain.setValueAtTime(1, tl);
    lu.g.gain.linearRampToValueAtTime(0.25, tl + 0.018);
    lu.g.gain.linearRampToValueAtTime(1, tl + 0.04);
    l.g.gain.setValueAtTime(0, tl);
    l.g.gain.linearRampToValueAtTime(0.9, tl + 0.018);
    l.g.gain.linearRampToValueAtTime(0, tl + 0.04);
  }

  // "üüüü" tenuta: scende un po', resta, poi cala e sfuma
  const fu = 395 * k;
  tono((f) => {
    f.setValueAtTime(470 * k, th);
    f.linearRampToValueAtTime(fu, th + 0.08);
    f.linearRampToValueAtTime(fu * 0.98, th + 0.42);
    f.linearRampToValueAtTime(fu * 0.8, th + 0.52);
  });
  lu.g.gain.setValueAtTime(1, th + 0.02);
  lu.g.gain.linearRampToValueAtTime(0, th + 0.1);
  u.g.gain.setValueAtTime(0, th + 0.02);
  u.g.gain.linearRampToValueAtTime(1, th + 0.1);
  vol.gain.setValueAtTime(0.5, th + 0.04);
  vol.gain.linearRampToValueAtTime(0.3, th + 0.1);
  vol.gain.linearRampToValueAtTime(0.26, th + 0.4);
  vol.gain.exponentialRampToValueAtTime(0.001, fine);

  for (const v of voci) { v.o.start(t); v.o.stop(fine + 0.02); }
  lfo.start(t);
  lfo.stop(fine + 0.02);
  return [...voci.map((v) => v.o), lfo];
}

// ---- ricette ----
const RICETTE = {
  fionda: (d, t) => [tono(d, t, 'triangle', 900, 300, 0.08, 0.25), soffio(d, t, 'highpass', 2500, 1500, 0.05, 0.15)],
  pistola: (d, t) => [soffio(d, t, 'lowpass', 2200, 300, 0.18, 0.7), tono(d, t, 'square', 150, 50, 0.1, 0.25)],
  mitra: (d, t) => [soffio(d, t, 'lowpass', 2600, 500, 0.1, 0.5), tono(d, t, 'sine', 130, 60, 0.07, 0.3)],
  lanciarazzi: (d, t) => [soffio(d, t, 'bandpass', 300, 1800, 0.5, 0.6, 2), tono(d, t, 'sawtooth', 90, 40, 0.3, 0.15)],
  esplosione: (d, t) => [soffio(d, t, 'lowpass', 1200, 60, 1.1, 1.0), tono(d, t, 'sine', 80, 28, 0.7, 0.9)],
  lancio: (d, t) => [tono(d, t, 'sine', 500, 900, 0.08, 0.2)],
  rimbalzo: (d, t) => [tono(d, t, 'triangle', 1300, 900, 0.05, 0.15)],
  splat: (d, t) => [soffio(d, t, 'bandpass', 900, 300, 0.14, 0.5, 3), tono(d, t, 'sine', 320, 110, 0.1, 0.2)],
  morte: (d, t) => [
    tono(d, t, 'square', 700, 1500, 0.12, 0.08),
    tono(d, t + 0.12, 'square', 1500, 250, 0.2, 0.08),
    soffio(d, t, 'bandpass', 700, 200, 0.3, 0.6, 2),
  ],
  ahi: (d, t) => [tono(d, t, 'square', 260, 110, 0.16, 0.18)],
  moneta: (d, t) => [tono(d, t, 'sine', 1320, 1320, 0.07, 0.15), tono(d, t + 0.06, 'sine', 1760, 1760, 0.14, 0.15)],
  arma: (d, t) => [soffio(d, t, 'highpass', 3000, 2500, 0.04, 0.35), soffio(d, t + 0.09, 'highpass', 2500, 2000, 0.05, 0.35)],
  munizioni: (d, t) => [soffio(d, t, 'highpass', 4000, 3000, 0.05, 0.3), tono(d, t, 'triangle', 800, 800, 0.05, 0.1)],
  ondata: (d, t) => [
    tono(d, t, 'triangle', 523, 523, 0.14, 0.18),
    tono(d, t + 0.14, 'triangle', 659, 659, 0.14, 0.18),
    tono(d, t + 0.28, 'triangle', 784, 784, 0.25, 0.18),
  ],
  spray: (d, t) => [soffio(d, t, 'highpass', 3500, 5000, 0.28, 0.35)],
  clang: (d, t) => [tono(d, t, 'square', 1900, 1500, 0.06, 0.08), soffio(d, t, 'highpass', 5000, 4000, 0.05, 0.2)],
  cura: (d, t) => [tono(d, t, 'sine', 660, 990, 0.12, 0.18), tono(d, t + 0.1, 'sine', 990, 1320, 0.16, 0.16)],
  mina: (d, t) => [tono(d, t, 'square', 1500, 1500, 0.05, 0.07), tono(d, t + 0.09, 'square', 1500, 1500, 0.05, 0.07)],
  aiutante: (d, t) => [
    tono(d, t, 'sawtooth', 392, 392, 0.12, 0.08),
    tono(d, t + 0.12, 'sawtooth', 523, 523, 0.12, 0.08),
    tono(d, t + 0.24, 'sawtooth', 659, 659, 0.2, 0.08),
  ],
  acquisto: (d, t) => [tono(d, t, 'sine', 1568, 1568, 0.06, 0.15), tono(d, t + 0.05, 'sine', 2093, 2093, 0.12, 0.15)],
  combo: (d, t) => [tono(d, t, 'triangle', 880, 1760, 0.12, 0.12)],
  detonatore: (d, t) => [tono(d, t, 'square', 1200, 1200, 0.04, 0.1), tono(d, t + 0.07, 'square', 1600, 1600, 0.12, 0.1)],
  scavo: (d, t) => [soffio(d, t, 'lowpass', 600, 200, 0.18, 0.4), tono(d, t, 'triangle', 220, 140, 0.08, 0.12)],
  allarme: (d, t) => [
    tono(d, t, 'sawtooth', 660, 880, 0.18, 0.08),
    tono(d, t + 0.2, 'sawtooth', 660, 880, 0.18, 0.08),
  ],
  pala: (d, t) => [soffio(d, t, 'bandpass', 1400, 600, 0.12, 0.4, 2)],
  lululu: (d, t) => trillo(d, t),
  duktur: (d, t) => frase(d, t, 'duktur'),
  // Percorso: salto (una molla che si allunga) e zolletta colpita di testa
  salto: (d, t) => [tono(d, t, 'triangle', 260, 620, 0.13, 0.16), soffio(d, t, 'highpass', 2000, 3000, 0.05, 0.08)],
  blocco: (d, t) => [tono(d, t, 'square', 220, 140, 0.08, 0.12), tono(d, t + 0.05, 'sine', 1400, 1900, 0.12, 0.12)],
  // fischio da galante "fiu-fiuuu" (il marpione)
  fischio: (d, t) => [
    tono(d, t, 'sine', 1300, 2500, 0.16, 0.16),
    tono(d, t + 0.26, 'sine', 1200, 2700, 0.13, 0.16),
    tono(d, t + 0.39, 'sine', 2700, 1100, 0.32, 0.15),
  ],
  // borsettata: fruscio della borsetta + botta sorda
  borsettata: (d, t) => [
    soffio(d, t, 'bandpass', 700, 2600, 0.14, 0.45, 2),
    tono(d, t + 0.12, 'sine', 190, 55, 0.16, 0.8),
    soffio(d, t + 0.12, 'lowpass', 900, 200, 0.12, 0.5),
  ],
  // ---- antipatici e insetti (antipatici.js) ----
  // mosca in picchiata: ronzio che sale
  ronzio: (d, t) => [tono(d, t, 'sawtooth', 190, 260, 0.45, 0.05), tono(d, t, 'square', 125, 150, 0.45, 0.03)],
  // morso (mosche, formiche): schiocco piccolo
  morso: (d, t) => [tono(d, t, 'square', 900, 450, 0.04, 0.08), soffio(d, t, 'highpass', 4000, 3000, 0.04, 0.15)],
  // il Caporale nel megafono: tre "sillabe" gracchianti
  megafono: (d, t) => [
    tono(d, t, 'square', 380, 520, 0.1, 0.09),
    tono(d, t + 0.12, 'square', 520, 360, 0.12, 0.09),
    tono(d, t + 0.26, 'square', 470, 300, 0.24, 0.09),
    soffio(d, t, 'bandpass', 1800, 1500, 0.5, 0.18, 4),
  ],
  // puntura del Dottore losco
  puntura: (d, t) => [tono(d, t, 'sine', 2600, 1700, 0.06, 0.14), soffio(d, t + 0.04, 'bandpass', 1200, 500, 0.18, 0.25, 3)],
  // il Viscido ti sfila le monete: fruscio + monete
  scippo: (d, t) => [
    soffio(d, t, 'bandpass', 2200, 600, 0.16, 0.35, 2),
    tono(d, t + 0.1, 'sine', 1760, 1760, 0.06, 0.1),
    tono(d, t + 0.16, 'sine', 1320, 1320, 0.1, 0.1),
  ],
  // il Riccone paga: registratore di cassa
  cassa: (d, t) => [
    tono(d, t, 'square', 1800, 1800, 0.03, 0.08),
    tono(d, t + 0.05, 'sine', 2637, 2637, 0.3, 0.14),
    tono(d, t + 0.08, 'sine', 3520, 3520, 0.35, 0.1),
  ],
  // l'Infermiera sbuffa
  sbuffo: (d, t) => [soffio(d, t, 'bandpass', 1000, 380, 0.4, 0.4, 1.2)],
  // cartellina lanciata
  carta: (d, t) => [soffio(d, t, 'highpass', 3200, 1600, 0.12, 0.25)],
  // scatolone che si sfascia
  scatolata: (d, t) => [tono(d, t, 'sine', 150, 55, 0.16, 0.6), soffio(d, t, 'lowpass', 900, 200, 0.14, 0.45)],
  // ---- armi corpo a corpo (mischia.js) ----
  // fendente: lo "swish" dell'aria
  fendente: (d, t) => [soffio(d, t, 'bandpass', 600, 2600, 0.16, 0.45, 2)],
  // spada laser: ronzio elettrico che sale e scende col colpo
  laser: (d, t) => [
    tono(d, t, 'sawtooth', 95, 190, 0.1, 0.12),
    tono(d, t + 0.1, 'sawtooth', 190, 80, 0.16, 0.1),
    tono(d, t, 'sine', 420, 780, 0.22, 0.08),
  ],
  // botta della mazza: tonfo sordo
  tonfo: (d, t) => [tono(d, t, 'sine', 170, 60, 0.14, 0.7), soffio(d, t, 'lowpass', 1200, 300, 0.1, 0.4)],
  // lama che taglia: sibilo acuto + "splatch"
  taglio: (d, t) => [soffio(d, t, 'highpass', 5000, 2500, 0.08, 0.35), soffio(d, t + 0.04, 'bandpass', 900, 300, 0.12, 0.45, 3)],
  // ---- boss (boss.js) ----
  // squittio del topo: due strilli acuti col tremolio
  squittio: (d, t) => [
    tono(d, t, 'sawtooth', 1500, 2600, 0.12, 0.07),
    tono(d, t + 0.13, 'sawtooth', 2300, 1300, 0.22, 0.07),
    tono(d, t, 'square', 760, 1100, 0.3, 0.04),
  ],
  // carica: zampate pesanti che rimbombano
  carica: (d, t) => [0, 0.11, 0.22, 0.33, 0.44].flatMap((k) => [
    tono(d, t + k, 'sine', 110, 45, 0.12, 0.5),
    soffio(d, t + k, 'lowpass', 500, 120, 0.1, 0.3),
  ]),
  // "AHIA!": vocina che sale e poi crolla
  ahia: (d, t) => [tono(d, t, 'square', 330, 560, 0.09, 0.09), tono(d, t + 0.09, 'square', 600, 260, 0.28, 0.1)],
  vittoria: (d, t) => [
    tono(d, t, 'triangle', 784, 784, 0.12, 0.18),
    tono(d, t + 0.12, 'triangle', 988, 988, 0.12, 0.18),
    tono(d, t + 0.24, 'triangle', 1175, 1175, 0.3, 0.18),
  ],
};

// ---- video (dev/regista.html): i suoni si registrano con l'istante e si producono dopo, fuori tempo reale ----
let registratore = null;
export function registraSuoni(fn) {
  registratore = fn;                               // fn(nome, vol, pan, ritardo); null = suoni normali
}

// Produce in un colpo solo la traccia audio di una lista di eventi { nome, t, vol, pan } (secondi)
export async function renderizzaSuoni(eventi, durata, sr = 44100) {
  const salvati = { ac, uscita, rumore, frasi: { ...frasiCaricate } };
  const off = new OfflineAudioContext(2, Math.ceil(durata * sr), sr);
  ac = off;
  ONDE = null;                                     // le forme d'onda appartengono al loro contesto
  uscita = off.createGain();
  uscita.gain.value = CONFIG.audio.volume;
  uscita.connect(off.destination);
  rumore = off.createBuffer(1, sr, sr);
  const d = rumore.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const [nome, file] of Object.entries(FRASI)) {
    frasiCaricate[nome] = [];
    for (const f of file) {
      try {
        const b = await (await fetch(new URL(`../audio/${f}`, import.meta.url))).arrayBuffer();
        frasiCaricate[nome].push(await new Promise((ok, ko) => off.decodeAudioData(b, ok, ko)));
      } catch { /* senza frase */ }
    }
  }
  for (const e of eventi) {
    if (!RICETTE[e.nome] || e.t >= durata) continue;
    const g = off.createGain();
    g.gain.value = e.vol;
    const p = off.createStereoPanner();
    p.pan.value = e.pan;
    g.connect(p).connect(uscita);
    RICETTE[e.nome](g, e.t);
  }
  const buf = await off.startRendering();
  ({ ac, uscita, rumore } = salvati);
  Object.assign(frasiCaricate, salvati.frasi);
  ONDE = null;
  return buf;
}

// pos: { x, y } nel mondo (facoltativa: senza = suono "in testa", es. interfaccia)
// ritardo: secondi prima che parta
export function suono(nome, pos, ritardo = 0) {
  let vol = 1;
  let pan = 0;
  if (pos) {
    const dx = pos.x - ascoltatore.x;
    const d = Math.hypot(dx, pos.y - ascoltatore.y);
    vol = Math.max(0, 1 - d / CONFIG.audio.distanzaUdibile);
    if (vol < 0.05) return;
    pan = Math.max(-1, Math.min(1, dx / 600));
  }
  if (registratore) { registratore(nome, vol, pan, ritardo); return; }   // (dev/regista.html)
  if (!ac || !attivo || ac.state !== 'running' || attivi > 24) return;
  const g = ac.createGain();
  g.gain.value = vol;
  let dest = g;
  if (ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    p.connect(uscita);
  } else {
    g.connect(uscita);
  }
  const sorgenti = RICETTE[nome](dest, ac.currentTime + 0.005 + ritardo);
  if (!sorgenti) { g.disconnect(); return; }       // frase non ancora caricata
  attivi++;
  sorgenti[sorgenti.length - 1].onended = () => { attivi--; };
}
