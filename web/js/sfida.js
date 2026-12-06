// Sfida a turni: squadre di scarafaggi su una mappa vista di lato (terreno.js) che si sbriciola.
// Logica pura (niente disegno né input): la usano main.js (da soli a turno sullo stesso telefono, o come
// host dell'online) e dev/sfida.html (bot). Gli ospiti online NON la eseguono: ricevono le istantanee
// (sincroSfida.js) e rigiocano gli "eventi" (crateri, testi, suoni, traccianti).
//
// Turno: 'inizio' (banner) → 'gioco' (ti muovi, scegli l'arma, miri, spari) → 'ritirata' (dopo il colpo:
// qualche secondo per scappare) → 'attesa' (finché tutto si ferma) → turno della squadra dopo.
// Il vento cambia a ogni turno e sposta lanciarazzi e granate.
//
// comando = { dir: {x, y}, salta, mira: {x, y} | null, carica: 0..1 (solo da mostrare),
//             spara: { x, y, pot } | null (una volta: direzione e potenza), arma: id | null (una volta) }
// comandi = { [id del giocatore]: comando } (online: comanda solo chi possiede la squadra di turno),
//           oppure un comando solo (sullo stesso telefono: comanda sempre la squadra di turno)

import { CONFIG } from './config.js';
import { creaTerreno, eSolido, scava, normale, superficie, generatore } from './terreno.js';
import { creaScarafaggio, animaScarafaggio } from './scarafaggio.js';
import { costumePer } from './aspetto.js';
import { creaArma } from './armi.js';
import { creaCamera } from './camera.js';
import { suono, impostaAscoltatore } from './audio.js';
import { nuovoUid } from './uid.js';

export const ARMI_TURNI = ['lanciarazzi', 'granata', 'fucile', 'mitra', 'mazza', 'mina', 'ciabatta'];
// cosa tiene in mano lo scarafaggio (disegnoArmi.js) per ogni arma
export const ARMA_IN_MANO = { lanciarazzi: 'lanciarazzi', granata: 'fionda', fucile: 'pistola', mitra: 'mitra', mazza: 'fionda', mina: 'fionda', ciabatta: 'fionda' };
const NOMI = ['Gino', 'Tonio', 'Rocco', 'Nello', 'Pino', 'Ciro', 'Mimmo', 'Sauro', 'Bruno', 'Lillo', 'Tito', 'Vito', 'Remo', 'Ugo', 'Dino'];
const VUOTO = { dir: { x: 0, y: 0 }, salta: false, mira: null, carica: 0, spara: null, arma: null };
const T = () => CONFIG.turni;

// ---------------- creazione ----------------

// info = { squadre: [{ id, nome, aspetto }], seme?, coop?, aiuti?, personaggi?: [{ uid, squadra, nome, x, y }] }
// (personaggi: gli ospiti online ricevono dall'host posizioni e uid, così il mondo è identico)
export function nuovaSfida(info) {
  const C = T();
  const seme = info.seme ?? Math.floor(Math.random() * 1e9);
  const terreno = creaTerreno(seme, C.larghezza, C.altezza);
  const squadre = info.squadre.map((s, i) => ({
    id: s.id, nome: s.nome, aspetto: s.aspetto, colore: C.colori[i % C.colori.length],
    membri: [], prossimo: 0, armaScelta: 'lanciarazzi', scorta: scortaIniziale(),
  }));
  const personaggi = [];
  if (info.personaggi) {
    for (const d of info.personaggi) personaggi.push(creaPersonaggio(squadre, d.squadra, d.nome, d.x, d.y, d.uid));
  } else {
    const posti = postiDiPartenza(terreno, generatore(seme ^ 0x5bd1e995), squadre.length * C.perSquadra);
    let k = 0;
    for (let m = 0; m < C.perSquadra; m++) {
      for (let i = 0; i < squadre.length; i++) {
        const [x, y] = posti[k++];
        personaggi.push(creaPersonaggio(squadre, i, NOMI[(i * 5 + m) % NOMI.length], x, y));
      }
    }
  }
  const stato = {
    modalita: 'turni', coop: !!info.coop, seme, terreno, squadre, personaggi,
    proiettili: [], mine: [], lampi: [], particelle: [], testi: [], traccianti: [],
    eventi: [], nEvento: 0,
    turno: null, camera: creaCamera(), tempo: 0, finita: false, vincitore: null, timerFine: 0,
    aiuti: info.aiuti || { mosso: true, sparato: true }, pulsanti: [], scossa: 0,
    // per la camera e il resto di main.js (che vogliono mondo.mappa e mondo.giocatore)
    mondo: { mappa: { larghezza: C.larghezza, altezza: C.altezza, latoCortoVisibile: C.latoCortoVisibile }, giocatore: { x: 0, y: 0, verso: 1 } },
  };
  iniziaTurno(stato, 0, true);
  return stato;
}

