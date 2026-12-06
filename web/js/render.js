// Disegno della scena:
// 1. pavimento pre-disegnato (con le macchie) e tane
// 2. tutto ciò che sta a terra ordinato per y (vista 3/4): muri, personaggi, oggetti, colpi...
//    rivali, colpi, granate e particelle solo se sono nella tua linea di vista
// 3. penombra fuori dalla vista (visione.js)
// 4. interfaccia (joystick, HUD)

import { CONFIG } from './config.js';
import { disegnaScarafaggio } from './disegnoScarafaggio.js';
import { disegnaInsetto, altezzaMosca } from './disegnoInsetti.js';
import { disegnaTopo } from './disegnoTopo.js';
import {
  disegnaOstacolo, disegnaProiettile, disegnaParticella, disegnaGranata, disegnaEsplosione,
} from './disegnoOggetti.js';
import { disegnaPezzoMuro, disegnaTana, disegnaScavo } from './disegnoMappa.js';
import { disegnaCarica } from './c4.js';
import { disegnaDecorazioniTerra, disegnaDecorazioniAria } from './decorazioni.js';
import { disegnaBottino } from './bottino.js';
import { disegnaTesti } from './testi.js';
import { disegnaJoystick } from './joystick.js';
import { disegnaHud } from './hud.js';
import { dentroZonaSicura } from './schermo.js';
import { calcolaVisione, inVista, disegnaBuio } from './visione.js';
import { disegnaMina } from './mine.js';
import { disegnaPercorso } from './disegnoPercorso.js';
import { disegnaSfida } from './disegnoSfida.js';
import { tr } from './lingua.js';

