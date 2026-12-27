"use strict";
// Infografías del coche, los viajes y las cargas. Solo dibuja los datos que han llegado.

Object.assign(vista, { capa: "ruedas", objetivo: 100, toma: "mono", amperios: 10, inicio: "programada" });
// Enchufe: [nombre, kW por amperio a 230 V, máximo de amperios que admite el coche]
const TOMAS = { mono: ["Monofásica", 0.23, 32], tri: ["Trifásica", 0.69, 16] };
const amperiosDe = () => Math.min(vista.amperios, TOMAS[vista.toma]?.[2] ?? 0);

const ICONOS = {
  cable: "M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4", rayo: "M13 2 5 14h6l-1 8 8-12h-6z", reloj: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  tope: "M4 17a8 8 0 1 1 16 0M12 17l4-5", senal: "M5 12a10 10 0 0 1 14 0M8 15a6 6 0 0 1 8 0M12 19h.01", software: "M4 5h16v11H4zM9 20h6M12 16v4",
  ojo: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6", mundo: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  pila: "M3 8h15v8H3zM21 11v2M7 12h6", ruta: "M6 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7",
  hoja: "M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM5 19c3-5 6-8 10-10", euro: "M18 6a7 7 0 1 0 0 12M3 10h10M3 14h9", llave: "M14 6a4 4 0 0 0 5 5l-9 9-4-4 9-9zM14 6l3-3M19 11l2-3",
  rueda: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3v6M12 15v6M3 12h6M15 12h6",
  temperatura: "M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0zM12 9v8", freno: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v5M12 16h.01",
};
function icono(n) {
  const s = nodo("svg", { viewBox: "0 0 24 24", class: "icono", "aria-hidden": "true" });
  s.append(nodo("path", { d: ICONOS[n] }));
  return s;
}
// Fichas: [icono, valor, etiqueta, clase]
function fichas(filas) {
  const g = crear("div", undefined, "fichas");
  for (const [i, valor, etiqueta, clase] of filas) {
    const d = crear("div", undefined, `ficha ${clase || ""}`), t = crear("p");
    t.append(crear("b", valor), crear("span", etiqueta)); d.append(icono(i), t); g.append(d);
  }
  return g;
}
// Tramo de batería entre dos porcentajes, sobre una pista de 0 a 100
function tramo(ini, fin, clase) {
  const d = crear("div", undefined, "tramo"), pista = crear("div", undefined, "pista"), s = crear("div", undefined, clase), a = Math.min(ini, fin);
  s.style.left = `${a}%`; s.style.width = `${Math.max(1.5, Math.abs(fin - ini))}%`;
  const queda = crear("div", undefined, "queda"); queda.style.width = `${a}%`;
  pista.append(queda, s);
  d.append(pista, crear("b", `${num(ini, 0)} → ${num(fin, 0)} %`));
  return d;
}

// ---- El coche visto desde arriba, por capas ----
const LADOS = [["left_front", "delantera izquierda", 0, 0], ["right_front", "delantera derecha", 1, 0], ["left_rear", "trasera izquierda", 0, 1], ["right_rear", "trasera derecha", 1, 1]];
const ASIENTOS = [["main", "del conductor", 0, 0], ["copilot", "del copiloto", 1, 0], ["lr", "trasero izquierdo", 0, 1], ["rr", "trasero derecho", 1, 1]];

