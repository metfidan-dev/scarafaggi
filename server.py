"""Server statico per provare il gioco dal telefono sulla stessa Wi-Fi.

Avvio:  py -3 server.py          (porta da variabile PORT, predefinita 8550)
Serve la cartella web/ senza cache, così sul telefono basta ricaricare la pagina.
"""

import http.server
import os
import socket
import webbrowser
from functools import partial
from pathlib import Path

PORTA = int(os.environ.get("PORT", "8550"))
CARTELLA = Path(__file__).resolve().parent / "web"


class Gestore(http.server.SimpleHTTPRequestHandler):
    # Tipi espliciti: su Windows il registro a volte associa .js a text/plain
    # e il browser rifiuta i moduli ES
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".webmanifest": "application/manifest+json",
        ".svg": "image/svg+xml",
        ".wasm": "application/wasm",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass  # niente log a ogni file


def ip_locale():
    """IP della scheda usata per uscire in rete (non invia pacchetti)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def main():
    gestore = partial(Gestore, directory=str(CARTELLA))
    server = http.server.ThreadingHTTPServer(("0.0.0.0", PORTA), gestore)
    print(f"Scarafaggi in ascolto:")
    print(f"  PC:       http://localhost:{PORTA}/")
    print(f"  Telefono: http://{ip_locale()}:{PORTA}/   (stessa Wi-Fi)")
    if os.environ.get("OPEN_BROWSER") == "1":
        webbrowser.open(f"http://localhost:{PORTA}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
