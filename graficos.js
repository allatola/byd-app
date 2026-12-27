"use strict";
// Gráficos interactivos en SVG, sin librerías. Usa num, fecha y $ de app.js, y crear de detalle.js.

const vista = { n: 8, real: true, byd: true, rango: 30, por: "dia", medida: "km", km: 50, previsto: null };

function nodo(tipo, atributos = {}, texto) {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tipo);
  for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v);
  if (texto !== undefined) n.textContent = texto;
  return n;
}

// Cada lienzo se dibuja a su ancho real, y otra vez si cambia de tamaño o deja de estar oculto.
const observador = new ResizeObserver((es) => es.forEach(({ target: c }) => {
  const w = Math.round(c.clientWidth);
  if (w && w !== c.anchoDibujado) dibujar(c);
}));
function dibujar(c) {
  c.anchoDibujado = Math.round(c.clientWidth);
  if (!c.anchoDibujado) return;
  c.replaceChildren();
  c.receta(c, c.anchoDibujado);
}
function lienzo(c, receta) {
  c.classList.add("lienzo");
  c.receta = receta;
  observador.observe(c);
  dibujar(c);
}

// Etiqueta flotante: titulo y filas [clase de color, nombre, valor]
function globo(c) {
  const g = crear("div", undefined, "globo");
  g.hidden = true; g.setAttribute("role", "status");
  c.append(g);
  return {
    ver(x, y, titulo, filas) {
      g.replaceChildren(crear("strong", titulo), ...filas.map(([clase, n, v]) => {
        const p = crear("p"), i = crear("i", undefined, clase || "sin");
        p.append(i, crear("span", n), crear("b", v));
        return p;
      }));
      g.hidden = false;
      // Al lado del dato elegido, para no taparlo
      const w = g.offsetWidth, W = c.clientWidth;
      g.style.left = `${Math.max(0, Math.min(W - w, x < W / 2 ? x + 26 : x - w - 26))}px`;
      g.style.top = `${Math.max(0, Math.min(y - 20, c.clientHeight - g.offsetHeight - 30))}px`;
    },
    quitar() { g.hidden = true; },
  };
}
document.addEventListener("pointerdown", (e) => {
  for (const g of document.querySelectorAll(".globo")) if (!g.parentElement.contains(e.target)) g.hidden = true;
});

function segmento(c, nombre, opciones, actual, alCambiar) {
  const s = crear("div", undefined, "segmento");
  s.setAttribute("role", "group"); s.setAttribute("aria-label", nombre);
  for (const [valor, texto] of opciones) {
    const b = crear("button", texto);
    b.type = "button"; b.setAttribute("aria-pressed", String(valor === actual));
    b.addEventListener("click", () => {
      for (const x of s.children) x.setAttribute("aria-pressed", String(x === b));
      alCambiar(valor);
    });
    s.append(b);
  }
  c.append(s);
}

function escala(max) {
  const bruto = Math.max(max, 1) / 4, p = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 5, 10].find((m) => m * p >= bruto) * p;
  return { paso, max: Math.ceil(Math.max(max, 1) / paso - 1e-9) * paso };
}
function ejes(svg, W, izq, y, e) {
  for (let i = 0; i <= Math.round(e.max / e.paso); i++) {
    const n = i * e.paso;
    svg.append(nodo("line", { x1: izq, x2: W, y1: y(n), y2: y(n), class: i ? "rejilla" : "eje" }),
      nodo("text", { x: izq - 6, y: y(n) + 4, "text-anchor": "end" }, n.toLocaleString("es-ES")));
  }
}
function columna(x, base, w, h, clase, orden) {
  const r = Math.min(4, h, w / 2);
  const p = nodo("path", { class: `barra ${clase}`, d: `M${x},${base}v${-(h - r)}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z` });
  p.style.animationDelay = `${Math.min(orden * 25, 400)}ms`;
  return p;
}
function zonaActiva(svg, zona, ver, quitar) {
  const entrar = () => {
    svg.querySelectorAll(".activa").forEach((n) => n.classList.remove("activa"));
    zona.classList.add("activa"); ver();
  };
  const salir = () => { zona.classList.remove("activa"); quitar(); };
  ["click", "focus"].forEach((e) => zona.addEventListener(e, entrar));
  zona.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") entrar(); });
  zona.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") salir(); });
  zona.addEventListener("blur", salir);
}
const diaCorto = (iso) => new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "short" });

