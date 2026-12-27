"use strict";
// Comparativas y proyecciones. Referencias externas (consultadas el 27-12-2026):
// EV Database, BYD ATTO 3 MY25: estimaciones en kWh/100 km. Templado: 23 °C sin aire. Frío: -10 °C con calefacción. Autopista: 110 km/h.
const REFERENCIAS = { templado: { Ciudad: 12, Mixto: 15.5, Autopista: 19.5 }, frio: { Ciudad: 17.8, Mixto: 21.2, Autopista: 25.2 } };
const KW_RAPIDA = 73; // media medida entre el 10 y el 80 % (EV Database, batería de 60,5 kWh)
// Garantía general de BYD España: [nombre, años, km]
const GARANTIAS = [["Batería (70 % de capacidad)", 8, 250000], ["Motor", 8, 150000], ["Coche completo", 6, 150000]];

let propias = null, deByd = [], error = ""; // se rellenan al calcular y se usan al montar las fichas
Object.assign(vista, { clima: "templado", ruta: 400, salida: "llena", ritmo: null });
const OTROS = "byd-otros";
function otros() { try { return JSON.parse(localStorage.getItem(OTROS)) || {}; } catch { return {}; } }
const guardarOtro = (k, v) => { if (ejemplo) return; localStorage.setItem(OTROS, JSON.stringify({ ...otros(), [k]: v })); avisarCambio(); };

function campo(texto, tipo, valor, marcador, alCambiar) {
  const l = crear("label", texto), i = crear("input");
  i.type = tipo; i.value = valor || ""; i.placeholder = marcador;
  if (tipo === "text") i.inputMode = "decimal";
  i.addEventListener("input", () => alCambiar(i.value));
  l.append(i);
  return l;
}
function deslizador(texto, min, max, paso, valor, alCambiar) {
  const l = crear("label"), f = crear("span", texto, "fila"), b = crear("b"), i = crear("input");
  Object.assign(i, { type: "range", min, max, step: paso, value: valor });
  i.addEventListener("input", () => alCambiar(Number(i.value), b));
  f.append(b); l.append(f, i); alCambiar(Number(valor), b);
  return l;
}

// ---- Tu consumo, comparado ----
function contexto(ref, total) {
  if (!ref || !(ref.valor > 0)) return [];
  const refs = Object.entries(REFERENCIAS).flatMap(([c, o]) => Object.entries(o).map(([n, v]) => [`${n}, ${c === "frio" ? "con mucho frío" : "tiempo templado"}`, v]));
  const cerca = refs.reduce((a, b) => Math.abs(b[1] - ref.valor) < Math.abs(a[1] - ref.valor) ? b : a);
  const filas = [...refs.map(([n, v]) => [n, v, num(v), "ref"]), ["Tú, ahora", ref.valor, num(ref.valor), "real"], ...(total > 0 ? [["Tu media de toda la vida", total, num(total), "byd"]] : [])].sort((a, b) => a[1] - b[1]);
  return [tarjeta("¿Es mucho o poco?", crear("p", `Gastas como un Atto 3 en: ${cerca[0].toLowerCase()}`, "frase"), barras(filas),
    nota("En kWh/100 km. En gris, estimaciones de EV Database para el Atto 3 de 2025: autopista a 110 km/h, templado a 23 °C y frío a −10 °C con calefacción."))];
}

// ---- Hasta dónde llegas según el viaje ----
function autonomias(u, cap, ref, estado) {
  const caja = crear("div"), control = crear("div"), e = estado?.secciones?.Estado?.datos || {};
  const pinta = () => {
    const km = (c) => u.soc * cap / c, filas = Object.entries(REFERENCIAS[vista.clima]).map(([n, c]) => [n, km(c), `${num(km(c), 0)} km`, "ref"]);
    if (ref && ref.valor > 0) filas.push(["A tu consumo", km(ref.valor), `${num(km(ref.valor), 0)} km`, "real"]);
    if (e.elec_percent === u.soc && e.endurance_mileage > 0) filas.push(["Lo que promete BYD", e.endurance_mileage, `${num(e.endurance_mileage, 0)} km`, "byd"]);
    caja.replaceChildren(barras(filas.sort((a, b) => b[1] - a[1])));
  };
  segmento(control, "Tiempo", [["templado", "Templado, 23 °C"], ["frio", "Frío, −10 °C"]], vista.clima, (v) => { vista.clima = v; pinta(); });
  pinta();
  return tarjeta(`Con el ${num(u.soc, 0)} %, ¿hasta dónde?`, control, caja, nota("Hasta agotar la batería. Consumos de referencia de EV Database, estimados."));
}

