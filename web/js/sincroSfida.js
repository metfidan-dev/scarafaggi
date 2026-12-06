// Online della Sfida a turni (sopra al server del co-op, stessi messaggi veloci).
// HOST: esegue sfida.js e manda ~12 istantanee al secondo: turno, scarafaggi, proiettili, mine, scorte,
//   più gli EVENTI nuovi (crateri, scritte, suoni, traccianti, spruzzi). Il WebSocket li consegna tutti e in
//   ordine, quindi ogni evento si manda una volta sola.
// OSPITE: ricostruisce la stessa torta dal seme (terreno.js) e gli stessi scarafaggi (uid, posizioni), poi
//   applica le istantanee (movimenti fluidi) e rigioca gli eventi. Manda i comandi solo quando è il suo turno.

import { nuovaSfida, testo, effettoEsplosione, spruzzo, aggiornaEffetti, ARMI_TURNI, ARMA_IN_MANO } from './sfida.js';
import { scava } from './terreno.js';
import { animaScarafaggio } from './scarafaggio.js';
import { creaArma } from './armi.js';
import { suono, impostaAscoltatore } from './audio.js';
import { CONFIG } from './config.js';

const FASI = ['inizio', 'gioco', 'ritirata', 'attesa', 'fine'];
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

// ---------------- host ----------------

export function inizioSfida(stato) {
  return {
    k: 'inizia', modalita: 'turni', seme: stato.seme,
    squadre: stato.squadre.map(({ id, nome, aspetto }) => ({ id, nome, aspetto })),
    personaggi: stato.personaggi.map((c) => ({ uid: c.uid, squadra: c.squadra, nome: c.nome, x: c.x, y: c.y })),
  };
}

export function creaMemoriaSfida() {
  return { ultimoEvento: 0 };
}

export function istantaneaSfida(stato, memoria) {
  const tr = stato.turno;
  const eventi = stato.eventi.filter((e) => e.n > memoria.ultimoEvento);
  memoria.ultimoEvento = stato.nEvento;
  return {
    k: 'si',
    tt: r2(stato.tempo),
    T: [tr.n, tr.squadra, stato.personaggi.indexOf(tr.attivo), FASI.indexOf(tr.fase), r1(tr.timer), r1(tr.tempo), tr.vento,
      ARMI_TURNI.indexOf(tr.arma), r2(tr.carica), r2(tr.mira.x), r2(tr.mira.y), tr.sparato ? 1 : 0],
    P: stato.personaggi.map((c) => [Math.round(c.x), Math.round(c.y), c.verso, Math.ceil(c.vita),
      (c.morto ? 1 : 0) | (c.aTerra ? 2 : 0) | (c.annegato ? 4 : 0) | (c.festa > 0 ? 8 : 0) | (c.lampo > 0 ? 16 : 0),
      r2(c.colpoMischia || 0), r2(c.angoloMischia || 0), r1(c.arma?.rinculo || 0)]),
    R: stato.proiettili.length ? stato.proiettili.map((p) => [p.uid, ARMI_TURNI.indexOf(p.tipo), Math.round(p.x), Math.round(p.y), r1(p.rot), r1(p.miccia ?? 0)]) : undefined,
    M: stato.mine.length ? stato.mine.map((m) => [m.uid, Math.round(m.x), Math.round(m.y), m.armamento <= 0 ? 1 : 0, m.innesco !== undefined ? 1 : 0]) : undefined,
    S: stato.squadre.map((s) => ARMI_TURNI.map((a) => (s.scorta[a] === Infinity ? -1 : s.scorta[a]))),
    F: stato.finita ? [stato.vincitore ?? -1] : undefined,
    E: eventi.length ? eventi : undefined,
  };
}

