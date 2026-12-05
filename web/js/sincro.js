// Sincronizzazione del co-op.
//
// HOST: creaIstantanea(stato) comprime la situazione (numeri arrotondati, nomi → indici).
// OSPITE: tiene una "vista" con la stessa forma di stato (così render.js e hud.js funzionano uguali)
//   - applicaIstantanea(vista, ist): aggiorna i personaggi e ricava gli effetti dai cambiamenti
//     (colpito → schizzo e suono, morto → splatter, esplosione nuova → fiamme, scritte nuove, ...)
//   - aggiornaVista(vista, dt, cmd): movimenti fluidi tra un'istantanea e l'altra; il proprio
//     scarafaggio si muove subito (previsione) e viene corretto piano con la posizione dell'host.

import { CONFIG } from './config.js';
import { creaMappa, stanzaDi } from './mappa.js';
import { creaScarafaggio, aggiornaScarafaggio, animaScarafaggio } from './scarafaggio.js';
import { creaArma } from './armi.js';
import { creaCamera } from './camera.js';
import { aggiornaParticelle, aggiungiBriciole } from './particelle.js';
import { aggiungiTesto, aggiornaTesti } from './testi.js';
import { schizzo, spiaccica, bruciatura, fiamme, fumo, bossolo } from './splatter.js';
import { suono, impostaAscoltatore } from './audio.js';
import { OGGETTI_IN_MANO } from './npc.js';
import { SUONI_FRASI } from './antipatici.js';
import { FRASI_BOSS } from './boss.js';
import { TIPI_MISCHIA } from './mischia.js';

// gli ospiti ricavano lo squittio del boss dalle sue battute
const SUONI_BOSS = Object.fromEntries([...FRASI_BOSS.arrivo, ...FRASI_BOSS.rinforzi].map((f) => [f, 'squittio']));

// Suoni degli NPC che l'ospite ricava dalle loro battute (arrivano come scritte)
const SUONI_BATTUTE = { 'EHI BELLA!': 'fischio', 'Ciao bambola!': 'fischio', 'Bella borsetta...': 'fischio', 'AHIA! IL PIEDE!': 'ahia' };

const ARMI = Object.keys(CONFIG.armi);
const NEMICI = Object.keys(CONFIG.nemici.tipi);
const BOTTINO = ['soldi', 'arma', 'munizioni', 'granate', 'mine', 'c4', 'stimpack'];
const PROIETTILI = ['briciola', 'pallottola', 'razzo', 'nube', 'scatola', 'cartellina'];
const FASI = ['pausa', 'combattimento', 'superata', 'negozio'];
const SUONO_PROIETTILE = { briciola: 'fionda', pallottola: 'pistola', razzo: 'lanciarazzi', nube: 'spray', scatola: 'lancio', cartellina: 'carta' };
// stato a vista degli antipatici, in un numero: 1 trasporta (monete), 2 in furia, 4 urla, 8 furiosa,
// 16 mani vuote (il Bullo ha appena lanciato), 32 sbuffa, 64 si china (cura)
function bitSpeciale(n) {
  return (n.carica ? 1 : 0) | (n.furia > 0 ? 2 : 0) | (n.urla > 0 ? 4 : 0) | (n.furiosa > 0 ? 8 : 0)
    | (n.vuoto > 0 ? 16 : 0) | (n.sbuffo > 0 ? 32 : 0) | (n.chino ? 64 : 0)
    | (n.inCarica ? 128 : 0) | (n.preavviso ? 256 : 0);           // (il boss: carica, "!" prima di caricare)
}
const COLORI_BRICIOLA = ['#e8c27a', '#d9a95b', '#f0d49a', '#c98f45'];

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const angolo = (v) => (v ? Math.round(Math.atan2(v.y, v.x) * 100) : null);
const daAngolo = (a) => (a === null ? null : { x: Math.cos(a / 100), y: Math.sin(a / 100) });

// =====================================================================================
// HOST
// =====================================================================================

// Memoria dell'host per alleggerire le istantanee: costumi già mandati e ultime versioni delle
// parti che cambiano poco (si azzera quando arriva qualcuno, così riceve tutto)
export function creaMemoria() {
  return { costumi: new Set(), ultimi: new Map(), quando: new Map() };
}

export function azzeraMemoria(memoria) {
  memoria.costumi.clear();
  memoria.ultimi.clear();
  memoria.quando.clear();
}