function scortaIniziale() {
  const s = {};
  for (const id of ARMI_TURNI) s[id] = CONFIG.turni.armi[id].scorta ?? Infinity;
  return s;
}

function creaPersonaggio(squadre, i, nome, x, y, uid) {
  const C = T();
  const sq = squadre[i];
  const p = creaScarafaggio(x, y, { costume: costumePer(sq.aspetto, sq.colore), vita: C.vita, velocita: C.camminata });
  if (uid !== undefined) p.uid = uid;
  p.squadra = i;
  p.nome = nome;
  p.aTerra = true;
  p.verso = x < C.larghezza / 2 ? 1 : -1;
  p.arma = creaArma('lanciarazzi');
  p.restoPasso = 0;
  sq.membri.push(p);
  return p;
}

// Punti di partenza: in cima a superfici abbastanza piatte, lontani tra loro, fuori dall'acqua
function postiDiPartenza(t, rnd, quanti) {
  const C = T();
  const candidati = [];
  for (let x = 120; x < C.larghezza - 120; x += 6) {
    const y = superficie(t, x);
    if (y === null || y > C.acqua - 40 || y < 300) continue;
    const ys = [-14, -7, 7, 14].map((d) => superficie(t, x + d, y - 30));
    if (ys.some((v) => v === null || Math.abs(v - y) > 8)) continue;
    if (eSolido(t, x, y - 40)) continue;                        // spazio sopra la testa
    candidati.push([x, y - 1]);
  }
  for (let i = candidati.length - 1; i > 0; i--) {             // mescola (ripetibile)
    const j = Math.floor(rnd() * (i + 1));
    [candidati[i], candidati[j]] = [candidati[j], candidati[i]];
  }
  const scelti = [];
  for (const d of [220, 160, 110, 60, 0]) {
    for (const c of candidati) {
      if (scelti.length >= quanti) break;
      if (scelti.every((s) => Math.abs(s[0] - c[0]) > d)) scelti.push(c);
    }
    if (scelti.length >= quanti) break;
  }
  return scelti;
}

// ---------------- eventi (gli ospiti online li rigiocano) ----------------

function evento(stato, e) {
  e.n = ++stato.nEvento;
  stato.eventi.push(e);
  if (stato.eventi.length > 300) stato.eventi.splice(0, 100);
}

// nome: sostituisce {nome} quando la scritta si mostra (così resta traducibile)
export function testo(stato, t, x, y, colore = '#fff6dc', grande = false, nome = null) {
  stato.testi.push({ testo: t, x, y, colore, grande, nome, vita: grande ? 2.2 : 1.4, durata: grande ? 2.2 : 1.4 });
}
function testoEvento(stato, t, x, y, colore, grande = false, nome = null) {
  testo(stato, t, x, y, colore, grande, nome);
  evento(stato, { k: 'testo', t, x: Math.round(x), y: Math.round(y), c: colore, g: grande ? 1 : 0, nm: nome });
}
function suonoEvento(stato, nome, x, y) {
  suono(nome, x === undefined ? undefined : { x, y });
  evento(stato, { k: 'suono', s: nome, x: x === undefined ? null : Math.round(x), y: y === undefined ? null : Math.round(y) });
}

// Effetti visivi di un'esplosione (host e ospiti): lampo, briciole di torta, fumo, scossa
export function effettoEsplosione(stato, x, y, r, conSuono = true) {
  stato.lampi.push({ x, y, r, vita: 0.3, durata: 0.3 });
  const colori = ['#f6cf7c', '#d9a24a', '#fff4dc', '#f49ac1', '#7a3e1d'];
  const n = Math.min(30, 6 + r * 0.4);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 380;
    stato.particelle.push({ tipo: 'briciola', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, vita: 1.2, durata: 1.2, r: 2 + Math.random() * 3, colore: colori[i % colori.length] });
  }
  for (let i = 0; i < n / 2; i++) {
    stato.particelle.push({ tipo: 'fumo', x: x + (Math.random() - 0.5) * r, y: y + (Math.random() - 0.5) * r * 0.6, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 40, vita: 1.6, durata: 1.6, r: r * (0.2 + Math.random() * 0.25), colore: '#5a4a3a' });
  }
  if (r > 30) stato.scossa = Math.max(stato.scossa, Math.min(1, r / 70));
  if (conSuono) suono(r > 30 ? 'esplosione' : 'scatolata', { x, y });
}

