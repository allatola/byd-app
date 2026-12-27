"use strict";
// Cálculos ampliados y ficha completa del coche. Usa las funciones de app.js.

const ESTADO_EJEMPLO = {
  errores: { Mantenimiento: "Ejemplo" },
  secciones: {
    Estado: { hora: "2025-12-30T22:45:00+00:00", vacios: ["skylight"], datos: {
      online_state: "ONLINE", vehicle_state: "OFF", elec_percent: 21, endurance_mileage: 88, total_mileage: 11857, temp_in_car: 18, sentry_status: "OFF",
      left_front_tire_pressure: 2.5, right_front_tire_pressure: 2.5, left_rear_tire_pressure: 2.1, right_rear_tire_pressure: 2.5, tire_press_unit: "BAR",
      left_front_tire_status: 0, right_front_tire_status: 0, left_rear_tire_status: 1, right_rear_tire_status: 0,
      left_front_door: "CLOSED", right_front_door: "CLOSED", left_rear_door: "CLOSED", right_rear_door: "OPEN", trunk_lid: "CLOSED", forehold: "CLOSED",
      left_front_door_lock: "LOCKED", right_front_door_lock: "LOCKED", left_rear_door_lock: "LOCKED", right_rear_door_lock: "UNLOCKED",
      left_front_window: "CLOSED", right_front_window: "OPEN", left_rear_window: "CLOSED", right_rear_window: "CLOSED", right_front_window_pct: 20,
      main_seat_heat_state: "HIGH", copilot_seat_heat_state: "LOW", lr_seat_heat_state: "OFF", rr_seat_heat_state: "OFF",
      tirepressure_system: 0, power_system: 0, eps: 0, esp: 0, abs_warning: 0, srs: 0, braking_system: 0, charging_system: 0 } },
    Clima: { hora: "2025-12-30T22:45:00+00:00", vacios: [], datos: { status: "OFF", temp_out_car: 7, main_setting_temp_new: 21 } },
    Carga: { hora: "2025-12-30T22:45:00+00:00", vacios: [], datos: { soc: 21, charging_state: 15, connect_state: 0, wait_status: 0 } },
    "Carga programada": { hora: "2025-12-30T22:45:00+00:00", vacios: [], datos: { "charge.start_time": "00:30:00", "charge.charge_until_full": true, "charge.status": true } },
    "Corriente AC": { hora: "2025-12-30T22:45:00+00:00", vacios: [], datos: { current_ev_current_limit: "MAX" } },
    Software: { hora: "2025-12-30T22:45:00+00:00", vacios: [], datos: { current_version: "V2.2.0", upgrade_status: "IDLE" } },
    "Consumo BYD": { hora: "2025-12-30T22:45:00+00:00", vacios: [], datos: {
      "self_graph.energy_consumption": [15.2, 14.1, 13.9, 15.1, 12.8, 14.4, 13.6], "auto_model_graph.energy_consumption": [17.8, 17.6, 17.5, 17.4, 17.5, 17.7, 17.7],
      "cumulative_energy_consumption.avg_ev_consumption": 18.2, "nearest_energy_consumption.avg_ev_consumption": 13.6, "nearest_energy_consumption.ev_consumption": 6.8,
      "nearest_energy_consumption.drive_distribution": 78, "nearest_energy_consumption.air_distribution": 13, "nearest_energy_consumption.elect_distribution": 6, "nearest_energy_consumption.other_distribution": 3 } },
  },
};