// ---- Viaje largo con paradas ----
function viajeLargo(u, cap, ref) {
  const c0 = crear("div"), linea = crear("div"), res = crear("p", "", "titular"), det = crear("p", "", "nota"), hay = ref && ref.valor > 0;
  let ritmo = vista.ritmo || (hay ? "tuyo" : "templado");
  if (!hay && ritmo === "tuyo") ritmo = "templado";
  res.setAttribute("aria-live", "polite");
  const pinta = () => {
    const c = ritmo === "tuyo" ? ref.valor : REFERENCIAS[ritmo].Autopista, porPct = cap / c, s0 = vista.salida === "llena" ? 100 : u.soc, D = vista.ruta;
    const primero = Math.max(0, s0 - 10) * porPct, tramoKm = 70 * porPct, paradas = [];
    let llegada = s0 - D / porPct;
    if (D > primero) {
      let km = primero, falta = D - primero;
      while (falta > 0.01) { const t = Math.min(falta, tramoKm), pct = t / porPct; paradas.push({ km, pct, min: pct * cap / 100 / KW_RAPIDA * 60 }); km += t; falta -= t; }
      llegada = 10;
    }
    const min = Math.round(paradas.reduce((s, p) => s + p.min, 0));
    res.textContent = !paradas.length ? "Sin paradas" : `${paradas.length} ${paradas.length === 1 ? "parada" : "paradas"}, ${min >= 60 ? `${Math.floor(min / 60)} h ` : ""}${min % 60} min`;
    det.textContent = `Llegas con el ${num(llegada, 0)} %. Gastas ${num(D * c / 100)} kWh a ${num(c)} kWh/100 km.` + (paradas.length ? ` ${paradas.map((p, i) => `Parada ${i + 1}: km ${num(p.km, 0)}, del 10 al ${num(10 + p.pct, 0)} %, ${num(p.min, 0)} min.`).join(" ")}` : "");
    lienzo(linea, (k, W) => {
      const svg = nodo("svg", { width: W, height: 74, "aria-hidden": "true" }), x = (km) => 12 + km / D * (W - 24);
      svg.append(nodo("line", { x1: x(0), x2: x(D), y1: 34, y2: 34, class: "via" }));
      for (const p of paradas) svg.append(nodo("circle", { cx: x(p.km), cy: 34, r: 11, class: "parada" }), nodo("path", { d: ICONOS.rayo, class: "rayo", transform: `translate(${x(p.km) - 7},27) scale(.58)` }), nodo("text", { x: Math.max(16, Math.min(W - 16, x(p.km))), y: 14, "text-anchor": "middle" }, `${num(p.min, 0)} min`));
      svg.append(nodo("circle", { cx: x(0), cy: 34, r: 7, class: "extremo" }), nodo("circle", { cx: x(D), cy: 34, r: 7, class: "extremo" }), nodo("text", { x: 4, y: 66 }, `Salida, ${num(s0, 0)} %`), nodo("text", { x: W - 4, y: 66, "text-anchor": "end" }, `Km ${num(D, 0)}, ${num(llegada, 0)} %`));
      k.append(svg);
    });
  };
  const d = deslizador("Distancia", 100, 1200, 25, vista.ruta, (n, b) => { vista.ruta = n; b.textContent = `${num(n, 0)} km`; pinta(); });
  segmento(c0, "Salida", [["llena", "Salgo al 100 %"], ["actual", `Con el ${num(u.soc, 0)} % actual`]], vista.salida, (v) => { vista.salida = v; pinta(); });
  segmento(c0, "Consumo", [...(hay ? [["tuyo", "Tu consumo"]] : []), ["templado", "Autopista"], ["frio", "Con frío"]], ritmo, (v) => { ritmo = vista.ritmo = v; pinta(); });
  return tarjeta("Planifica un viaje largo", d, c0, linea, res, det, nota(`Cargando del 10 al 80 % a ${KW_RAPIDA} kW de media, dato de EV Database. No cuenta desvíos, esperas ni cargadores disponibles.`));
}