export function spruzzo(stato, x, y) {
  for (let i = 0; i < 14; i++) {
    stato.particelle.push({ tipo: 'goccia', x, y: CONFIG.turni.acqua, vx: (Math.random() - 0.5) * 220, vy: -150 - Math.random() * 260, vita: 1, durata: 1, r: 2 + Math.random() * 2.5, colore: '#a8d8f0' });
  }
}

// ---------------- turni ----------------

const vivo = (c) => !c.morto;

function iniziaTurno(stato, i, primo = false) {
  const C = T();
  const sq = stato.squadre[i];
  const vivi = sq.membri.filter(vivo);
  const p = vivi[sq.prossimo % vivi.length];
  sq.prossimo++;
  const vento = Math.round((Math.random() * 2 - 1) * C.ventoMax * 10) / 10;
  stato.turno = {
    n: (stato.turno?.n || 0) + 1, squadra: i, attivo: p, fase: 'inizio', timer: C.inizioTurno, tempo: C.tempoTurno,
    vento, arma: sq.scorta[sq.armaScelta] > 0 ? sq.armaScelta : 'lanciarazzi',
    mira: { x: p.verso * 0.8, y: -0.6 }, carica: 0, colpiFucile: 0, raffica: null, attesa: 0, sparato: false,
  };
  if (!primo) suonoEvento(stato, 'ondata');
}

function prossimoTurno(stato) {
  const vive = stato.squadre.map((s, i) => (s.membri.some(vivo) ? i : -1)).filter((i) => i >= 0);
  if (vive.length <= 1) {
    stato.finita = true;
    stato.vincitore = vive.length === 1 ? vive[0] : null;
    stato.turno.fase = 'fine';
    if (stato.vincitore !== null) {
      const sq = stato.squadre[stato.vincitore];                 // (la scritta "HA VINTO" la fa l'HUD)
      for (const c of sq.membri) if (vivo(c)) c.festa = 99;
      suonoEvento(stato, 'vittoria');
      suonoEvento(stato, 'lululu');
    }
    evento(stato, { k: 'fine', v: stato.vincitore });
    return;
  }
  let i = stato.turno.squadra;
  do { i = (i + 1) % stato.squadre.length; } while (!vive.includes(i));
  iniziaTurno(stato, i);
}

// tutto fermo? (niente in volo, niente mine innescate, scarafaggi a terra o fuori gioco)
function tranquillo(stato) {
  if (stato.proiettili.length || stato.turno.raffica) return false;
  if (stato.mine.some((m) => m.innesco !== undefined || !m.aTerra)) return false;
  return stato.personaggi.every((c) => c.annegato || c.aTerra);
}

// ---------------- aggiornamento ----------------