// soloScena = true: niente joystick né HUD (sotto i menu)
export function disegnaScena(schermo, stato, input, joystick, joyMira, stat, soloScena = false) {
  if (stato.modalita === 'percorso') return disegnaPercorso(schermo, stato, input, joystick, stat, soloScena);
  if (stato.modalita === 'turni') return disegnaSfida(schermo, stato, input, joystick, stat, soloScena);
  const { ctx, larghezza: W, altezza: H } = schermo;
  const cam = stato.camera;
  const z = cam.zoom;
  const mondo = stato.mondo;
  const mappa = mondo.mappa;
  const g = mondo.giocatore;
  const aiuti = stato.aiuti;

  const vis = calcolaVisione(mappa, g.x, g.y);
  const visibile = (x, y) => inVista(vis, x, y);

  // parte di mondo inquadrata (con un margine per ciò che sporge, es. muri e antenne)
  const vx0 = cam.x - 160;
  const vy0 = cam.y - 60;
  const vx1 = cam.x + W / z + 160;
  const vy1 = cam.y + H / z + 220;
  const inquadrato = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;

  ctx.fillStyle = '#140d08';
  ctx.fillRect(0, 0, W, H);

  // --- mondo (con zoom e scossa) ---
  ctx.save();
  ctx.scale(z, z);
  ctx.translate(-cam.x + cam.ox, -cam.y + cam.oy);

  // pavimento: solo la parte inquadrata del canvas pre-disegnato
  const sx = Math.max(0, Math.floor(cam.x));
  const sy = Math.max(0, Math.floor(cam.y));
  const ex = Math.min(mappa.larghezza, Math.ceil(cam.x + W / z) + 1);
  const ey = Math.min(mappa.altezza, Math.ceil(cam.y + H / z) + 1);
  const kp = mappa.pavimento.scala || 1;                  // il pavimento è disegnato a risoluzione più alta
  if (ex > sx && ey > sy) ctx.drawImage(mappa.pavimento, sx * kp, sy * kp, (ex - sx) * kp, (ey - sy) * kp, sx, sy, ex - sx, ey - sy);
  for (const t of mondo.tane) if (inquadrato(t.x, t.y)) disegnaTana(ctx, t);
  // scavi in corso (si vedono solo se sono nella tua vista)
  for (const n of mondo.nemici) {
    const s = n.scavo;
    if (!s || n.morto || s.progresso <= 0 || !inquadrato(s.x, s.y) || !visibile(s.x, s.y)) continue;
    disegnaScavo(ctx, s.x, s.y, Math.min(1, s.progresso / CONFIG.tane.scavatore.durataScavo), stato.tempo);
  }
  disegnaDecorazioniTerra(ctx, mappa, stato.tempo, inquadrato);

  // vista 3/4: tutto ciò che sta sul pavimento si disegna dal fondo verso la camera
  const el = [];
  const HM = CONFIG.mappa.altezzaMuri;
  for (const p of mappa.pezzi) {
    if (p.x + p.w > vx0 && p.x < vx1 && p.y + p.h > vy0 && p.y < vy1) {
      // I tratti intermedi dei muri verticali (solo cima, niente faccia) si ordinano per dove appare
      // la cima sullo schermo: così chi cammina accanto al muro non viene "tagliato" dalla colonna.
      const chiave = p.faccia || p.piatto || p.mobile ? p.y + p.h : p.y + p.h - HM;
      el.push({ y: chiave, d: () => disegnaPezzoMuro(ctx, p) });
    }
  }
  el.push({ y: g.y, d: () => disegnaScarafaggio(ctx, g) });
  // gli altri giocatori (co-op): si vedono se sono nella tua vista
  const compagniVisti = mondo.giocatori.filter((x) => x !== g && inquadrato(x.x, x.y) && visibile(x.x, x.y));
  for (const c of compagniVisti) el.push({ y: c.y, d: () => disegnaScarafaggio(ctx, c) });
  const nemiciVisti = mondo.nemici.filter((n) => inquadrato(n.x, n.y) && visibile(n.x, n.y));
  for (const n of nemiciVisti) el.push({ y: n.y, d: () => disegnaNemico(ctx, n) });
  const alleatiVisti = mondo.alleati.filter((a) => inquadrato(a.x, a.y) && visibile(a.x, a.y));
  for (const a of alleatiVisti) el.push({ y: a.y, d: () => disegnaScarafaggio(ctx, a) });
  const npcVisti = (mondo.npc || []).filter((n) => inquadrato(n.x, n.y) && visibile(n.x, n.y));
  for (const n of npcVisti) el.push({ y: n.y, d: () => disegnaScarafaggio(ctx, n) });
  for (const m of mondo.mine) if (inquadrato(m.x, m.y)) el.push({ y: m.y - 10, d: () => disegnaMina(ctx, m) });
  for (const c of mondo.cariche) if (inquadrato(c.x, c.y)) el.push({ y: c.y - 10, d: () => disegnaCarica(ctx, c) });
  for (const o of mondo.ostacoli) if (inquadrato(o.x, o.y)) el.push({ y: o.y, d: () => disegnaOstacolo(ctx, o, stato.tempo) });
  for (const b of mondo.bottino) if (inquadrato(b.x, b.y)) el.push({ y: b.y, d: () => disegnaBottino(ctx, b) });
  for (const p of mondo.proiettili) if (inquadrato(p.x, p.y) && visibile(p.x, p.y)) el.push({ y: p.y, d: () => disegnaProiettile(ctx, p) });
  for (const b of mondo.granate) if (inquadrato(b.x, b.y) && visibile(b.x, b.y)) el.push({ y: b.y, d: () => disegnaGranata(ctx, b) });
  for (const q of mondo.particelle) if (inquadrato(q.x, q.y) && visibile(q.x, q.y)) el.push({ y: q.y, d: () => disegnaParticella(ctx, q) });
  el.sort((a, b) => a.y - b.y);
  for (const e of el) e.d();
  disegnaDecorazioniAria(ctx, mappa, stato.tempo, inquadrato);

  // lampi delle esplosioni, barre vita dei rivali feriti, scritte volanti
  const espVisibili = mondo.esplosioni.filter((e) => inquadrato(e.x, e.y) && visibile(e.x, e.y));
  for (const e of espVisibili) disegnaEsplosione(ctx, e);
  for (const n of nemiciVisti) {
    if (n.morto || n.comparsa < 1) continue;
    // sopra la testa: più in basso per gli insetti (la mosca vola); il boss ha la sua barra nell'HUD
    const yb = n.y - (n.insetto ? (n.vola ? altezzaMosca(n) + 32 : 40) : 122);
    if (n.boss) {
      nomeSopra(ctx, n, g, 'bold 14px system-ui, sans-serif', '#ff9a7a', 215);
      continue;
    }
    // giubbotto (azzurro) sopra la vita (rossa): si vedono solo se intaccati
    if (n.armatura > 0) {
      ctx.fillStyle = 'rgba(30, 15, 5, 0.7)';
      ctx.fillRect(n.x - 16, yb - 7, 32, 5);
      ctx.fillStyle = '#7fb6e6';
      ctx.fillRect(n.x - 15, yb - 6, 30 * (n.armatura / n.armaturaMax), 3);
    }
    if (n.vita < n.vitaMax || n.armatura > 0) {
      ctx.fillStyle = 'rgba(30, 15, 5, 0.7)';
      ctx.fillRect(n.x - 16, yb, 32, 5);
      ctx.fillStyle = '#e0533d';
      ctx.fillRect(n.x - 15, yb + 1, 30 * (n.vita / n.vitaMax), 3);
    }
    // gli antipatici hanno il nome sopra la testa, quando ti sono vicini
    if (n.speciale && !n.insetto) nomeSopra(ctx, n, g, 'italic bold 12px system-ui, sans-serif', '#ffcf8a', 140);
  }
  presentaNuovi(stato, nemiciVisti);
  // compagni: nome (e conto alla rovescia se a terra)
  for (const c of compagniVisti) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(35, 20, 8, 0.85)';
    const scritta = c.morto ? tr('{nome} · torna tra {n}', { nome: c.nome, n: Math.max(0, Math.ceil(CONFIG.coop.rinascita - c.tempoMorte)) }) : c.nome;
    ctx.strokeText(scritta, c.x, c.y - 136);
    ctx.fillStyle = c.costume.colore || '#fff6dc';
    ctx.fillText(scritta, c.x, c.y - 136);
    if (!c.morto) {
      ctx.fillStyle = 'rgba(30, 15, 5, 0.7)';
      ctx.fillRect(c.x - 16, c.y - 127, 32, 4);
      ctx.fillStyle = '#7bc043';
      ctx.fillRect(c.x - 15, c.y - 126, 30 * Math.max(0, c.vita / c.vitaMax), 2);
    }
  }
  // aiutante: nome e tempo rimasto
  for (const a of alleatiVisti) {
    if (a.morto) continue;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(35, 20, 8, 0.85)';
    ctx.strokeText(tr(a.nome), a.x, a.y - 136);
    ctx.fillStyle = '#ffe066';
    ctx.fillText(tr(a.nome), a.x, a.y - 136);
    ctx.fillStyle = 'rgba(30, 15, 5, 0.7)';
    ctx.fillRect(a.x - 20, a.y - 127, 40, 5);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(a.x - 19, a.y - 126, 38 * (a.alleato.scadenza / a.alleato.durata), 3);
  }
  // NPC: il nome quando ci passi vicino
  for (const n of npcVisti) {
    const d = Math.hypot(n.x - g.x, n.y - g.y);
    if (d > 220) continue;
    ctx.globalAlpha = Math.min(1, (220 - d) / 60);
    ctx.font = 'italic bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(35, 20, 8, 0.8)';
    ctx.strokeText(n.nome, n.x, n.y - 140);
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(n.nome, n.x, n.y - 140);
    ctx.globalAlpha = 1;
  }
  disegnaTesti(ctx, mondo);
  ctx.restore();

  // --- penombra: il giocatore, i rivali visti e le esplosioni fanno luce ---
  const luci = [{ x: g.x, y: g.y - 70, r: 100 }];
  for (const n of nemiciVisti) luci.push({ x: n.x, y: n.y - 70, r: 90 });
  for (const a of alleatiVisti) luci.push({ x: a.x, y: a.y - 70, r: 90 });
  for (const c of compagniVisti) luci.push({ x: c.x, y: c.y - 70, r: 90 });
  for (const e of espVisibili) luci.push({ x: e.x, y: e.y - 20, r: e.raggio * 1.8, forza: e.vita / e.durata });
  disegnaBuio(ctx, W, H, cam, cam.ox, cam.oy, vis, luci);
  bordiSchermo(ctx, W, H, mondo.dolore, g);
  // borsettata della signora: per un attimo tutto in bianco e nero, come nei video
  if (mondo.biancoNero > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'saturation';
    ctx.globalAlpha = Math.min(1, mondo.biancoNero / 0.25);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // --- interfaccia (coordinate schermo, senza zoom) ---
  if (soloScena) return;
  const touch = input.ultimoTipo === 'touch' || input.ultimoTipo === 'pen';
  if (!stato.finita) {
    disegnaJoystick(ctx, joystick,
      touch && !aiuti.mosso ? { x: W * 0.2, y: H - 150 } : null, 'muoviti');
    disegnaJoystick(ctx, joyMira,
      touch && !aiuti.sparato ? { x: W * 0.8, y: H - 150 } : null, 'mira e spara');
    if (input.ultimoTipo === 'pad') {
      const righe = [];
      if (!aiuti.mosso) righe.push('levetta sinistra per muoverti');
      if (!aiuti.sparato) righe.push('levetta destra mira · RT spara · RB corpo a corpo · LT granata · LB mina · X raccogli');
      righe.forEach((r, i) => suggerimento(ctx, W, H - (righe.length - 1 - i) * 44, r));
    } else if (!touch) {
      const righe = [];
      if (!aiuti.mosso) righe.push('WASD o frecce per muoverti');
      if (!aiuti.sparato) righe.push('mouse per mirare · tasto sinistro spara · tasto destro corpo a corpo · Spazio granata · Q mina');
      righe.forEach((r, i) => suggerimento(ctx, W, H - (righe.length - 1 - i) * 44, r));
    }
  }
  dentroZonaSicura(schermo, stato, (w, h) => {                 // lontano da notch e barra
    disegnaHud(ctx, w, h, stato, touch, input.ultimoTipo === 'pad');
    if (!stato.finita) disegnaPresentazione(ctx, w, stato);
  });

  if (CONFIG.debug.mostraTocchi) disegnaTocchi(ctx, input);
  if (CONFIG.debug.mostraFps) disegnaDebug(ctx, H, schermo, stat, input);
}