// ---- Calendario de actividad ----
function calendario(ls, vs) {
  const dias = new Map(), clave = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  for (const v of vs) { const k = clave(new Date(v.fin.hora_utc)); dias.set(k, (dias.get(k) || 0) + v.km); }
  if (!dias.size) return [];
  const caja = crear("div"), ley = crear("p", "Menos ", "leyenda cal"), max = Math.max(...dias.values()), nivel = (km) => km ? Math.max(1, Math.ceil(km / max * 4)) : 0;
  for (let i = 0; i < 5; i++) ley.append(crear("i", undefined, `n${i}`));
  ley.append(" Más");
  const t = tarjeta("Días con el coche", caja, ley, nota(`${num(dias.size, 0)} ${dias.size === 1 ? "día" : "días"} con viajes registrados.`));
  lienzo(caja, (c, W) => {
    const paso = 19, izq = 22, n = Math.min(26, Math.floor((W - izq) / paso)), svg = nodo("svg", { width: W, height: 156, role: "group", "aria-label": "Kilómetros por día" }), g = globo(c);
    const fin = new Date(ls[ls.length - 1].hora_utc), lunes = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() - (fin.getDay() + 6) % 7 - (n - 1) * 7);
    ["L", "", "X", "", "V", "", "D"].forEach((d, i) => svg.append(nodo("text", { x: 0, y: 32 + i * paso }, d)));
    let mes = -1, ultimoX = -99;
    for (let s = 0; s < n; s++) for (let d = 0; d < 7; d++) {
      const f = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + s * 7 + d), x = izq + s * paso;
      if (f > fin) continue;
      if (d === 0 && f.getMonth() !== mes) { mes = f.getMonth(); if (x - ultimoX > 34) { svg.append(nodo("text", { x, y: 12 }, f.toLocaleDateString("es-ES", { month: "short" }))); ultimoX = x; } }
      const km = dias.get(clave(f)) || 0, q = nodo("rect", { x, y: 19 + d * paso, width: 16, height: 16, rx: 4, class: `dia-n n${nivel(km)}` });
      svg.append(q);
      if (km) {
        const largo = f.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" });
        Object.entries({ tabindex: 0, role: "button", "aria-label": `${largo}: ${num(km, 0)} km` }).forEach(([k, v]) => q.setAttribute(k, v));
        zonaActiva(svg, q, () => g.ver(x + 8, 40 + d * paso, largo, [["", "Distancia", `${num(km, 0)} km`]]), g.quitar);
      }
    }
    c.prepend(svg);
  });
  return [t];
}