const NOMBRES = {
  online_state: "Conexión", connect_state: "Cable de carga", vehicle_state: "Coche", power_gear: "Encendido",
  elec_percent: "Batería (%)", power_battery: "Batería, segundo dato (%)", soc: "Batería (%)",
  endurance_mileage: "Autonomía según BYD (km)", ev_endurance: "Autonomía, segundo dato (km)", total_mileage: "Kilometraje (km)",
  speed: "Velocidad (km/h)", timestamp: "Hora del dato", update_time: "Hora del dato", epb: "Freno de mano",
  temp_in_car: "Temperatura interior (°C)", temp_out_car: "Temperatura exterior (°C)", main_setting_temp_new: "Temperatura elegida (°C)",
  copilot_setting_temp_new: "Temperatura elegida, copiloto (°C)", air_run_state: "Aire acondicionado", ac_switch: "Interruptor del aire", status: "Climatización",
  air_conditioning_mode: "Modo", wind_mode: "Salida del aire", wind_position: "Velocidad del aire", cycle_choice: "Entrada de aire",
  front_defrost_status: "Desempañado delantero", electric_defrost_status: "Luneta térmica", wiper_heat_status: "Calefacción de escobillas",
  vde_temp_range_min: "Temperatura mínima (°C)", vde_temp_range_max: "Temperatura máxima (°C)", pm: "PM2.5 interior", pm25_state_out_car: "PM2.5 exterior",
  main_seat_heat_state: "Conductor, calefacción", main_seat_ventilation_state: "Conductor, ventilación",
  copilot_seat_heat_state: "Copiloto, calefacción", copilot_seat_ventilation_state: "Copiloto, ventilación",
  lr_seat_heat_state: "Trasero izq., calefacción", lr_seat_ventilation_state: "Trasero izq., ventilación",
  rr_seat_heat_state: "Trasero der., calefacción", rr_seat_ventilation_state: "Trasero der., ventilación", steering_wheel_heat_state: "Volante calefactado",
  charging_state: "Carga", charge_state: "Carga, segundo dato", wait_status: "Espera de carga programada", full_hour: "Faltan (horas)", full_minute: "Faltan (minutos)",
  remaining_hours: "Restan (horas)", remaining_minutes: "Restan (minutos)", charge_power: "Potencia de carga (kW)", rate: "Potencia de la batería (kW)", gl: "Potencia instantánea (W)",
  booking_charge_state: "Carga programada", booking_charging_hour: "Programada, hora", booking_charging_minute: "Programada, minuto",
  battery_heat_state: "Calefacción de la batería", charge_heat_state: "Calentamiento al cargar",
  left_front_door: "Delantera izquierda", right_front_door: "Delantera derecha", left_rear_door: "Trasera izquierda", right_rear_door: "Trasera derecha",
  trunk_lid: "Puerta del maletero", forehold: "Tapa del capó", left_front_door_lock: "Cierre del. izq.", right_front_door_lock: "Cierre del. der.",
  left_rear_door_lock: "Cierre tras. izq.", right_rear_door_lock: "Cierre tras. der.",
  left_front_window: "Delantera izquierda", right_front_window: "Delantera derecha", left_rear_window: "Trasera izquierda", right_rear_window: "Trasera derecha", skylight: "Techo",
  left_front_window_pct: "Del. izq., apertura (%)", right_front_window_pct: "Del. der., apertura (%)", left_rear_window_pct: "Tras. izq., apertura (%)", right_rear_window_pct: "Tras. der., apertura (%)",
  left_front_tire_pressure: "Delantero izquierdo", right_front_tire_pressure: "Delantero derecho", left_rear_tire_pressure: "Trasero izquierdo", right_rear_tire_pressure: "Trasero derecho",
  left_front_tire_status: "Rueda del. izq.", right_front_tire_status: "Rueda del. der.", left_rear_tire_status: "Rueda tras. izq.", right_rear_tire_status: "Rueda tras. der.",
  tirepressure_system: "Sistema de presión", rapid_tire_leak: "Pérdida rápida de aire",
  power_system: "Sistema eléctrico", eps: "Dirección asistida", esp: "Control de estabilidad", abs_warning: "ABS", svs: "Revisión necesaria", srs: "Airbag",
  braking_system: "Frenos", charging_system: "Sistema de carga", steering_system: "Dirección", sentry_status: "Modo centinela", ok_light: "Listo para circular",
  repair_mode_switch: "Modo taller", upgrade_status: "Actualización",
  total_energy: "Media total (kWh/100 km)", recent_50km_energy: "Últimos 50 km (kWh/100 km)",
  "self_graph.energy_consumption": "Gráfica de BYD (kWh/100 km)", "auto_model_graph.energy_consumption": "Media de tu modelo (kWh/100 km)",
  "cumulative_energy_consumption.total_mileage": "Kilometraje (km)", "cumulative_energy_consumption.avg_ev_consumption": "Media total (kWh/100 km)",
  "nearest_energy_consumption.avg_ev_consumption": "Últimos 50 km (kWh/100 km)", "nearest_energy_consumption.ev_consumption": "Gastado en 50 km (kWh)",
  "nearest_energy_consumption.drive_distribution": "Reparto: conducción (%)", "nearest_energy_consumption.elect_distribution": "Reparto: electrónica (%)",
  "nearest_energy_consumption.air_distribution": "Reparto: climatización (%)", "nearest_energy_consumption.other_distribution": "Reparto: otros (%)",
  "charge.start_time": "Empieza a las", "charge.end_time": "Termina a las", "charge.charge_until_full": "Hasta el 100 %", "charge.status": "Programación activa",
  "journey.status": "Viaje programado activo", "journey.use_vehicle_time": "Hora de salida", current_ev_current_limit: "Límite actual", current_limit_list: "Límites disponibles",
  current_version: "Versión instalada", update_version: "Versión nueva", auto_upgrade_switch: "Actualización automática", auto_upgrade_time: "Hora de actualización",
};
const VALORES = {
  ON: "Encendido", OFF: "Apagado", ONLINE: "En línea", OFFLINE: "Sin conexión", CONNECTED: "Conectado", DISCONNECTED: "Desconectado",
  OPEN: "Abierta", CLOSED: "Cerrada", LOCKED: "Cerrado", UNLOCKED: "Abierto", LOW: "Baja", HIGH: "Alta", EXTERNAL: "Exterior", INTERNAL: "Recirculación",
  CHARGING: "Cargando", NOT_CHARGING: "Sin cargar", WAITING_FOR_SCHEDULE: "Esperando la hora", AUTO: "Automático", MANUAL: "Manual", STARTING: "Arrancando",
  IDLE: "Sin actualización pendiente", UPGRADE_AVAILABLE: "Actualización disponible", MAX: "Máximo", FACE: "Cara", FOOT: "Pies", FACE_FOOT: "Cara y pies", DEFROST: "Parabrisas", FOOT_DEFROST: "Pies y parabrisas",
};
const AVISOS = /^(tirepressure_system|rapid_tire_leak|.*tire_status|power_system|eps|esp|abs_warning|svs|srs|braking_system|charging_system|steering_system)$/;
const SI_NO = /^(wait_status|booking_charge_state|epb|ok_light|auto_upgrade_switch|front_defrost_status|electric_defrost_status|wiper_heat_status)$/;
const GRUPOS = [
  ["Neumáticos", /tire_pressure$|tire_status$|tirepressure_system|rapid_tire_leak/],
  ["Puertas y cierres", /door|trunk_lid$|forehold/],
  ["Ventanillas", /window|skylight/],
  ["Asientos y volante", /seat|steering_wheel_heat/],
  ["Avisos del coche", AVISOS],
  ["Carga", /^(charg|wait_|full_|remaining|booking|rate$|gl$|battery_heat)/],
  ["General", /./],
];

