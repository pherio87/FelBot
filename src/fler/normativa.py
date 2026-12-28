"""Richiami normativi del portale (tipo Plone "LinkNormativa").

Sono circa 1.900: delibere, determinazioni e leggi di cui il portale pubblica
estremi e oggetto, mentre il testo sta su altri server della Regione
(deliberegiunta, demetra). La pagina HTML risponde con un rinvio a quei
server, che al crawler restituiscono una pagina senza testo o un errore 400:
seguendolo si perdevano proprio numero, data e oggetto dell'atto, e si
visitavano siti di cui non si era letto il robots.txt.

Qui il rinvio NON si segue: si indicizza la scheda dell'atto, presa dalla REST
API del portale, dichiarando che non e' il testo integrale. Senza quella
frase il modello potrebbe trattare l'oggetto come se fosse il contenuto.
"""
from __future__ import annotations

from typing import Any

from .extract import Block, Extraction, clean

TIPO_RICHIAMO = "LinkNormativa"


def scheda_atto(dati: dict[str, Any]) -> Extraction:
    """Scheda di un atto; senza blocchi se mancano sia titolo sia oggetto."""
    out = Extraction(method="scheda-atto")
    titolo = clean(str(dati.get("title") or ""))
    oggetto = clean(str(dati.get("description") or ""))
    if not titolo and not oggetto:
        return out
    tipo = dati.get("lawType")
    tipo = str((tipo.get("title") if isinstance(tipo, dict) else tipo) or "").strip()
    righe = [titolo]
    if tipo:
        righe.append(f"Tipo di atto: {tipo}")
    if oggetto:
        righe.append(f"Oggetto: {oggetto}")
    righe.append("Questa scheda riporta solo estremi e oggetto dell'atto, non il testo integrale.")
    if dati.get("remoteUrl"):
        righe.append(f"Testo ufficiale: {dati['remoteUrl']}")
    out.blocks = [Block(text="\n".join(r for r in righe if r))]
    return out
