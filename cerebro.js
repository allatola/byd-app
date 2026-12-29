"use strict";
// Lo que la app aprende de los viajes: salud de la batería, previsión de consumo y efecto de la velocidad.
// Salud: kWh que marca el coche entre el % de batería que ha bajado, comparado con la capacidad de fábrica.
// Previsión: consumo = base + velocidad·(v/100)² + frío·(18 − temperatura). Parte de las estimaciones de
// EV Database (REFERENCIAS) y se corrige con cada viaje; cuantos más hay, menos pesa la referencia.
const DE_FABRICA = 60.5, TEMPLADO = 18, RUIDO = 2;
const PARTIDA = { m: [11.2, 6.9, 0.2], sd: [4, 3, 0.12] };
Object.assign(vista, { pKm: 50, pVel: 80, pTemp: null });

// ---- Salud de la batería ----
// Medidas útiles: { kwh, pct, t }. Solo valen si los km apuntados coinciden con los de las lecturas.
const holgura = (km) => Math.max(2, km * 0.05);
// Suma lecturas seguidas desde un extremo del viaje hasta juntar sus km, sin pasar por una carga
function bajadaDe(km, ls, desde, paso) {
  let hecho = 0, pct = 0, i = desde;
  while (hecho < km - holgura(km)) {
    const a = ls[paso > 0 ? i : i - 1], b = ls[paso > 0 ? i + 1 : i];
    if (!a || !b || b.soc > a.soc || b.km < a.km) return null;
    if (b.km > a.km) { hecho += b.km - a.km; pct += a.soc - b.soc; }
    i += paso;
  }
  return Math.abs(hecho - km) <= holgura(km) ? { pct, fin: paso > 0 ? i : desde } : null;
}
function medidasSalud(ls, rs) {
  const base = viajes(ls, cortes(rs)), porTramo = new Map(), out = [], donde = new Map(ls.map((l, i) => [l.hora_utc, i]));
  let usada = -1;
  for (const r of [...rs].sort((a, b) => a.id - b.id)) {
    if (r.soc0 > r.soc1) { out.push({ kwh: r.kwh, pct: r.soc0 - r.soc1, t: r.fin || r.hora }); continue; }
    const i = donde.get(r.fin || r.desde), b = i === undefined ? null : r.fin ? bajadaDe(r.km, ls, i, -1) : bajadaDe(r.km, ls, Math.max(i, usada), 1);
    if (b) { usada = Math.max(usada, b.fin); out.push({ kwh: r.kwh, pct: b.pct, t: ls[b.fin].hora_utc }); }
    const v = tramoDe(r, base);
    if (v) porTramo.set(v, [...(porTramo.get(v) || []), { ...r, sola: Boolean(b) }]);
  }
  // Varios viajes entre dos lecturas: cuentan juntos si entre todos cubren los km
  for (const [v, suyos] of porTramo) {
    const km = suyos.reduce((s, r) => s + r.km, 0);
    if (v.gasto > 0 && !suyos.some((r) => r.sola) && Math.abs(km - v.km) <= holgura(v.km)) out.push({ kwh: suyos.reduce((s, r) => s + r.kwh, 0), pct: v.gasto, t: v.fin.hora_utc });
  }
  return out.filter((m) => m.pct >= 3).sort((a, b) => new Date(a.t) - new Date(b.t));
}
// Posible: entre el 65 y el 112 % de fábrica, más lo que puede mover el redondeo del %
const cuadra = (m) => { const c = m.kwh / m.pct * 100 / DE_FABRICA, r = 1 / m.pct; return c > 0.65 * (1 - r) && c < 1.12 * (1 + r); };
function estimarSalud(ms) {
  const usa = [];
  let pct = 0;
  for (const m of [...ms].reverse()) { if (pct >= 400) break; usa.push(m); pct += m.pct; } // solo lo reciente
  if (!usa.length) return { n: 0, pct: 0 };
  const cap = usa.reduce((s, m) => s + m.kwh, 0) / pct * 100, n = usa.length;
  // El % llega en enteros: restar dos lecturas tiene una desviación de 0,41 puntos
  const redondeo = cap * 0.41 * Math.sqrt(n) / pct, dispersion = n > 1 ? Math.sqrt(usa.reduce((s, m) => s + (m.kwh - cap * m.pct / 100) ** 2, 0) * n / (n - 1)) / pct * 100 : 0;
  const error = 2 * Math.max(redondeo, dispersion) / DE_FABRICA * 100;
  return { n, pct, cap, soh: cap / DE_FABRICA * 100, error, hay: n >= 3 && pct >= 40, fiable: n >= 5 && pct >= 100 && error <= 4 };
}