function valorTexto(clave, x, datos) {
  if (Array.isArray(x)) return x.map((v) => valorTexto("", v, datos)).join(" · ");
  if (typeof x === "boolean") return x ? "Sí" : "No";
  if (typeof x === "number") {
    if (AVISOS.test(clave)) return x === 0 ? "Normal" : x > 0 ? `Aviso (código ${x})` : "Sin dato";
    if (SI_NO.test(clave)) return x === 0 ? "No" : x === 1 ? "Sí" : String(x);
    if (clave === "charging_state" || clave === "charge_state") return { 0: "Sin cargar", 1: "Cargando", 9: "Esperando la hora", 15: "Sin cargar" }[x] || String(x);
    if (clave === "connect_state") return x === 1 ? "Conectado" : "Desconectado";
    const t = x.toLocaleString("es-ES", { maximumFractionDigits: 2 });
    return clave.endsWith("tire_pressure") ? `${t} ${String(datos.tire_press_unit || "").toLowerCase()}` : t;
  }
  if (/^\d{4}-\d\d-\d\dT/.test(x)) return fecha(x);
  if (/^\d\d:\d\d:\d\d$/.test(x)) return x.slice(0, 5);
  if ((clave === "charging_state" || clave === "charge_state") && x === "CONNECTED") return "Sin cargar";
  return VALORES[x] || String(x);
}