// Rivali di ogni tipo: scarafaggi, insetti, il boss (tagliati in due se un fendente li ha finiti)
export function disegnaNemico(ctx, n) {
  if (n.morto && n.tagliato !== undefined) return disegnaTagliato(ctx, n);
  disegnaSoloNemico(ctx, n);
}

function disegnaSoloNemico(ctx, n) {
  if (n.boss) disegnaTopo(ctx, n);
  else if (n.insetto) disegnaInsetto(ctx, n);
  else disegnaScarafaggio(ctx, n);
}

// Diviso in due da un colpo corpo a corpo: il personaggio "congelato" in piedi, tagliato lungo una linea
// inclinata all'altezza della pancia; la metà di sopra scivola lungo il taglio e cade a terra, quella di
// sotto si inclina e si affloscia. Sul taglio, il succo giallo-verde. Poi svanisce come gli altri cadaveri.
function disegnaTagliato(ctx, n) {
  const t = Math.min(1, n.tempoMorte * 2.6);
  const fine = CONFIG.nemici.durataCadavere;
  const alfa = 1 - Math.min(1, Math.max(0, (n.tempoMorte - (fine - 0.6)) / 0.6));
  if (alfa <= 0) return;
  const intero = { ...n, morto: false, lampo: 0, stordito: 0, festa: 0, velRel: 0, preavviso: false, inCarica: false, colpo: 0 };
  // dove passa il taglio (a metà del corpo) e quanto è inclinato
  const hTaglio = n.boss ? 80 : n.vola ? altezzaMosca(n) + 10 : n.insetto ? 13 : 52;
  const cx = n.x, cy = n.y - hTaglio;
  const a = n.tagliato;
  const ux = Math.cos(a), uy = Math.sin(a);               // lungo il taglio
  const nx = -uy, ny = ux;                                 // perpendicolare (verso il basso)
  const s = a > 0 ? 1 : -1;
  const L = 400;
  for (const meta of [-1, 1]) {                            // -1 = metà di sopra
    ctx.save();
    ctx.globalAlpha = alfa;
    if (meta < 0) {
      // scivola lungo il taglio, cade fino a terra e si gira
      ctx.translate(ux * s * 18 * t, Math.min(hTaglio * 0.75, 70 * t * t));
      ctx.translate(cx, cy);
      ctx.rotate(s * 0.55 * t);
      ctx.translate(-cx, -cy);
    } else {
      ctx.translate(n.x, n.y);
      ctx.rotate(-s * 0.15 * t);                           // si affloscia
      ctx.translate(-n.x, -n.y);
    }
    ctx.beginPath();                                       // semipiano dalla parte giusta del taglio
    ctx.moveTo(cx - ux * L, cy - uy * L);
    ctx.lineTo(cx + ux * L, cy + uy * L);
    ctx.lineTo(cx + ux * L + nx * L * meta, cy + uy * L + ny * L * meta);
    ctx.lineTo(cx - ux * L + nx * L * meta, cy - uy * L + ny * L * meta);
    ctx.closePath();
    ctx.clip();
    disegnaSoloNemico(ctx, intero);
    // la sezione del taglio: succo
    ctx.strokeStyle = '#c6dc4a';
    ctx.lineWidth = n.insetto ? 3 : 6;
    ctx.beginPath();
    const w = n.boss ? 40 : n.insetto ? 12 : 26;
    ctx.moveTo(cx - ux * w, cy - uy * w);
    ctx.lineTo(cx + ux * w, cy + uy * w);
    ctx.stroke();
    ctx.restore();
  }
}

