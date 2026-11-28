// Esplosioni (razzi e granate) e granate in volo.
// Il danno cala col raggio e i muri riparano (serve linea di vista dal centro dell'esplosione).

import { CONFIG } from './config.js';
import { lineaLibera, primoMuro, dentroImpronta } from './collisioni.js';
import { colpisci } from './combattimento.js';
import { bruciatura, fumo, fiamme } from './splatter.js';
import { aggiungiBriciole } from './particelle.js';
import { suono } from './audio.js';
import { nuovoUid } from './uid.js';
import { festeggia } from './festa.js';
import { scuotiNpc } from './npc.js';

export function esplodi(mondo, x, y, { raggio, danno }, autore) {
  const E = CONFIG.esplosioni;
  const muri = mondo.mappa.muri;
  mondo.esplosioni.push({ uid: nuovoUid(), x, y, raggio, vita: 0.35, durata: 0.35 });

  let rivaliFattiFuori = 0;
  for (const c of [...mondo.giocatori, ...mondo.alleati, ...mondo.nemici]) {
    if (c.morto || c.comparsa < 1) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d > raggio + CONFIG.giocatore.raggio) continue;
    if (!lineaLibera(x, y, c.x, c.y, muri)) continue;
    const vicino = 1 - Math.max(0, d - CONFIG.giocatore.raggio) / raggio;   // 1 al centro, 0 al bordo
    let dmg = danno * (0.25 + 0.75 * vicino);
    if (c === autore) dmg *= E.autoDanno;
    else if (c.squadra === 'giocatore' && autore?.squadra === 'nemici') dmg *= CONFIG.nemici.dannoSulGiocatore;
    colpisci(mondo, c, dmg, c.x - x || 0.1, c.y - y, { spinta: E.spinta * vicino, esplosivo: true, autore });
    if (c.morto && c.squadra === 'nemici') rivaliFattiFuori++;
  }
  scuotiNpc(mondo, x, y, raggio);                  // gli NPC non si fanno male: restano storditi
  // colpo grosso: chi l'ha fatta esplodere festeggia (dopo il botto)
  if (rivaliFattiFuori >= CONFIG.festa.uccisiEsplosione) festeggia(mondo, autore, CONFIG.festa.ritardo);
  for (const o of mondo.ostacoli) {
    if (Math.hypot(o.x - x, o.y - y) < raggio + o.r) o.colpito = 0.4;
  }
  // mine vicine: scoppiano a catena (con un attimo di ritardo, più bello)
  for (const m of mondo.mine) {
    if (m.innesco === undefined && Math.hypot(m.x - x, m.y - y) < raggio) m.innesco = 0.12;
  }

  bruciatura(mondo, x, y, raggio * 0.5);
  fiamme(mondo, x, y, 20, 18, 260);
  fumo(mondo, x, y, 25, 10, 2.2);
  aggiungiBriciole(mondo, x, y, 10, '#5a4a3a', 10, 260);
  suono('esplosione', { x, y });

  // scossa dello schermo: più forte se è vicina al giocatore
  const g = mondo.giocatore;
  const vicinanza = Math.max(0, 1 - Math.hypot(g.x - x, g.y - y) / 700);
  mondo.scossa = Math.max(mondo.scossa, 0.25 + vicinanza * 0.75);
}

export function aggiornaEsplosioni(mondo, dt) {
  mondo.esplosioni = mondo.esplosioni.filter((e) => (e.vita -= dt) > 0);
}

// ---------- granate ----------

// Lancia una granata da (autore) verso il punto a terra (tx, ty)
export function lanciaGranata(mondo, autore, tx, ty) {
  const G = CONFIG.granate;
  let dx = tx - autore.x;
  let dy = ty - autore.y;
  let d = Math.hypot(dx, dy);
  if (d < 1) { dx = autore.verso; dy = 0; d = 1; }
  const distanza = Math.min(d, G.gittataMax);
  // velocità tale da arrivare più o meno lì (contando anche i rimbalzi)
  const v = distanza / 1.05;
  mondo.granate.push({
    uid: nuovoUid(),
    x: autore.x + (dx / d) * 20,
    y: autore.y + (dy / d) * 20,
    h: 55,
    vx: (dx / d) * v,
    vy: (dy / d) * v,
    vh: 260,
    miccia: G.miccia,
    rot: 0,
    autore,
  });
  suono('lancio', autore);
}

export function aggiornaGranate(mondo, dt) {
  const muri = mondo.mappa.muri;
  const g = CONFIG.particelle.gravita;
  mondo.granate = mondo.granate.filter((b) => {
    b.miccia -= dt;
    if (b.miccia <= 0) {
      esplodi(mondo, b.x, b.y, CONFIG.granate.esplosione, b.autore);
      return false;
    }
    // rimbalzo sui muri: si prova a muovere separatamente in x e in y
    const nx = b.x + b.vx * dt;
    const ny = b.y + b.vy * dt;
    if (primoMuro(b.x, b.y, nx, b.y, muri)) b.vx *= -0.55; else b.x = nx;
    if (primoMuro(b.x, b.y, b.x, ny, muri)) b.vy *= -0.55; else b.y = ny;
    for (const o of mondo.ostacoli) {
      if (b.h < o.altezza && dentroImpronta(b.x, b.y, o, 4)) {
        b.vx *= -0.5;
        b.vy *= -0.5;
        b.x += b.vx * dt * 2;
        b.y += b.vy * dt * 2;
      }
    }
    b.rot += Math.hypot(b.vx, b.vy) * dt * 0.05;
    // salti sul pavimento
    b.vh -= g * dt;
    b.h += b.vh * dt;
    if (b.h < 0) {
      b.h = 0;
      if (Math.abs(b.vh) > 70) suono('rimbalzo', b);
      b.vh = Math.abs(b.vh) > 70 ? -b.vh * 0.4 : 0;
      b.vx *= 0.6;
      b.vy *= 0.6;
    }
    return true;
  });
}