// ---- Batería dibujada en 20 celdas ----
function celdas(c, soc, llegada = soc) {
  const svg = nodo("svg", { viewBox: "0 0 406 44", class: "celdas", "aria-hidden": "true" });
  const cuerpo = nodo("g");
  for (let i = 0; i < 20; i++) {
    const x = 1 + i * 19.8, tramo = (p) => Math.max(0, Math.min(1, p / 5 - i)) * 16.8;
    cuerpo.append(nodo("rect", { x, y: 1, width: 16.8, height: 42, rx: 3, class: "vacia" }));
    if (tramo(soc)) cuerpo.append(nodo("rect", { x, y: 1, width: tramo(soc), height: 42, rx: Math.min(3, tramo(soc) / 2), class: llegada < soc ? "gastada" : "llena" }));
    if (llegada < soc && tramo(llegada)) cuerpo.append(nodo("rect", { x, y: 1, width: tramo(llegada), height: 42, rx: Math.min(3, tramo(llegada) / 2), class: "llena" }));
  }
  svg.append(cuerpo, nodo("rect", { x: 399, y: 13, width: 6, height: 18, rx: 2, class: "vacia" }));
  c.replaceChildren(svg);
}

// ---- Barras horizontales con su valor: [nombre, valor, texto, clase] ----
function barras(filas) {
  const max = Math.max(...filas.map((f) => f[1]), 0.001), caja = crear("div", undefined, "barras");
  for (const [n, v, texto, clase] of filas) {
    const d = crear("div"), cab = crear("p"), pista = crear("div", undefined, "pista"), b = crear("div", undefined, clase || "real");
    cab.append(crear("span", n), crear("b", texto));
    b.style.width = `${Math.max(1, v / max * 100)}%`;
    pista.append(b); d.append(cab, pista); caja.append(d);
  }
  return caja;
}

// ---- Consumo por viaje ----
function graficoViajes(vs, cap, ref) {
  const ok = vs.filter((v) => v.gasto !== null), control = $("c-viajes"), valor = (v) => v.gasto * cap / v.km;
  const pinta = () => lienzo($("grafico"), (c, W) => {
    const datos = ok.slice(-vista.n);
    if (!datos.length) return c.append(crear("p", "Aparecerá con tu primer viaje: una lectura al salir y otra al llegar.", "nota"));
    const H = 240, izq = 30, base = 212, alto = 190;
    const vistos = datos.flatMap((v) => [vista.real ? valor(v) : 0, vista.byd ? v.fin.byd_kwh100 || 0 : 0]);
    const e = escala(Math.max(...vistos, ref ? ref.valor : 0)), y = (n) => base - n / e.max * alto;
    const svg = nodo("svg", { width: W, height: H, role: "group", "aria-label": "Consumo de cada viaje en kWh/100 km" }), g = globo(c);
    ejes(svg, W, izq, y, e);
    const paso = (W - izq) / datos.length, dos = vista.real && vista.byd, w = Math.max(2, Math.min(22, dos ? paso / 2 - 3 : paso - 4));
    const cada = Math.ceil(datos.length / Math.floor((W - izq) / 52));
    datos.forEach((v, i) => {
      const x0 = izq + i * paso, m = x0 + paso / 2, real = valor(v), byd = v.fin.byd_kwh100;
      const zona = nodo("rect", { x: x0, y: 0, width: paso, height: base, class: "zona", tabindex: 0, role: "button",
        "aria-label": `${fecha(v.fin.hora_utc)}: real ${num(real)}${byd === null ? "" : `, BYD ${num(byd)}`} kWh/100 km, ${num(v.km, 0)} km` });
      svg.append(zona);
      if (vista.real && real > 0) svg.append(columna(dos ? m - w - 1 : m - w / 2, base, w, base - y(real), "real", i));
      if (vista.byd && byd > 0) svg.append(columna(dos ? m + 1 : m - w / 2, base, w, base - y(byd), "byd", i));
      if ((datos.length - 1 - i) % cada === 0) svg.append(nodo("text", { x: Math.min(m, W - 20), y: H - 8, "text-anchor": "middle" }, diaCorto(v.fin.hora_utc)));
      zonaActiva(svg, zona, () => g.ver(m, y(Math.max(vista.real ? real : 0, vista.byd ? byd || 0 : 0)), fecha(v.fin.hora_utc), [
        ["real", "Real", `${num(real)}${margen(v, cap)}`], ...(byd === null ? [] : [["byd", "BYD", num(byd)]]),
        ["", "Distancia", `${num(v.km, 0)} km`], ...(v.manual ? [["", "Origen", "Apuntado"]] : v.resto ? [["", "Origen", "Resto del tramo"]] : [["", "Batería", `${num(v.ini.soc, 0)} → ${num(v.fin.soc, 0)} %`]]), ["", "Energía", `${num(v.gasto * cap / 100)} kWh`]]), g.quitar);
    });
    if (ref && ref.valor > 0) svg.append(nodo("line", { x1: izq, x2: W, y1: y(ref.valor), y2: y(ref.valor), class: "media" }));
    c.prepend(svg);
  });
  control.replaceChildren();
  const ley = crear("div", undefined, "leyenda");
  for (const [k, texto] of [["real", "Real"], ["byd", "BYD, últimos 50 km"]]) {
    const b = crear("button"); b.type = "button"; b.setAttribute("aria-pressed", String(vista[k]));
    b.append(crear("i", undefined, k), texto);
    b.addEventListener("click", () => {
      const otra = k === "real" ? "byd" : "real";
      if (vista[k] && !vista[otra]) return;
      vista[k] = !vista[k]; b.setAttribute("aria-pressed", String(vista[k])); pinta();
    });
    ley.append(b);
  }
  if (ref && ref.valor > 0) { const s = crear("span"); s.append(crear("i", undefined, "raya"), `Tu media, ${num(ref.valor)}`); ley.append(s); }
  if (ok.length > 8) segmento(control, "Viajes que se muestran", [[8, "8 viajes"], [16, "16"], [30, "30"]], vista.n, (n) => { vista.n = n; pinta(); });
  control.append(ley);
  pinta();
}

