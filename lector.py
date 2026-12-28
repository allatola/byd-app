"""Lee el BYD (solo lectura) y guarda los datos cifrados en datos.json."""
import asyncio
import base64
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

AQUI = Path(__file__).parent
DATOS = AQUI / "datos.json"
VUELTAS = 600_000  # igual que en app.js
# país: (servidor, zona horaria)
PAISES = {
    "ES": ("eu", "Europe/Madrid"), "MX": ("mx", "America/Mexico_City"),
    "CO": ("mx", "America/Bogota"), "CL": ("mx", "America/Santiago"),
    "PE": ("mx", "America/Lima"), "EC": ("mx", "America/Guayaquil"),
    "UY": ("mx", "America/Montevideo"), "AR": ("mx", "America/Argentina/Buenos_Aires"),
    "CR": ("mx", "America/Costa_Rica"), "PA": ("mx", "America/Panama"),
    "DO": ("mx", "America/Santo_Domingo"), "BR": ("br", "America/Sao_Paulo"),
}


# Palabras de campos que nunca se guardan (ubicación, matrícula, identidad)
PRIVADO = set("""raw vin plate latitude longitude lat lon lng gps location address zone direction
    alias email phone mobile user owner name serial id url store shop dealer station city province""".split())
# Lecturas de detalle: (sección, método, segundos máximos). «Estado» pregunta al propio coche.
DETALLE = (
    ("Estado", "get_vehicle_realtime", 25), ("Clima", "get_hvac_status", 10),
    ("Carga programada", "get_charging_schedule", 10), ("Corriente AC", "get_ac_current_limit", 10),
    ("Clima programado", "get_booking_list", 10), ("Software", "get_ota_version", 10),
    ("Mantenimiento", "get_maintenance_history", 10),
)


def aplanar(d, pre=""):
    if isinstance(d, dict):
        for k, v in d.items():
            if not PRIVADO & set(str(k).lower().split("_")):
                yield from aplanar(v, f"{pre}.{k}" if pre else str(k))
    elif isinstance(d, (list, tuple)) and any(isinstance(x, dict) for x in d):
        for i, x in enumerate(d, 1):
            yield from aplanar(x, f"{pre}[{i}]")
    else:
        yield pre, d


def seccion(modelo):
    """Separa los campos con valor de los que el coche no envía."""
    datos, vacios = {}, []
    for k, x in aplanar(modelo.model_dump()):
        nombre = getattr(x, "name", None)
        if x is None or x in ("", "--", [], ()) or nombre in ("UNKNOWN", "NO_DATA", "UNAVAILABLE") or (
                isinstance(x, (int, float)) and x <= -100 and "temp" in k):
            vacios.append(k)
        elif nombre or isinstance(x, (int, float, str, list)):
            datos[k] = nombre or x
        else:
            datos[k] = x.isoformat() if hasattr(x, "isoformat") else str(x)
    return {"hora": datetime.now(timezone.utc).isoformat(timespec="seconds"), "datos": datos, "vacios": vacios}


async def leer(correo, clave, pais):
    from pybyd import BydClient, BydConfig

    nodo, zona = PAISES[pais]
    cfg = BydConfig(
        username=correo, password=clave, country_code=pais, time_zone=zona,
        language="pt" if pais == "BR" else "es", mqtt_enabled=False,
        base_url=f"https://dilinkappoversea-{nodo}.byd.auto",
    )
    async with BydClient(cfg) as c:
        coches = await c.get_vehicles()
        if not coches:
            raise SystemExit("ERROR: acceso correcto, pero la cuenta no tiene coches.")
        carga = await c.get_charging_status(coches[0].vin)
        consumo = await c.get_energy_consumption(coches[0].vin)
        estado = {"secciones": {"Carga": seccion(carga), "Consumo BYD": seccion(consumo)}, "errores": {}}
        for nombre, metodo, limite in DETALLE:
            try:
                s = seccion(await asyncio.wait_for(getattr(c, metodo)(coches[0].vin), limite))
                if nombre == "Clima" and not {"status", "ac_switch"} & s["datos"].keys():
                    raise ValueError  # coche dormido: solo llegan ceros sin significado
                estado["secciones"][nombre] = s
            except Exception as e:
                estado["errores"][nombre] = type(e).__name__
    total, ultimos = consumo.cumulative_energy_consumption, consumo.nearest_energy_consumption
    if carga.soc is None or total is None or total.total_mileage is None:
        raise SystemExit("ERROR: BYD no ha enviado el % o los km. Prueba más tarde.")
    hora = carga.update_time or datetime.now(timezone.utc)
    return {
        "hora_utc": hora.astimezone(timezone.utc).isoformat(timespec="seconds"),
        "soc": carga.soc, "km": total.total_mileage,
        "byd_kwh100": getattr(ultimos, "avg_ev_consumption", None),
        "byd_kwh": getattr(ultimos, "ev_consumption", None),
        "extra": extras(estado["secciones"]),
    }, estado