export function aggiornaSfida(stato, comandi, dt) {
  const C = T();
  stato.tempo += dt;
  if (stato.finita) stato.timerFine += dt;
  const tr = stato.turno;
  const sq = stato.squadre[tr.squadra];
  const unico = comandi && 'dir' in comandi;
  const cmd = (unico ? comandi : comandi?.[sq.id]) || VUOTO;
  const p = tr.attivo;

  // scelta dell'arma (prima di aver sparato)
  if (cmd.arma && ARMI_TURNI.includes(cmd.arma) && !tr.sparato && sq.scorta[cmd.arma] > 0 && !stato.finita) {
    tr.arma = cmd.arma;
    sq.armaScelta = cmd.arma;
  }

  // fasi del turno
  if (tr.fase === 'inizio') {
    tr.timer -= dt;
    if (tr.timer <= 0) tr.fase = 'gioco';
  } else if (tr.fase === 'gioco') {
    tr.tempo -= dt;
    if (tr.tempo <= 0 || p.morto) { tr.fase = 'attesa'; tr.attesa = 0; }
  } else if (tr.fase === 'ritirata') {
    tr.timer -= dt;
    tr.tempo -= dt;
    if (tr.timer <= 0 || p.morto) { tr.fase = 'attesa'; tr.attesa = 0; }
  } else if (tr.fase === 'attesa') {
    tr.attesa += dt;
    if ((tr.attesa > 0.7 && tranquillo(stato)) || tr.attesa > C.attesaMax) prossimoTurno(stato);
  }

  // lo scarafaggio di turno: si muove, mira e spara
  const comanda = !stato.finita && (tr.fase === 'gioco' || tr.fase === 'ritirata') && vivo(p);
  const mov = { dirX: 0, salta: false };
  if (comanda) {
    const dx = cmd.dir?.x || 0;
    mov.dirX = Math.abs(dx) > 0.3 ? Math.sign(dx) : 0;
    mov.salta = !!cmd.salta;
    if (mov.dirX || mov.salta) stato.aiuti.mosso = true;
  }
  if (tr.fase === 'gioco' && vivo(p) && !stato.finita) {
    if (cmd.mira) {
      const m = Math.hypot(cmd.mira.x, cmd.mira.y) || 1;
      tr.mira = { x: cmd.mira.x / m, y: cmd.mira.y / m };
      if (Math.abs(tr.mira.x) > 0.05 && !mov.dirX) p.verso = Math.sign(tr.mira.x);
    }
    tr.carica = Math.max(0, Math.min(1, cmd.carica || 0));
    if (cmd.spara && p.aTerra) {
      const m = Math.hypot(cmd.spara.x, cmd.spara.y) || 1;
      tr.mira = { x: cmd.spara.x / m, y: cmd.spara.y / m };
      p.verso = tr.mira.x >= 0 ? 1 : -1;
      spara(stato, p, tr.arma, tr.mira, Math.max(0.12, Math.min(1, cmd.spara.pot ?? 1)));
      stato.aiuti.sparato = true;
    }
  } else {
    tr.carica = 0;
  }
  // in mano: l'arma scelta, puntata dove mira (solo per lo scarafaggio di turno)
  for (const c of stato.personaggi) {
    if (c === p && vivo(c) && !stato.finita) {
      if (c.arma.tipo !== ARMA_IN_MANO[tr.arma]) c.arma = creaArma(ARMA_IN_MANO[tr.arma]);
      c.mira = tr.fase === 'gioco' || tr.raffica ? tr.mira : null;
    } else {
      c.mira = null;
    }
  }

  // raffica del mitra in corso
  if (tr.raffica) {
    const R = tr.raffica;
    R.timer -= dt;
    if (R.timer <= 0) {
      R.timer = C.armi.mitra.intervallo;
      R.restanti--;
      colpoDritto(stato, R.autore, R.mira, C.armi.mitra, C.armi.mitra.dispersione);
      R.autore.arma.rinculo = 1;
      suono('mitra', R.autore);
      if (R.restanti <= 0) tr.raffica = null;
    }
  }

  for (const c of stato.personaggi) fisicaPersonaggio(stato, c, dt, c === p ? mov : null);
  aggiornaProiettili(stato, dt);
  aggiornaMine(stato, dt);
  aggiornaEffetti(stato, dt);

  // la camera segue ciò che conta: cosa vola, chi vola, lo scarafaggio di turno
  const f = fuoco(stato);
  Object.assign(stato.mondo.giocatore, f);
  impostaAscoltatore(f.x, f.y);
}

function fuoco(stato) {
  const pr = stato.proiettili[0];
  if (pr) return { x: pr.x, y: Math.max(pr.y, 260), verso: 1 };
  const tr = stato.turno;
  if (tr.fase === 'attesa') {
    const inVolo = stato.personaggi.find((c) => !c.aTerra && !c.annegato);
    if (inVolo) return { x: inVolo.x, y: inVolo.y, verso: 1 };
  }
  const p = tr.attivo;
  return { x: p.x, y: p.y, verso: p.verso };
}

// ---------------- armi ----------------

