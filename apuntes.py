"""Guarda en apuntes.json lo que envía la web. Llega ya cifrado: aquí no se puede leer."""
import base64
import json
import os
import sys
from pathlib import Path

ARCHIVO = Path("apuntes.json")


def main():
    texto = os.environ.get("DATOS", "").strip()
    if texto == "prueba":
        print("PRUEBA CORRECTA. No se ha guardado nada.")
        return
    try:
        d = json.loads(texto)
        if set(d) != {"sal", "iv", "datos"}:
            raise ValueError
        sal, iv, datos = (base64.b64decode(d[k], validate=True) for k in ("sal", "iv", "datos"))
        if len(sal) != 16 or len(iv) != 12 or len(datos) < 17:
            raise ValueError
    except (ValueError, TypeError):
        sys.exit("ERROR: lo recibido no son apuntes cifrados. No se ha cambiado nada.")
    ARCHIVO.write_text(json.dumps({k: d[k] for k in ("sal", "iv", "datos")}), encoding="utf-8")
    print("APUNTES GUARDADOS")


if __name__ == "__main__":
    main()