function crear(tipo, texto, clase) {
  const n = document.createElement(tipo);
  if (texto !== undefined) n.textContent = texto;
  if (clase) n.className = clase;
  return n;
}
function lista(filas) {
  const dl = crear("dl", undefined, "lista");
  for (const [a, b] of filas) { const d = crear("div"); d.append(crear("dt", a), crear("dd", b)); dl.append(d); }
  return dl;
}
function tarjeta(titulo, ...hijos) {
  const s = crear("section", undefined, "tarjeta");
  s.append(crear("h2", titulo), ...hijos);
  return s;
}
function tabla(cabecera, filas) {
  const caja = crear("div", undefined, "tabla"), t = crear("table"), h = crear("tr");
  h.append(...cabecera.map((c) => crear("th", c)));
  t.append(h, ...filas.map((f) => { const r = crear("tr"); r.append(...f.map((c) => crear("td", c))); return r; }));
  caja.append(t);
  return caja;
}
const nota = (t) => crear("p", t, "nota");

// Une subidas seguidas de batería sin kilómetros: cada una es una carga.
function cargas(ls) {
  const out = [];
  let abierta = null;
  for (let i = 1; i < ls.length; i++) {
    const a = ls[i - 1], b = ls[i], sube = b.soc - a.soc;
    if (sube > 0 && b.km === a.km) {
      if (abierta) { abierta.fin = b; abierta.pct += sube; } else out.push(abierta = { ini: a, fin: b, pct: sube });
    } else if (b.km !== a.km || sube < 0) abierta = null;
  }
  return out;
}
function parado(ls) {
  let pct = 0, horas = 0;
  for (let i = 1; i < ls.length; i++) {
    const a = ls[i - 1], b = ls[i];
    if (a.km !== b.km || b.soc > a.soc) continue;
    pct += a.soc - b.soc; horas += (new Date(b.hora_utc) - new Date(a.hora_utc)) / 36e5;
  }
  return { pct, horas };
}
function resumen(vs, cap) {
  const km = vs.reduce((s, v) => s + v.km, 0), kwh = vs.reduce((s, v) => s + v.gasto, 0) * cap / 100;
  return { n: vs.length, km, kwh, media: km ? kwh / km * 100 : 0 };
}