function spara(stato, p, arma, mira, pot) {
  const C = T();
  const A = C.armi[arma];
  const tr = stato.turno;
  const sq = stato.squadre[p.squadra];
  if (!(sq.scorta[arma] > 0)) return;
  tr.sparato = true;
  let finisce = true;
  const bx = p.x + mira.x * 18, by = p.y - C.centro - 6 + mira.y * 18;
  if (arma === 'lanciarazzi' || arma === 'granata') {
    const v = A.velocita * pot;
    stato.proiettili.push({ uid: nuovoUid(), tipo: arma, x: bx, y: by, vx: mira.x * v, vy: mira.y * v, rot: Math.atan2(mira.y, mira.x), eta: 0, miccia: A.miccia, autore: p });
    p.arma.rinculo = 1;
    suonoEvento(stato, arma === 'lanciarazzi' ? 'lanciarazzi' : 'lancio', p.x, p.y);
  } else if (arma === 'ciabatta') {
    const tx = Math.max(30, Math.min(C.larghezza - 30, p.x + Math.sign(mira.x || 1) * A.gittata * pot));
    stato.proiettili.push({ uid: nuovoUid(), tipo: 'ciabatta', x: tx, y: -120, vx: 0, vy: A.velocita, rot: 0, eta: 0, autore: p });
    testoEvento(stato, 'CIABATTA IN ARRIVO!', p.x, p.y - 70, '#ffb0c8', true);
    suonoEvento(stato, 'fischio');
  } else if (arma === 'fucile') {
    colpoDritto(stato, p, mira, A, 0.015);
    p.arma.rinculo = 1;
    suonoEvento(stato, 'pistola', p.x, p.y);
    tr.colpiFucile++;
    finisce = tr.colpiFucile >= A.colpi;
  } else if (arma === 'mitra') {
    tr.raffica = { restanti: A.proiettili, timer: 0, mira: { ...mira }, autore: p };
  } else if (arma === 'mazza') {
    p.mischia = 'mazza';
    p.colpoMischia = CONFIG.mischia.mazza.durata;
    p.angoloMischia = Math.atan2(mira.y, mira.x);
    p.latoMischia = -1;
    p.versoMischia = p.verso;
    suonoEvento(stato, 'fendente', p.x, p.y);
    const cx = p.x, cy = p.y - C.centro;
    for (const c of stato.personaggi) {
      if (c === p || c.morto) continue;
      const dx = c.x - cx, dy = c.y - C.centro - cy;
      if (Math.hypot(dx, dy) > A.portata + C.raggio || Math.sign(dx || p.verso) !== p.verso) continue;
      // la mazzata spedisce in volo, nella direzione della mira (un po' verso l'alto)
      const ax = mira.x, ay = Math.min(mira.y, -0.35);
      const m = Math.hypot(ax, ay) || 1;
      c.vx += (ax / m) * A.spinta;
      c.vy += (ay / m) * A.spinta;
      c.aTerra = false;
      ferisci(stato, c, A.danno);
      suonoEvento(stato, 'tonfo', c.x, c.y);
      testoEvento(stato, 'SBADABAM!', c.x, c.y - 50, '#ffffff');
    }
  } else if (arma === 'mina') {
    stato.mine.push({ uid: nuovoUid(), x: p.x + p.verso * 14, y: p.y - 4, vy: 0, aTerra: false, armamento: A.attivazione, innesco: undefined, beep: 0 });
    suonoEvento(stato, 'munizioni', p.x, p.y);
  }
  if (sq.scorta[arma] !== Infinity) sq.scorta[arma]--;
  if (finisce) {
    tr.fase = 'ritirata';
    tr.timer = Math.min(C.ritirata, Math.max(0.5, tr.tempo));
  }
}

// Colpo dritto (fucile, mitra): segue la linea finché tocca terreno o uno scarafaggio, lì un piccolo scoppio
function colpoDritto(stato, p, mira, A, dispersione) {
  const C = T();
  const a = Math.atan2(mira.y, mira.x) + (Math.random() * 2 - 1) * dispersione;
  const dx = Math.cos(a), dy = Math.sin(a);
  const x0 = p.x + dx * 16, y0 = p.y - C.centro - 6 + dy * 16;
  let x = x0, y = y0, colpito = false;
  for (let s = 0; s < A.gittata; s += 3) {
    x += dx * 3;
    y += dy * 3;
    if (x < -50 || x > C.larghezza + 50 || y > C.altezza || y < -400) break;
    if (eSolido(stato.terreno, x, y)) { colpito = true; break; }
    if (stato.personaggi.some((c) => c !== p && !c.morto && Math.hypot(c.x - x, c.y - C.centro - y) < C.raggio + 2)) { colpito = true; break; }
  }
  stato.traccianti.push({ x0, y0, x1: x, y1: y, vita: 0.12 });
  evento(stato, { k: 'traccia', a: [Math.round(x0), Math.round(y0), Math.round(x), Math.round(y)] });
  if (colpito) esplosione(stato, x, y, A.raggio, A.danno, A.spinta, p);
}

// ---------------- esplosioni e danni ----------------

export function esplosione(stato, x, y, raggio, danno, spinta, autore) {
  const C = T();
  scava(stato.terreno, x, y, raggio);
  evento(stato, { k: 'boom', x: Math.round(x), y: Math.round(y), r: raggio });
  effettoEsplosione(stato, x, y, raggio);
  const lim = raggio + C.raggio;
  for (const c of stato.personaggi) {
    if (c.annegato) continue;
    const cx = c.x, cy = c.y - C.centro;
    const d = Math.hypot(cx - x, cy - y);
    if (d > lim) continue;
    const f = 1 - d / lim;
    const ux = d > 1 ? (cx - x) / d : 0, uy = d > 1 ? (cy - y) / d : -1;
    c.vx += ux * spinta * f;
    c.vy += uy * spinta * f - 160 * f;
    c.aTerra = false;
    if (!c.morto) ferisci(stato, c, Math.round(danno * (0.35 + 0.65 * f)));
  }
  for (const m of stato.mine) {
    if (m.innesco === undefined && Math.hypot(m.x - x, m.y - y) < lim) m.innesco = 0.15;
  }
}

function ferisci(stato, c, dmg) {
  if (dmg <= 0 || c.morto) return;
  c.vita = Math.max(0, c.vita - dmg);
  c.lampo = 0.15;
  testoEvento(stato, `-${dmg}`, c.x, c.y - 60, '#ff7a6a');
  if (c.vita <= 0) muori(stato, c);
}