// ---- Batería en el tiempo ----
function graficoBateria(ls) {
  const control = $("c-bateria");
  const pinta = () => lienzo($("g-bateria"), (c, W) => {
    const fin = new Date(ls[ls.length - 1].hora_utc).getTime();
    let ps = ls.map((l) => ({ ...l, t: new Date(l.hora_utc).getTime() }));
    const dentro = ps.filter((p) => p.t >= fin - vista.rango * 864e5);
    if (dentro.length > 1) ps = dentro;
    if (ps.length < 2) return c.append(crear("p", "Aparecerá con la segunda lectura.", "nota"));
    const H = 220, izq = 34, der = 8, base = 192, alto = 176, t0 = ps[0].t, dt = Math.max(1, fin - t0);
    const x = (p) => izq + (p.t - t0) / dt * (W - izq - der), y = (n) => base - n / 100 * alto;
    const svg = nodo("svg", { width: W, height: H, tabindex: 0, role: "group", "aria-label": "Batería en cada lectura. Usa las flechas para recorrerla." }), g = globo(c);
    ejes(svg, W, izq, y, { paso: 25, max: 100 });
    svg.append(nodo("path", { class: "area", d: `M${x(ps[0])},${base}${ps.map((p) => `L${x(p)},${y(p.soc)}`).join("")}L${x(ps[ps.length - 1])},${base}z` }));
    for (let i = 1; i < ps.length; i++) svg.append(nodo("line", { x1: x(ps[i - 1]), y1: y(ps[i - 1].soc), x2: x(ps[i]), y2: y(ps[i].soc), class: ps[i].soc > ps[i - 1].soc ? "linea carga" : "linea" }));
    if (ps.length <= 40) for (const p of ps) svg.append(nodo("circle", { cx: x(p), cy: y(p.soc), r: 4, class: "punto" }));
    const corto = dt < 2 * 864e5, marca = (t) => new Date(t).toLocaleString("es-ES", corto ? { day: "numeric", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" });
    [[t0, izq, "start"], [t0 + dt / 2, (izq + W - der) / 2, "middle"], [fin, W - der, "end"]].forEach(([t, px, a]) => svg.append(nodo("text", { x: px, y: H - 8, "text-anchor": a }, marca(t))));
    const cruz = nodo("line", { y1: base - alto, y2: base, class: "cruz", visibility: "hidden" }), foco = nodo("circle", { r: 6, class: "foco", visibility: "hidden" });
    svg.append(cruz, foco);
    let k = ps.length - 1;
    const ver = (i) => {
      k = Math.max(0, Math.min(ps.length - 1, i));
      const p = ps[k], ant = ps[k - 1], cambio = ant ? p.soc - ant.soc : 0;
      cruz.setAttribute("x1", x(p)); cruz.setAttribute("x2", x(p)); foco.setAttribute("cx", x(p)); foco.setAttribute("cy", y(p.soc));
      cruz.setAttribute("visibility", "visible"); foco.setAttribute("visibility", "visible");
      g.ver(x(p), y(p.soc), fecha(p.hora_utc), [["real", "Batería", `${num(p.soc, 0)} %`], ["", "Kilometraje", `${num(p.km, 0)} km`],
        ...(ant ? [[cambio > 0 ? "carga" : "", "Desde la anterior", `${cambio > 0 ? "+" : ""}${num(cambio, 0)} %, ${num(p.km - ant.km, 0)} km`]] : [])]);
    };
    const quitar = () => { cruz.setAttribute("visibility", "hidden"); foco.setAttribute("visibility", "hidden"); g.quitar(); };
    const cerca = (e) => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      ver(ps.reduce((m, p, i) => Math.abs(x(p) - px) < Math.abs(x(ps[m]) - px) ? i : m, 0));
    };
    svg.addEventListener("pointermove", cerca); svg.addEventListener("pointerdown", cerca);
    svg.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") quitar(); });
    svg.addEventListener("blur", quitar);
    svg.addEventListener("keydown", (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d) { e.preventDefault(); ver(foco.getAttribute("visibility") === "visible" ? k + d : k); }
    });
    c.prepend(svg);
  });
  control.replaceChildren();
  segmento(control, "Periodo", [[7, "7 días"], [30, "30 días"], [36500, "Todo"]], vista.rango, (n) => { vista.rango = n; pinta(); });
  const ley = crear("div", undefined, "leyenda");
  for (const [k, texto] of [["real", "Uso"], ["carga", "Carga"]]) { const s = crear("span"); s.append(crear("i", undefined, k), texto); ley.append(s); }
  control.append(ley);
  pinta();
}