// ---- Previsión ----
const rasgos = (vel, temp) => [1, (Math.min(140, vel) / 100) ** 2, Math.max(0, TEMPLADO - temp)];
function inversa(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [[A, c * h - b * i, b * f - c * e], [B, a * i - c * g, c * d - a * f], [C, b * g - a * h, a * e - b * d]].map((r) => r.map((x) => x / det));
}
function ajustar(obs) {
  const L = PARTIDA.sd.map((s, i) => PARTIDA.sd.map((_, j) => i === j ? 1 / s ** 2 : 0)), q = PARTIDA.m.map((m, i) => m / PARTIDA.sd[i] ** 2);
  for (const o of obs) o.x.forEach((xi, i) => { q[i] += xi * o.y / o.s ** 2; o.x.forEach((xj, j) => { L[i][j] += xi * xj / o.s ** 2; }); });
  const S = inversa(L), m = S.map((f) => f.reduce((s, x, j) => s + x * q[j], 0)).map((x, i) => i ? Math.max(0, x) : x);
  return { m, S };
}
function predecir(mod, vel, temp, km, ruido = RUIDO) {
  const x = rasgos(vel, temp), y = x.reduce((s, xi, i) => s + xi * mod.m[i], 0);
  const duda = x.reduce((s, xi, i) => s + xi * x.reduce((t, xj, j) => t + mod.S[i][j] * xj, 0), 0);
  return { y: Math.max(5, y), sd: Math.sqrt(duda + ruido ** 2 * (1 + 10 / km)) };
}
// Sin duración no se sabe la velocidad: se supone por la distancia y ese viaje pesa menos
const velSupuesta = (km) => km < 15 ? 32 : km < 40 ? 50 : km < 80 ? 70 : 90;
function observaciones(vs, cap) {
  const out = [];
  for (const v of vs) {
    if (!(v.gasto > 0) || v.resto || v.km < (v.manual ? 5 : 10)) continue;
    const y = v.gasto * cap / v.km, min = v.manual?.min, vel = min > 0 ? v.km / min * 60 : null;
    if (y < 5 || y > 60) continue;
    const ts = [v.ini?.extra?.temp, v.fin.extra?.temp, v.manual?.temp].filter((x) => typeof x === "number"), temp = ts.length ? ts.reduce((a, b) => a + b, 0) / ts.length : null;
    const s = Math.sqrt(RUIDO ** 2 * (1 + 10 / v.km) + (v.manual ? 0 : (0.41 * cap / v.km) ** 2) + (vel ? 0 : 9) + (temp === null ? 2 : 0));
    out.push({ y, km: v.km, vel, min, temp, s, t: v.fin.hora_utc, x: rasgos(vel || velSupuesta(v.km), temp ?? TEMPLADO) });
  }
  return out;
}
// Qué tal habría acertado: cada viaje se predice solo con los anteriores
function acierto(obs) {
  const es = [];
  for (let i = Math.max(3, obs.length - 15); i < obs.length; i++) es.push(ajustar(obs.slice(0, i)).m.reduce((s, m, j) => s + m * obs[i].x[j], 0) - obs[i].y);
  return es.length < 3 ? null : { n: es.length, medio: es.reduce((s, e) => s + Math.abs(e), 0) / es.length, rms: Math.sqrt(es.reduce((s, e) => s + e * e, 0) / es.length) };
}
const duracion = (min) => { const m = Math.round(min); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };

