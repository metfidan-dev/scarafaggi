// Numeri identificativi unici per gli oggetti del mondo (servono al co-op per riconoscerli
// da un'istantanea all'altra).
let prossimo = 1;
export function nuovoUid() {
  return prossimo++;
}