// Comando arrivato da un ospite (le azioni una tantum restano finché l'host non le usa)
export function leggiComandoSfida(d, precedente) {
  return {
    dir: { x: d.d || 0, y: 0 },
    mira: d.m ? { x: d.m[0], y: d.m[1] } : null,
    carica: d.c || 0,
    salta: precedente?.salta || !!d.s,
    spara: d.sp ? { x: d.sp[0], y: d.sp[1], pot: d.sp[2] } : precedente?.spara || null,
    arma: d.a || precedente?.arma || null,
    seq: d.q || 0,
  };
}
export function consumaComandoSfida(cmd) {
  cmd.salta = false;
  cmd.spara = null;
  cmd.arma = null;
}

// ---------------- ospite ----------------

export function creaVistaSfida(d, mioId) {
  const st = nuovaSfida({ squadre: d.squadre, seme: d.seme, coop: true, personaggi: d.personaggi });
  st.ospite = true;
  st.coop = true;
  st.mioId = mioId;
  st.ultimoEvento = 0;
  for (const c of st.personaggi) { c.tx = c.x; c.ty = c.y; }
  return st;
}

export function applicaSfida(st, d) {
  const [n, squadra, iAttivo, fase, timer, tempo, vento, arma, carica, mx, my, sparato] = d.T;
  const tr = st.turno;
  Object.assign(tr, {
    n, squadra, attivo: st.personaggi[iAttivo] || tr.attivo, fase: FASI[fase], timer, tempo, vento,
    arma: ARMI_TURNI[arma], carica, mira: { x: mx, y: my }, sparato: !!sparato,
  });
  st.tempoIst = st.tempo;
  d.P.forEach((r, i) => {
    const c = st.personaggi[i];
    if (!c) return;
    const [x, y, verso, vita, bit, colpo, angolo, rinculo] = r;
    if (Math.hypot(x - c.x, y - c.y) > 200) { c.x = x; c.y = y; }
    c.tx = x;
    c.ty = y;
    c.verso = verso;
    c.vita = vita;
    if ((bit & 1) && !c.morto) { c.morto = true; c.tempoMorte = 0; }
    c.aTerra = !!(bit & 2);
    c.annegato = !!(bit & 4);
    if (bit & 8) c.festa = Math.max(c.festa || 0, 0.3);
    if (bit & 16) c.lampo = Math.max(c.lampo || 0, 0.08);
    if (colpo > (c.colpoMischia || 0) + 0.02) {
      c.mischia = 'mazza';
      c.angoloMischia = angolo;
      c.latoMischia = -1;
      c.versoMischia = verso;
    }
    c.colpoMischia = colpo;
    if (c.arma) c.arma.rinculo = Math.max(c.arma.rinculo, rinculo);
  });
  // proiettili e mine (posizione "obiettivo": si muovono fluidi verso quella)
  const vecchi = new Map(st.proiettili.map((p) => [p.uid, p]));
  st.proiettili = (d.R || []).map(([uid, tipo, x, y, rot, miccia]) => {
    const p = vecchi.get(uid) || { uid, tipo: ARMI_TURNI[tipo], x, y, vx: 0, vy: 0 };
    p.vx = (x - p.x) / 0.08;
    p.vy = (y - p.y) / 0.08;
    Object.assign(p, { tx: x, ty: y, rot, miccia: p.tipo === 'granata' ? miccia : undefined });
    return p;
  });
  const mine = new Map(st.mine.map((m) => [m.uid, m]));
  st.mine = (d.M || []).map(([uid, x, y, armata, innesco]) => {
    const m = mine.get(uid) || { uid, x, y };
    Object.assign(m, { x, y, armamento: armata ? 0 : 1, innesco: innesco ? 1 : undefined, aTerra: true });
    return m;
  });
  d.S.forEach((s, i) => {
    const sq = st.squadre[i];
    if (sq) ARMI_TURNI.forEach((a, k) => { sq.scorta[a] = s[k] < 0 ? Infinity : s[k]; });
  });
  if (d.F) { st.finita = true; st.vincitore = d.F[0] < 0 ? null : d.F[0]; }
  for (const e of d.E || []) applicaEvento(st, e);
}