function pintarCalculos(ls, vs, cap, precio, ref) {
  const ok = vs.filter((v) => v.gasto !== null), t = resumen(ok, cap), caja = $("calculos"), valor = (v) => v.gasto * cap / v.km;
  caja.replaceChildren();
  if (!t.km || !ref || !(ref.valor > 0)) { caja.append(tarjeta("Cálculos", nota("Aparecerán cuando haya un viaje entre dos lecturas."))); }
  else {
    const u = ls[ls.length - 1], alcance = (p) => `${num(p * cap / ref.valor, 0)} km`;
    caja.append(tarjeta("Cómo se calcula", nota("kWh/100 km = % de batería gastado × capacidad ÷ km recorridos"),
      lista([["Batería usada en el cálculo", `${num(cap)} kWh`], ["1 % de batería", `${num(cap / 100, 3)} kWh`], ["Km por cada 1 %", num(cap / ref.valor, 2)], ["Consumo de referencia", `${num(ref.valor)} kWh/100 km`], ["Margen de error", `±${num(cap / ref.km)} kWh/100 km`]])));
    caja.append(tarjeta("Autonomía a tu consumo", lista([["Energía que queda", `${num(u.soc * cap / 100)} kWh`], [`Con el ${num(u.soc, 0)} % actual`, alcance(u.soc)], ["Hasta el 10 %", alcance(Math.max(0, u.soc - 10))], ["Del 100 al 0 %", alcance(100)], ["Del 80 al 10 %", alcance(70)]])));
    const total = [["Viajes", num(t.n, 0)], ["Distancia", `${num(t.km, 0)} km`], ["Energía", `${num(t.kwh)} kWh`], ["Media", `${num(t.media)} kWh/100 km`], ["Eficiencia", `${num(t.km / t.kwh, 2)} km/kWh`]];
    if (precio > 0) total.push(["Coste", `${num(t.kwh * precio, 2)} €`], ["Coste por km", `${num(t.kwh * precio / t.km, 3)} €`]);
    const largos = ok.filter((v) => v.km >= 20 && v.gasto > 0).sort((a, b) => valor(a) - valor(b));
    if (largos.length > 1) total.push(["Mejor viaje (20 km o más)", num(valor(largos[0]))], ["Peor viaje (20 km o más)", num(valor(largos[largos.length - 1]))]);
    caja.append(tarjeta("Total registrado", lista(total), ...(precio > 0 ? [nota("El coste no incluye las pérdidas de carga, normalmente en torno a un 10 % en casa.")] : [])));
    const tramos = [["Menos de 20 km", 0, 20], ["De 20 a 50 km", 20, 50], ["50 km o más", 50, Infinity]].map(([n, a, b]) => [n, resumen(ok.filter((v) => v.km >= a && v.km < b), cap)]).filter(([, r]) => r.n);
    caja.append(tarjeta("Por distancia", tabla(["Viajes", "Nº", "km", "kWh/100"], tramos.map(([n, r]) => [n, num(r.n, 0), num(r.km, 0), num(r.media)]))));
    const meses = new Map();
    for (const v of ok) { const m = v.fin.hora_utc.slice(0, 7); meses.set(m, [...(meses.get(m) || []), v]); }
    caja.append(tarjeta("Por mes", tabla(["Mes", "km", "kWh", "kWh/100", ...(precio > 0 ? ["€"] : [])], [...meses].reverse().map(([m, x]) => {
      const r = resumen(x, cap); return [`${m.slice(5)}/${m.slice(0, 4)}`, num(r.km, 0), num(r.kwh), num(r.media), ...(precio > 0 ? [num(r.kwh * precio, 2)] : [])];
    }))));
    const comp = ok.filter((v) => v.km >= 40 && v.fin.byd_kwh100 > 0 && v.gasto > 0);
    if (comp.length) {
      const real = resumen(comp, cap).media, byd = comp.reduce((s, v) => s + v.fin.byd_kwh100 * v.km, 0) / comp.reduce((s, v) => s + v.km, 0), dif = (byd / real - 1) * 100;
      caja.append(tarjeta("Desviación de BYD", lista([["Viajes comparados (40 km o más)", num(comp.length, 0)], ["Tu consumo real", num(real)], ["Lo que indica BYD", num(byd)], ["Diferencia", `${dif > 0 ? "+" : ""}${num(dif, 0)} %`]]), nota("BYD promedia los últimos 50 km, que no siempre coinciden con el viaje.")));
    }
  }
  const p = parado(ls), filas = [["Batería perdida", `${num(p.pct, 0)} % (${num(p.pct * cap / 100)} kWh)`], ["Tiempo observado", `${num(p.horas, 0)} h`]];
  if (p.horas >= 24) filas.push(["Pérdida diaria", `${num(p.pct / p.horas * 24, 2)} %`]);
  caja.append(tarjeta("Consumo aparcado", lista(filas)));
}