export function creaIstantanea(stato, memoria) {
  const m = stato.mondo;
  const C = {};
  const segna = (c) => {
    if (memoria.costumi.has(c.uid)) return;
    memoria.costumi.add(c.uid);
    C[c.uid] = { c: c.costume, n: c.nome || null };
  };
  // le parti lente vanno solo se sono cambiate (o ogni tanto, per sicurezza)
  const seCambia = (campo, valore) => {
    const testo = JSON.stringify(valore);
    const ultimo = memoria.quando.get(campo) ?? -Infinity;
    if (memoria.ultimi.get(campo) === testo && stato.tempo - ultimo < CONFIG.coop.ripasso) return undefined;
    memoria.ultimi.set(campo, testo);
    memoria.quando.set(campo, stato.tempo);
    return valore;
  };
  const pers = (c) => {
    segna(c);
    return [c.uid, Math.round(c.x), Math.round(c.y), c.verso, angolo(c.mira), ARMI.indexOf(c.arma.tipo), r1(c.arma.rinculo),
      r1(c.vita), c.vitaMax, r1(c.armatura), c.armaturaMax, c.morto ? 1 : 0, r1(c.tempoMorte),
      // bit: 1 colpito (lampeggia), 2 stordito, 4 in festa (LÜLÜLÜ), 8 morto per un'esplosione, 16 borsettato
      (c.lampo > 0 ? 1 : 0) | (c.stordito > 0 ? 2 : 0) | (c.festa > 0 ? 4 : 0) | (c.mortoEsplosione ? 8 : 0)
        | (c.borsettato > 0 ? 16 : 0)
        // 32 tagliato in due da un colpo corpo a corpo (64 = taglio inclinato dall'altra parte)
        | (c.tagliato !== undefined ? 32 | (c.tagliato > 0 ? 64 : 0) : 0),
      c.veleno > 0 ? 1 : 0, r1(c.comparsa)];
  };
  const o = stato.ondate;
  const t = stato.tane;
  return {
    k: 'i',
    tt: r2(stato.tempo),
    G: m.giocatori.map((g) => [...pers(g), g.id, Number.isFinite(g.arma.colpi) ? g.arma.colpi : -1,
      g.granate, g.mine, g.c4, g.soldi, g.soldiRaccolti,
      g.armaVicina ? ARMI.indexOf(g.armaVicina.arma) : -1, g.vicinoFrigo ? 1 : 0,
      r1(g.attesaGranata), r1(g.attesaMina), r1(g.attesaC4), g.ack || 0,
      // arma corpo a corpo: tipo, fendente in corso, direzione, da che lato
      TIPI_MISCHIA.indexOf(g.mischia), r2(g.colpoMischia || 0), r2(g.angoloMischia || 0), g.latoMischia || 1]),
    N: m.nemici.map((n) => {
      const r = [...pers(n), NEMICI.indexOf(n.tipoNemico),
        n.scavo ? [Math.round(n.scavo.x), Math.round(n.scavo.y), r1(n.scavo.progresso)] : 0];
      if (n.speciale) r.push(r2(n.colpo || 0), bitSpeciale(n));
      return r;
    }),
    A: m.alleati.map((a) => [...pers(a), r1(a.alleato.scadenza), a.alleato.durata]),
    NP: m.npc.length ? m.npc.map((n) => [...pers(n), OGGETTI_IN_MANO.indexOf(n.inMano), r2(n.colpo),
      n.espressione ? 1 : 0, n.scatolaATerra ? 1 : 0, n.chino ? 1 : 0, n.tremito ? 1 : 0]) : undefined,
    P: m.proiettili.map((p) => [p.uid, PROIETTILI.indexOf(p.tipo), Math.round(p.x), Math.round(p.y), Math.round(p.h),
      Math.round(p.vx), Math.round(p.vy), p.tipo === 'nube' ? r1(p.vita / p.durata) : 0, p.tiratore?.uid || 0]),
    B: seCambia('B', m.bottino.map((b) => [b.uid, BOTTINO.indexOf(b.tipo), Math.round(b.x), Math.round(b.y), Math.round(b.h), b.arma ? ARMI.indexOf(b.arma) : -1, Math.round(b.vita)])),
    // granate in volo: sempre; quando non ce ne sono più si manda una volta la lista vuota
    GR: m.granate.length
      ? (memoria.ultimi.delete('GR'), m.granate.map((b) => [b.uid, Math.round(b.x), Math.round(b.y), Math.round(b.h), r1(b.miccia), r1(b.rot)]))
      : seCambia('GR', []),
    MI: seCambia('MI', m.mine.map((x) => [x.uid, Math.round(x.x), Math.round(x.y), x.armamento > 0 ? 0 : 1, x.innesco !== undefined ? 1 : 0])),
    CA: seCambia('CA', m.cariche.map((x) => [x.uid, Math.round(x.x), Math.round(x.y), x.autore?.id ?? -1, x.detonazione !== undefined ? 1 : 0])),
    E: m.esplosioni.length ? m.esplosioni.map((e) => [e.uid, Math.round(e.x), Math.round(e.y), e.raggio, r1(e.vita)]) : undefined,
    X: m.testi.some((x) => x.vita > x.durata - 0.4)
      ? m.testi.filter((x) => x.vita > x.durata - 0.4).map((x) => (x.grande ? [x.uid, x.testo, Math.round(x.x), Math.round(x.y), x.colore, 1] : [x.uid, x.testo, Math.round(x.x), Math.round(x.y), x.colore])) : undefined,
    T: seCambia('T', m.tane.map((x) => [Math.round(x.x), Math.round(x.y), x.aperta ? 1 : 0])),
    S: [stato.punteggio, stato.combo.n, r1(stato.combo.timer), stato.finita ? 1 : 0, stato.vittoria ? 1 : 0,
      stato.negozioAperto ? 1 : 0, m.uccisi, stato.aiutanteInArrivo ? stato.aiutanteInArrivo.id : -1],
    O: seCambia('O', [o.numero, FASI.indexOf(o.fase), o.daGenerare, o.totale || 0,
      o.banner ? o.banner.titolo : null, o.banner ? o.banner.sotto : null, o.banner ? o.banner.durata : 0]),
    TA: t ? [Math.round(t.tempo), t.livello, t.avviso ? t.avviso.testo : null, t.avviso ? r1(t.avviso.vita) : 0, t.avviso ? t.avviso.durata : 0, t.vinta ? 1 : 0] : undefined,
    C: Object.keys(C).length ? C : undefined,
  };
}