// ---- Fichas ----
function graficoSalud(ms) {
  const caja = crear("div");
  lienzo(caja, (c, W) => {
    const H = 200, izq = 38, base = 168, alto = 154, ps = ms.slice(-40).map((m) => ({ m, soh: m.kwh / m.pct * 100 / DE_FABRICA * 100, e: estimarSalud(ms.slice(0, ms.indexOf(m) + 1)) }));
    const lo = Math.min(80, Math.floor(Math.min(...ps.map((p) => p.soh)) / 10) * 10), hi = Math.max(110, Math.ceil(Math.max(...ps.map((p) => p.soh)) / 10) * 10);
    const y = (n) => base - (n - lo) / (hi - lo) * alto, x = (i) => ps.length === 1 ? (izq + W) / 2 : izq + 14 + i / (ps.length - 1) * (W - izq - 28);
    const svg = nodo("svg", { width: W, height: H, role: "group", "aria-label": "Salud estimada con cada viaje" }), g = globo(c);
    for (let n = lo; n <= hi; n += 10) svg.append(nodo("line", { x1: izq, x2: W, y1: y(n), y2: y(n), class: n === 100 ? "eje" : "rejilla" }), nodo("text", { x: izq - 6, y: y(n) + 4, "text-anchor": "end" }, `${n} %`));
    svg.append(nodo("text", { x: izq + 8, y: H - 8 }, diaCorto(ps[0].m.t)), nodo("text", { x: W - 4, y: H - 8, "text-anchor": "end" }, ps.length > 1 ? diaCorto(ps[ps.length - 1].m.t) : ""));
    ps.forEach((p, i) => svg.append(nodo("circle", { cx: x(i), cy: y(p.soh), r: Math.min(8, 3 + p.m.pct / 8), class: "suelto" })));
    svg.append(nodo("polyline", { class: "trazo real", points: ps.map((p, i) => `${x(i)},${y(p.e.soh)}`).join(" ") }));
    ps.forEach((p, i) => {
      const zona = nodo("rect", { x: x(i) - 12, y: 0, width: 24, height: base, class: "zona", tabindex: 0, role: "button", "aria-label": `${fecha(p.m.t)}: ${num(p.soh, 0)} %` });
      svg.append(zona);
      zonaActiva(svg, zona, () => g.ver(x(i), y(p.soh), fecha(p.m.t), [["", "Batería usada", `${num(p.m.pct, 0)} %`], ["", "Energía", `${num(p.m.kwh)} kWh`], ["", "Este viaje", `${num(p.soh, 0)} %`], ["real", "Estimación", `${num(p.e.soh, 0)} %`]]), g.quitar);
    });
    c.prepend(svg);
  });
  return caja;
}
function fichaSalud(todas, cap, u) {
  const ms = todas.filter(cuadra), malas = todas.length - ms.length, e = estimarSalud(ms), hijos = [];
  if (!e.hay) {
    hijos.push(crear("p", "Faltan viajes para calcularla", "titular"), barras([["Batería gastada en viajes apuntados", Math.min(40, e.pct), `${num(e.pct, 0)} de 40 %`, "real"], ["Viajes que sirven", Math.min(3, e.n) / 3 * 40, `${e.n} de 3`, "real"]], 40),
      nota("Al terminar un viaje, lee el coche y apunta con el botón + los km y los kWh que marca su pantalla. Los viajes que gastan más batería dan mejor resultado."));
  } else {
    const pierde = 100 - e.soh;
    hijos.push(crear("p", `${num(Math.min(100, e.soh), 0)} %`, "titular"), crear("p", e.fiable ? `Margen de ±${num(Math.max(1, e.error), 0)} %` : `Primera estimación, con ±${num(Math.max(1, e.error), 0)} % de margen`, "frase"),
      barras([["Capacidad estimada", Math.min(DE_FABRICA, e.cap), `${num(e.cap)} de ${num(DE_FABRICA)} kWh`, "real"], ["Mínimo que cubre la garantía", DE_FABRICA * 0.7, "70 %", "ref"]], DE_FABRICA),
      fichas([["ruta", num(e.n, 0), "Viajes usados"], ["pila", `${num(e.pct, 0)} %`, "Batería medida, sumando viajes"], ...(e.fiable && pierde > e.error ? [["tope", `${num(pierde / u.km * 10000, 1)} %`, "Pérdida cada 10.000 km"]] : []), ["rayo", `${num(e.cap / 100, 3)} kWh`, "Cada 1 % de batería"]]));
    if (e.soh > 100) hijos.push(nota("Sale algo más del 100 %: es margen de la medida, no batería de más."));
    const nueva = Math.round(Math.min(DE_FABRICA, e.cap) * 10) / 10;
    if (e.fiable && !ejemplo && Math.abs(nueva - cap) >= 0.5) {
      const b = crear("button", `Usar ${num(nueva)} kWh en los cálculos`); b.type = "button";
      b.addEventListener("click", () => { cfg.capacidad = nueva; localStorage.setItem(CLAVE, JSON.stringify(cfg)); $("capacidad").value = num(nueva); ultimo[1] = nueva; vista.previsto = null; repintar(); avisar("Capacidad cambiada. Puedes volver a 60,5 kWh en Ajustes."); });
      hijos.push(nota(`Ahora los cálculos por % usan ${num(cap)} kWh.`), b);
    }
  }
  if (malas) hijos.push(nota(`${malas === 1 ? "Hay 1 viaje que no se usa" : `Hay ${malas} viajes que no se usan`}: los kWh no encajan con el % gastado.`));
  const como = tarjeta("Cómo se calcula", nota("Se dividen los kWh que marca el coche entre el % de batería que ha bajado. Eso da la capacidad que tiene ahora, y se compara con los 60,5 kWh de fábrica."),
    nota("Es una estimación, no el diagnóstico de BYD: depende de que los kWh del coche sean buenos. Con frío sale más baja. Conviene cargar al 100 % de vez en cuando, porque si no el % se desajusta."));
  poner("soh", e.hay ? `${num(Math.min(100, e.soh), 0)} %` : "Faltan datos", tarjeta("Salud de la batería", ...hijos), ...(ms.length > 1 ? [tarjeta("Viaje a viaje", graficoSalud(ms), nota("Cada punto es un viaje y la línea, la estimación. Los puntos bailan porque el % solo llega en enteros."))] : []), como);
  return e;
}