// Nome sopra la testa (antipatici e boss), quando sono vicini
function nomeSopra(ctx, n, g, font, colore, altezza) {
  const d = Math.hypot(n.x - g.x, n.y - g.y);
  if (d >= 480) return;
  ctx.globalAlpha = Math.min(1, (480 - d) / 80);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(35, 20, 8, 0.85)';
  const nome = tr(CONFIG.nemici.tipi[n.tipoNemico].nome);
  ctx.strokeText(nome, n.x, n.y - altezza);
  ctx.fillStyle = colore;
  ctx.fillText(nome, n.x, n.y - altezza);
  ctx.globalAlpha = 1;
}

// La prima volta che vedi un antipatico (o un gruppo di insetti) in una partita, una scheda in alto ti dice
// chi è e cosa fa. È solo di questo schermo (nel co-op ognuno vede la sua).
const DESCRIZIONI = {
  sciura: 'Ti stordisce a borsettate',
  viscido: 'Ti ruba le monete: fermalo prima che scappi!',
  bullo: 'Lancia scatoloni',
  caporale: 'Urla e rende più veloci i rivali vicini',
  dottoreLosco: 'Cura gli altri rivali: abbattilo per primo!',
  infermiera: 'Lancia cartelline. Se la ferisci si infuria',
  riccone: 'Paga altri rivali. Pieno di soldi!',
  mosca: 'Ti ronzano intorno e mordono',
  formica: 'Si portano via le monete a terra',
  topo: 'IL BOSS! Fallo sbattere contro un muro quando carica',
};
const DURATA_SCHEDA = 3.6;

