// Tutti i parametri di bilanciamento e debug in un solo posto.

export const CONFIG = {
  // Logica a passo fisso: aggiornamenti al secondo, indipendenti dal refresh dello schermo
  ticksAlSecondo: 60,
  // Se il telefono si blocca (es. tab in background), non recuperare più di così (secondi)
  maxRecupero: 0.25,

  // Risoluzione: oltre 2x il telefono lavora tanto per una differenza che non si vede
  maxPixelRatio: 2,

  // Mappa a stanze (la pianta è in mappa.js). Muri in vista 3/4: si vede la cima e la faccia sud.
  mappa: {
    altezzaMuri: 60,           // quanto "si alzano" i muri sullo schermo (più alti = coprono di più chi sta dietro)
    spessoreMuri: 22,
    cellaNavigazione: 40,      // griglia con cui i rivali trovano la strada
    // il pavimento è pre-disegnato a questa risoluzione (più nitido), ma senza superare maxPixelPavimento
    dettaglioPavimento: 1.6,
    maxPixelPavimento: 9e6,
    colori: {
      cima: '#4a3626',
      cimaLuce: '#6a5038',
      carta: '#ddd2ab',
      righe: '#d1c497',
      battiscopa: '#7a5233',
    },
  },

  // Visione limitata: i muri bloccano la vista, fuori dalla vista è penombra e i rivali non si vedono
  visione: {
    raggio: 560,               // fin dove si vede (pixel di mondo)
    sfumatura: 0.35,           // parte finale del raggio che sfuma nel buio
    buio: 0.8,                 // quanto è scura la penombra (0 = niente, 1 = nero)
    raggi: 72,                 // precisione del calcolo (raggi base, più quelli verso gli spigoli)
  },

  giocatore: {
    velocita: 230,             // pixel/secondo a joystick pieno
    accelerazione: 12,         // più alto = più scattante, più basso = più "pattina"
    raggio: 18,                // ingombro sul pavimento (collisione coi muri e coi colpi)
    scala: 0.95,               // dimensione del disegno
    vita: 20,
    curaFineOndata: 8,         // vita recuperata a ogni ondata superata
    armaturaMax: 30,           // punti massimi del giubbotto antiproiettile
    // se non ti colpiscono per un po', recuperi vita piano piano (ma solo fino a una parte)
    rigenera: { dopo: 5, ogni: 1.5, finoA: 0.6 },
  },

  // Modalità "Percorso": piattaforme 2D di lato (percorso.js, livelli.js, disegnoPercorso.js)
  percorso: {
    piastrella: 64,            // pixel di mondo per carattere del livello
    latoCortoVisibile: 640,    // zoom: si vede più mondo che nelle altre modalità
    anticipo: 110,             // la camera guarda un po' avanti, dove stai correndo
    gravita: 2600,
    saltoVelocita: 1050,       // salto pieno: circa 3 piastrelle e mezzo
    taglioSalto: 0.45,         // se molli il salto mentre sali, sali meno (salto corto)
    coyote: 0.1,               // secondi in cui puoi ancora saltare dopo essere uscito dal bordo
    bufferSalto: 0.12,         // salto premuto poco prima di toccare terra: vale lo stesso
    cadutaMax: 1300,
    corsa: 320,                // velocità massima in orizzontale
    accelTerra: 2600,
    accelAria: 1700,
    frenata: 3200,             // quanto in fretta si ferma a terra quando molli
    ingombro: { mezzaLarghezza: 15, altezza: 92 },
    cuori: 3,                  // colpi che puoi prendere prima di perdere una vita
    cuoriMax: 5,
    vite: 3,
    bricioleVita: 50,          // ogni tot briciole d'oro: una vita in più
    invulnerabile: 1.4,        // secondi di lampeggio dopo un colpo (non ti fanno male)
    rimbalzoSchiaccia: 680,    // rimbalzo quando salti in testa a un rivale (di più se tieni il salto)
    sparo: { cadenza: 0.26, velocita: 760, durata: 0.6, danno: 1 },
    rivali: {
      camminatore: { vita: 2, velocita: 85 },
      pistolero: { vita: 3, pausa: [1.9, 2.8], portata: 560, altezza: 110, velocitaColpo: 430, avviso: 0.45 },
      mitragliere: { vita: 4, pausa: [2.4, 3.2], portata: 600, altezza: 110, velocitaColpo: 470, avviso: 0.55, raffica: 3, intervallo: 0.14 },
      saltatore: { vita: 2, velocita: 95, salto: 760, ogni: [0.9, 1.7] },
    },
    // piattaforme mobili ('M' nei livelli): larghe 3 piastrelle, vanno avanti e indietro
    piattaforma: { larghezza: 3, ampiezza: 2, periodo: 3.6 },
    // fornelli ('*'): ogni periodo restano accesi per "acceso" secondi; "preavviso" = fiammella blu prima
    fuoco: { periodo: 3, acceso: 1.4, preavviso: 0.6 },
    punti: { briciola: 10, rivale: 50, schiacciato: 80, traguardo: 1000, tempoBonus: 15, vitaRimasta: 300 },
  },

  // Modalità "Sfida a turni" (sfida.js, terreno.js, disegnoSfida.js, sincroSfida.js): squadre di scarafaggi
  // a turni su una mappa vista di lato che si sbriciola con le esplosioni. Online con un amico (una squadra
  // per giocatore) o a turno sullo stesso telefono. Unità: pixel di mondo, secondi.
  turni: {
    perSquadra: 3,             // scarafaggi per squadra
    colori: ['#ff6b5a', '#5aa9ff', '#8fe36a', '#ffd84a', '#d18cff'],   // maglie e nomi delle squadre
    vita: 100,
    tempoTurno: 30,            // secondi per muoversi, mirare e sparare
    ritirata: 3,               // dopo il colpo: secondi per scappare (senza sparare)
    attesaMax: 10,             // poi si aspetta che tutto si fermi (al massimo questi secondi)
    inizioTurno: 1.3,          // banner "Tocca a ..." prima di poter giocare
    larghezza: 2600, altezza: 1500,
    acqua: 1390,               // sotto c'è l'acqua del lavello: chi ci cade è fuori
    latoCortoVisibile: 700,    // zoom
    gravita: 900,              // per gli scarafaggi che cadono o volano
    camminata: 75,             // pixel al secondo
    passo: 8,                  // dislivello che si supera camminando
    salto: { vy: 330, vx: 150 },
    cadutaSicura: 470,         // atterrando più veloci di così ci si fa male...
    dannoCaduta: 0.07,         // ...tanto per ogni pixel/secondo in più
    raggio: 15,                // ingombro (per i colpi)...
    centro: 21,                // ...attorno a questo punto sopra i piedi
    altezzaCorpo: 42,
    scala: 0.56,               // grandezza del disegno degli scarafaggi
    ventoMax: 1,
    caricaPiena: 1.3,          // secondi per arrivare alla potenza massima tenendo premuto
    // Le armi: velocita = a potenza piena; vento = quanto le sposta il vento al massimo (px/s²);
    // scorta = colpi per squadra in tutta la partita (Infinity = sempre); finisce = il colpo chiude il turno
    armi: {
      lanciarazzi: { nome: 'Lanciarazzi', velocita: 980, gravita: 520, vento: 260, raggio: 58, danno: 46, spinta: 520 },
      granata: { nome: 'Granata', velocita: 760, gravita: 760, vento: 60, rimbalzo: 0.45, miccia: 3, raggio: 52, danno: 42, spinta: 470 },
      fucile: { nome: 'Fucile a pompa', colpi: 2, gittata: 900, raggio: 16, danno: 22, spinta: 300 },
      mitra: { nome: 'Mitra', proiettili: 12, intervallo: 0.07, dispersione: 0.07, gittata: 800, raggio: 7, danno: 5, spinta: 110, scorta: 3 },
      mazza: { nome: 'Mazza chiodata', portata: 38, danno: 22, spinta: 640 },
      mina: { nome: 'Mina', scorta: 2, attivazione: 2, innesco: 28, ritardo: 1, raggio: 48, danno: 38, spinta: 460 },
      ciabatta: { nome: 'Ciabatta dal cielo', scorta: 1, gittata: 1000, velocita: 1100, raggio: 82, danno: 55, spinta: 620 },
    },
  },

  // Curva d'ingresso: le prime ondate (o i primi livelli delle tane) sono più facili, poi la difficoltà
  // sale fino a quella piena all'ondata/livello 1 + rampa. Valori = come sono all'INIZIO
  // (moltiplicatori su danno, imprecisione e pausa tra le raffiche dei rivali; quantità di rivali).
  facilita: {
    rampa: 4,
    danno: 0.5,                // i rivali fanno metà danno
    imprecisione: 1.9,         // mirano quasi il doppio peggio
    pausa: 1.6,                // aspettano di più tra una raffica e l'altra
    primoColpo: 0.8,           // secondi in più prima del primo colpo
    maxInsieme: 3,             // ondate: rivali vivi insieme (a regime: ondate.maxInsieme)
    intervallo: 2.2,           // ondate: secondi tra una comparsa e l'altra
    taneMax: 4,                // tane: rivali vivi insieme (a regime: tane.maxNemici)
    taneIntervallo: 1.5,       // tane: le tane sputano più piano
    taneDifesa: 1.6,           // tane: accelerazione quando ti avvicini (a regime: tane.difesa.fattore)
  },

  // Il giubbotto (armatura) assorbe i danni prima della vita. Il veleno dello spray lo ignora.
  stimpack: { cura: 8 },
  veleno: { dps: 3, durata: 1.6, ogni: 0.3 },   // danno al secondo, durata, ogni quanto si applica
  // Chi sopravvive a un'esplosione resta stordito (occhi a spirale, stelline): i rivali non sparano
  stordimento: { durata: 1.4 },
  // Trillo di festa "LÜLÜLÜLÜ!" (festa.js): durata dell'animazione, pausa minima tra due trilli,
  // quanti rivali deve far fuori una sola esplosione per farlo partire, ritardo dopo il botto
  festa: { durata: 1.15, attesa: 3, uccisiEsplosione: 2, ritardo: 0.45 },
  // NPC (npc.js): scarafaggi del quartiere che non combattono. ogni = [min, max] secondi tra due scenette
  npc: {
    signora: { raggio: 62, occhiataccia: 0.7, durataColpo: 0.35, pausa: 2.5, stordimento: 1.8, spinta: 300 },
    marpione: { ogni: [9, 15] },
    operaio: { ogni: [12, 20] },
    capocantiere: { ogni: [6, 11] },
    dottore: { vista: 480, cura: 5, durataCura: 1.1, attesaPaziente: 20, sogliaFerito: 0.5 },
  },

  mine: {
    iniziali: 0,
    massimo: 9,                // quante se ne possono tenere in tasca
    maxPiazzate: 6,            // quante possono stare a terra insieme
    attivazione: 1.0,          // secondi prima che si armi
    raggioInnesco: 30,         // un rivale così vicino la fa scoppiare
    attesa: 0.5,               // secondi tra un piazzamento e l'altro
    esplosione: { raggio: 120, danno: 12 },
  },

  // Modalità "Chiudi le tane": vinci quando chiudi tutte le tane col C4; gli scavatori ne aprono altre
  tane: {
    iniziali: 6,               // tane aperte all'inizio (scelte a caso tra le crepe della casa)
    distanzaPartenza: 450,     // le tane iniziali non sono troppo vicine al punto di partenza
    intervalloComparsa: [7, 11], // ogni tana fa uscire un rivale ogni tot secondi (min, max)
    accelerazione: 0.06,       // a ogni livello le tane sputano rivali il 6% più spesso
    difesa: { raggio: 300, fattore: 2.5 }, // se ti avvicini, la tana sputa rivali molto più in fretta
    maxNemici: 8,              // rivali vivi al massimo contemporaneamente
    livelloOgni: 60,           // ogni quanti secondi i rivali diventano più tosti (come un'ondata)
    raggioChiusura: 75,        // il C4 chiude le tane entro questa distanza dall'esplosione
    punteggioChiusura: 200,
    bonusVittoria: 1000,
    salvadanaioVittoria: 50,   // monete extra nel salvadanaio se vinci
    scavatore: {
      primo: 25,               // secondi prima del primo scavatore
      ogni: [30, 45],          // poi uno ogni tot secondi (min, max)
      durataScavo: 12,         // secondi di scavo prima che si apra la nuova tana
      distanzaMinima: 350,     // scava lontano dal giocatore...
      distanzaTane: 160,       // ...e non attaccato a un'altra tana
    },
  },

  c4: {
    iniziali: 2,
    massimo: 6,
    attesa: 0.4,
    esplosione: { raggio: 130, danno: 14 },
    ritardoCatena: 0.12,       // detonando più cariche, scoppiano una dopo l'altra
  },

  // Negozio al frigorifero (modalità "Chiudi le tane"): ci si avvicina e si apre
  frigo: { raggio: 110 },

  // Co-op online
  coop: {
    // indirizzo del server di collegamento (Render). In locale (localhost / rete di casa) si usa
    // automaticamente ws://<stesso host>:8560
    server: 'wss://scarafaggi-coop.onrender.com',
    portaLocale: 8560,
    maxGiocatori: 5,           // tu + 4 amici
    istantaneeAlSecondo: 10,   // quante volte al secondo l'host manda la situazione
    inputAlSecondo: 15,        // quante volte al secondo gli ospiti mandano i comandi
    ripasso: 1.5,              // le parti che cambiano poco si rimandano comunque ogni tot secondi
    rinascita: 8,              // secondi da morto prima di rinascere accanto a un compagno
    vitaRinascita: 0.6,        // si rinasce con questa frazione della vita
    attesaNegozio: 40,         // ondate: secondi massimi di negozio se qualcuno non preme "pronto"
    // ogni giocatore ha la canottiera di un colore diverso per riconoscersi
    colori: ['#eee7d7', '#8fd3ff', '#ffb3c7', '#b8f28a', '#ffd77a'],
  },

  // Aiutante comprato al negozio: ti segue e spara ai rivali per un po'
  alleato: {
    nome: 'Cugino Rino',
    durata: 60,
    vita: 15,
    arma: 'mitra',
    velocita: 210,
    distanzaDalGiocatore: 110,
    imprecisione: 0.1,
    raffica: [3, 5],
    pausa: [0.6, 1.1],
  },

  punteggio: {
    combo: 2.5,                // secondi entro cui un'altra uccisione fa salire la combo
    valori: {
      teppista: 10, mitragliere: 20, bombarolo: 30, scavatore: 40,
      sciura: 25, viscido: 25, bullo: 30, caporale: 35, dottoreLosco: 40, infermiera: 30, riccone: 50, mosca: 5, formica: 5,
      topo: 500,
    },
    bonusOndata: 50,           // per ogni ondata superata (moltiplicato per il numero)
  },

  salvadanaio: {
    quota: 0.5,                // parte dei soldi raccolti in partita che resta per sempre
  },

  // Negozio tra le ondate (prezzi in monete)
  negozio: {
    stimpack: 7,
    giubbotto: { prezzo: 16, punti: 10 },
    munizioni: 8,              // due scatole per l'arma che hai in mano
    granate: { prezzo: 9, quante: 2 },
    mine: { prezzo: 9, quante: 2 },
    c4: { prezzo: 14, quante: 1 },   // solo nella modalità "Chiudi le tane"
    armi: { pistola: 12, spray: 20, mitra: 28, lanciarazzi: 40 },
    mischia: { spada: 18, laser: 45 },  // armi corpo a corpo (restano per tutta la partita)
    aiutante: 35,
  },

  // Potenziamenti permanenti (menu iniziale, si pagano col salvadanaio). costi[i] = prezzo del livello i+1
  potenziamenti: {
    vita: { nome: 'Corazza spessa', descrizione: '+4 vita massima', costi: [60, 120, 200], valore: 4 },
    giubbotto: { nome: 'Giubbotto di partenza', descrizione: '+10 giubbotto all\'inizio', costi: [80, 160, 240], valore: 10 },
    granate: { nome: 'Tasche piene', descrizione: '+1 granata all\'inizio', costi: [40, 80, 120], valore: 1 },
    mine: { nome: 'Minatore', descrizione: '+1 mina all\'inizio', costi: [40, 80, 120], valore: 1 },
    armiIniziali: { pistola: 50, spray: 80, mitra: 150, lanciarazzi: 250 },
  },

  animazione: {
    passoPerPixel: 0.05,       // velocità delle zampe rispetto allo spostamento
    durataBattito: 0.13,       // secondi a occhi chiusi quando sbatte le palpebre
    palpebraNormale: 0.45,     // 0 = occhio spalancato, 1 = chiuso
    palpebraSveglia: 0.3,      // quando corre
    palpebraAnnoiata: 0.62,    // quando sta fermo a lungo
    noiaDopo: 4,               // secondi fermo prima di annoiarsi (e grattarsi la testa)
  },

  joystick: {
    raggio: 60,                // corsa massima del pomello (pixel CSS)
    zonaMorta: 0.12,           // frazione del raggio ignorata (evita derive)
    zonaLarghezza: 0.5,        // il joystick nasce nella metà sinistra dello schermo
    segueDito: true,           // se il dito esce dal cerchio, la base lo insegue
  },

  camera: {
    morbidezza: 8,             // quanto in fretta la camera raggiunge il giocatore
    // Zoom: sul lato corto dello schermo si vedono sempre circa questi pixel di mondo,
    // così verticale e orizzontale hanno lo stesso "ingrandimento"
    latoCortoVisibile: 460,
    zoomMax: 1.3,              // sui monitor grandi non ingrandire oltre
    scossaMax: 14,             // pixel di scossa dello schermo a intensità piena (esplosioni)
  },

  // Vista 3/4: le impronte a terra (ostacoli) sono ellissi schiacciate in verticale
  prospettiva: 0.55,

  mira: {
    sogliaFuoco: 0.3,          // joystick destro: oltre questa spinta spara da solo
    altezzaSparo: 58,          // altezza da terra a cui viaggiano i proiettili (petto)
  },

  // Armi. colpi: munizioni iniziali (Infinity = illimitate).
  // munizioniDrop: colpi dell'arma lasciata da un nemico; munizioniScatola: colpi di una scatola.
  armi: {
    fionda: {
      nome: 'Fionda di briciole',
      proiettile: 'briciola',
      cadenza: 0.16,           // secondi tra un colpo e l'altro
      velocita: 620,           // pixel/secondo
      durata: 0.75,            // secondi di volo prima di cadere a terra
      dispersione: 0.07,       // radianti di imprecisione (±)
      raggio: 5,               // grandezza del proiettile (anche per le collisioni)
      danno: 1,
      bocca: 38,               // distanza dai piedi da cui parte il colpo
      colpi: Infinity,
    },
    pistola: {
      nome: 'Pistola',
      proiettile: 'pallottola',
      cadenza: 0.28,
      velocita: 900,
      durata: 0.6,
      dispersione: 0.03,
      raggio: 3,
      danno: 2,
      bocca: 38,
      bossoli: true,           // espelle bossoli che restano a terra
      colpi: 18,
      munizioniDrop: 18,
      munizioniScatola: 12,
    },
    mitra: {
      nome: 'Mitra',
      proiettile: 'pallottola',
      cadenza: 0.085,
      velocita: 950,
      durata: 0.55,
      dispersione: 0.11,
      raggio: 3,
      danno: 1,
      bocca: 56,
      bossoli: true,
      colpi: 45,
      munizioniDrop: 45,
      munizioniScatola: 30,
    },
    lanciarazzi: {
      nome: 'Lanciarazzi',
      proiettile: 'razzo',
      cadenza: 1.0,
      velocita: 430,
      durata: 1.3,             // a fine corsa il razzo esplode da solo
      dispersione: 0.02,
      raggio: 5,
      danno: 0,                // il danno lo fa l'esplosione
      esplosione: { raggio: 115, danno: 9 },
      bocca: 60,
      colpi: 4,
      munizioniDrop: 3,
      munizioniScatola: 2,
    },
    pala: {
      nome: 'Pala',            // arma da mischia degli scavatori (non si raccoglie)
      proiettile: null,
      cadenza: 0.9,
      danno: 3,
      portata: 46,
      colpi: Infinity,
    },
    spray: {
      nome: 'Spray anti-scarafaggi',
      proiettile: 'nube',      // nuvola che avvelena: attraversa i rivali e ignora i giubbotti
      cadenza: 0.06,
      velocita: 330,
      durata: 0.4,             // corto raggio
      dispersione: 0.3,
      raggio: 14,
      danno: 0,
      veleno: true,
      bocca: 36,
      colpi: 150,
      munizioniDrop: 100,
      munizioniScatola: 80,
    },
  },

  // Armi corpo a corpo (mischia.js): tasto destro del mouse (o R) / pulsante sul telefono.
  // Tutti partono con la mazza chiodata; spada e spada laser si comprano al negozio.
  // Chi muore per un colpo corpo a corpo viene TAGLIATO IN DUE (render.js).
  // portata = fin dove arriva (dai piedi); arco = metà dell'angolo colpito (radianti);
  // cadenza = secondi tra due colpi; durata = animazione del fendente
  mischia: {
    iniziale: 'mazza',
    mazza: { nome: 'Mazza chiodata', danno: 4, portata: 74, arco: 1.0, cadenza: 0.55, durata: 0.3, spinta: 330, stordimento: 0.5 },
    spada: { nome: 'Spada', danno: 6, portata: 86, arco: 0.95, cadenza: 0.38, durata: 0.22, spinta: 200 },
    laser: { nome: 'Spada laser', danno: 10, portata: 98, arco: 1.05, cadenza: 0.3, durata: 0.2, spinta: 240, respinge: true },
  },

  granate: {
    iniziali: 2,
    massimo: 9,
    miccia: 1.6,               // secondi prima di esplodere
    gittataMax: 420,           // PC: lancio verso il mouse fino a questa distanza
    gittataTouch: 300,         // telefono: lancio nella direzione di mira a questa distanza
    attesa: 0.6,               // secondi tra un lancio e l'altro
    esplosione: { raggio: 125, danno: 8 },
  },

  esplosioni: {
    autoDanno: 0.5,            // le tue esplosioni ti fanno questa frazione del danno
    spinta: 420,               // contraccolpo al centro dell'esplosione
  },

  nemici: {
    fuocoAmico: true,          // i rivali si colpiscono anche tra loro (tutti contro tutti)
    imprecisione: 0.12,        // radianti di imprecisione in più rispetto all'arma
    dannoSulGiocatore: 1,      // moltiplicatore del danno che fanno a te
    ritardoPrimoColpo: 1.2,    // secondi dopo la comparsa (o da quando ti vedono) prima di sparare
    durataCadavere: 2.6,       // secondi a zampe all'aria prima di sparire
    aggiornaPercorso: 0.3,     // ogni quanti secondi ricalcolano la strada verso di te
    // Più si va avanti, più sono tosti
    crescita: {
      vitaPerOndata: 0.1,      // +10% di vita a ogni ondata
      precisionePerOndata: 0.05, // l'imprecisione cala del 5% a ondata...
      precisioneMinima: 0.5,   // ...fino alla metà
      giubbottoDa: 4,          // dall'ondata 4 qualcuno ha il giubbotto antiproiettile
      probGiubbottoPerOndata: 0.12,
      probGiubbottoMax: 0.7,
      armaturaGiubbotto: 5,    // punti del giubbotto...
      armaturaPerOndata: 0.6,  // ...che crescono con le ondate
    },
    tipi: {
      teppista: {
        arma: 'pistola', vita: 4, velocita: 120,
        distanza: 230,         // distanza a cui preferisce stare dal giocatore
        raffica: [1, 2],       // colpi per raffica (min, max)
        pausa: [0.9, 1.7],     // secondi tra le raffiche (min, max)
        soldi: [2, 4],         // monete lasciate (min, max)
        vestiti: { colori: ['#2e6bd1', '#2f9e5b', '#d1792e'], cappellino: 0.6, occhiali: 0.15 },
      },
      mitragliere: {
        arma: 'mitra', vita: 6, velocita: 100,
        distanza: 280,
        raffica: [4, 6],
        pausa: [1.5, 2.3],
        soldi: [4, 7],
        vestiti: { colori: ['#2b2b2f', '#7d3fc4'], cappellino: 0.3, occhiali: 0.8 },
      },
      scavatore: {
        arma: 'pala', vita: 7, velocita: 125,
        distanza: 0, raffica: [1, 1], pausa: [1, 1],
        soldi: [5, 8],
        probC4: 0.5,           // spesso lascia una carica di C4
        vestiti: { colori: ['#8a5a2b', '#b5651d'], cappellino: 0, occhiali: 0, casco: 1 },
      },
      bombarolo: {
        arma: 'lanciarazzi', vita: 5, velocita: 90,
        distanza: 340,         // sta lontano: il razzo esplode anche vicino a lui
        raffica: [1, 1],
        pausa: [2.8, 3.8],
        soldi: [6, 9],
        vestiti: { colori: ['#556b2f', '#6b5a2f'], cappellino: 0, occhiali: 0.5, elmetto: 1 },
      },

      // ---- ANTIPATICI (dai personaggi degli shorts, antipatici.js): niente armi da fuoco, ognuno ha la sua mossa.
      // speciale: true = comportamento in antipatici.js; inMano = cosa tengono (disegno); costume fisso.
      sciura: {
        speciale: true, nome: 'La Sciura', inMano: 'borsetta', vita: 6, velocita: 150, soldi: [4, 7],
        costume: { maglia: 'nessuna', fiocco: '#7a1f4a', ciglia: true, collana: true, occhialiFronte: true, sprezzante: true },
        portata: 58, occhiataccia: 0.35, durataColpo: 0.35, pausa: 1.8, danno: 2, stordimento: 1.1, spinta: 320,
      },
      viscido: {
        speciale: true, nome: 'Il Viscido', inMano: null, vita: 4, velocita: 265, soldi: [3, 5],
        costume: { maglia: 'camicia', colore: '#5b2a86', catenina: true, ciuffo: true, stuzzicadenti: true, ghigno: true },
        furto: 6,              // monete che ti sfila
        fuga: 3,               // secondi di fuga prima di poter sparire (se nessuno lo vede)
        fugaMax: 8,            // dopo questi secondi sparisce comunque coi tuoi soldi
      },
      bullo: {
        speciale: true, nome: 'Il Bullo del cantiere', inMano: 'scatolaLancio', vita: 8, velocita: 95, soldi: [5, 8],
        costume: { maglia: 'canottiera', colore: '#d6cdb4', sporco: true, monociglio: true, gilet: '#ff8a1e' },
        distanza: 260, pausa: [2.0, 3.0], carica: 0.45, mani: 0.8,
        lancio: { proiettile: 'scatola', velocita: 380, durata: 3, danno: 3, raggio: 14, stordimento: 0.7 },
      },
      caporale: {
        speciale: true, nome: 'Il Caporale', inMano: 'megafono', vita: 7, velocita: 105, soldi: [5, 8],
        costume: { maglia: 'tuta', colore: '#4f5a3a', gilet: '#c8ec2a', casco: true, cascoColore: '#f4f1ea', vena: true },
        distanza: 340, ogni: [5, 7], raggioUrlo: 380, durataUrlo: 1.2,
        furia: 6,              // secondi di furia dei rivali che lo sentono...
        velocitaFuria: 1.4,    // ...più veloci...
        pausaFuria: 0.55,      // ...e meno pause tra le raffiche
      },
      dottoreLosco: {
        speciale: true, nome: 'Il Dottore losco', inMano: 'siringa', vita: 5, velocita: 175, soldi: [6, 9],
        costume: { maglia: 'camice', sporco: true, occhiaie: true, ghigno: true },
        distanza: 380, cura: 0.6, durataCura: 0.9, attesa: 1.6, soglia: 0.75, vista: 520,
        puntura: { danno: 1, portata: 46, attesa: 1.4 },   // se gli vai addosso ti punge (e avvelena)
      },
      infermiera: {
        speciale: true, nome: "L'Infermiera furiosa", inMano: 'cartelline', vita: 6, velocita: 115, soldi: [5, 8],
        costume: { maglia: 'divisa', colore: '#8ccfe0', cuffietta: true, ciglia: true },
        distanza: 240, pausa: [1.6, 2.4], raffica: 3, rafficaFuriosa: 5, intervallo: 0.18, furiosa: 5,
        lancio: { proiettile: 'cartellina', velocita: 520, durata: 0.75, danno: 1, raggio: 7 },
      },
      riccone: {
        speciale: true, nome: 'Il Riccone', inMano: 'mazzetta', vita: 10, armatura: 6, velocita: 80, soldi: [14, 20],
        costume: { maglia: 'completo', colore: '#22252e', cravatta: '#c9a227', sigaro: true, orologio: true },
        distanza: 380, ogni: [7, 9], quanti: 2, maxChiamate: 3, tipoChiamato: 'teppista',
      },
      // ---- BOSS (boss.js): arriva a caso, tanta vita, attacchi a turno; barra della vita in alto ----
      topo: {
        speciale: true, boss: true, nome: 'Sergente Sorcio', arma: 'mitra', vita: 140, velocita: 140,
        soldi: [35, 50], raggio: 26,          // (raggio = grandezza fisica)
        costume: { maglia: 'nessuna' },
        distanza: 250,
        pausa: [0.9, 1.6],                    // tra un attacco e l'altro (meno quando è infuriato)
        raffica: { durata: 1.7, ampiezza: 0.65 },          // spazzata col mitragliatore (radianti per lato)
        carica: { preavviso: 0.7, velocita: 560, durata: 0.9, danno: 5, spinta: 520, stordimento: 0.8, sbatte: 1.4 },
        granate: { quante: 3, sparpaglia: 90 },
        rinforzi: { quanti: 2, soglie: [0.66, 0.33] },     // chiama aiuto quando scende sotto queste frazioni di vita
        infuriato: 0.33,                      // sotto questa frazione: più veloce e senza pause
        stordimentoMax: 0.35,                 // le esplosioni lo stordiscono solo per poco
      },
      // ---- INSETTI: arrivano in gruppo (CONFIG.speciali.gruppi) ----
      mosca: {
        speciale: true, insetto: true, vola: true, nome: 'Mosche', vita: 1, velocita: 245, soldi: [0, 1], raggio: 11,
        costume: { maglia: 'nessuna' },
        giro: [60, 105], picchiata: [1.8, 3.2], danno: 0.6, ritirata: 0.6,
      },
      formica: {
        speciale: true, insetto: true, nome: 'Formiche', vita: 2, velocita: 150, soldi: [0, 1], raggio: 10,
        costume: { maglia: 'nessuna' },
        danno: 0.5, morsi: 1, vistaMonete: 520,
      },
    },
  },

  // Boss: dall'ondata "da" (tane: dal livello "daLivello") può arrivare a caso durante un'ondata;
  // mai in due ondate di fila; se non arriva per "garantitoOgni" ondate, arriva di sicuro. Uno alla volta.
  boss: {
    da: 5, probabilita: 0.45, garantitoOgni: 3, dopo: [0.3, 0.7],  // a che punto dell'ondata (frazione dei rivali usciti)
    daLivello: 3, probLivello: 0.5,         // tane: a ogni nuovo livello, da questo in poi
    vitaPerGiocatore: 0.5,                  // co-op: +50% di vita per ogni giocatore in più
  },

  // Antipatici e insetti: da quale ondata (o livello delle tane) possono comparire, e quanto spesso
  // prendono il posto di un rivale normale. Gli insetti escono in gruppo, a uno a uno (sfasati).
  speciali: {
    da: { sciura: 2, formica: 2, mosca: 3, viscido: 3, bullo: 4, infermiera: 4, dottoreLosco: 5, caporale: 5, riccone: 6 },
    probabilita: 0.16,         // dall'ondata in cui il primo è sbloccato...
    probPerOndata: 0.03,       // ...cresce di tanto a ondata...
    probMax: 0.4,              // ...fino a questo
    maxVivi: 1,                // antipatici dello stesso tipo vivi insieme (gli insetti: gruppi)
    maxGruppi: 2,              // gruppi di insetti dello stesso tipo insieme
    gruppi: { mosca: 3, formica: 5 },
    sfasamento: 0.35,          // gli insetti di un gruppo escono uno dopo l'altro
  },

  ondate: {
    primaPausa: 2.5,           // secondi prima della prima ondata
    pausaTra: 2.5,             // secondi tra la chiusura del negozio e l'ondata successiva
    attesaNegozio: 1.8,        // secondi dopo l'ondata superata prima che si apra il negozio
    base: 3,                   // nemici della prima ondata
    incremento: 2,             // nemici in più a ogni ondata
    maxInsieme: 6,             // massimo di nemici vivi contemporaneamente
    intervalloComparsa: 1.1,   // secondi tra una comparsa e l'altra
    distanzaMinimaComparsa: 450, // si usano tane lontane e FUORI dalla tua vista
    quotaMitraPerOndata: 0.15, // dalla 2ª ondata cresce la quota di mitraglieri...
    quotaMitraMax: 0.6,        // ...fino a questo massimo
    bombaroliDa: 3,            // dall'ondata 3 compaiono i bombaroli...
    quotaBombaroliPerOndata: 0.08,
    quotaBombaroliMax: 0.25,
  },

  bottino: {
    probArma: 0.35,            // probabilità che un nemico lasci la sua arma
    primaArmaGarantita: true,  // il primo nemico ucciso lascia sempre l'arma
    probMunizioni: 0.35,       // altrimenti: munizioni per l'arma che hai in mano
    probGranate: 0.15,         // in più: una scatola di granate
    granatePerScatola: 2,
    probMine: 0.08,            // in più: una scatola di mine
    minePerScatola: 2,
    probC4: 0.1,               // modalità tane: una carica di C4 (gli scavatori molto di più)
    probStimpack: 0.15,        // in più: uno stimpack...
    probStimpackFerito: 0.4,   // ...molto più facile se hai meno del 40% di vita
    valoreMoneta: 1,
    durata: 15,                // secondi prima che sparisca (lampeggia negli ultimi 3)
    raggioRaccolta: 30,
    raggioCalamita: 90,        // le monete vicine ti vengono incontro
  },

  proiettili: {
    gravita: 900,              // caduta della briciola a fine volo
  },

  // Splatter cartoon: succo giallo-verde, macchie che restano sul pavimento, arti volanti
  splatter: {
    colori: ['#b5d33a', '#d3e05a', '#8fae2c', '#c8c65a'],
    goccePerColpo: 7,
    goccePerMorte: 26,
    artiPerMorte: 3,           // zampe che volano via (di più con le esplosioni)
  },

  particelle: {
    gravita: 900,
    massimo: 700,              // oltre questo numero si scartano le più vecchie
  },

  audio: {
    volume: 0.6,
    distanzaUdibile: 1400,     // oltre questa distanza i suoni dei rivali non si sentono
  },

  debug: {
    mostraFps: false,          // true = fps e risoluzione in basso a sinistra
    mostraTocchi: false,       // cerchi sotto le dita, per verificare il multitouch
  },
};