def extras(secciones):
    """Datos que cambian y merece la pena conservar en cada lectura. Solo los que han llegado ahora."""
    e, c = (secciones.get(n, {}).get("datos", {}) for n in ("Estado", "Clima"))
    ruedas = [e.get(f"{r}_tire_pressure") for r in ("left_front", "right_front", "left_rear", "right_rear")]
    x = {"temp": c.get("temp_out_car"), "interior": e.get("temp_in_car"), "autonomia": e.get("endurance_mileage"),
         "ruedas": ruedas if None not in ruedas else None, "unidad": e.get("tire_press_unit")}
    return {k: v for k, v in x.items() if v is not None}


def derivar(clave, sal):
    return PBKDF2HMAC(hashes.SHA256(), 32, sal, VUELTAS).derive(clave.encode("utf-8"))


def cargar(clave):
    """Descifra los datos guardados. Si la clave no es la misma, se detiene sin tocar nada."""
    if not DATOS.exists():
        return {"lecturas": [], "estado": {}}
    d = json.loads(DATOS.read_text(encoding="utf-8"))
    sal, iv, datos = (base64.b64decode(d[k]) for k in ("sal", "iv", "datos"))
    try:
        return json.loads(AESGCM(derivar(clave, sal)).decrypt(iv, datos, None))
    except InvalidTag:
        sys.exit("ERROR: CLAVE_DATOS no es la que cifró datos.json. No se ha cambiado nada.")


def guardar(contenido, clave):
    sal, iv = os.urandom(16), os.urandom(12)
    texto = json.dumps(contenido, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    cifrado = AESGCM(derivar(clave, sal)).encrypt(iv, texto, None)
    DATOS.write_text(json.dumps({k: base64.b64encode(v).decode() for k, v in
                                 (("sal", sal), ("iv", iv), ("datos", cifrado))}), encoding="utf-8")


def lectura_inicial(texto):
    """«hora,%,km» de una lectura anterior apuntada a mano (secret opcional)."""
    try:
        hora, soc, km = texto.split(",")
        return [{"hora_utc": datetime.fromisoformat(hora.strip()).astimezone(timezone.utc).isoformat(timespec="seconds"),
                 "soc": float(soc), "km": float(km), "byd_kwh100": None, "byd_kwh": None}]
    except ValueError:
        sys.exit("ERROR: LECTURA_INICIAL debe tener el formato 2026-01-31T13:00:00+00:00,78,64894")


def main():
    correo, clave_byd = os.environ.get("BYD_USERNAME", "").strip(), os.environ.get("BYD_PASSWORD", "")
    clave = os.environ.get("CLAVE_DATOS", "").strip()
    pais = (os.environ.get("BYD_PAIS") or "ES").strip().upper()
    if not correo or not clave_byd:
        sys.exit("ERROR: faltan los secrets BYD_USERNAME o BYD_PASSWORD.")
    if len(clave) < 20:
        sys.exit("ERROR: falta el secret CLAVE_DATOS o tiene menos de 20 caracteres.")
    if pais not in PAISES:
        sys.exit(f"ERROR: BYD_PAIS debe ser uno de: {', '.join(PAISES)}")
    previo = cargar(clave)
    lecturas = previo["lecturas"]
    if not lecturas and os.environ.get("LECTURA_INICIAL", "").strip():
        lecturas = lectura_inicial(os.environ["LECTURA_INICIAL"])
    try:
        nueva, estado = asyncio.run(asyncio.wait_for(leer(correo, clave_byd, pais), 180))
    except Exception as e:  # el registro es público: nunca se muestra el mensaje completo
        sys.exit(f"ERROR: {type(e).__name__} código={getattr(e, 'code', '')} en={getattr(e, 'endpoint', '')}")
    # Si una sección falla, se conserva la última que llegó
    estado["secciones"] = {**previo["estado"].get("secciones", {}), **estado["secciones"]}
    guardar({"lecturas": lecturas + [nueva], "estado": estado}, clave)
    print("LECTURA CORRECTA")


if __name__ == "__main__":
    try:
        main()
    except SystemExit as e:
        if isinstance(e.code, str):  # deja el motivo donde la web puede leerlo; no lleva datos privados
            print(f"::error::{e.code}")
        raise