function fichaPrevision(obs, u, cap, precio, ls, ref) {
  const mod = ajustar(obs), ac = acierto(obs), ruido = ac && ac.n >= 5 ? Math.max(1.2, ac.rms) : 2.5, conTiempo = obs.filter((o) => o.vel).length;
  const res = crear("p", "", "titular"), entre = crear("p", "", "frase"), det = crear("div"), sale = crear("p", "", "nota"), temps = ls.map((l) => l.extra?.temp).filter((t) => typeof t === "number");
  if (vista.pTemp === null) vista.pTemp = temps.length ? Math.max(-10, Math.min(40, Math.round(temps[temps.length - 1]))) : 18;
  res.setAttribute("aria-live", "polite");
  const pinta = () => {
    const p = predecir(mod, vista.pVel, vista.pTemp, vista.pKm, ruido), a = Math.max(5, p.y - 1.28 * p.sd), b = p.y + 1.28 * p.sd, pct = (c) => c * vista.pKm / cap, llega = u.soc - pct(p.y), kwh = p.y * vista.pKm / 100;
    res.textContent = `${num(p.y)} kWh/100 km`; entre.textContent = `Lo normal: entre ${num(a, 0)} y ${num(b, 0)}`;
    det.replaceChildren(fichas([["pila", `${num(pct(p.y), 0)} %`, `De batería (${num(kwh)} kWh)`], ["reloj", duracion(vista.pKm / vista.pVel * 60), "De viaje"], ["tope", `${num(100 * cap / p.y, 0)} km`, "Autonomía así, con el 100 %"], ...(precio > 0 ? [["euro", `${num(kwh * precio, 2)} €`, "Coste"]] : [])]));
    sale.textContent = llega < 0 ? `Con el ${num(u.soc, 0)} % actual no llegas.` : `Saliendo con el ${num(u.soc, 0)} % actual, llegas con el ${num(llega, 0)} %${u.soc - pct(b) < 5 ? ", muy justo si gastas más de lo previsto" : ""}.`;
  };
  const d = [deslizador("Distancia", 5, 400, 5, vista.pKm, (n, b) => { vista.pKm = n; b.textContent = `${num(n, 0)} km`; }), deslizador("Velocidad media", 20, 120, 5, vista.pVel, (n, b) => { vista.pVel = n; b.textContent = `${n} km/h`; }), deslizador("Temperatura", -10, 40, 1, vista.pTemp, (n, b) => { vista.pTemp = n; b.textContent = `${n} °C`; })];
  for (const x of d) x.addEventListener("input", pinta);
  pinta();
  const [base, vel, frio] = mod.m, sube = vel * (1.2 ** 2 - 0.9 ** 2), max = Math.max(base, sube, frio * 13);
  const fuera = [tarjeta("Lo que más te hace gastar", barras([["Lo básico: mover el coche", base, num(base), "ref"], ["Ir a 120 de media en vez de a 90", sube, `+${num(sube)}`, "byd"], ["Con 5 °C en vez de 18 °C", frio * 13, `+${num(frio * 13)}`, "real"]], max), nota("En kWh/100 km."))];
  // Próximos 30 días, al ritmo del último mes
  const fin = new Date(u.hora_utc).getTime(), mes = ls.filter((l) => fin - new Date(l.hora_utc) <= 30 * 864e5), dias = mes.length ? (fin - new Date(mes[0].hora_utc)) / 864e5 : 0, km = mes.length ? (u.km - mes[0].km) / Math.max(1, dias) * 30 : 0;
  if (dias >= 7 && km > 0 && ref && ref.valor > 0) {
    const kwh = km * ref.valor / 100;
    fuera.push(tarjeta("Tus próximos 30 días", fichas([["ruta", `${num(km, 0)} km`, "Si sigues igual"], ["rayo", `${num(kwh, 0)} kWh`, "Gastará el coche"], ["cable", num(Math.ceil(kwh / (cap * 0.8)), 0), "Cargas del 20 al 100 %"], ...(precio > 0 ? [["euro", `${num(kwh / 0.9 * precio, 0)} €`, "En casa, con un 10 % de pérdidas"]] : [])]), nota(`Según los km de tus últimos ${num(dias, 0)} días y tu consumo real.`)));
  }
  fuera.push(tarjeta("Cuánto te puedes fiar", crear("p", ac ? `Se ha desviado ${num(ac.medio)} kWh/100 km de media` : "Todavía no se puede comprobar", "frase"),
    nota(`${ac ? `Es lo que habría fallado en tus últimos ${ac.n} viajes, prediciendo cada uno solo con los anteriores. ` : ""}Ha aprendido de ${num(obs.length, 0)} ${obs.length === 1 ? "viaje" : "viajes"}, ${num(conTiempo, 0)} con duración.${conTiempo < 8 ? " Con tan pocas duraciones, el efecto de la velocidad sale sobre todo de datos de referencia de EV Database. Apunta el tiempo de cada viaje para que aprenda el tuyo." : ""}`)));
  poner("prevision", "", tarjeta("¿Cuánto voy a gastar?", ...d, res, entre, det, sale), ...fuera);
  return mod;
}

