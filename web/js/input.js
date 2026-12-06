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
      if (input.ultimoTipo === 'touch' || input.ultimoTipo === 'pad') input.ultimoTipo = 'mouse';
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

  // Joypad (Gamepad API, mappatura "standard": Xbox, PlayStation, la maggior parte dei controller).
  // Edge sulla Xbox di solito usa il controller come puntatore del mouse: questo gli chiede di passarlo al gioco.
  try { if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad'; } catch { /* non si può: pazienza */ }
  // nomi dei tasti nell'ordine della mappatura standard
  const NOMI_PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'Su', 'Giu', 'Sinistra', 'Destra'];
  input.pad = { presente: false, sx: { x: 0, y: 0 }, dx: { x: 0, y: 0 }, lt: 0, rt: 0, tenuti: new Set() };
  input.appenaPad = new Set();     // tasti del joypad premuti da consumare una volta (li svuota main.js)
  // levetta con zona morta: sotto il 20% vale zero, poi riparte da zero fino a 1
  const levetta = (x, y) => {
    const m = Math.hypot(x, y);
    if (m < 0.2) return { x: 0, y: 0 };
    const k = Math.min(1, (m - 0.2) / 0.75) / m;
    return { x: x * k, y: y * k };
  };
  input.leggiPad = () => {
    const P = input.pad;
    const pad = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.buttons.length >= 12);
    if (!pad) {
      if (P.presente) Object.assign(P, { presente: false, sx: { x: 0, y: 0 }, dx: { x: 0, y: 0 }, lt: 0, rt: 0, tenuti: new Set() });
      return;
    }
    P.presente = true;
    const valore = (i) => pad.buttons[i]?.value ?? (pad.buttons[i]?.pressed ? 1 : 0);
    const tenuti = new Set();
    NOMI_PAD.forEach((n, i) => {
      const giu = i === 6 || i === 7 ? valore(i) > 0.4 : !!pad.buttons[i]?.pressed;
      if (giu) tenuti.add(n);
    });
    for (const n of tenuti) if (!P.tenuti.has(n)) input.appenaPad.add(n);
    P.tenuti = tenuti;
    P.sx = levetta(pad.axes[0] || 0, pad.axes[1] || 0);
    P.dx = levetta(pad.axes[2] || 0, pad.axes[3] || 0);
    P.lt = valore(6);
    P.rt = valore(7);
    // si usa il joypad: suggerimenti e comandi passano a lui (il mouse fermo non conta più)
    if (tenuti.size || Math.hypot(P.sx.x, P.sx.y) > 0.4 || Math.hypot(P.dx.x, P.dx.y) > 0.4) {
      if (input.ultimoTipo !== 'pad') { input.ultimoTipo = 'pad'; input.mouse.presente = false; input.mouse.premuto = false; }
    }
  };
  // movimento dal joypad: levetta sinistra, o la croce
  input.direzionePad = () => {
    const P = input.pad;
    if (!P.presente) return { x: 0, y: 0 };
    if (P.sx.x || P.sx.y) return P.sx;
    const t = P.tenuti;
    const x = (t.has('Destra') ? 1 : 0) - (t.has('Sinistra') ? 1 : 0);
    const y = (t.has('Giu') ? 1 : 0) - (t.has('Su') ? 1 : 0);
    const m = Math.hypot(x, y);
    return m > 0 ? { x: x / m, y: y / m } : { x: 0, y: 0 };
  };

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