function pintarCargas(ls, cap, precio) {
  const cs = cargas(ls), kwh = (c) => c.pct * cap / 100, total = cs.reduce((s, c) => s + kwh(c), 0);
  $("cargas").replaceChildren(tarjeta("Cargas detectadas", ...(cs.length ? [
    lista([["Cargas", num(cs.length, 0)], ["Energía en la batería", `${num(total)} kWh`], ...(precio > 0 ? [["Coste, sin pérdidas", `${num(total * precio, 2)} €`]] : [])]),
    [...cs].reverse().slice(0, 50).reduce((ul, c) => {
      const li = crear("li"), f = crear("div", undefined, "fila");
      f.append(crear("strong", `+${num(c.pct, 0)} %`), crear("span", `${num(kwh(c))} kWh${precio > 0 ? ` · ${num(kwh(c) * precio, 2)} €` : ""}`));
      li.append(f, tramo(c.ini.soc, c.fin.soc, "carga"), crear("p", fecha(c.fin.hora_utc), "nota")); ul.append(li); return ul;
    }, crear("ul")),
  ] : [nota("Aún no hay cargas entre dos lecturas.")])));
}

// Todo lo que ha llegado, plegado, para quien quiera el dato exacto
function datosEnTexto(S) {
  const ocultos = /_fuel|_v2|oil|_unit$|^ect|engine_status|_third_|sliding|^(pwr|ins|total_power|main_setting_temp|copilot_setting_temp|whether_support_adjust_temp)$/;
  const s = crear("section", undefined, "tarjeta"), d = crear("details"), t = crear("details");
  d.append(crear("summary", "Todos los datos, en texto"));
  for (const [n, x] of Object.entries(S)) {
    const grupos = n === "Estado" ? GRUPOS.map(([g]) => [g, (k) => GRUPOS.find(([, re]) => re.test(k))[0] === g]) : [[n === "Carga" ? "Carga (nube de BYD)" : n, () => true]];
    for (const [titulo, prueba] of grupos) {
      const f = Object.entries(x.datos).filter(([k]) => NOMBRES[k] && !ocultos.test(k) && prueba(k)).map(([k, v]) => [NOMBRES[k], valorTexto(k, v, x.datos)]);
      if (f.length) d.append(crear("h2", titulo), lista(f), nota(`Leído: ${fecha(x.hora)}`));
    }
  }
  t.append(crear("summary", "Campos originales, sin traducir"));
  for (const [n, x] of Object.entries(S)) {
    t.append(crear("h2", n), lista(Object.entries(x.datos).map(([k, v]) => [k, Array.isArray(v) ? v.join(" · ") : String(v)])));
    if (x.vacios.length) t.append(nota(`Vacíos: ${x.vacios.join(", ")}`));
  }
  s.append(d, t);
  return s;
}

function pintarDetalle(ls, vs, cap, precio, estado, ref) {
  pintarCalculos(ls, vs, cap, precio, ref);
  pintarCargas(ls, cap, precio);
  pintarCoche(estado, ls[ls.length - 1], cap, precio);
  $("records").replaceChildren(...records(vs, cap));
}

for (const b of document.querySelectorAll("#pestanas button")) b.addEventListener("click", () => {
  for (const x of document.querySelectorAll("#pestanas button")) {
    x.setAttribute("aria-pressed", String(x === b));
    document.getElementById(`v-${x.dataset.vista}`).hidden = x !== b;
  }
  for (const c of document.querySelectorAll(`#v-${b.dataset.vista} .lienzo`)) if (!c.anchoDibujado) dibujar(c);
  scrollTo(0, 0);
});