// Comando arrivato da un ospite → comando per partita.js (le azioni "una tantum" restano finché non applicate)
export function leggiComando(d, precedente) {
  const cmd = {
    dir: d.d ? { x: d.d[0], y: d.d[1] } : { x: 0, y: 0 },
    mira: d.m ? { x: d.m[0], y: d.m[1] } : null,
    fuoco: !!d.f,
    granata: precedente?.granata || null,
    mina: precedente?.mina || false,
    c4: precedente?.c4 || false,
    detona: precedente?.detona || false,
    scambia: precedente?.scambia || false,
    mischia: precedente?.mischia || false,
    seq: d.s || 0,
  };
  const az = d.a || {};
  if (az.g) cmd.granata = { x: az.g[0], y: az.g[1] };
  if (az.mi) cmd.mina = true;
  if (az.c4) cmd.c4 = true;
  if (az.de) cmd.detona = true;
  if (az.sc) cmd.scambia = true;
  if (az.ms) cmd.mischia = true;
  return cmd;
}

// Dopo averlo applicato, le azioni una tantum si spengono
export function consumaComando(cmd) {
  cmd.granata = null;
  cmd.mina = cmd.c4 = cmd.detona = cmd.scambia = cmd.mischia = false;
}

// =====================================================================================
// OSPITE
// =====================================================================================

export function creaVista(modalita, mioId, giocatori, mappaId) {
  const mappa = creaMappa(mappaId);
  const vista = {
    ospite: true,
    coop: true,
    modalita,
    mioId,
    tane: modalita === 'tane' ? { tempo: 0, livello: 1, avviso: null, vinta: false } : null,
    ondate: { numero: 0, fase: 'pausa', daGenerare: 0, totale: 0, banner: null },
    vittoria: false,
    finita: false,
    timerFine: 0,
    negozioAperto: false,
    aiutanteInArrivo: null,
    punteggio: 0,
    combo: { n: 0, timer: 0 },
    aiuti: { mosso: true, sparato: true },
    camera: creaCamera(),
    stanza: null,
    bannerStanza: null,
    vicinoFrigo: false,
    armaVicina: null,
    tempo: 0,
    mondo: {
      modalita, mappa, giocatori: [], giocatore: null, nemici: [], alleati: [], npc: [], biancoNero: 0,
      ostacoli: mappa.ostacoli, tane: [], cariche: [], proiettili: [], granate: [], mine: [],
      esplosioni: [], particelle: [], bottino: [], testi: [], uccisi: 0, scossa: 0, dolore: 0,
    },
    // per riconoscere gli oggetti tra un'istantanea e l'altra
    personaggi: new Map(),       // uid → proxy scarafaggio
    costumi: new Map(),          // uid → { c, n }
    visti: { esplosioni: new Set(), testi: new Set() },
    storia: [],                  // previsione del proprio movimento: [{ seq, x, y }]
    seq: 0,
  };
  // il proprio scarafaggio esiste da subito (la camera lo segue)
  const io = giocatori.find((g) => g.id === mioId);
  const p = mappa.partenza;
  const me = creaScarafaggio(p.x, p.y, { costume: { maglia: 'canottiera', colore: CONFIG.coop.colori[io?.indice ?? 0] } });
  me.id = mioId;
  me.nome = io?.nome || 'Tu';
  Object.assign(me, { soldi: 0, soldiRaccolti: 0, granate: 0, mine: 0, c4: 0, attesaGranata: 0, attesaMina: 0, attesaC4: 0, armaVicina: null, vicinoFrigo: false, umano: true });
  me.eMio = true;
  vista.mondo.giocatore = me;
  vista.mondo.giocatori = [me];
  return vista;
}