// ---- Actividad por día o por mes ----
function graficoActividad(vs, cap, precio) {
  const control = $("c-actividad"), ok = vs.filter((v) => v.gasto !== null);
  const medidas = { km: ["km", (r) => r.km, 0], kwh: ["kWh", (r) => r.kwh, 1], media: ["kWh/100 km", (r) => r.media, 1], euros: ["€", (r) => r.kwh * precio, 2] };
  if (vista.medida === "euros" && !(precio > 0)) vista.medida = "km";
  const pinta = () => lienzo($("g-actividad"), (c, W) => {
    const grupos = new Map();
    for (const v of ok) {
      const d = new Date(v.fin.hora_utc), mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const clave = vista.por === "mes" ? mes : `${mes}-${String(d.getDate()).padStart(2, "0")}`;
      grupos.set(clave, [...(grupos.get(clave) || []), v]);
    }
    const datos = [...grupos].slice(vista.por === "mes" ? -12 : -14).map(([k, x]) => ({ d: new Date(x[0].fin.hora_utc), k, r: resumen(x, cap) }));
    if (!datos.length) return c.append(crear("p", "Aparecerá con tu primer viaje.", "nota"));
    const [unidad, valor, dec] = medidas[vista.medida], H = 210, izq = 38, base = 182, alto = 156;
    const e = escala(Math.max(...datos.map((x) => valor(x.r)))), y = (n) => base - n / e.max * alto;
    const svg = nodo("svg", { width: W, height: H, role: "group", "aria-label": `${unidad} por ${vista.por === "mes" ? "mes" : "día"}` }), g = globo(c);
    ejes(svg, W, izq, y, e);
    const paso = (W - izq) / datos.length, w = Math.min(34, paso - 4), cada = Math.ceil(datos.length / Math.floor((W - izq) / 48));
    datos.forEach((x, i) => {
      const n = valor(x.r), m = izq + (i + 0.5) * paso;
      const largo = x.d.toLocaleDateString("es-ES", vista.por === "mes" ? { month: "long", year: "numeric" } : { weekday: "short", day: "numeric", month: "short" });
      const zona = nodo("rect", { x: izq + i * paso, y: 0, width: paso, height: base, class: "zona", tabindex: 0, role: "button", "aria-label": `${largo}: ${num(n, dec)} ${unidad}` });
      svg.append(zona);
      if (n > 0) svg.append(columna(m - w / 2, base, w, base - y(n), "real", i));
      if ((datos.length - 1 - i) % cada === 0) svg.append(nodo("text", { x: Math.min(m, W - 20), y: H - 8, "text-anchor": "middle" }, vista.por === "mes" ? x.d.toLocaleDateString("es-ES", { month: "short" }) : diaCorto(x.d)));
      zonaActiva(svg, zona, () => g.ver(m, y(n), largo, [["", "Viajes", num(x.r.n, 0)], ["", "Distancia", `${num(x.r.km, 0)} km`], ["", "Energía", `${num(x.r.kwh)} kWh`], ["", "Consumo", `${num(x.r.media)} kWh/100`],
        ...(precio > 0 ? [["", "Coste", `${num(x.r.kwh * precio, 2)} €`]] : [])]), g.quitar);
    });
    c.prepend(svg);
  });
  control.replaceChildren();
  segmento(control, "Agrupar", [["dia", "Por día"], ["mes", "Por mes"]], vista.por, (v) => { vista.por = v; pinta(); });
  segmento(control, "Medida", [["km", "km"], ["kwh", "kWh"], ["media", "kWh/100"], ...(precio > 0 ? [["euros", "€"]] : [])], vista.medida, (v) => { vista.medida = v; pinta(); });
  pinta();
}