function muori(stato, c, annegato = false) {
  c.morto = true;
  c.tempoMorte = 0;
  c.vita = 0;
  c.mira = null;
  testoEvento(stato, annegato ? '{nome} è affondato!' : '{nome} è fuori!', c.x, c.y - 80, '#ffd0a0', false, c.nome);
  suonoEvento(stato, annegato ? 'splat' : 'morte', c.x, c.y);
}

// ---------------- fisica degli scarafaggi ----------------

function fisicaPersonaggio(stato, c, dt, mov) {
  const C = T();
  const t = stato.terreno;
  c.lampo = Math.max(0, (c.lampo || 0) - dt);
  c.colpoMischia = Math.max(0, (c.colpoMischia || 0) - dt);
  c.festa = Math.max(0, (c.festa || 0) - dt);
  if (c.arma) c.arma.rinculo = Math.max(0, c.arma.rinculo - dt * 6);
  if (c.morto) c.tempoMorte += dt;
  if (c.annegato) { c.y += 30 * dt; return; }
  // nell'acqua del lavello: fuori
  if (c.y > C.acqua + 8) {
    c.annegato = true;
    c.aTerra = true;
    spruzzo(stato, c.x, c.y);
    evento(stato, { k: 'spruzzo', x: Math.round(c.x) });
    if (!c.morto) muori(stato, c, true);
    if (stato.turno.attivo === c && (stato.turno.fase === 'gioco' || stato.turno.fase === 'ritirata')) { stato.turno.fase = 'attesa'; stato.turno.attesa = 0; }
    return;
  }
  // ancora appoggiato? (le esplosioni possono aver scavato sotto)
  if (c.aTerra && !eSolido(t, c.x, c.y + 1) && !eSolido(t, c.x, c.y + 3)) { c.aTerra = false; c.vx = 0; c.vy = 0; }
  let cammina = 0;
  if (c.aTerra) {
    c.vx = 0;
    c.vy = 0;
    if (mov?.salta) {
      c.aTerra = false;
      c.vy = -C.salto.vy;
      c.vx = c.verso * C.salto.vx;
      suono('salto', c);
    } else if (mov?.dirX) {
      c.verso = mov.dirX;
      cammina = mov.dirX;
      passi(stato, c, mov.dirX * C.camminata * dt);
    }
  }
  if (!c.aTerra) volo(stato, c, dt);
  // animazioni (passo, sguardo, antenne): la velocità "finta" serve solo a muovere le zampe
  const vxa = c.vx, vya = c.vy;
  if (c.aTerra) { c.vx = cammina * C.camminata; c.vy = 0; }
  c.tempo += dt;
  if (!c.morto) animaScarafaggio(c, dt, { x: cammina, y: 0 }, c.mira, false);
  if (c.aTerra) { c.vx = vxa; c.vy = vya; }
}

// camminata pixel per pixel: sale e scende i gradini piccoli, si ferma contro i muri, cade dai bordi
function passi(stato, c, dist) {
  const C = T();
  const t = stato.terreno;
  c.restoPasso += dist;
  while (Math.abs(c.restoPasso) >= 1) {
    const s = Math.sign(c.restoPasso);
    const nx = c.x + s;
    let ny = c.y;
    if (eSolido(t, nx, ny)) {
      let k = 1;
      while (k <= C.passo && eSolido(t, nx, ny - k)) k++;
      if (k > C.passo) { c.restoPasso = 0; return; }       // muro
      ny -= k;
    } else if (!eSolido(t, nx, ny + 1)) {
      let k = 1;
      while (k <= C.passo && !eSolido(t, nx, ny + 1 + k)) k++;
      if (k > C.passo) {                                       // bordo: si cade
        c.x = nx;
        c.aTerra = false;
        c.vx = s * C.camminata * 0.8;
        c.vy = 0;
        c.restoPasso = 0;
        return;
      }
      ny += k;
    }
    if (eSolido(t, nx, ny - C.altezzaCorpo + 4)) { c.restoPasso = 0; return; }   // sbatterebbe la testa
    c.x = nx;
    c.y = ny;
    c.restoPasso -= s;
  }
}

function corpoTocca(t, x, y) {
  const C = T();
  return eSolido(t, x, y - 6) || eSolido(t, x, y - C.centro) || eSolido(t, x, y - C.altezzaCorpo + 2);
}

