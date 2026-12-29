"use strict";
// Trayectos apuntados a mano (km y kWh). Se guardan aquí y, cifrados, en GitHub (sinc.js).
// fin: lectura final del trayecto corregido. desde: última lectura que había al apuntar uno nuevo.

const REGISTROS = "byd-registros";
function leerRegistros() {
  try { return JSON.parse(localStorage.getItem(REGISTROS)) || []; } catch { return []; }
}
const guardarRegistros = (rs) => { localStorage.setItem(REGISTROS, JSON.stringify(rs)); avisarCambio(); };
const cortes = (rs) => new Set(rs.map((r) => r.fin || r.desde));
const margen = (v, cap) => v.manual ? "" : ` ±${num(cap / v.km)}`;

// Tramo entre lecturas al que pertenece un registro
function tramoDe(r, vs) {
  const ms = (iso) => new Date(iso).getTime();
  return r.fin ? vs.find((x) => x.fin.hora_utc === r.fin) : vs.find((x) => ms(x.ini.hora_utc) >= ms(r.desde));
}
// Pone los registros en lugar del cálculo por %. Lo que sobre del tramo sigue contando por %.
function conRegistros(vs, rs, cap) {
  const ms = (iso) => new Date(iso).getTime(), porTramo = new Map(), sueltos = [];
  for (const r of rs) {
    const v = tramoDe(r, vs);
    if (v) porTramo.set(v, [...(porTramo.get(v) || []), r]); else sueltos.push(r);
  }
  const hacer = (r, v) => ({ manual: r, ini: v ? v.ini : null, km: r.km, gasto: r.kwh / cap * 100,
    fin: { hora_utc: v ? v.fin.hora_utc : r.hora, soc: v ? v.fin.soc : null, byd_kwh100: v ? v.fin.byd_kwh100 : null, extra: v?.fin.extra } });
  const out = [];
  for (const v of vs) {
    const suyos = porTramo.get(v);
    if (!suyos) { out.push(v); continue; }
    const km = v.km - suyos.reduce((s, r) => s + r.km, 0), gasto = v.gasto === null ? null : v.gasto - suyos.reduce((s, r) => s + r.kwh / cap * 100, 0);
    // Menos de 2 km o del 5 % es redondeo del cuentakilómetros
    if (km >= Math.max(2, v.km * 0.05) && (gasto === null || gasto > 0)) out.push({ ...v, km, gasto, resto: true });
    out.push(...suyos.map((r) => hacer(r, v)));
  }
  return [...out, ...sueltos.map((r) => hacer(r, null))].sort((a, b) => ms(a.fin.hora_utc) - ms(b.fin.hora_utc));
}

function prepararRegistro(ls, cap) {
  const rs = leerRegistros(), base = viajes(ls, cortes(rs)), v = base[base.length - 1], cual = $("reg-cual");
  const opciones = [["nuevo", "Uno nuevo, todavía sin lectura"]];
  if (v) opciones.unshift(["ultimo", `El último detectado: ${fecha(v.fin.hora_utc)}, ${num(v.km, 0)} km`]);
  cual.replaceChildren(...opciones.map(([k, t]) => { const o = crear("option", t); o.value = k; return o; }));
  if (v && rs.some((r) => r.fin === v.fin.hora_utc)) cual.value = "nuevo";

  const datos = () => ({ km: decimal($("reg-km").value), kwh: decimal($("reg-kwh").value), min: decimal($("reg-h").value || 0) * 60,
    soc0: $("reg-soc0").value.trim(), soc1: $("reg-soc1").value.trim(), v: cual.value === "ultimo" ? v : null });
  const ver = () => {
    const { km, kwh, min, v: t } = datos(), hay = km > 0 && kwh > 0, avisos = min > 0 ? [`${num(min / 60, 2)} h son ${duracion(min)}.`] : [];
    $("reg-res").textContent = hay ? `${num(kwh / km * 100)} kWh/100 km${min > 0 ? ` a ${num(km / min * 60, 0)} km/h` : ""}` : "";
    if (hay && t) {
      if (Math.abs(km - t.km) > Math.max(2, t.km * 0.1)) avisos.push(`Las lecturas dan ${num(t.km, 0)} km. Si es otro trayecto, elige «Uno nuevo».`);
      if (t.gasto > 0) {
        const bat = t.gasto * cap / t.km;
        avisos.push(`Por el % de batería salen ${num(bat)} ±${num(cap / t.km)}.`);
        if (Math.abs(kwh / km * 100 - bat) > Math.max(cap / t.km, bat * 0.2)) avisos.push("Es bastante diferencia: comprueba que los kWh sean de este trayecto y no los de «últimos 50 km» de BYD.");
      }
    }
    $("reg-nota").textContent = avisos.join(" ");
  };
  for (const id of ["reg-km", "reg-kwh", "reg-h"]) $(id).oninput = ver; cual.onchange = ver;
  $("registro").onsubmit = (ev) => {
    ev.preventDefault();
    if (ejemplo) return avisar("Estás viendo un ejemplo. Pon tu clave en Ajustes para apuntar tus trayectos.");
    const { km, kwh, min, soc0, soc1, v: t } = datos(), a = decimal(soc0), b = decimal(soc1), consumo = kwh / km * 100;
    if (!(km > 0 && km < 2000 && kwh > 0 && consumo >= 2 && consumo <= 100)) { $("reg-nota").textContent = "Revisa los km y los kWh: el consumo que sale no es posible."; return; }
    if (!(min >= 0) || (min > 0 && (min > 900 || km / min * 60 > 170 || km / min * 60 < 2))) { $("reg-nota").textContent = "Revisa el tiempo: la velocidad que sale no es posible. Va en horas, como en el coche: 12 minutos son 0,20."; return; }
    if ((soc0 || soc1) && !(soc0 && soc1 && a <= 100 && b >= 0 && a > b)) { $("reg-nota").textContent = "Revisa la batería: pon el % al salir y el % al llegar, o deja los dos vacíos."; return; }
    const r = { id: Date.now(), hora: new Date().toISOString(), km, kwh, fin: t ? t.fin.hora_utc : null, desde: t ? null : ls[ls.length - 1].hora_utc,
      ...(min > 0 && { min: Math.round(min * 10) / 10 }), ...(soc0 && { soc0: a, soc1: b }) };
    guardarRegistros([...leerRegistros().filter((x) => !r.fin || x.fin !== r.fin), r]);
    $("registro").reset();
    repintar();
    atras(); avisar(`Trayecto guardado: ${num(consumo)} kWh/100 km. Consumos recalculados.`);
  };
  ver();
}

function borrarRegistro(id) {
  guardarRegistros(leerRegistros().filter((r) => r.id !== id));
  repintar();
  avisar("Registro borrado. Consumos recalculados.");
}

document.getElementById("apuntar").addEventListener("click", () => {
  abrir("trayecto");
  document.getElementById("reg-km").focus();
});