// ---- Distancia frente a consumo ----
function graficoDistancia(vs, cap, ref) {
  const ps = vs.filter((v) => v.gasto > 0 && v.km >= 5).slice(-100).map((v) => ({ v, n: v.gasto * cap / v.km }));
  $("t-distancia").hidden = ps.length < 3 || !ref;
  if ($("t-distancia").hidden) return;
  lienzo($("g-distancia"), (c, W) => {
    const H = 230, izq = 30, der = 10, base = 188, alto = 174;
    const e = escala(Math.max(...ps.map((p) => p.n))), ex = escala(Math.max(...ps.map((p) => p.v.km)));
    const x = (n) => izq + n / ex.max * (W - izq - der), y = (n) => base - n / e.max * alto;
    const svg = nodo("svg", { width: W, height: H, role: "group", "aria-label": "Consumo según la distancia del viaje" }), g = globo(c);
    ejes(svg, W, izq, y, e);
    for (let n = 0; n <= ex.max + 1e-9; n += ex.paso) svg.append(nodo("text", { x: x(n), y: base + 18, "text-anchor": n >= ex.max ? "end" : "middle" }, num(n, 0)));
    svg.append(nodo("text", { x: (izq + W) / 2, y: H - 4, "text-anchor": "middle" }, "km del viaje"));
    svg.append(nodo("line", { x1: izq, x2: W, y1: y(ref.valor), y2: y(ref.valor), class: "media" }));
    for (const { v, n } of ps) {
      const p = nodo("circle", { cx: x(v.km), cy: y(n), r: 5, class: "burbuja" });
      const zona = nodo("circle", { cx: x(v.km), cy: y(n), r: 14, class: "zona", tabindex: 0, role: "button", "aria-label": `${num(v.km, 0)} km a ${num(n)} kWh/100 km, ${fecha(v.fin.hora_utc)}` });
      svg.append(p, zona);
      zonaActiva(svg, zona, () => g.ver(x(v.km), y(n), fecha(v.fin.hora_utc), [["", "Distancia", `${num(v.km, 0)} km`], ["real", "Consumo", `${num(n)}${margen(v, cap)}`]]), g.quitar);
    }
    c.prepend(svg);
  });
}

// ---- Planificador ----
function planificador(soc, cap, precio, ref) {
  const hay = ref && ref.valor > 0;
  $("t-plan").hidden = !hay;
  if (!hay) return;
  if (vista.previsto === null) vista.previsto = Math.max(10, Math.min(35, Math.round(ref.valor * 2) / 2));
  $("plan-km").value = vista.km; $("plan-consumo").value = vista.previsto;
  const pinta = () => {
    vista.km = Number($("plan-km").value); vista.previsto = Number($("plan-consumo").value);
    const kwh = vista.km * vista.previsto / 100, llegada = soc - kwh / cap * 100;
    $("plan-km-v").textContent = `${num(vista.km, 0)} km`;
    $("plan-consumo-v").textContent = `${num(vista.previsto)} kWh/100 km`;
    celdas($("plan-celdas"), soc, Math.max(0, llegada));
    $("plan-res").textContent = llegada >= 0 ? `Llegas con el ${num(llegada, 0)} %` : `No llegas: te falta un ${num(-llegada, 0)} %`;
    $("plan-nota").textContent = `Gastas ${num(kwh)} kWh${precio > 0 ? `, unos ${num(kwh * precio, 2)} €` : ""}.` + (llegada >= 0 && llegada < 10 ? " Vas muy justo: conviene cargar antes." : "");
  };
  $("plan-km").oninput = pinta; $("plan-consumo").oninput = pinta;
  pinta();
}

