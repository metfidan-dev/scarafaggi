# Mettere online Scarafaggi (GitHub + Render)

Il gioco è fatto solo di file statici (cartella `web/`): Render lo pubblica gratis come
"Static Site". Ogni volta che carichi le modifiche su GitHub, il sito si aggiorna da solo.

## 1. Account (una volta sola)
1. Crea un account su https://github.com (se non ce l'hai).
2. Crea un account su https://render.com, scegliendo "Sign in with GitHub": così è già collegato.

## 2. Repository su GitHub
1. Su GitHub: **New repository**, nome `scarafaggi`, lascialo **vuoto** (niente README, niente .gitignore).
   Può essere privato: Render lo legge lo stesso.
2. Copia l'indirizzo del repository, tipo `https://github.com/TUO-NOME/scarafaggi.git`.

## 3. Primo caricamento (dal PC, nella cartella Scarafaggi)
Il repository git locale è già pronto. Serve dire a git chi firma le modifiche:
consiglio l'indirizzo "noreply" di GitHub (Settings → Emails), così la tua email vera non finisce online.

```powershell
git config user.name "Il tuo nome o nickname"
git config user.email "ID+nome@users.noreply.github.com"
git add -A
git commit -m "Scarafaggi: prima versione online"
git branch -M main
git remote add origin https://github.com/TUO-NOME/scarafaggi.git
git push -u origin main
```
Al primo `push` si apre una finestra per accedere a GitHub: accedi e il caricamento parte.

## 4. Pubblicazione su Render
1. Su Render: **New → Blueprint**, scegli il repository `scarafaggi`.
2. Render legge `render.yaml` e crea il sito statico "scarafaggi" (cartella pubblicata: `web`).
3. Dopo un minuto il gioco è su un indirizzo tipo `https://scarafaggi.onrender.com`.

(In alternativa: **New → Static Site**, repository `scarafaggi`, Build Command vuoto o
`echo ok`, Publish Directory `web`.)

## 4b. Server del co-op (una volta sola)
Il co-op ha bisogno di un piccolo server (cartella `server-coop/`, Node.js) che collega i telefoni.
1. Su Render: **New → Web Service**, repository `scarafaggi`.
2. Impostazioni:
   - **Name:** `scarafaggi-coop` (se il nome è già preso, scegline un altro e aggiorna
     `CONFIG.coop.server` in `web/js/config.js` con il nuovo indirizzo `wss://...onrender.com`)
   - **Region:** Frankfurt
   - **Root Directory:** `server-coop`
   - **Runtime:** Node · **Build Command:** `npm install` · **Start Command:** `node server.js`
   - **Instance Type:** Free
   - (Advanced → Health Check Path: `/salute`)
3. Quando è *Live*, aprendo `https://scarafaggi-coop.onrender.com` deve comparire
   "Server co-op di Scarafaggi: 0 partite in corso".

Nota sul piano gratuito: se nessuno gioca per 15 minuti il server si addormenta; il primo che
crea o entra in una partita aspetta fino a ~1 minuto (il gioco mostra "Sveglio il server…").

## 5. Aggiornare il gioco online
Dopo ogni modifica:
```powershell
git add -A
git commit -m "cosa è cambiato"
git push
```
Render ripubblica da solo.

## Note
- Il salvadanaio e i record restano salvati **nel browser** di chi gioca (localStorage): ognuno ha i suoi.
- `web/dev/simulazione.html` è uno strumento di sviluppo: online è innocuo, ma si può togliere.
- Per renderlo installabile sul telefono come un'app (icona sulla home) c'è il passo 10 (PWA).
