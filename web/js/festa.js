// "LÜLÜLÜLÜ!": il trillo di festa degli scarafaggi (il marchio dei loro video).
// Scatta DOPO un colpo andato a segno: tana chiusa col C4, più rivali fatti fuori da
// un'esplosione, ondata superata, vittoria. Mai nel momento in cui si lancia/innesca la bomba.
// Durante la festa il personaggio alza la testa, apre la bocca e fa vibrare la lingua (disegno).

import { CONFIG } from './config.js';
import { suono } from './audio.js';
import { aggiungiTesto } from './testi.js';

// ritardo: secondi prima che parta (così si sente dopo il botto, non sopra)
export function festeggia(mondo, g, ritardo = 0) {
  if (!g || g.morto || !mondo.giocatori.includes(g)) return false;     // solo i giocatori (non Rino)
  if ((g.attesaFesta || 0) > 0 || g.festaIn !== undefined) return false;
  g.festaIn = ritardo;
  g.attesaFesta = CONFIG.festa.attesa;
  return true;
}

// Tutti i giocatori vivi, un po' sfasati: in co-op diventa un coro
export function festeggiaTutti(mondo, ritardo = 0) {
  mondo.giocatori.forEach((g, i) => festeggia(mondo, g, ritardo + i * 0.18 + Math.random() * 0.08));
}

export function aggiornaFeste(mondo, dt) {
  for (const g of mondo.giocatori) {
    g.attesaFesta = Math.max(0, (g.attesaFesta || 0) - dt);
    g.festa = Math.max(0, (g.festa || 0) - dt);
    if (g.festaIn === undefined) continue;
    g.festaIn -= dt;
    if (g.festaIn > 0) continue;
    g.festaIn = undefined;
    if (g.morto) continue;
    g.festa = CONFIG.festa.durata;
    suono('lululu', g);
    // di lato alla testa, come un fumetto (sopra c'è spesso il banner dell'ondata)
    aggiungiTesto(mondo, 'LÜLÜLÜLÜ!', g.x + (g.verso || 1) * 75, g.y, '#ffe14d', undefined, true);
  }
}