// in volo (salto, caduta, spinta di un'esplosione): gravità, rimbalzi sui muri, atterraggio
function volo(stato, c, dt) {
  const C = T();
  const t = stato.terreno;
  c.vy = Math.min(1400, c.vy + C.gravita * dt);
  const n = Math.max(1, Math.ceil((Math.max(Math.abs(c.vx), Math.abs(c.vy)) * dt) / 2));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const nx = c.x + c.vx * h;
    if (corpoTocca(t, nx, c.y)) c.vx = -c.vx * 0.25;
    else c.x = nx;
    const ny = c.y + c.vy * h;
    if (c.vy > 0 && eSolido(t, c.x, ny + 1)) {
      let yy = ny, k = 0;
      while (eSolido(t, c.x, yy) && k < 14) { yy--; k++; }
      c.y = yy;
      atterra(stato, c);
      return;
    }
    if (c.vy < 0 && eSolido(t, c.x, ny - C.altezzaCorpo)) c.vy = 0;
    else c.y = ny;
  }
}

function atterra(stato, c) {
  const C = T();
  const v = c.vy;
  c.aTerra = true;
  c.vx = 0;
  c.vy = 0;
  if (c.morto) return;
  if (v > C.cadutaSicura) {
    const dmg = Math.round((v - C.cadutaSicura) * C.dannoCaduta);
    if (dmg > 0) {
      ferisci(stato, c, dmg);
      suonoEvento(stato, 'ahi', c.x, c.y);
      // chi si fa male cadendo durante il suo turno lo perde
      const tr = stato.turno;
      if (tr.attivo === c && (tr.fase === 'gioco' || tr.fase === 'ritirata')) { tr.fase = 'attesa'; tr.attesa = 0; }
    }
  }
}

// ---------------- proiettili e mine ----------------

function aggiornaProiettili(stato, dt) {
  const C = T();
  const t = stato.terreno;
  const vento = stato.turno.vento;
  stato.proiettili = stato.proiettili.filter((p) => {
    const A = C.armi[p.tipo];
    p.eta += dt;
    if (p.tipo === 'granata') {
      p.miccia -= dt;
      if (p.miccia <= 0) { esplosione(stato, p.x, p.y, A.raggio, A.danno, A.spinta, p.autore); return false; }
    }
    if (p.tipo !== 'ciabatta') {
      p.vx += vento * (A.vento || 0) * dt;
      p.vy += A.gravita * dt;
    }
    if (p.tipo === 'lanciarazzi') {
      p.rot = Math.atan2(p.vy, p.vx);
      if (Math.random() < 0.6) stato.particelle.push({ tipo: 'fumo', x: p.x, y: p.y, vx: 0, vy: -15, vita: 0.7, durata: 0.7, r: 5, colore: '#9a9590' });
    } else if (p.tipo === 'granata') {
      p.rot += p.vx * dt * 0.05;
    }
    const n = Math.max(1, Math.ceil((Math.max(Math.abs(p.vx), Math.abs(p.vy)) * dt) / 3));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const px = p.x, py = p.y;
      p.x += p.vx * h;
      p.y += p.vy * h;
      if (p.x < -300 || p.x > C.larghezza + 300 || p.y > C.acqua + 20) {
        if (p.y > C.acqua) { spruzzo(stato, p.x, p.y); evento(stato, { k: 'spruzzo', x: Math.round(p.x) }); suono('splat', p); }
        return false;
      }
      // contro uno scarafaggio (non chi l'ha appena lanciato)
      const bersaglio = stato.personaggi.find((c) => !c.annegato && (c !== p.autore || p.eta > 0.25)
        && Math.hypot(c.x - p.x, c.y - C.centro - p.y) < C.raggio + (p.tipo === 'ciabatta' ? 14 : 4));
      if (bersaglio && p.tipo !== 'granata') { esplosione(stato, p.x, p.y, A.raggio, A.danno, A.spinta, p.autore); return false; }
      if (eSolido(t, p.x, p.y)) {
        if (p.tipo === 'granata') {
          // rimbalzo sul terreno
          const nn = normale(t, p.x, p.y);
          const dot = p.vx * nn.x + p.vy * nn.y;
          p.x = px;
          p.y = py;
          if (dot < 0) {
            p.vx = (p.vx - 2 * dot * nn.x) * A.rimbalzo;
            p.vy = (p.vy - 2 * dot * nn.y) * A.rimbalzo;
          }
          if (Math.hypot(p.vx, p.vy) > 90) suono('rimbalzo', p);
          if (Math.hypot(p.vx, p.vy) < 25) { p.vx = 0; p.vy = 0; }
          break;
        }
        if (p.tipo === 'ciabatta') evento(stato, { k: 'suono', s: 'borsettata', x: Math.round(p.x), y: Math.round(p.y) });
        if (p.tipo === 'ciabatta') suono('borsettata', p);
        esplosione(stato, p.x, p.y, A.raggio, A.danno, A.spinta, p.autore);
        return false;
      }
    }
    return true;
  });
}