// ---- Eléctrico frente a gasolina ----
function gasolina(u, precio, total) {
  const o = otros(), caja = crear("div"), dos = crear("div", undefined, "dos"), est = ejemplo ? { l100: "6,5", eurol: "1,50" } : { l100: o.l100, eurol: o.eurol };
  const pinta = () => {
    const l = decimal(est.l100 || 0), e = decimal(est.eurol || 0);
    if (!(l > 0 && e > 0)) return caja.replaceChildren(nota("Escribe lo que gastaba tu coche anterior, o uno parecido, y el precio de la gasolina."));
    const litros = u.km * l / 100, gas = litros * e, luz = total > 0 && precio > 0 ? u.km * total / 100 / 0.9 * precio : null;
    const euros = (n) => `${num(n, 0)} €`;
    caja.replaceChildren(...(luz === null ? [] : [crear("p", gas > luz ? `Has ahorrado unos ${euros(gas - luz)}` : `Has gastado unos ${euros(luz - gas)} más`, "titular")]),
      barras([["Con gasolina", gas, euros(gas), "byd"], ...(luz === null ? [] : [["Con tu Atto 3", luz, euros(luz), "carga"]])]),
      nota(`En tus ${num(u.km, 0)} km habrías quemado ${num(litros, 0)} litros.${luz === null ? " Pon el precio de la luz en Ajustes para ver el ahorro." : " Supone que cargas siempre a tu precio de la luz, con un 10 % de pérdidas. Si usas cargadores rápidos, el ahorro es menor."}`));
  };
  dos.append(campo("Litros a los 100 km", "text", est.l100, "6,5", (v) => { est.l100 = v; guardarOtro("l100", v); pinta(); }), campo("Gasolina (€/litro)", "text", est.eurol, "1,50", (v) => { est.eurol = v; guardarOtro("eurol", v); pinta(); }));
  pinta();
  return tarjeta("¿Y si fuera de gasolina?", dos, caja);
}

// ---- Cuentakilómetros y garantía ----
function cuentakilometros(u) {
  const meta = (Math.floor(u.km / 5000) + 1) * 5000, d = crear("div", undefined, "odometro"), hecho = u.km - (meta - 5000);
  d.setAttribute("role", "img"); d.setAttribute("aria-label", `${num(u.km, 0)} kilómetros`);
  for (const x of String(Math.round(u.km)).padStart(6, "0")) d.append(crear("span", x));
  return tarjeta("Cuentakilómetros", d, barras([[`Camino de los ${num(meta, 0)} km`, hecho, `Faltan ${num(meta - u.km, 0)} km`, "real"]], 5000));
}
function garantia(u) {
  const caja = crear("div"), est = { mes: ejemplo ? "2025-04" : otros().matricula || "" }, ahora = ejemplo ? new Date(u.hora_utc) : new Date();
  const pinta = () => {
    const [a, m] = est.mes.split("-").map(Number), ini = a > 2000 && m ? new Date(a, m - 1, 1) : null, anos = ini ? (ahora - ini) / 31557600000 : 0, ritmo = anos > 0.08 ? u.km / anos : null;
    const g = crear("div");
    for (const [n, tope, kmTope] of GARANTIAS) {
      const quedaKm = Math.max(0, kmTope - u.km), b = [["Kilómetros", Math.min(u.km, kmTope) / kmTope, `${num(u.km, 0)} de ${num(kmTope, 0)}`, "real"]];
      if (ritmo) b.push(["Tiempo", Math.min(1, anos / tope), `${num(anos)} de ${tope} años`, "ref"]);
      g.append(crear("h3", n), barras(b, 1));
      if (ritmo) {
        const porKm = new Date(ahora.getTime() + quedaKm / ritmo * 31557600000), porTiempo = new Date(ini.getFullYear() + tope, ini.getMonth(), 1), antes = porKm < porTiempo;
        g.append(nota(quedaKm && porTiempo > ahora ? `A tu ritmo acaba por ${antes ? "kilómetros" : "tiempo"}: ${(antes ? porKm : porTiempo).toLocaleDateString("es-ES", { month: "long", year: "numeric" })}.` : "Ya habría terminado."));
      }
    }
    caja.replaceChildren(...(ritmo ? [fichas([["ruta", `${num(ritmo, 0)} km`, "Al año, de media"], ["reloj", `${num(ritmo / 12, 0)} km`, "Al mes, de media"]])] : [nota("Pon el mes de matriculación para ver tu ritmo y cuándo acaba cada garantía.")]), g);
  };
  const c = campo("Mes de matriculación", "month", est.mes, "", (v) => { est.mes = v; guardarOtro("matricula", v); pinta(); });
  pinta();
  return tarjeta("Garantía", c, caja, nota("Condiciones generales de BYD España, consultadas en diciembre de 2026. Confirma las de tu coche en el concesionario."));
}