// Proxy di un personaggio: uno scarafaggio vero (per il disegno), con la posizione "obiettivo"
function proxy(vista, riga, squadra) {
  const uid = riga[0];
  let c = vista.personaggi.get(uid);
  const nuovo = !c;
  if (nuovo) {
    const info = vista.costumi.get(uid);
    c = creaScarafaggio(riga[1], riga[2], { squadra, costume: info?.c || { maglia: 'tuta', colore: '#777' } });
    c.uid = uid;
    c.nome = info?.n || null;
    c.tx = riga[1];
    c.ty = riga[2];
    vista.personaggi.set(uid, c);
  }
  return { c, nuovo };
}

// Copia i dati comuni di un personaggio e ricava gli effetti (colpi, morte)
function aggiornaPersonaggio(vista, c, riga, nuovo) {
  const mondo = vista.mondo;
  const [, x, y, verso, mira, arma, rinculo, vita, vitaMax, arm, armMax, morto, tempoMorte, bit, veleno, comparsa] = riga;
  const lampo = bit & 1;
  // festa appena iniziata: trillo e animazione anche qui (la scritta arriva con le istantanee)
  if (bit & 4 && !c.festaVista && !nuovo) {
    c.festa = CONFIG.festa.durata;
    suono('lululu', c);
  }
  c.festaVista = !!(bit & 4);
  if (bit & 16 && !c.borsVista && !nuovo) {
    suono('borsettata', c);
    if (c === vista.mondo.giocatore) vista.mondo.biancoNero = 0.9;
  }
  c.borsVista = !!(bit & 16);
  c.stordito = bit & 2 ? Math.max(c.stordito || 0, 0.15) : 0;
  c.mortoEsplosione = !!(bit & 8);
  c.tagliato = bit & 32 ? (bit & 64 ? 0.5 : -0.5) : undefined;
  if (!nuovo) {
    if (arm < c.armatura - 0.05) {
      aggiungiBriciole(mondo, c.x, c.y, 55, '#9fb3c8', 4, 120);
      suono('clang', c);
    }
    if (vita < c.vita - 0.05 && !c.morto) {
      const a = Math.random() * Math.PI * 2;
      schizzo(mondo, c.x, c.y, 50, Math.cos(a), Math.sin(a), veleno ? 2 : CONFIG.splatter.goccePerColpo);
      if (c === mondo.giocatore) {
        suono('ahi');
        mondo.dolore = 1;
        vista.camera.scossa = Math.max(vista.camera.scossa, 0.15);
      } else if (!veleno) {
        suono('splat', c);
      }
    }
    if (morto && !c.morto) {
      spiaccica(mondo, c, !!(bit & 8));
      suono('morte', c);
      if (c.umano) suono('duktur', c, 0.3);           // la scritta arriva con le istantanee
    }
    if (!morto && c.morto) fumo(mondo, x, y, 20, 8, 1.5);      // rinascita
  }
  if (!c.eMio) {
    // velocità tra un'istantanea e l'altra: serve a proiettarli in avanti (movimento fluido)
    const salto = Math.hypot(x - c.tx, y - c.ty);
    if (nuovo || salto > 150 || morto) {
      c.svx = 0;
      c.svy = 0;
      if (nuovo || salto > 150) { c.x = x; c.y = y; }
    } else {
      c.svx = (x - c.tx) / vista.dtIst;
      c.svy = (y - c.ty) / vista.dtIst;
    }
    c.tx = x;
    c.ty = y;
    c.mira = daAngolo(mira);
    if (c.mira && Math.abs(c.mira.x) > 0.15) c.verso = Math.sign(c.mira.x);
    else if (!c.mira) c.verso = verso;
  }
  if (c.arma.tipo !== ARMI[arma]) c.arma = creaArma(ARMI[arma]);
  c.arma.rinculo = Math.max(c.arma.rinculo, rinculo);
  c.vita = vita;
  c.vitaMax = vitaMax;
  c.armatura = arm;
  c.armaturaMax = armMax;
  c.morto = !!morto;
  c.tempoMorte = tempoMorte;
  if (lampo) c.lampo = Math.max(c.lampo, 0.08);
  c.veleno = veleno ? 1 : 0;
  c.comparsa = comparsa;
}