function presentaNuovi(stato, visti) {
  stato.presentati ??= new Set();
  const ora = performance.now();
  if (stato.presentazione && ora - stato.presentazione.inizio < DURATA_SCHEDA * 1000) return;   // una alla volta
  stato.presentazione = null;
  const n = visti.find((x) => x.speciale && !x.morto && x.comparsa >= 1 && !stato.presentati.has(x.tipoNemico));
  if (!n) return;
  stato.presentati.add(n.tipoNemico);
  stato.presentazione = { n, tipo: n.tipoNemico, inizio: ora };
}

function disegnaPresentazione(ctx, W, stato) {
  const p = stato.presentazione;
  if (!p) return;
  const t = (performance.now() - p.inizio) / 1000;
  if (t > DURATA_SCHEDA) return;
  const entra = Math.min(1, t * 5) * Math.min(1, (DURATA_SCHEDA - t) * 4);
  const w = Math.min(360, W - 24);
  const h = 74;
  const x = (W - w) / 2;
  const y = 54 - (1 - entra) * 30;
  ctx.save();
  ctx.globalAlpha = entra;
  ctx.fillStyle = 'rgba(35, 20, 8, 0.82)';
  ctx.strokeStyle = '#ffcf8a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
  // ritratto: il personaggio vero, rimpicciolito
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, 62, h - 12, 10);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 230, 190, 0.12)';
  ctx.fillRect(x + 6, y + 6, 62, h - 12);
  const r = { ...p.n, x: 0, y: 0, verso: 1, lampo: 0, comparsa: 1, morto: false, stordito: 0 };
  ctx.translate(x + 37 - (r.boss ? 6 : 0), y + h - (r.insetto ? 22 : 4));
  const k = r.boss ? 0.36 : r.insetto ? 1.5 : 0.55;
  ctx.scale(k, k);
  disegnaNemico(ctx, { ...r, preavviso: false, inCarica: false });
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffcf8a';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(tr(CONFIG.nemici.tipi[p.tipo].nome).toUpperCase(), x + 78, y + 24);
  ctx.fillStyle = '#fff6dc';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(tr(DESCRIZIONI[p.tipo]), x + 78, y + 50, w - 86);
  ctx.restore();
}