// ---- El coche visto desde arriba ----
function dibujoCoche(s) {
  const d = s.datos, svg = nodo("svg", { viewBox: "0 0 340 350", class: "coche", role: "group", "aria-label": "El coche visto desde arriba" });
  const texto = crear("p", "Toca una rueda o una puerta para ver su estado.", "nota"); texto.setAttribute("aria-live", "polite");
  const decir = (k) => d[k] === undefined ? "sin dato" : valorTexto(k, d[k], d);
  svg.append(nodo("path", { class: "chapa", d: "M120,58Q124,22 170,20Q216,22 220,58L224,120V285Q222,326 170,328Q118,326 116,285V120z" }),
    nodo("path", { class: "luna", d: "M130,118Q170,98 210,118L203,146Q170,136 137,146z" }), nodo("path", { class: "techo", d: "M137,152Q170,143 203,152V244Q170,252 137,244z" }),
    nodo("path", { class: "luna", d: "M137,252Q170,260 203,252L209,276Q170,290 131,276z" }));
  const pieza = (forma, atributos, nombre, clave, alerta) => {
    const p = nodo(forma, { ...atributos, class: `pieza${alerta ? " alerta" : ""}`, tabindex: 0, role: "button", "aria-label": `${nombre}: ${decir(clave)}` });
    const ver = () => { svg.querySelectorAll(".activa").forEach((n) => n.classList.remove("activa")); p.classList.add("activa"); texto.textContent = `${nombre}: ${decir(clave)}`; };
    p.addEventListener("click", ver); p.addEventListener("focus", ver);
    svg.append(p);
  };
  const abierta = (k) => d[k] === "OPEN";
  for (const [x, y, k, n] of [[102, 66, "left_front", "delantera izquierda"], [220, 66, "right_front", "delantera derecha"], [102, 246, "left_rear", "trasera izquierda"], [220, 246, "right_rear", "trasera derecha"]]) {
    const aviso = typeof d[`${k}_tire_status`] === "number" && d[`${k}_tire_status`] > 0, izq = x < 170, tx = izq ? 90 : 250;
    pieza("rect", { x, y, width: 18, height: 48, rx: 6 }, `Rueda ${n}`, `${k}_tire_pressure`, aviso);
    const v = d[`${k}_tire_pressure`];
    svg.append(nodo("text", { x: tx, y: y + 28, "text-anchor": izq ? "end" : "start", class: "presion" }, typeof v === "number" ? v.toLocaleString("es-ES", { maximumFractionDigits: 2 }) : "–"),
      nodo("text", { x: tx, y: y + 44, "text-anchor": izq ? "end" : "start" }, aviso ? "¡Aviso!" : String(d.tire_press_unit || "").toLowerCase()));
    const py = k.endsWith("front") ? 126 : 188;
    pieza("rect", { x: izq ? 113 : 215, y: py, width: 12, height: 54, rx: 4 }, `Puerta ${n}`, `${k}_door`, abierta(`${k}_door`));
  }
  pieza("rect", { x: 138, y: 34, width: 64, height: 12, rx: 5 }, "Capó", "forehold", abierta("forehold"));
  pieza("rect", { x: 138, y: 302, width: 64, height: 12, rx: 5 }, "Maletero", "trunk_lid", abierta("trunk_lid"));
  const puertas = ["left_front_door", "right_front_door", "left_rear_door", "right_rear_door", "trunk_lid", "forehold"], conocidas = puertas.filter((k) => d[k] !== undefined), n = conocidas.filter(abierta).length;
  const estado = crear("p", !conocidas.length ? "Sin datos de puertas" : n ? `⚠ ${n === 1 ? "Hay 1 puerta abierta" : `Hay ${n} puertas abiertas`}` : "✓ Sin puertas abiertas", n ? "chip alerta" : "chip");
  return tarjeta("Tu coche", estado, svg, texto, nota(`Leído: ${fecha(s.hora)}`));
}