function fichaVelocidad(obs, mod) {
  const ps = obs.filter((o) => o.vel);
  if (ps.length < 3) return poner("velocidad", "Faltan datos", tarjeta("Según la velocidad", crear("p", `${ps.length} de 3 viajes con duración`, "titular"), nota("Al apuntar un trayecto, pon también cuánto has tardado. Con tres viajes empieza el gráfico.")));
  const km = ps.reduce((s, p) => s + p.km, 0), h = ps.reduce((s, p) => s + p.min, 0) / 60, kwh = ps.reduce((s, p) => s + p.y * p.km / 100, 0), caja = crear("div");
  lienzo(caja, (c, W) => {
    const H = 220, izq = 30, base = 180, alto = 166, e = escala(Math.max(...ps.map((p) => p.y))), a = Math.floor(Math.min(...ps.map((p) => p.vel)) / 20) * 20, b = Math.max(a + 40, Math.ceil(Math.max(...ps.map((p) => p.vel)) / 20) * 20);
    const x = (n) => izq + 8 + (n - a) / (b - a) * (W - izq - 26), y = (n) => base - Math.min(e.max, n) / e.max * alto, svg = nodo("svg", { width: W, height: H, role: "group", "aria-label": "Consumo según la velocidad media" }), g = globo(c);
    ejes(svg, W, izq, y, e);
    for (let n = a; n <= b; n += 20) svg.append(nodo("text", { x: x(n), y: base + 20, "text-anchor": "middle" }, String(n)));
    svg.append(nodo("polyline", { class: "trazo modelo", points: Array.from({ length: 25 }, (_, i) => a + i / 24 * (b - a)).map((n) => `${x(n)},${y(rasgos(n, TEMPLADO).reduce((s, v, i) => s + v * mod.m[i], 0))}`).join(" ") }));
    for (const p of ps) {
      const zona = nodo("circle", { cx: x(p.vel), cy: y(p.y), r: 14, class: "zona", tabindex: 0, role: "button", "aria-label": `${num(p.vel, 0)} km/h, ${num(p.y)} kWh/100 km` });
      svg.append(nodo("circle", { cx: x(p.vel), cy: y(p.y), r: 5, class: "burbuja" }), zona);
      zonaActiva(svg, zona, () => g.ver(x(p.vel), y(p.y), fecha(p.t), [["", "Velocidad media", `${num(p.vel, 0)} km/h`], ["real", "Consumo", num(p.y)], ["", "Distancia", `${num(p.km, 0)} km`], ["", "Tiempo", `${num(p.min / 60, 2)} h`]]), g.quitar);
    }
    c.prepend(svg);
  });
  poner("velocidad", `${num(km / h, 0)} km/h`, tarjeta("Consumo según la velocidad", caja, nota("En kWh/100 km, según los km/h de media del viaje. La línea es lo previsto a 18 °C.")),
    tarjeta("Tus viajes con duración", fichas([["tope", `${num(km / h, 0)} km/h`, "Velocidad media"], ["rayo", `${num(kwh / h)} kW`, "Potencia media"], ["reloj", `${num(h, 2)} h`, "Al volante"], ["ruta", `${num(km, 0)} km`, `En ${ps.length} viajes`]])));
}

// Apuntes inventados para «Ver un ejemplo», con una batería al 95 %
function registrosEjemplo(ls) {
  return viajes(ls).filter((v) => v.gasto > 0).map((v, i) => {
    const kwh = Math.round((v.gasto + ((i * 7) % 9 - 4) / 10) * DE_FABRICA * 0.95) / 100, c = kwh / v.km * 100, vel = Math.max(24, Math.min(112, 100 * Math.sqrt(Math.max(0.05, (c - 12) / 7)) + (i * 5) % 11 - 5));
    return { id: i + 1, hora: v.fin.hora_utc, fin: v.fin.hora_utc, desde: null, km: v.km, kwh, min: Math.round(v.km / vel * 60) };
  });
}
function pintarCerebro(ls, rs, cap, precio, ref) {
  const u = ls[ls.length - 1], vs = conRegistros(viajes(ls, cortes(rs)), rs, cap), obs = observaciones(vs, cap);
  const salud = fichaSalud(medidasSalud(ls, rs), cap, u), mod = fichaPrevision(obs, u, salud.fiable ? Math.min(DE_FABRICA, salud.cap) : cap, precio, ls, ref);
  fichaVelocidad(obs, mod);
  datosInicio.salud = salud;
}
