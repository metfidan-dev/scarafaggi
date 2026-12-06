// Tocchi/mouse (Pointer Events) e tastiera.
// input.puntatori: Map id -> { id, x, y, inizioX, inizioY, tipo, preso }
// input.ascoltatori: controlli (es. joystick) con giu/muovi/su(puntatore);
//   il primo che risponde true a giu() "prende" quel dito fino al rilascio.

const TASTI_GIOCO = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'KeyM', 'KeyQ', 'KeyP', 'Escape', 'Enter', 'KeyF', 'KeyG',
  'KeyJ', 'KeyK', 'KeyX',                     // Percorso: sparare
  'KeyR',                                     // arma corpo a corpo (come il tasto destro)
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7',   // Sfida a turni: scelta dell'arma
]);

export function creaInput(canvas, { alPrimoTocco } = {}) {
  const input = {
    puntatori: new Map(),
    tasti: new Set(),          // tasti tenuti giù adesso
    appenaPremuti: new Set(),  // tasti premuti da consumare una volta (li svuota main.js)
    ascoltatori: [],
    // ultimo dispositivo usato: decide quali suggerimenti mostrare
    ultimoTipo: matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse',
    // mouse seguito anche senza clic (per mirare su PC); destro = tasto destro tenuto (corpo a corpo)
    mouse: { x: 0, y: 0, presente: false, premuto: false, destro: false },
  };
  let primo = true;

  function posizione(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    input.ultimoTipo = e.pointerType;
    if (primo) { primo = false; alPrimoTocco?.(e.pointerType); }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* puntatore non catturabile: pazienza */ }
    const p = posizione(e);
    if (e.pointerType === 'mouse') {
      input.mouse.x = p.x;
      input.mouse.y = p.y;
      input.mouse.presente = true;
      if (e.button === 0) input.mouse.premuto = true;
      input.mouse.destro = (e.buttons & 2) !== 0;
      if (e.button === 2) return;              // il destro serve solo per il corpo a corpo (niente joystick/pulsanti)
    }
    const t = { id: e.pointerId, x: p.x, y: p.y, inizioX: p.x, inizioY: p.y, tipo: e.pointerType, preso: null };
    input.puntatori.set(e.pointerId, t);
    for (const a of input.ascoltatori) {
      if (a.giu?.(t)) { t.preso = a; break; }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = posizione(e);
    if (e.pointerType === 'mouse') {
      input.mouse.x = p.x;
      input.mouse.y = p.y;
      input.mouse.presente = true;
      input.mouse.destro = (e.buttons & 2) !== 0;   // (premuto o lasciato mentre l'altro è giù)
      if (input.ultimoTipo === 'touch') input.ultimoTipo = 'mouse';
    }
    const t = input.puntatori.get(e.pointerId);
    if (!t) return;
    t.x = p.x;
    t.y = p.y;
    t.preso?.muovi?.(t);
  });

  const fine = (e) => {
    if (e.pointerType === 'mouse') {
      input.mouse.premuto = (e.buttons & 1) !== 0;
      input.mouse.destro = (e.buttons & 2) !== 0;
    }
    const t = input.puntatori.get(e.pointerId);
    if (!t) return;
    t.preso?.su?.(t);
    input.puntatori.delete(e.pointerId);
  };
  canvas.addEventListener('pointerup', fine);
  canvas.addEventListener('pointercancel', fine);

  // Niente menu contestuale (pressione lunga) né zoom con doppio tocco
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // Tastiera (e.code = posizione fisica del tasto, indipendente dal layout).
  // Mentre si scrive in un campo (nome, codice della partita) i tasti sono del campo, non del gioco:
  // altrimenti lettere come W, A, S, D, M, P e lo spazio non si possono scrivere.
  const staScrivendo = (e) => {
    const el = e.target;
    return el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
  };
  window.addEventListener('keydown', (e) => {
    if (!TASTI_GIOCO.has(e.code) || staScrivendo(e)) return;
    e.preventDefault();
    input.tasti.add(e.code);
    if (!e.repeat) input.appenaPremuti.add(e.code);
    input.ultimoTipo = 'tastiera';
  });
  window.addEventListener('keyup', (e) => input.tasti.delete(e.code));
  // Se la finestra perde il fuoco i keyup non arrivano: evita tasti "incastrati"
  window.addEventListener('blur', () => {
    input.tasti.clear();
    input.mouse.premuto = false;
    input.mouse.destro = false;
  });

  // Direzione da WASD/frecce, lunghezza massima 1 (in diagonale non si va più veloci)
  input.direzioneTastiera = () => {
    const k = input.tasti;
    let x = 0, y = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y -= 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
    const m = Math.hypot(x, y);
    return m > 0 ? { x: x / m, y: y / m } : { x: 0, y: 0 };
  };

  return input;
}