// ---- Historial que guarda cada lectura: temperatura y ruedas ----
function porTemperatura(vs, cap) {
  const ps = vs.filter((v) => v.gasto > 0 && v.km >= 10 && v.ini).map((v) => {
    const t = [v.ini.extra?.temp, v.fin.extra?.temp].filter((x) => typeof x === "number");
    return t.length ? { v, t: t.reduce((a, b) => a + b, 0) / t.length, n: v.gasto * cap / v.km } : null;
  }).filter(Boolean);
  if (ps.length < 3) return [];
  const caja = crear("div"), t = tarjeta("Consumo según la temperatura", caja, nota("Cada punto es un viaje de 10 km o más, en kWh/100 km, con la temperatura exterior de sus lecturas."));
  lienzo(caja, (c, W) => {
    const H = 220, izq = 30, base = 180, alto = 166, e = escala(Math.max(...ps.map((p) => p.n))), a = Math.floor(Math.min(...ps.map((p) => p.t)) / 5) * 5, b = Math.max(a + 5, Math.ceil(Math.max(...ps.map((p) => p.t)) / 5) * 5);
    const x = (n) => izq + 8 + (n - a) / (b - a) * (W - izq - 22), y = (n) => base - n / e.max * alto, svg = nodo("svg", { width: W, height: H, role: "group", "aria-label": "Consumo según la temperatura exterior" }), g = globo(c);
    ejes(svg, W, izq, y, e);
    for (let n = a; n <= b; n += b - a > 20 ? 10 : 5) svg.append(nodo("text", { x: x(n), y: base + 20, "text-anchor": "middle" }, `${n} °C`));
    for (const p of ps) {
      const zona = nodo("circle", { cx: x(p.t), cy: y(p.n), r: 14, class: "zona", tabindex: 0, role: "button", "aria-label": `${num(p.t, 0)} °C, ${num(p.n)} kWh/100 km` });
      svg.append(nodo("circle", { cx: x(p.t), cy: y(p.n), r: 5, class: "burbuja" }), zona);
      zonaActiva(svg, zona, () => g.ver(x(p.t), y(p.n), fecha(p.v.fin.hora_utc), [["", "Temperatura", `${num(p.t, 0)} °C`], ["real", "Consumo", num(p.n)], ["", "Distancia", `${num(p.v.km, 0)} km`]]), g.quitar);
    }
    c.prepend(svg);
  });
  return [t];
}
function historialRuedas(ls) {
  const ps = ls.filter((l) => Array.isArray(l.extra?.ruedas)).slice(-60);
  if (ps.length < 2) return [];
  const g = crear("div", undefined, "mini"), f2 = (n) => n.toLocaleString("es-ES", { maximumFractionDigits: 2 }), todos = ps.flatMap((p) => p.extra.ruedas), lo = Math.min(...todos), hi = Math.max(...todos);
  ["Del. izquierda", "Del. derecha", "Tras. izquierda", "Tras. derecha"].forEach((n, i) => {
    const vs = ps.map((p) => p.extra.ruedas[i]), d = crear("div"), svg = nodo("svg", { viewBox: "0 0 140 44", "aria-hidden": "true" }), y = (v) => hi === lo ? 22 : 38 - (v - lo) / (hi - lo) * 32, x = (k) => 4 + k / (vs.length - 1) * 130, cambio = vs[vs.length - 1] - vs[0];
    svg.append(nodo("polyline", { class: "trazo", points: vs.map((v, k) => `${x(k)},${y(v)}`).join(" ") }), nodo("circle", { cx: x(vs.length - 1), cy: y(vs[vs.length - 1]), r: 4, class: "punto" }));
    d.append(crear("b", f2(vs[vs.length - 1])), crear("span", n), svg, crear("span", Math.abs(cambio) < 0.005 ? "Sin cambios" : `${cambio > 0 ? "+" : ""}${f2(cambio)} desde ${diaCorto(ps[0].hora_utc)}`));
    g.append(d);
  });
  return [tarjeta("Presión de las ruedas en el tiempo", g, nota("Sube con el calor y al rodar. Si una rueda baja y las otras no, revísala."))];
}

