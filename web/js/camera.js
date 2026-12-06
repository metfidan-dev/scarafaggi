// Camera che segue il giocatore con morbidezza, senza uscire troppo dalla mappa.
// Lo zoom dipende dal lato corto dello schermo: verticale e orizzontale si vedono uguali.
// scossa (0..1): tremolio dello schermo (esplosioni, colpi subiti), cala da sola.

import { CONFIG } from './config.js';

const limita = (v, min, max) => (max < min ? (min + max) / 2 : Math.max(min, Math.min(max, v)));

export function creaCamera() {
  return { x: 0, y: 0, zoom: 1, pronta: false, scossa: 0, ox: 0, oy: 0 };
}

export function aggiornaCamera(cam, bersaglio, schermo, dt, mappa) {
  const C = CONFIG.camera;
  // una mappa può chiedere uno zoom suo (es. il Percorso vede più lontano) e un anticipo in avanti
  const lato = mappa.latoCortoVisibile || C.latoCortoVisibile;
  cam.zoom = Math.min(C.zoomMax, Math.min(schermo.larghezza, schermo.altezza) / lato);
  // dimensioni visibili in pixel di MONDO
  const W = schermo.larghezza / cam.zoom;
  const H = schermo.altezza / cam.zoom;
  const margine = mappa.margine ?? 30;               // (il regista lo allarga per seguire chi vola fuori dal mondo)
  const anticipo = mappa.anticipo ? (bersaglio.verso || 1) * mappa.anticipo : 0;
  // si inquadra il busto, non i piedi
  const tx = limita(bersaglio.x + anticipo - W / 2, -margine, mappa.larghezza + margine - W);
  const ty = limita(bersaglio.y - 60 - H / 2, -CONFIG.mappa.altezzaMuri - margine, mappa.altezza + margine - H);
  if (!cam.pronta) {
    cam.x = tx;
    cam.y = ty;
    cam.pronta = true;
  } else {
    const k = Math.min(1, C.morbidezza * dt);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
  }
  // scossa
  cam.scossa = Math.max(0, cam.scossa - dt * 2.2);
  const s = cam.scossa * cam.scossa * C.scossaMax;
  cam.ox = (Math.random() * 2 - 1) * s;
  cam.oy = (Math.random() * 2 - 1) * s;
}

// Da punto sullo schermo (pixel CSS) a punto nel mondo
export function schermoAMondo(cam, x, y) {
  return { x: cam.x + x / cam.zoom, y: cam.y + y / cam.zoom };
}