function dibujoCoche(estado) {
  const S = estado.secciones, d = { ...(S.Clima?.datos || {}), ...(S.Estado?.datos || {}) }, hay = (re) => Object.keys(d).some((k) => re.test(k));
  const capas = [["ruedas", "Ruedas", /_tire_pressure$/], ["puertas", "Puertas", /_(front|rear)_door$|trunk_lid|forehold/], ["ventanas", "Ventanillas", /_window$/], ["asientos", "Asientos", /seat_(heat|ventilation)_state$/]].filter(([, , re]) => hay(re));
  const caja = crear("div"), control = crear("div"), texto = crear("p", "", "nota"); texto.setAttribute("aria-live", "polite");
  const decir = (k) => d[k] === undefined ? "sin dato" : valorTexto(k, d[k], d);
  let elegida = capas.some(([k]) => k === vista.capa) ? vista.capa : capas[0]?.[0];
  const pinta = () => {
    const capa = capas.length ? elegida : "", svg = nodo("svg", { viewBox: "0 0 340 350", class: `coche${capa ? "" : " dormido"}`, role: "group", "aria-label": "El coche visto desde arriba" });
    svg.append(nodo("path", { class: "chapa", d: "M120,58Q124,22 170,20Q216,22 220,58L224,120V285Q222,326 170,328Q118,326 116,285V120z" }),
      nodo("path", { class: "luna", d: "M130,118Q170,98 210,118L203,146Q170,136 137,146z" }), nodo("path", { class: "techo", d: "M137,152Q170,143 203,152V244Q170,252 137,244z" }),
      nodo("path", { class: "luna", d: "M137,252Q170,260 203,252L209,276Q170,290 131,276z" }),
      nodo("path", { class: "luna", d: "M144,156Q170,150 196,156V228Q170,233 144,228z" }), nodo("path", { class: "barras", d: "M133,154V246M207,154V246M124,62Q132,92 130,114M216,62Q208,92 210,114" }),
      nodo("path", { class: "chapa", d: "M118,112L102,115Q99,124 104,125L117,122zM222,112L238,115Q241,124 236,125L223,122z" }),
      nodo("path", { class: "tira", d: "M126,46Q130,33 144,29M214,46Q210,33 196,29" }), nodo("path", { class: "tira atras", d: "M121,306Q126,319 170,321Q214,319 219,306" }));
    texto.textContent = capa ? "Toca una pieza para ver su estado." : "";
    const pieza = (atributos, clase, detalle) => {
      const p = nodo("rect", { ...atributos, class: `pieza ${clase}`, ...(detalle && { tabindex: 0, role: "button", "aria-label": detalle }) });
      if (detalle) {
        const ver = () => { svg.querySelectorAll(".activa").forEach((n) => n.classList.remove("activa")); p.classList.add("activa"); texto.textContent = detalle; };
        p.addEventListener("click", ver); p.addEventListener("focus", ver);
      } else p.classList.add("fija");
      svg.append(p);
    };
    const rotulo = (der, y, grande, chico, clase = "") => svg.append(
      nodo("text", { x: der ? 250 : 90, y, "text-anchor": der ? "start" : "end", class: `rotulo ${clase}` }, grande), nodo("text", { x: der ? 250 : 90, y: y + 17, "text-anchor": der ? "start" : "end" }, chico));
    for (const [k, n, der, atras] of LADOS) {
      const rueda = { x: der ? 220 : 102, y: atras ? 246 : 66, width: 18, height: 48, rx: 6 }, puerta = { x: der ? 215 : 113, y: atras ? 188 : 126, width: 12, height: 54, rx: 4 }, y = atras ? 212 : 150;
      if (capa === "ruedas") {
        const v = d[`${k}_tire_pressure`], aviso = d[`${k}_tire_status`] > 0;
        pieza(rueda, aviso ? "alerta" : "", `Rueda ${n}: ${decir(`${k}_tire_pressure`)}${aviso ? ", con aviso" : ""}`);
        rotulo(der, atras ? 274 : 94, typeof v === "number" ? v.toLocaleString("es-ES", { maximumFractionDigits: 2 }) : "–", aviso ? "¡Aviso!" : String(d.tire_press_unit || "").toLowerCase(), "cifra");
      } else pieza(rueda, "tenue");
      if (capa === "puertas") {
        const abierta = d[`${k}_door`] === "OPEN", c = d[`${k}_door_lock`], cierre = c === "LOCKED" ? "con cierre" : c === "UNLOCKED" ? "sin cierre" : "";
        pieza(puerta, abierta ? "alerta" : "hueco", `Puerta ${n}: ${decir(`${k}_door`).toLowerCase()}${cierre && `, ${cierre}`}`);
        rotulo(der, y, d[`${k}_door`] === undefined ? "–" : decir(`${k}_door`), cierre, abierta ? "malo" : "");
      } else if (capa === "ventanas") {
        const v = d[`${k}_window`], p = d[`${k}_window_pct`];
        pieza({ ...puerta, y: puerta.y + 8, height: 38 }, v === "OPEN" ? "alerta" : "hueco", `Ventanilla ${n}: ${decir(`${k}_window`).toLowerCase()}`);
        rotulo(der, y, v === undefined ? "–" : decir(`${k}_window`), v === "OPEN" && typeof p === "number" ? `${num(p, 0)} %` : "", v === "OPEN" ? "malo" : "");
      } else pieza(puerta, "tenue");
    }
    if (capa === "asientos") for (const [k, n, der, atras] of ASIENTOS) {
      const calor = d[`${k}_seat_heat_state`], aire = d[`${k}_seat_ventilation_state`], si = (v) => v === "LOW" || v === "HIGH";
      const que = si(calor) ? "Calor" : si(aire) ? "Aire" : calor || aire ? "Apagado" : "–", nivel = si(calor) ? decir(`${k}_seat_heat_state`) : si(aire) ? decir(`${k}_seat_ventilation_state`) : "";
      pieza({ x: der ? 173 : 141, y: atras ? 200 : 156, width: 26, height: 34, rx: 7 }, si(calor) ? "calor" : si(aire) ? "aire" : "hueco", `Asiento ${n}: ${que.toLowerCase()} ${nivel.toLowerCase()}`);
      rotulo(der, atras ? 218 : 172, que, nivel);
    }
    for (const [k, n, y] of [["forehold", "Capó", 34], ["trunk_lid", "Maletero", 302]]) pieza({ x: 138, y, width: 64, height: 12, rx: 5 }, capa !== "puertas" ? "tenue" : d[k] === "OPEN" ? "alerta" : "hueco", capa === "puertas" ? `${n}: ${decir(k).toLowerCase()}` : "");
    caja.replaceChildren(svg);
  };
  if (capas.length > 1) segmento(control, "Qué ver del coche", capas.map(([k, n]) => [k, n]), elegida, (k) => { vista.capa = elegida = k; pinta(); });
  pinta();
  const puertas = Object.keys(d).filter((k) => /_(front|rear)_door$|^trunk_lid$|^forehold$/.test(k)), abiertas = puertas.filter((k) => d[k] === "OPEN").length;
  const chip = !S.Estado ? crear("p", "Coche dormido: sin datos de ruedas ni puertas", "chip")
    : crear("p", !puertas.length ? "Sin datos de puertas" : abiertas ? `⚠ ${abiertas === 1 ? "Hay 1 abierta" : `Hay ${abiertas} abiertas`}` : "✓ Todo cerrado", abiertas ? "chip alerta" : "chip");
  return tarjeta("Tu coche", chip, control, caja, texto, nota(S.Estado ? `Leído: ${fecha(S.Estado.hora)}` : "Para verlos, haz la lectura con el coche encendido o recién apagado."));
}