// ---- Fichas de consumo ----
function pintarCalculos(ls, vs, cap, precio, ref) {
  const ok = vs.filter((v) => v.gasto !== null), t = resumen(ok, cap), u = ls[ls.length - 1];
  propias = null; deByd = []; error = "";
  const dias = calendario(ls, vs);
  if (dias.length) poner("dias", "", ...dias);
  if (t.km && ref && ref.valor > 0) {
    const m = [...ok].reverse().find((v) => !v.manual && v.gasto > 0);
    if (m) {
      const f = crear("div", undefined, "formula"), pieza = (v, n, c) => { const d = crear("div", undefined, c); d.append(crear("b", v), crear("span", n)); return d; };
      f.append(pieza(`${num(m.gasto, 0)} %`, "batería"), crear("i", "×", "op"), pieza(num(cap), "kWh"), crear("i", "÷", "op"), pieza(num(m.km, 0), "km"), crear("i", "=", "op"), pieza(num(m.gasto * cap / m.km), "kWh/100", "igual"));
      poner("calculo", "", tarjeta("Tu último viaje", nota("Batería gastada, por la capacidad, entre los kilómetros:"), f, fichas([["pila", `${num(cap / 100, 3)} kWh`, "Cada 1 % de batería"], ["ruta", `${num(cap / ref.valor, 2)} km`, "Por cada 1 %"], ["tope", `±${num(cap / ref.km)}`, "Margen de tu media, en kWh/100 km"]])));
    }
    const km = (p) => p * cap / ref.valor, linea = (n, p, c) => [n, km(p), `${num(km(p), 0)} km`, c];
    propias = tarjeta("A tu consumo", barras([linea("Del 100 al 0 %", 100, "ref"), linea("Del 80 al 10 %", 70, "ref"), linea(`Con el ${num(u.soc, 0)} % actual`, u.soc, "real"), linea("Desde ahora hasta el 10 %", Math.max(0, u.soc - 10), "real")]));
    poner("total", `${num(t.kwh, 0)} kWh`, tarjeta("Total registrado", fichas([["ruta", `${num(t.km, 0)} km`, `En ${num(t.n, 0)} ${t.n === 1 ? "viaje" : "viajes"}`], ["rayo", `${num(t.kwh)} kWh`, "Energía"], ["tope", num(t.media), "kWh/100 km de media"], ["hoja", num(t.km / t.kwh, 2), "km por cada kWh"],
      ...(precio > 0 ? [["euro", `${num(t.kwh * precio, 2)} €`, "Coste, sin pérdidas de carga"], ["euro", `${num(t.kwh * precio / t.km * 100, 2)} €`, "Cada 100 km"]] : [])])));
    const tramos = [["Menos de 20 km", 0, 20], ["De 20 a 50 km", 20, 50], ["50 km o más", 50, Infinity]].map(([n, a, b]) => [n, resumen(ok.filter((v) => v.km >= a && v.km < b), cap)]).filter(([, r]) => r.n);
    poner("distancia", "");
    $("por-distancia").replaceChildren(tarjeta("De media", barras(tramos.map(([n, r]) => [`${n} (${num(r.n, 0)} ${r.n === 1 ? "viaje" : "viajes"})`, r.media, num(r.media)])), nota("Consumo medio en kWh/100 km.")));
    const meses = new Map();
    for (const v of ok) { const d = new Date(v.fin.hora_utc), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; meses.set(k, [...(meses.get(k) || []), v]); }
    const rs = [...meses].reverse().map(([k, x]) => [`${k.slice(5)}/${k.slice(0, 4)}`, resumen(x, cap)]), [a, b] = rs, tabl = crear("details");
    tabl.append(crear("summary", "Ver la tabla"), tabla(["Mes", "km", "kWh", "kWh/100", ...(precio > 0 ? ["€"] : [])], rs.map(([n, r]) => [n, num(r.km, 0), num(r.kwh), num(r.media), ...(precio > 0 ? [num(r.kwh * precio, 2)] : [])])));
    const cambio = b && a[1].km >= 50 && b[1].km >= 50 && b[1].media > 0 ? (a[1].media / b[1].media - 1) * 100 : null;
    poner("meses", rs.length ? num(rs[0][1].media) : "", tarjeta("Mes a mes", ...(cambio === null ? [] : [crear("p", Math.abs(cambio) < 1 ? "Gastas igual que el mes anterior" : `Gastas un ${num(Math.abs(cambio), 0)} % ${cambio > 0 ? "más" : "menos"} que el mes anterior`, "frase")]), barras(rs.slice(0, 12).map(([n, r]) => [`${n}, ${num(r.km, 0)} km`, r.media, `${num(r.media)} kWh/100`])), tabl));
    const comp = ok.filter((v) => v.km >= 40 && v.fin.byd_kwh100 > 0 && v.gasto > 0);
    if (comp.length) {
      const real = resumen(comp, cap).media, byd = comp.reduce((s, v) => s + v.fin.byd_kwh100 * v.km, 0) / comp.reduce((s, v) => s + v.km, 0), dif = (byd / real - 1) * 100;
      error = Math.abs(dif) < 1 ? "" : `${dif < 0 ? "−" : "+"}${num(Math.abs(dif), 0)} %`;
      deByd.push(tarjeta("¿Cuánto se equivoca BYD?", crear("p", Math.abs(dif) < 1 ? "Coincide con tu consumo real" : `Indica un ${num(Math.abs(dif), 0)} % de ${dif < 0 ? "menos" : "más"}`, "titular"), barras([["Tu consumo real", real, num(real), "real"], ["BYD, últimos 50 km", byd, num(byd), "byd"]]), nota(`En ${num(comp.length, 0)} ${comp.length === 1 ? "viaje" : "viajes"} de 40 km o más. BYD promedia los últimos 50 km, que no siempre coinciden con el viaje.`)));
    }
  }
  const temp = porTemperatura(vs, cap), p = parado(ls);
  if (temp.length) poner("temperatura", "", ...temp);
  poner("actividad", t.km ? `${num(t.km, 0)} km` : "");
  poner("aparcado", p.horas ? `${num(p.pct, 0)} %` : "", tarjeta("Lo que pierde aparcado", fichas([["pila", `${num(p.pct, 0)} %`, "Batería perdida"], ["rayo", `${num(p.pct * cap / 100)} kWh`, "Energía perdida"], ["reloj", p.horas >= 48 ? `${num(p.horas / 24, 0)} días` : `${num(p.horas, 0)} h`, "Tiempo observado"], ...(p.horas >= 24 ? [["tope", `${num(p.pct / p.horas * 24, 2)} %`, "Al día"]] : [])])));
}