function aggiornaMine(stato, dt) {
  const C = T();
  const A = C.armi.mina;
  const t = stato.terreno;
  stato.mine = stato.mine.filter((m) => {
    // cade se sotto non c'è niente
    if (!eSolido(t, m.x, m.y + 1)) {
      m.aTerra = false;
      m.vy = Math.min(900, m.vy + C.gravita * dt);
      const ny = m.y + m.vy * dt;
      let k = 0;
      let yy = m.y;
      while (yy < ny && !eSolido(t, m.x, yy + 1) && k < 400) { yy++; k++; }
      m.y = yy;
      if (eSolido(t, m.x, m.y + 1)) { m.aTerra = true; m.vy = 0; }
      if (m.y > C.acqua) { spruzzo(stato, m.x, m.y); evento(stato, { k: 'spruzzo', x: Math.round(m.x) }); return false; }
    } else {
      m.aTerra = true;
      m.vy = 0;
    }
    m.armamento -= dt;
    if (m.innesco === undefined && m.armamento <= 0
      && stato.personaggi.some((c) => !c.morto && Math.hypot(c.x - m.x, c.y - 10 - m.y) < A.innesco)) {
      m.innesco = A.ritardo;
    }
    if (m.innesco !== undefined) {
      m.innesco -= dt;
      m.beep -= dt;
      if (m.beep <= 0) { m.beep = 0.22; suono('mina', m); }
      if (m.innesco <= 0) { esplosione(stato, m.x, m.y, A.raggio, A.danno, A.spinta, null); return false; }
    }
    return true;
  });
}

// effetti che durano un attimo (anche gli ospiti li aggiornano così)
export function aggiornaEffetti(stato, dt) {
  stato.lampi = stato.lampi.filter((l) => (l.vita -= dt) > 0);
  stato.traccianti = stato.traccianti.filter((l) => (l.vita -= dt) > 0);
  stato.testi = stato.testi.filter((x) => { x.vita -= dt; x.y -= 22 * dt; return x.vita > 0; });
  stato.particelle = stato.particelle.filter((q) => {
    q.vita -= dt;
    if (q.tipo === 'fumo') { q.x += q.vx * dt; q.y += q.vy * dt; q.r += 6 * dt; return q.vita > 0; }
    q.vy += 900 * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (q.tipo === 'briciola' && eSolido(stato.terreno, q.x, q.y)) { q.vx *= 0.3; q.vy *= -0.2; }
    return q.vita > 0 && q.y < CONFIG.turni.altezza + 50;
  });
  if (stato.particelle.length > 500) stato.particelle.splice(0, stato.particelle.length - 500);
  stato.scossa = Math.max(0, stato.scossa - dt * 2);
  stato.camera.scossa = Math.max(stato.camera.scossa, stato.scossa);
}

// Online: un giocatore se ne va a metà partita → la sua squadra si ritira (i suoi scarafaggi escono di scena)
export function ritiraSquadra(stato, id) {
  const i = stato.squadre.findIndex((s) => s.id === id);
  if (i < 0 || stato.finita) return;
  const sq = stato.squadre[i];
  for (const c of sq.membri) {
    if (c.morto) continue;
    c.morto = true;
    c.tempoMorte = 0;
    c.vita = 0;
  }
  testoEvento(stato, '{nome} si è ritirato!', stato.mondo.giocatore.x, stato.mondo.giocatore.y - 60, '#ffd0a0', true, sq.nome);
  if (stato.turno.squadra === i && stato.turno.fase !== 'attesa') { stato.turno.fase = 'attesa'; stato.turno.attesa = 0; }
}

// ---------------- per il bot (dev/sfida.html) e, più avanti, per l'avversario del computer ----------------
// Simula dove atterra un lanciarazzi/granata con quella mira e potenza (stesso vento, stessa gravità)
export function puntoDiCaduta(stato, p, mira, pot, arma = 'lanciarazzi') {
  const C = T();
  const A = C.armi[arma];
  const v = A.velocita * pot;
  let x = p.x + mira.x * 18, y = p.y - C.centro - 6 + mira.y * 18, vx = mira.x * v, vy = mira.y * v;
  const dt = 1 / 120;
  for (let i = 0; i < 1200; i++) {
    vx += stato.turno.vento * (A.vento || 0) * dt;
    vy += A.gravita * dt;
    x += vx * dt;
    y += vy * dt;
    if (y > C.acqua || x < -300 || x > C.larghezza + 300) return null;
    if (i > 10 && stato.personaggi.some((c) => !c.morto && c !== p && Math.hypot(c.x - x, c.y - C.centro - y) < C.raggio + 4)) return { x, y };
    if (eSolido(stato.terreno, x, y)) return { x, y };
  }
  return null;
}