export function applicaIstantanea(vista, ist) {
  const mondo = vista.mondo;
  vista.dtIst = Math.min(0.5, Math.max(0.03, ist.tt - (vista.ultimoTt ?? ist.tt - 0.1)));
  vista.ultimoTt = ist.tt;
  vista.tIst = vista.tempo;
  for (const [uid, info] of Object.entries(ist.C || {})) {
    vista.costumi.set(Number(uid), info);
    const c = vista.personaggi.get(Number(uid));
    if (c) { c.costume = info.c; c.nome = info.n; }
  }
  const vivi = new Set();

  // --- giocatori ---
  const giocatori = [];
  for (const r of ist.G) {
    const id = r[16];
    let c;
    let nuovo = false;
    if (id === vista.mioId) {
      c = mondo.giocatore;
      if (c.uid !== r[0]) { vista.personaggi.delete(c.uid); c.uid = r[0]; vista.personaggi.set(c.uid, c); nuovo = true; }
      // il mio aspetto (colore e tipo scelti) arriva dall'host insieme ai costumi
      const mio = vista.costumi.get(c.uid);
      if (mio) c.costume = mio.c;
    } else {
      ({ c, nuovo } = proxy(vista, r, 'giocatore'));
      c.id = id;
    }
    const prima = { soldi: c.soldi, vita: c.vita, arma: c.arma.tipo, granate: c.granate, mine: c.mine, c4: c.c4 };
    aggiornaPersonaggio(vista, c, r, nuovo);
    c.arma.colpi = r[17] < 0 ? Infinity : r[17];
    c.granate = r[18];
    c.mine = r[19];
    c.c4 = r[20];
    c.soldi = r[21];
    c.soldiRaccolti = r[22];
    c.armaVicina = r[23] >= 0 ? { arma: ARMI[r[23]] } : null;
    c.vicinoFrigo = !!r[24];
    c.attesaGranata = r[25];
    c.attesaMina = r[26];
    c.attesaC4 = r[27];
    c.umano = true;
    if (r.length > 29) {
      c.mischia = r[29] >= 0 ? TIPI_MISCHIA[r[29]] : null;
      // fendente nuovo: suono (sullo schermo dell'host lo fa mischia.js)
      if (r[30] > 0 && (r[30] > (c.colpoMischia || 0) + 0.02 || r[32] !== c.latoMischia) && !nuovo) {
        suono(c.mischia === 'laser' ? 'laser' : 'fendente', c);
      }
      c.colpoMischia = r[30];
      c.angoloMischia = r[31];
      c.latoMischia = r[32];
      if (c.colpoMischia > 0) c.versoMischia = Math.cos(c.angoloMischia) < 0 ? -1 : 1;
    }
    if (c === mondo.giocatore) {
      correggiPrevisione(vista, c, r[1], r[2], r[28]);
      if (!nuovo && prima.soldi !== undefined) {
        if (c.soldi > prima.soldi) suono('moneta');
        if (c.vita > prima.vita + 0.5 && !c.morto) suono('cura');
        if (c.arma.tipo !== prima.arma && c.arma.tipo !== 'fionda') suono('arma');
        if (c.granate > prima.granate || c.mine > prima.mine || c.c4 > prima.c4) suono('munizioni');
      }
    }
    vivi.add(c.uid);
    giocatori.push(c);
  }
  mondo.giocatori = giocatori.length ? giocatori : [mondo.giocatore];
  vista.vicinoFrigo = mondo.giocatore.vicinoFrigo;
  vista.armaVicina = mondo.giocatore.armaVicina;

  // --- rivali ---
  mondo.nemici = ist.N.map((r) => {
    const { c, nuovo } = proxy(vista, r, 'nemici');
    aggiornaPersonaggio(vista, c, r, nuovo);
    c.tipoNemico = NEMICI[r[16]];
    const T = CONFIG.nemici.tipi[c.tipoNemico];
    if (T?.speciale) {
      // antipatici e insetti: cosa tengono in mano, quanto sono grossi, e cosa stanno facendo
      if (nuovo) {
        c.speciale = true;
        if (T.inMano !== undefined) c.inMano = T.inMano;
        if (T.insetto) c.insetto = true;
        if (T.vola) c.vola = true;
        if (T.raggio) c.raggio = T.raggio;
        if (T.boss) { c.boss = true; suono('squittio', c); }
      }
      const colpo = r[18] || 0;
      if (c.tipoNemico === 'mosca' && colpo > 0 && !(c.colpo > 0) && !nuovo) suono('ronzio', c);
      c.colpo = colpo;
      if (c.tipoNemico === 'sciura') c.espressione = colpo > 0 ? 'arrabbiata' : null;
      const b = r[19] || 0;
      c.carica = b & 1;
      c.furia = b & 2 ? 1 : 0;
      c.urla = b & 4 ? 1 : 0;
      c.furiosa = b & 8 ? 1 : 0;
      c.vuoto = b & 16 ? 1 : 0;
      c.sbuffo = b & 32 ? 1 : 0;
      c.chino = !!(b & 64);
      if (b & 128 && !c.inCarica && !nuovo) suono('carica', c);
      c.inCarica = !!(b & 128);
      c.preavviso = !!(b & 256);
    }
    if (r[17]) {
      const [sx, sy, prog] = r[17];
      if (c.scavo && prog > c.scavo.progresso && Math.floor(prog / 0.55) !== Math.floor(c.scavo.progresso / 0.55)) {
        suono('scavo', c);
        aggiungiBriciole(mondo, sx + c.verso * 18, sy, 6, '#6b4a2b', 5, 110);
      }
      c.scavo = { x: sx, y: sy, progresso: prog };
    } else {
      c.scavo = null;
    }
    vivi.add(c.uid);
    return c;
  });

  // --- aiutanti ---
  mondo.alleati = ist.A.map((r) => {
    const { c, nuovo } = proxy(vista, r, 'giocatore');
    aggiornaPersonaggio(vista, c, r, nuovo);
    c.alleato = { scadenza: r[16], durata: r[17] };
    vivi.add(c.uid);
    return c;
  });

  // --- NPC del quartiere ---
  mondo.npc = (ist.NP || []).map((r) => {
    const { c, nuovo } = proxy(vista, r, 'npc');
    aggiornaPersonaggio(vista, c, r, nuovo);
    c.inMano = r[16] >= 0 ? OGGETTI_IN_MANO[r[16]] : null;
    c.colpo = r[17];
    c.espressione = r[18] ? 'arrabbiata' : null;
    c.scatolaATerra = !!r[19];
    c.chino = !!r[20];
    c.tremito = r[21];
    vivi.add(c.uid);
    return c;
  });
  for (const uid of [...vista.personaggi.keys()]) if (!vivi.has(uid)) vista.personaggi.delete(uid);

  // --- proiettili: nuovi = suono (e bossolo); spariti = briciole nel punto d'impatto ---
  const vecchi = new Map(mondo.proiettili.map((p) => [p.uid, p]));
  let suonati = 0;
  mondo.proiettili = ist.P.map(([uid, tipo, x, y, h, vx, vy, frazione, tiratore]) => {
    let p = vecchi.get(uid);
    if (!p) {
      const t = PROIETTILI[tipo];
      p = { uid, tipo: t, x, y, h, vx, vy, raggio: CONFIG.armi.fionda.raggio, colore: '#ffd96a' };
      if (t === 'briciola') {
        p.punti = [];
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const r = 5 * (0.7 + Math.random() * 0.5);
          p.punti.push(Math.cos(a) * r, Math.sin(a) * r);
        }
        p.rot = Math.random() * 6;
        p.vrot = (Math.random() * 2 - 1) * 12;
        p.colore = COLORI_BRICIOLA[Math.floor(Math.random() * COLORI_BRICIOLA.length)];
      }
      if (t === 'nube') { p.raggio = CONFIG.armi.spray.raggio; p.durata = 1; }
      if (t === 'scatola' || t === 'cartellina') {
        p.rot = Math.random() * 6;
        p.vrot = t === 'scatola' ? 5 : 14;
        p.colore = t === 'scatola' ? '#c49a5e' : '#f4efe0';
      }
      // suono dello sparo (al massimo un paio per istantanea, lo spray si sente a sbuffi)
      if (suonati < 2 && (t !== 'nube' || Math.random() < 0.25)) {
        suono(SUONO_PROIETTILE[t], p);
        suonati++;
      }
      if (t === 'pallottola') {
        const sparatore = vista.personaggi.get(tiratore);
        if (sparatore) bossolo(mondo, sparatore.x, sparatore.y, 50, sparatore.verso);
      }
    } else {
      vecchi.delete(uid);
    }
    Object.assign(p, { x, y, h, vx, vy });
    if (p.tipo === 'nube') p.vita = frazione;
    return p;
  });
  for (const p of vecchi.values()) {
    if (p.tipo === 'briciola' || p.tipo === 'pallottola') aggiungiBriciole(mondo, p.x, p.y, p.h, p.colore, 5);
  }

  // --- bottino, granate, mine, cariche (le parti lente arrivano solo quando cambiano) ---
  if (ist.B) {
    const bott = new Map(mondo.bottino.map((b) => [b.uid, b]));
    mondo.bottino = ist.B.map(([uid, tipo, x, y, h, arma, vita]) => {
      const b = bott.get(uid) || { uid, x, y, fase: Math.random() * 6 };
      Object.assign(b, { tipo: BOTTINO[tipo], tx: x, ty: y, h, arma: arma >= 0 ? ARMI[arma] : undefined, vita });
      return b;
    });
  }
  if (ist.GR) {
    const gran = new Map(mondo.granate.map((b) => [b.uid, b]));
    mondo.granate = ist.GR.map(([uid, x, y, h, miccia, rot]) => {
      const b = gran.get(uid);
      if (!b) suono('lancio', { x, y });
      return Object.assign(b || { uid, x, y }, { tx: x, ty: y, h, miccia, rot });
    });
  }
  if (ist.MI) {
    const mine = new Map(mondo.mine.map((x) => [x.uid, x]));
    mondo.mine = ist.MI.map(([uid, x, y, armata, innesco]) => {
      const m = mine.get(uid) || { uid, x, y, fase: 0 };
      m.armamento = armata ? 0 : 1;
      if (innesco) m.innesco = 1; else delete m.innesco;
      return m;
    });
  }
  if (ist.CA) {
    const cariche = new Map(mondo.cariche.map((x) => [x.uid, x]));
    mondo.cariche = ist.CA.map(([uid, x, y, autore, det]) => {
      const c = cariche.get(uid) || { uid, x, y, fase: 0 };
      c.autore = autore === vista.mioId ? mondo.giocatore : { id: autore };
      c.detonazione = det ? 1 : undefined;
      return c;
    });
  }

  // --- esplosioni nuove: fiamme, fumo, bruciatura, botto, scossa ---
  for (const [uid, x, y, raggio, vita] of ist.E || []) {
    if (vista.visti.esplosioni.has(uid)) continue;
    vista.visti.esplosioni.add(uid);
    mondo.esplosioni.push({ uid, x, y, raggio, vita, durata: 0.35 });
    bruciatura(mondo, x, y, raggio * 0.5);
    fiamme(mondo, x, y, 20, 18, 260);
    fumo(mondo, x, y, 25, 10, 2.2);
    aggiungiBriciole(mondo, x, y, 10, '#5a4a3a', 10, 260);
    suono('esplosione', { x, y });
    const g = mondo.giocatore;
    const vicinanza = Math.max(0, 1 - Math.hypot(g.x - x, g.y - y) / 700);
    vista.camera.scossa = Math.max(vista.camera.scossa, 0.25 + vicinanza * 0.75);
  }
  // --- scritte volanti nuove ---
  for (const [uid, testo, x, y, colore, grande] of ist.X || []) {
    if (vista.visti.testi.has(uid)) continue;
    vista.visti.testi.add(uid);
    aggiungiTesto(mondo, testo, x, y, colore, uid, !!grande);
    const s = SUONI_BATTUTE[testo] || SUONI_FRASI[testo] || SUONI_BOSS[testo] || (testo === 'BONK!' ? 'scatolata' : null);
    if (s) suono(s, { x, y });
    if (testo === 'JACKPOT!') suono('cassa', { x, y });
  }
  if (vista.visti.esplosioni.size > 300) vista.visti.esplosioni = new Set([...vista.visti.esplosioni].slice(-100));
  if (vista.visti.testi.size > 300) vista.visti.testi = new Set([...vista.visti.testi].slice(-100));

  // --- tane: chiuse = fumo e festa ---
  if (ist.T) {
    const tanePrima = mondo.tane;
    mondo.tane = ist.T.map(([x, y, aperta], i) => {
      const prima = tanePrima[i];
      if (prima && prima.aperta && !aperta) { fumo(mondo, x, y, 10, 12, 2); suono('vittoria', { x, y }); }
      if (!prima && tanePrima.length) fumo(mondo, x, y, 10, 10, 1.8);
      return { x, y, aperta: !!aperta };
    });
  }

  // --- stato generale ---
  const [punti, comboN, comboT, finita, vittoria, negozio, uccisi, aiutante] = ist.S;
  if (comboN > vista.combo.n && comboN >= 2) suono('combo');
  vista.punteggio = punti;
  vista.combo = { n: comboN, timer: comboT };
  vista.finita = !!finita;
  vista.vittoria = !!vittoria;
  vista.negozioAperto = !!negozio;
  mondo.uccisi = uccisi;
  vista.aiutanteInArrivo = aiutante >= 0 ? { id: aiutante } : null;
  if (ist.O) {
    const [numero, fase, daGenerare, totale, bt, bs, bd] = ist.O;
    if (numero > vista.ondate.numero) suono('ondata');
    // il banner nuovo parte da pieno; poi il suo tempo scorre sull'ospite
    const prima = vista.ondate.banner;
    const banner = !bt ? null : (prima && prima.titolo === bt ? prima : { titolo: bt, sotto: bs, vita: bd, durata: bd });
    vista.ondate = { numero, fase: FASI[fase], daGenerare, totale, banner };
  }
  if (ist.TA) {
    const [tempo, livello, at, av, ad, vinta] = ist.TA;
    if (at && (!vista.tane.avviso || vista.tane.avviso.testo !== at)) suono('allarme');
    vista.tane = { tempo, livello, avviso: at ? { testo: at, vita: av, durata: ad } : null, vinta: !!vinta };
  }
}