// ---- Conexión y carga en fichas ----
function fichasEstado(S) {
  const c = S.Carga?.datos || {}, p = S["Carga programada"]?.datos || {}, a = S["Corriente AC"]?.datos || {}, e = S.Estado?.datos || {}, w = S.Software?.datos || {}, f = [];
  const v = (o, k) => valorTexto(k, o[k], o);
  if (c.connect_state !== undefined) f.push(["cable", v(c, "connect_state"), "Cable de carga"]);
  if (c.charging_state !== undefined) f.push(["rayo", v(c, "charging_state"), "Carga", c.charging_state === 1 || c.charging_state === "CHARGING" ? "buena" : ""]);
  if (p["charge.start_time"]) f.push(["reloj", p["charge.status"] === false ? "Desactivada" : p["charge.start_time"].slice(0, 5), p["charge.charge_until_full"] ? "Carga programada, hasta el 100 %" : "Carga programada"]);
  if (a.current_ev_current_limit !== undefined) f.push(["tope", v(a, "current_ev_current_limit"), "Límite de corriente"]);
  if (e.online_state !== undefined) f.push(["senal", v(e, "online_state"), "Conexión"]);
  if (e.sentry_status !== undefined) f.push(["ojo", v(e, "sentry_status"), "Modo centinela"]);
  if (w.current_version) f.push(["software", w.current_version, w.upgrade_status === "UPGRADE_AVAILABLE" ? "Hay una actualización" : "Software", w.upgrade_status === "UPGRADE_AVAILABLE" ? "aviso" : ""]);
  return f.length ? [tarjeta("De un vistazo", fichas(f), ...(S.Carga ? [nota(`Leído: ${fecha(S.Carga.hora)}`)] : []))] : [];
}

