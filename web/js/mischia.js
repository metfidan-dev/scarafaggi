// Armi corpo a corpo: mazza chiodata (di partenza: botta e stordimento), spada, spada laser (rimbalza via
// i colpi dei rivali). Un fendente colpisce tutti i rivali davanti a te, dentro un arco e una portata.
// Chi muore per un fendente viene TAGLIATO IN DUE: colpisci() segna c.tagliato (inclinazione del taglio),
// e render.js lo disegna in due metà che si separano. Parametri in CONFIG.mischia.
// Su PC: tasto destro del mouse (tenuto = colpi di fila) o R. Telefono: pulsante sopra la granata.

import { CONFIG } from './config.js';
import { colpisci } from './combattimento.js';
import { aggiungiBriciole } from './particelle.js';
import { aggiungiTesto } from './testi.js';
import { suono } from './audio.js';

export const TIPI_MISCHIA = ['mazza', 'spada', 'laser'];

// g.direzioneMischia: dove colpire se non stai mirando (l'ultima direzione di mira o di marcia)
export function aggiornaMischia(mondo, g, cmd, dt) {
  g.attesaMischia = Math.max(0, (g.attesaMischia || 0) - dt);
  g.colpoMischia = Math.max(0, (g.colpoMischia || 0) - dt);
  if (cmd.mira) g.direzioneMischia = cmd.mira;
  else if (cmd.dir && Math.hypot(cmd.dir.x, cmd.dir.y) > 0.3) {
    const m = Math.hypot(cmd.dir.x, cmd.dir.y);
    g.direzioneMischia = { x: cmd.dir.x / m, y: cmd.dir.y / m };
  }
  if (g.morto || !cmd.mischia || g.attesaMischia > 0 || !g.mischia) return;
  fendente(mondo, g);
}

function fendente(mondo, g) {
  const M = CONFIG.mischia[g.mischia];
  const dir = g.direzioneMischia || { x: g.verso || 1, y: 0 };
  g.attesaMischia = M.cadenza;
  g.colpoMischia = M.durata;
  g.latoMischia = -(g.latoMischia || 1);                   // un colpo da destra, uno da sinistra
  const a0 = Math.atan2(dir.y, dir.x);
  g.angoloMischia = a0;                                    // (disegno) verso dove va il fendente
  if (Math.abs(dir.x) > 0.15) g.verso = Math.sign(dir.x);
  g.versoMischia = g.verso;
  let colpiti = 0;
  for (const n of mondo.nemici) {
    if (n.morto || n.comparsa < 1) continue;
    const dx = n.x - g.x, dy = n.y - g.y;
    const d = Math.hypot(dx, dy);
    if (d > M.portata + (n.raggio || CONFIG.giocatore.raggio)) continue;
    let da = Math.atan2(dy, dx) - a0;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > M.arco && d > (n.raggio || CONFIG.giocatore.raggio) + 6) continue;   // (attaccati: sempre)
    colpiti++;
    // il taglio è inclinato a seconda del verso del fendente
    colpisci(mondo, n, M.danno, dx || dir.x, dy || dir.y, {
      spinta: M.spinta, autore: g, taglio: g.latoMischia * (0.35 + Math.random() * 0.35),
    });
    if (M.stordimento && !n.morto) n.stordito = Math.max(n.stordito || 0, M.stordimento);
  }
  // la spada laser rimbalza via i colpi dei rivali che le passano davanti
  let respinti = 0;
  if (M.respinge) {
    mondo.proiettili = mondo.proiettili.filter((p) => {
      if (p.squadra !== 'nemici' || p.tipo === 'nube') return true;
      const dx = p.x - g.x, dy = p.y - g.y;
      const d = Math.hypot(dx, dy);
      if (d > M.portata + 20) return true;
      let da = Math.atan2(dy, dx) - a0;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) > M.arco + 0.3) return true;
      respinti++;
      aggiungiBriciole(mondo, p.x, p.y, p.h || 50, '#ffd0ff', 5, 160);
      return false;
    });
  }
  if (respinti) aggiungiTesto(mondo, 'PARATO!', g.x, g.y - 40, '#ffb8ff');
  // suoni: fendente a vuoto o colpo andato a segno (per gli altri giocatori lo ricava sincro.js)
  if (g.mischia === 'laser') suono('laser', g);
  else suono('fendente', g);
  if (colpiti) suono(g.mischia === 'mazza' ? 'tonfo' : 'taglio', g, 0.05);
}
