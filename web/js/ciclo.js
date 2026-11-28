// Game loop a passo fisso: la logica gira sempre a CONFIG.ticksAlSecondo,
// il disegno a ogni frame dello schermo (con alpha per interpolare in futuro).

import { CONFIG } from './config.js';

export function avviaCiclo({ aggiorna, disegna }) {
  const dt = 1 / CONFIG.ticksAlSecondo;
  let accumulo = 0;
  let ultimo = performance.now();
  let fermo = false;

  // FPS reali misurati su mezzo secondo
  const stat = { fps: 0, ticks: 0 };
  let frameConta = 0;
  let tickConta = 0;
  let statInizio = ultimo;

  function frame(ora) {
    if (fermo) return;
    let trascorso = (ora - ultimo) / 1000;
    ultimo = ora;
    if (trascorso > CONFIG.maxRecupero) trascorso = CONFIG.maxRecupero;

    accumulo += trascorso;
    while (accumulo >= dt) {
      aggiorna(dt);
      accumulo -= dt;
      tickConta++;
    }

    disegna(accumulo / dt, stat);

    frameConta++;
    if (ora - statInizio >= 500) {
      const sec = (ora - statInizio) / 1000;
      stat.fps = Math.round(frameConta / sec);
      stat.ticks = Math.round(tickConta / sec);
      frameConta = 0;
      tickConta = 0;
      statInizio = ora;
    }
    requestAnimationFrame(frame);
  }

  // In background il browser ferma rAF: al ritorno ripartiamo senza "salto" di tempo
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      ultimo = performance.now();
      accumulo = 0;
    }
  });

  requestAnimationFrame((t) => { ultimo = t; statInizio = t; frame(t); });
  return { ferma: () => { fermo = true; } };
}