// ---- Calculadora de carga sobre un día de 24 horas ----
function calculadoraCarga(S, soc, cap, precio) {
  const p = S["Carga programada"]?.datos || {}, hora = p["charge.status"] !== false && /^\d\d:\d\d/.test(p["charge.start_time"] || "") ? p["charge.start_time"].slice(0, 5) : null;
  const control = crear("div"), res = crear("p", "", "titular"), detalle = crear("p", "", "nota"), dia = crear("div", undefined, "dia"), horas = crear("div", undefined, "horas");
  horas.append(...["0 h", "6 h", "12 h", "18 h", "24 h"].map((t) => crear("span", t)));
  const et = crear("label"), fila = crear("span", "Cargar hasta ", "fila"), val = crear("b"), rango = crear("input");
  Object.assign(rango, { type: "range", min: 10, max: 100, step: 5, value: vista.objetivo });
  fila.append(val); et.append(fila, rango);
  res.setAttribute("aria-live", "polite");
  const barra = crear("div");
  const etA = crear("label"), filaA = crear("span", "Intensidad ", "fila"), valA = crear("b"), rangoA = crear("input");
  Object.assign(rangoA, { type: "range", min: 6, step: 1 });
  filaA.append(valA); etA.append(filaA, rangoA);
  const ponerToma = () => { const t = TOMAS[vista.toma]; etA.hidden = !t; if (t) { rangoA.max = t[2]; rangoA.value = amperiosDe(); } };
  const pinta = () => {
    if (TOMAS[vista.toma]) valA.textContent = `${amperiosDe()} A, ${num(amperiosDe() * TOMAS[vista.toma][1])} kW`;
    vista.objetivo = Number(rango.value); val.textContent = `${vista.objetivo} %`;
    dia.replaceChildren(); barra.replaceChildren(tramo(soc, Math.max(soc, vista.objetivo), "carga"));
    if (vista.objetivo <= soc) { res.textContent = "Ya tienes esa batería"; detalle.textContent = ""; return; }
    const rapida = vista.toma === "rapida", ef = rapida ? 1 : 0.9, kwh = (vista.objetivo - soc) * cap / 100, h = kwh / (rapida ? KW_RAPIDA : amperiosDe() * TOMAS[vista.toma][1] * ef), min = Math.round(h * 60);
    const ahora = new Date(), ini = hora && vista.inicio === "programada" ? Number(hora.slice(0, 2)) + Number(hora.slice(3)) / 60 : ahora.getHours() + ahora.getMinutes() / 60;
    const reloj = (x) => { const m = Math.round(x * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
    res.textContent = min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
    const fin = ini + h;
    for (const [a, b] of h >= 24 ? [[0, 24]] : fin > 24 ? [[ini, 24], [0, fin - 24]] : [[ini, fin]]) { const s = crear("div"); s.style.left = `${a / 24 * 100}%`; s.style.width = `${Math.max(0.8, (b - a) / 24 * 100)}%`; dia.append(s); }
    detalle.textContent = `De ${reloj(ini)} a ${reloj(fin)}${h >= 24 ? `, ${Math.floor(fin / 24)} día(s) después` : fin >= 24 ? " del día siguiente" : ""}. Entran ${num(kwh)} kWh en la batería` + (precio > 0 && !rapida ? ` y pagas unos ${num(kwh / ef * precio, 2)} €.` : ".")
      + (rapida ? ` Calculado a ${KW_RAPIDA} kW, la media entre el 10 y el 80 % según EV Database. Por encima del 80 %, o con la batería fría, tarda más.` : " Estimación con un 10 % de pérdidas.");
  };
  rango.oninput = pinta;
  rangoA.oninput = () => { vista.amperios = Number(rangoA.value); pinta(); };
  segmento(control, "Enchufe", [...Object.entries(TOMAS).map(([k, [n]]) => [k, n]), ["rapida", "Rápida"]], vista.toma, (n) => { vista.toma = n; ponerToma(); pinta(); });
  control.append(etA); ponerToma();
  if (hora) segmento(control, "Inicio", [["programada", `A las ${hora}`], ["ahora", "Ahora"]], vista.inicio, (n) => { vista.inicio = n; pinta(); });
  pinta();
  return tarjeta("¿Cuánto tardo en cargar?", et, control, barra, res, dia, horas, detalle);
}

// ---- Vida del coche ----
function vidaCoche(S, u, cap, precio) {
  const total = S["Consumo BYD"]?.datos["cumulative_energy_consumption.avg_ev_consumption"], f = [["ruta", `${num(u.km, 0)} km`, "Recorridos"], ["mundo", num(u.km / 40075, 2), "Vueltas a la Tierra"]];
  if (total > 0) {
    const kwh = u.km * total / 100;
    f.push(["rayo", `${num(kwh, 0)} kWh`, "Energía gastada"], ["pila", num(kwh / cap, 0), "Baterías completas"]);
    if (precio > 0) f.push(["euro", `${num(kwh * precio, 0)} €`, "A tu precio de la luz"]);
  }
  return tarjeta("La vida de tu coche", fichas(f), ...(total > 0 ? [nota(`Calculado con la media total de BYD, ${num(total)} kWh/100 km.`)] : []));
}

// ---- Avisos y temperatura ----
function avisosCoche(s) {
  const filas = Object.entries(s.datos).filter(([k, x]) => AVISOS.test(k) && NOMBRES[k] && typeof x === "number" && x >= 0);
  if (!filas.length) return [];
  const mal = filas.filter(([, x]) => x > 0).length, g = crear("div", undefined, "luces");
  for (const [k, x] of filas.sort((a, b) => b[1] - a[1])) { const d = crear("div", undefined, x > 0 ? "luz malo" : "luz"); d.append(crear("b", x > 0 ? "!" : "✓"), crear("span", NOMBRES[k])); g.append(d); }
  return [tarjeta("Avisos", crear("p", mal ? `⚠ ${mal} con aviso` : "✓ Todo normal", mal ? "chip alerta" : "chip"), g, nota(`Leído: ${fecha(s.hora)}`))];
}
function temperaturas(S) {
  const d = { ...(S.Clima?.datos || {}), ...(S.Estado?.datos || {}) }, ts = [["Interior", d.temp_in_car], ["Exterior", d.temp_out_car], ["Elegida", d.main_setting_temp_new]].filter(([n, t]) => typeof t === "number" && t > -40 && t < 80 && !(n === "Elegida" && t < 15));
  if (!ts.length) return [];
  const g = crear("div", undefined, "termos");
  for (const [n, t] of ts) {
    const svg = nodo("svg", { viewBox: "0 0 40 120", "aria-hidden": "true" }), h = Math.max(2, Math.min(78, (t + 10) / 55 * 78)), caja = crear("div");
    svg.append(nodo("rect", { x: 13, y: 6, width: 14, height: 90, rx: 7, class: "vidrio" }), nodo("circle", { cx: 20, cy: 102, r: 14, class: "mercurio" }), nodo("rect", { x: 16, y: 92 - h, width: 8, height: h + 6, rx: 4, class: "mercurio" }));
    const p = crear("p"); p.append(crear("b", `${num(t, 0)} °C`), crear("span", n)); caja.append(svg, p); g.append(caja);
  }
  return [tarjeta("Temperatura", g, nota(`Leído: ${fecha((S.Estado || S.Clima).hora)}`))];
}

// ---- Gráfica que da BYD, comparada con la media del modelo ----
function graficaByd(s) {
  const tuya = s.datos["self_graph.energy_consumption"], modelo = s.datos["auto_model_graph.energy_consumption"];
  if (!Array.isArray(tuya) || tuya.length < 2) return [];
  const caja = crear("div"), ley = crear("div", undefined, "leyenda"), series = [["byd", "Tu coche, según BYD", tuya], ...(Array.isArray(modelo) && modelo.length === tuya.length ? [["modelo", "Media de tu modelo", modelo]] : [])];
  for (const [k, n] of series) { const x = crear("span"); x.append(crear("i", undefined, k), n); ley.append(x); }
  const t = tarjeta("Lo que dibuja BYD", ley, caja, nota("En kWh/100 km. BYD no explica qué periodo cubre cada punto, y son sus cifras, no las reales."));
  lienzo(caja, (c, W) => {
    const H = 200, izq = 30, base = 180, alto = 165, e = escala(Math.max(...series.flatMap((x) => x[2]))), y = (n) => base - n / e.max * alto, paso = (W - izq) / tuya.length, x = (i) => izq + (i + 0.5) * paso;
    const svg = nodo("svg", { width: W, height: H, role: "group", "aria-label": "Consumo según BYD y media del modelo" }), g = globo(c);
    ejes(svg, W, izq, y, e);
    for (const [k, , vs] of [...series].reverse()) {
      svg.append(nodo("polyline", { class: `trazo ${k}`, points: vs.map((n, i) => `${x(i)},${y(n)}`).join(" ") }));
      vs.forEach((n, i) => svg.append(nodo("circle", { cx: x(i), cy: y(n), r: 4, class: `nudo ${k}` })));
    }
    tuya.forEach((n, i) => {
      const zona = nodo("rect", { x: izq + i * paso, y: 0, width: paso, height: base, class: "zona", tabindex: 0, role: "button", "aria-label": `Punto ${i + 1}: ${series.map((q) => `${q[1]} ${num(q[2][i])}`).join(", ")}` });
      svg.append(zona);
      zonaActiva(svg, zona, () => g.ver(x(i), y(Math.max(...series.map((q) => q[2][i]))), `Punto ${i + 1} de ${tuya.length}`, series.map((q) => [q[0], q[1], num(q[2][i])])), g.quitar);
    });
    c.prepend(svg);
  });
  return [t];
}

// ---- Pestaña Coche: el dibujo a la vista y lo demás en fichas ----
function repartoByd(byd) {
  const reparto = [["Conducción", "drive"], ["Climatización", "air"], ["Electrónica", "elect"], ["Otros", "other"]].map(([n, k]) => [n, byd.datos[`nearest_energy_consumption.${k}_distribution`]]).filter(([, v]) => typeof v === "number");
  return reparto.some(([, v]) => v > 0) ? [tarjeta("En qué se va la energía", barras(reparto.map(([n, v]) => [n, v, `${num(v, 0)} %`])))] : [];
}
function pintarCoche(ls, estado, cap, precio) {
  const S = estado?.secciones, u = ls[ls.length - 1];
  $("dibujo").replaceChildren(S ? dibujoCoche(estado) : tarjeta("Tu coche", nota("Todavía no hay datos detallados. Llegarán con la próxima lectura manual.")));
  presionManual(ls, estado);
  revisiones(u);
  poner("taller", String(leerTaller().length || ""), libroTaller(u));
  poner("cuidado", "", cargaCompleta(ls, estado));
  poner("frenos", "", desgaste());
  poner("vida", `${num(u.km, 0)} km`, cuentakilometros(u), vidaCoche(S || {}, u, cap, precio));
  if (!S) return;
  const conexion = fichasEstado(S), avisos = S.Estado ? avisosCoche(S.Estado) : [], temp = temperaturas(S), fallos = Object.keys(estado.errores || {}), dentro = S.Estado?.datos.temp_in_car;
  if (conexion.length) poner("conexion", "", ...conexion);
  if (avisos.length) poner("avisos", avisos[0].querySelector(".chip").textContent, ...avisos);
  if (temp.length) poner("interior", typeof dentro === "number" && dentro > -40 && dentro < 80 ? `${num(dentro, 0)} °C` : "", ...temp);
  poner("datos", "", ...(fallos.length ? [tarjeta("Sin respuesta en la última lectura", nota(`${fallos.join(", ")}. Si había un dato anterior, se muestra ese con su hora.`))] : []), datosEnTexto(S));
}

// ---- Récords de los viajes ----
function records(vs, cap) {
  const ok = vs.filter((v) => v.gasto > 0), largos = ok.filter((v) => v.km >= 20), valor = (v) => v.gasto * cap / v.km, f = [];
  if (!ok.length) return [];
  const lejos = ok.reduce((a, b) => b.km > a.km ? b : a), t = resumen(ok, cap);
  f.push(["ruta", `${num(lejos.km, 0)} km`, `El más largo, ${diaCorto(lejos.fin.hora_utc)}`], ["rayo", `${num(t.kwh)} kWh`, `En ${num(t.n, 0)} ${t.n === 1 ? "viaje" : "viajes"}`]);
  if (largos.length > 1) {
    const orden = [...largos].sort((a, b) => valor(a) - valor(b)), m = orden[0], p = orden[orden.length - 1];
    f.push(["hoja", num(valor(m)), `El que menos gastó, ${diaCorto(m.fin.hora_utc)}`, "buena"], ["tope", num(valor(p)), `El que más gastó, ${diaCorto(p.fin.hora_utc)}`]);
  }
  return [tarjeta("Tus viajes en cifras", fichas(f), ...(largos.length > 1 ? [nota("Consumos en kWh/100 km, solo de viajes de 20 km o más.")] : []))];
}
