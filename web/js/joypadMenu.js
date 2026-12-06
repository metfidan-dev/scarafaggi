// Menu col joypad: croce o levetta sinistra spostano la selezione tra i pulsanti visibili (verso il più
// vicino in quella direzione), A preme, B torna indietro (il pulsante "◀ Indietro" o "Riprendi" se c'è).
// I menu si ricostruiscono a ogni scelta: la selezione torna sul pulsante più vicino a dov'era.

const SELEZIONABILI = 'button:not(:disabled), input, select';
const CLASSE = 'pad-scelto';
const RIPETI_DOPO = 0.38;           // tenendo premuta una direzione: primo scatto, poi uno ogni...
const RIPETI_OGNI = 0.13;

let scelto = null;
let ultimoCentro = null;
let schermataPrima = null;
let direzionePrima = null;
let attesa = 0;

const centro = (e) => {
  const r = e.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const visibile = (e) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
};

function seleziona(e) {
  if (scelto && scelto !== e) scelto.classList.remove(CLASSE);
  scelto = e;
  if (!e) return;
  e.classList.add(CLASSE);
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  ultimoCentro = centro(e);
}

// il candidato migliore in una direzione. Su/giù: la riga più vicina, e in quella il pulsante più allineato.
// Destra/sinistra: prima quelli sulla stessa riga, il più vicino; se non ce ne sono, il più vicino in diagonale.
function prossimo(elenco, da, dir) {
  const c = centro(da);
  const alto = da.getBoundingClientRect().height;
  const candidati = [];
  for (const e of elenco) {
    if (e === da) continue;
    const p = centro(e);
    const dx = p.x - c.x, dy = p.y - c.y;
    const avanti = dx * dir.x + dy * dir.y;
    if (avanti <= 4) continue;
    candidati.push({ e, avanti, lato: Math.abs(dx * dir.y - dy * dir.x) });
  }
  if (!candidati.length) return null;
  const minimo = (lista, f) => lista.reduce((a, b) => (f(b) < f(a) ? b : a));
  if (dir.y) {
    const riga = Math.min(...candidati.map((k) => k.avanti));
    return minimo(candidati.filter((k) => k.avanti <= riga + 14), (k) => k.lato).e;
  }
  const stessaRiga = candidati.filter((k) => k.lato < alto * 0.6);
  if (stessaRiga.length) return minimo(stessaRiga, (k) => k.avanti).e;
  return minimo(candidati, (k) => k.avanti + k.lato * 2).e;
}

// Una volta per passo, solo quando si usa il joypad. appena = tasti premuti adesso (A, B, Su, ...).
// schermata = nome di quella aperta: se cambia si riparte dal pulsante principale.
export function navigaMenu(radice, input, appena, dt, schermata) {
  if (!radice.classList.contains('visibile')) { seleziona(null); return; }
  if (schermata !== schermataPrima) { schermataPrima = schermata; ultimoCentro = null; seleziona(null); }
  const elenco = [...radice.querySelectorAll(SELEZIONABILI)].filter(visibile);
  if (!elenco.length) return;
  // menu ricostruito (o appena aperto): il pulsante più vicino a dov'era la selezione, se no il primo
  if (!scelto || !radice.contains(scelto) || !visibile(scelto)) {
    let e = elenco.find((x) => x.classList.contains('grande')) || elenco.find((x) => x.tagName === 'BUTTON' && !x.classList.contains('chip')) || elenco[0];
    if (ultimoCentro) {
      let d = Infinity;
      for (const x of elenco) {
        const p = centro(x);
        const dd = Math.hypot(p.x - ultimoCentro.x, p.y - ultimoCentro.y);
        if (dd < d) { d = dd; e = x; }
      }
    }
    seleziona(e);
  } else if (!scelto.classList.contains(CLASSE)) {
    scelto.classList.add(CLASSE);
  }

  // direzione: croce o levetta (con ripetizione tenendo premuto)
  const v = input.direzionePad();
  let dir = null;
  if (Math.abs(v.x) > 0.5 || Math.abs(v.y) > 0.5) dir = Math.abs(v.x) > Math.abs(v.y) ? { x: Math.sign(v.x), y: 0 } : { x: 0, y: Math.sign(v.y) };
  const chiave = dir ? `${dir.x},${dir.y}` : null;
  let scatta = false;
  if (chiave !== direzionePrima) { scatta = !!dir; attesa = RIPETI_DOPO; }
  else if (dir) { attesa -= dt; if (attesa <= 0) { scatta = true; attesa = RIPETI_OGNI; } }
  direzionePrima = chiave;
  if (scatta) {
    const e = prossimo(elenco, scelto, dir);
    if (e) seleziona(e);
  }

  if (appena.has('A')) {
    const e = scelto;
    if (e.tagName === 'INPUT' || e.tagName === 'SELECT') e.focus();       // la Xbox apre la sua tastiera
    else e.click();
  }
  if (appena.has('B')) {
    const indietro = elenco.find((x) => /^\s*◀/.test(x.textContent)) || elenco.find((x) => x.dataset.indietro !== undefined);
    if (indietro) indietro.click();
  }
}

// si torna al mouse o al dito: niente più riquadro della selezione
export function nascondiSelezione() {
  scelto?.classList.remove(CLASSE);
}