function pintarIdeas(ls, vs, cap, precio, estado, ref) {
  const u = ls[ls.length - 1], S = estado?.secciones || {}, byd = S["Consumo BYD"], total = byd?.datos["cumulative_energy_consumption.avg_ev_consumption"], hay = ref && ref.valor > 0;
  const comparar = [...(hay ? [["Tu consumo real", ref.valor, num(ref.valor), "real"]] : []), ...(u.byd_kwh100 > 0 ? [["BYD, últimos 50 km", u.byd_kwh100, num(u.byd_kwh100), "byd"]] : []), ...(total > 0 ? [["BYD, media de toda la vida", total, num(total), "byd"]] : [])];
  if (comparar.length > 1) deByd.unshift(tarjeta("Ahora mismo", barras(comparar), nota("En kWh/100 km.")));
  if (byd) deByd.push(...graficaByd(byd), ...repartoByd(byd));
  if (deByd.length) poner("byd", error, ...deByd);
  const ctx = contexto(ref, total);
  if (ctx.length) poner("comparado", "", ...ctx);
  poner("autonomia", "", autonomias(u, cap, ref, estado), ...(propias ? [propias] : []));
  poner("largo", "", viajeLargo(u, cap, ref));
  poner("cargar", "", calculadoraCarga(S, u.soc, cap, precio));
  poner("gasolina", "", gasolina(u, precio, total));
  poner("garantia", "", garantia(u));
  datosInicio = { ls, vs, cap, ref };
}