// Previsione del proprio movimento: la posizione dell'host corrisponde all'ultimo comando che ha
// ricevuto (ack). Si confronta con dove eravamo in quel momento e si corregge la differenza, piano.
function correggiPrevisione(vista, me, hx, hy, ack) {
  const storia = vista.storia;
  while (storia.length && storia[0].seq < ack) storia.shift();
  const allora = storia.length && storia[0].seq === ack ? storia[0] : null;
  const ex = hx - (allora ? allora.x : me.x);
  const ey = hy - (allora ? allora.y : me.y);
  const errore = Math.hypot(ex, ey);
  if (me.morto || errore > 140) {
    me.x = hx;
    me.y = hy;
    storia.length = 0;
  } else {
    me.x += ex * 0.35;
    me.y += ey * 0.35;
  }
}

// Ogni fotogramma (ospite): previsione del proprio scarafaggio, movimenti fluidi degli altri,
// particelle e scritte locali. cmd = comando locale (anche lui mandato all'host).
export function aggiornaVista(vista, dt, cmd) {
  const mondo = vista.mondo;
  const me = mondo.giocatore;
  vista.tempo += dt;
  me.tempo += dt;
  me.lampo = Math.max(0, me.lampo - dt);
  me.festa = Math.max(0, (me.festa || 0) - dt);
  for (const g of mondo.giocatori) g.colpoMischia = Math.max(0, (g.colpoMischia || 0) - dt);

  // il mio scarafaggio: si muove subito
  if (!me.morto) {
    aggiornaScarafaggio(me, dt, cmd.dir, cmd.mira, cmd.fuoco, mondo);
    me.arma.rinculo = Math.max(0, me.arma.rinculo - dt * 6);
  } else {
    me.mira = null;
  }

  // gli altri: verso la posizione dell'istantanea proiettata in avanti con la loro velocità
  // (con 10 istantanee al secondo il movimento resta fluido), zampe in proporzione
  const k = Math.min(1, dt * 12);
  const avanti = Math.min(0.15, vista.tempo - (vista.tIst ?? vista.tempo));
  mondo.biancoNero = Math.max(0, mondo.biancoNero - dt);
  for (const c of [...mondo.giocatori, ...mondo.nemici, ...mondo.alleati, ...mondo.npc]) {
    if (c === me) continue;
    const ox = c.x;
    const oy = c.y;
    c.x += (c.tx + (c.svx || 0) * avanti - c.x) * k;
    c.y += (c.ty + (c.svy || 0) * avanti - c.y) * k;
    c.vx = (c.x - ox) / dt;
    c.vy = (c.y - oy) / dt;
    c.tempo += dt;
    c.lampo = Math.max(0, c.lampo - dt);
    c.festa = Math.max(0, (c.festa || 0) - dt);
    c.arma.rinculo = Math.max(0, c.arma.rinculo - dt * 6);
    if (c.morto) { c.tempoMorte += dt; continue; }
    const v = Math.hypot(c.vx, c.vy);
    const dir = v > 20 ? { x: c.vx / v, y: c.vy / v } : { x: 0, y: 0 };
    if (!c.mira && Math.abs(c.vx) > 15) c.verso = Math.sign(c.vx);
    animaScarafaggio(c, dt, dir, c.mira, false);
    if (c.scavo && c.comparsa >= 1 && Math.hypot(c.scavo.x - c.x, c.scavo.y - c.y) < 20) {
      const a = 1.15 + Math.sin(c.tempo * 7) * 0.55;         // pala su e giù
      c.mira = { x: Math.cos(a) * c.verso, y: Math.sin(a) };
    }
  }

  // proiettili: vanno avanti da soli fino alla prossima istantanea
  for (const p of mondo.proiettili) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.rot !== undefined) p.rot += p.vrot * dt;
  }
  for (const b of mondo.bottino) {
    b.x += (b.tx - b.x) * k;
    b.y += (b.ty - b.y) * k;
    b.fase += dt;
  }
  for (const b of mondo.granate) {
    b.x += (b.tx - b.x) * k;
    b.y += (b.ty - b.y) * k;
  }
  for (const m of mondo.mine) m.fase += dt;
  for (const c of mondo.cariche) c.fase += dt;
  mondo.esplosioni = mondo.esplosioni.filter((e) => (e.vita -= dt) > 0);
  aggiornaParticelle(mondo, dt);
  aggiornaTesti(mondo, dt);
  if (vista.tane?.avviso) vista.tane.avviso.vita -= dt;
  if (vista.ondate.banner) vista.ondate.banner.vita -= dt;

  // stanza e suoni dal mio punto di vista
  impostaAscoltatore(me.x, me.y);
  const s = stanzaDi(mondo.mappa, me.x, me.y);
  if (s && s !== vista.stanza) {
    if (vista.stanza) vista.bannerStanza = { nome: s.nome, vita: 1.8 };
    vista.stanza = s;
  }
  if (vista.bannerStanza && (vista.bannerStanza.vita -= dt) <= 0) vista.bannerStanza = null;
  vista.camera.scossa = Math.max(vista.camera.scossa, mondo.scossa);
  mondo.scossa = 0;
  mondo.dolore = Math.max(0, mondo.dolore - dt * 2.5);
}

// Il comando da mandare all'host (compatto). Le azioni una tantum vanno in "a".
export function preparaInput(vista, cmd) {
  vista.seq++;
  const me = vista.mondo.giocatore;
  vista.storia.push({ seq: vista.seq, x: me.x, y: me.y });
  if (vista.storia.length > 120) vista.storia.shift();
  const a = {};
  if (cmd.granata) a.g = [r1(cmd.granata.x), r1(cmd.granata.y)];
  if (cmd.mina) a.mi = 1;
  if (cmd.c4) a.c4 = 1;
  if (cmd.detona) a.de = 1;
  if (cmd.scambia) a.sc = 1;
  if (cmd.mischia) a.ms = 1;
  return {
    k: 'in',
    s: vista.seq,
    d: [r2(cmd.dir.x), r2(cmd.dir.y)],
    m: cmd.mira ? [r2(cmd.mira.x), r2(cmd.mira.y)] : null,
    f: cmd.fuoco ? 1 : 0,
    a: Object.keys(a).length ? a : undefined,
  };
}