function applicaEvento(st, e) {
  if (e.n <= st.ultimoEvento) return;
  st.ultimoEvento = e.n;
  if (e.k === 'boom') {
    scava(st.terreno, e.x, e.y, e.r);
    effettoEsplosione(st, e.x, e.y, e.r);
  } else if (e.k === 'testo') {
    testo(st, e.t, e.x, e.y, e.c, !!e.g, e.nm || null);
  } else if (e.k === 'suono') {
    suono(e.s, e.x === null ? undefined : { x: e.x, y: e.y });
  } else if (e.k === 'traccia') {
    const [x0, y0, x1, y1] = e.a;
    st.traccianti.push({ x0, y0, x1, y1, vita: 0.12 });
  } else if (e.k === 'spruzzo') {
    spruzzo(st, e.x, CONFIG.turni.acqua);
  }
}

// Ogni fotogramma: movimenti fluidi, animazioni, effetti, camera
export function aggiornaVistaSfida(st, dt) {
  st.tempo += dt;
  if (st.finita) st.timerFine += dt;
  const k = Math.min(1, dt * 14);
  const tr = st.turno;
  if (tr.fase === 'gioco') tr.tempo = Math.max(0, tr.tempo - dt);
  for (const c of st.personaggi) {
    const ox = c.x;
    c.x += (c.tx - c.x) * k;
    c.y += (c.ty - c.y) * k;
    const vx = (c.x - ox) / dt;
    c.tempo += dt;
    c.lampo = Math.max(0, (c.lampo || 0) - dt);
    c.festa = Math.max(0, (c.festa || 0) - dt);
    c.colpoMischia = Math.max(0, (c.colpoMischia || 0) - dt);
    if (c.arma) c.arma.rinculo = Math.max(0, c.arma.rinculo - dt * 6);
    if (c.morto) { c.tempoMorte += dt; continue; }
    const attivo = c === tr.attivo && !st.finita;
    if (attivo && c.arma.tipo !== ARMA_IN_MANO[tr.arma]) c.arma = creaArma(ARMA_IN_MANO[tr.arma]);
    c.mira = attivo && tr.fase === 'gioco' ? (st.anteprima?.mira || tr.mira) : null;
    const cammina = c.aTerra && Math.abs(vx) > 15 ? Math.sign(vx) : 0;
    const vxa = c.vx;
    c.vx = cammina * CONFIG.turni.camminata;
    animaScarafaggio(c, dt, { x: cammina, y: 0 }, c.mira, false);
    c.vx = vxa;
  }
  for (const p of st.proiettili) {
    p.x += (p.tx - p.x) * k + p.vx * dt * 0.3;
    p.y += (p.ty - p.y) * k + p.vy * dt * 0.3;
    if (p.tipo === 'lanciarazzi' && Math.random() < 0.6) st.particelle.push({ tipo: 'fumo', x: p.x, y: p.y, vx: 0, vy: -15, vita: 0.7, durata: 0.7, r: 5, colore: '#9a9590' });
  }
  aggiornaEffetti(st, dt);
  // camera: come sull'host
  const pr = st.proiettili[0];
  const f = pr ? { x: pr.x, y: Math.max(pr.y, 260), verso: 1 }
    : (tr.fase === 'attesa' && st.personaggi.find((c) => !c.aTerra && !c.annegato)) || tr.attivo;
  Object.assign(st.mondo.giocatore, { x: f.x, y: f.y, verso: f.verso || 1 });
  impostaAscoltatore(f.x, f.y);
}

// Il comando da mandare all'host (compatto)
export function preparaInputSfida(cmd, seq) {
  return {
    k: 'in', q: seq,
    d: Math.abs(cmd.dir?.x || 0) > 0.3 ? Math.sign(cmd.dir.x) : 0,
    m: cmd.mira ? [r2(cmd.mira.x), r2(cmd.mira.y)] : null,
    c: r2(cmd.carica || 0),
    s: cmd.salta ? 1 : undefined,
    sp: cmd.spara ? [r2(cmd.spara.x), r2(cmd.spara.y), r2(cmd.spara.pot)] : undefined,
    a: cmd.arma || undefined,
  };
}
