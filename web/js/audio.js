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

export function sbloccaAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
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

// Trillo di festa "lü-lü-lü-lü...": vocina acuta con la lingua che sbatte veloce.
// Ogni sillaba: "l" (suono chiuso e più basso) che si apre in "ü" (filtro che sale, volume pieno);
// il tono sale piano durante il trillo e finisce con una "üüü" tenuta che vibra.
function trillo(dest, t) {
  const sillabe = 12 + Math.floor(Math.random() * 4);
  const passo = 0.085;                               // ~12 sillabe al secondo
  const base = 820 + Math.random() * 120;            // ogni scarafaggio ha la sua voce
  const coda = 0.4;
  const fine = t + sillabe * passo + coda;

  const voce = ac.createOscillator();                // corda vocale: ricca di armoniche
  voce.type = 'sawtooth';
  const voce2 = ac.createOscillator();               // seconda voce appena stonata: più "viva"
  voce2.type = 'square';
  voce2.detune.value = 14;
  const g2 = ac.createGain();
  g2.gain.value = 0.35;
  const bocca = ac.createBiquadFilter();             // la bocca: si apre e si chiude
  bocca.type = 'lowpass';
  bocca.Q.value = 5;
  const formante = ac.createBiquadFilter();          // timbro nasale della "ü"
  formante.type = 'peaking';
  formante.frequency.value = 2200;
  formante.gain.value = 9;
  formante.Q.value = 2;
  const vol = ac.createGain();
  vol.gain.setValueAtTime(0.0001, t);

  voce.connect(bocca);
  voce2.connect(g2).connect(bocca);
  bocca.connect(formante).connect(vol).connect(dest);

  for (let i = 0; i < sillabe; i++) {
    const ti = t + i * passo;
    const f = base * (1 + (i / sillabe) * 0.12);     // sale piano
    for (const o of [voce, voce2]) {
      o.frequency.setValueAtTime(f * 0.9, ti);       // "l": attacco un po' più basso
      o.frequency.linearRampToValueAtTime(f, ti + passo * 0.35);
    }
    bocca.frequency.setValueAtTime(900, ti);
    bocca.frequency.linearRampToValueAtTime(3600, ti + passo * 0.3);
    bocca.frequency.linearRampToValueAtTime(1600, ti + passo);
    vol.gain.setValueAtTime(0.05, ti);
    vol.gain.linearRampToValueAtTime(0.22, ti + passo * 0.25);
    vol.gain.linearRampToValueAtTime(0.12, ti + passo * 0.9);
  }
  // coda tenuta, con vibrato, che cala alla fine
  const tc = t + sillabe * passo;
  const fc = base * 1.14;
  for (const o of [voce, voce2]) {
    o.frequency.setValueAtTime(fc, tc);
    for (let k = 0; k < 6; k++) o.frequency.linearRampToValueAtTime(fc * (k % 2 ? 1.03 : 0.97), tc + (k + 1) * (coda / 7));
    o.frequency.linearRampToValueAtTime(fc * 0.8, fine);
  }
  bocca.frequency.setValueAtTime(3400, tc);
  vol.gain.setValueAtTime(0.2, tc);
  vol.gain.linearRampToValueAtTime(0.16, tc + coda * 0.6);
  vol.gain.exponentialRampToValueAtTime(0.001, fine);

  voce.start(t);
  voce2.start(t);
  voce.stop(fine + 0.02);
  voce2.stop(fine + 0.02);
  return [voce2, voce];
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
  vittoria: (d, t) => [
    tono(d, t, 'triangle', 784, 784, 0.12, 0.18),
    tono(d, t + 0.12, 'triangle', 988, 988, 0.12, 0.18),
    tono(d, t + 0.24, 'triangle', 1175, 1175, 0.3, 0.18),
  ],
};

// pos: { x, y } nel mondo (facoltativa: senza = suono "in testa", es. interfaccia)
export function suono(nome, pos) {
  if (!ac || !attivo || ac.state !== 'running' || attivi > 24) return;
  let vol = 1;
  let pan = 0;
  if (pos) {
    const dx = pos.x - ascoltatore.x;
    const d = Math.hypot(dx, pos.y - ascoltatore.y);
    vol = Math.max(0, 1 - d / CONFIG.audio.distanzaUdibile);
    if (vol < 0.05) return;
    pan = Math.max(-1, Math.min(1, dx / 600));
  }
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
  const sorgenti = RICETTE[nome](dest, ac.currentTime + 0.005);
  attivi++;
  sorgenti[sorgenti.length - 1].onended = () => { attivi--; };
}