// Vignettatura leggera + bordo rosso quando ti colpiscono o hai poca vita
let vignetta = null;
function bordiSchermo(ctx, W, H, dolore, g) {
  if (!vignetta || vignetta.w !== W || vignetta.h !== H) {
    const g2 = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
    g2.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g2.addColorStop(1, 'rgba(10, 5, 2, 0.45)');
    const g3 = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.7);
    g3.addColorStop(0, 'rgba(200, 20, 10, 0)');
    g3.addColorStop(1, 'rgba(200, 20, 10, 0.7)');
    vignetta = { w: W, h: H, scura: g2, rossa: g3 };
  }
  ctx.fillStyle = vignetta.scura;
  ctx.fillRect(0, 0, W, H);
  const poca = !g.morto && g.vita < g.vitaMax * 0.3 ? 0.35 + Math.sin(performance.now() / 180) * 0.15 : 0;
  const rosso = Math.max(dolore * 0.8, poca);
  if (rosso > 0.01) {
    ctx.globalAlpha = Math.min(1, rosso);
    ctx.fillStyle = vignetta.rossa;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}

function suggerimento(ctx, W, H, testo) {
  testo = tr(testo);
  ctx.font = 'bold 16px system-ui, sans-serif';
  const w = ctx.measureText(testo).width + 28;
  ctx.fillStyle = 'rgba(40, 25, 10, 0.75)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - w / 2, H - 70, w, 36, 18);
  ctx.fill();
  ctx.fillStyle = '#f3e6c8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(testo, W / 2, H - 52);
}

function disegnaTocchi(ctx, input) {
  let n = 1;
  for (const t of input.puntatori.values()) {
    ctx.strokeStyle = 'rgba(40, 120, 40, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(t.inizioX, t.inizioY);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.fillStyle = 'rgba(120, 200, 60, 0.35)';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d3a12';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n++), t.x, t.y);
  }
}

// In basso a sinistra, per non coprire l'HUD
function disegnaDebug(ctx, H, schermo, stat, input) {
  const righe = [
    `${stat.fps} fps · ${stat.ticks} tick/s`,
    `${Math.round(schermo.larghezza)}×${Math.round(H)} @${schermo.ratio}x`,
    `dita: ${input.puntatori.size}`,
  ];
  const top = H - 8 - (righe.length * 16 + 8);
  ctx.font = '12px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(8, top, 170, righe.length * 16 + 8);
  ctx.fillStyle = '#e8ffd0';
  righe.forEach((r, i) => ctx.fillText(r, 14, top + 4 + i * 16));
}
