"use strict";
// Navegación de la app: pestañas, menús y fichas que se abren encima. El botón «atrás» del móvil las cierra.
Object.assign(ICONOS, {
  barras: "M4 20h16M7 20v-7M12 20V5M17 20v-10", calendario: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", escudo: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z",
  lista: "M4 6h16M4 12h16M4 18h10", aviso: "M12 4 2.5 20h19zM12 10v4M12 17h.01", candado: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  nube: "M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10-1 4 4 0 0 1 0 9zM12 15v-5M10 12l2-2 2 2", flecha: "M9 5l7 7-7 7", surtidor: "M5 21V5h8v16M3 21h12M13 11h3v6a2 2 0 0 0 4 0V9l-3-3M7 9h4",
  calculo: "M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01", papelera: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13",
});

// id: [título, icono]
const PAGINAS = {
  plan: ["¿Llego?", "ruta"], cargar: ["Cargar", "rayo"], autonomia: ["Autonomía", "tope"], largo: ["Viaje largo", "mundo"], bateria: ["Batería en el tiempo", "pila"],
  soh: ["Salud de la batería", "pila"], prevision: ["Previsión de consumo", "tope"], velocidad: ["Según la velocidad", "reloj"],
  comparado: ["¿Es mucho o poco?", "tope"], meses: ["Mes a mes", "barras"], actividad: ["Actividad", "calendario"], distancia: ["Según la distancia", "ruta"], temperatura: ["Según la temperatura", "temperatura"],
  byd: ["Lo que dice BYD", "ojo"], total: ["Total registrado", "rayo"], aparcado: ["Lo que pierde aparcado", "reloj"], gasolina: ["¿Y si fuera de gasolina?", "surtidor"], calculo: ["Cómo se calcula", "calculo"],
  viajes: ["Todos los viajes", "ruta"], cargas: ["Cargas detectadas", "cable"], dias: ["Días con el coche", "calendario"], records: ["Tus viajes en cifras", "tope"],
  ruedas: ["Ruedas", "rueda"], avisos: ["Avisos", "aviso"], conexion: ["Conexión y carga", "senal"], interior: ["Temperatura", "temperatura"],
  taller: ["Libro de taller", "llave"], revisiones: ["Próximas revisiones", "calendario"], cuidado: ["Cuidar la batería", "pila"], frenos: ["Desgaste de los frenos", "freno"], garantia: ["Garantía", "escudo"],
  vida: ["La vida de tu coche", "mundo"], datos: ["Todos los datos", "lista"],
  menu: ["¿Qué quieres apuntar?"], trayecto: ["Apuntar un trayecto"], "form-taller": ["Neumáticos y taller"],
  ajustes: ["Ajustes"], acceso: ["Clave y token", "candado"], medidas: ["Batería y precio de la luz", "euro"], copia: ["Copia en GitHub", "nube"], log: ["Registro", "lista"],
};
const MENUS = {
  "m-consumo": [["Lo que aprende de tus viajes", ["prevision", "soh", "velocidad"]], ["Analizar", ["comparado", "meses", "bateria", "actividad", "distancia", "temperatura", "byd"]], ["Dinero y cálculos", ["gasolina", "total", "aparcado", "calculo"]]],
  "m-viaje": [["Más", ["viajes", "cargas", "dias", "records"]]],
  "m-coche": [["Ahora", ["ruedas", "avisos", "conexion", "interior"]], ["Mantenimiento", ["taller", "revisiones", "cuidado", "frenos", "garantia"]], ["Más", ["vida", "datos"]]],
};
const BAJAS = new Set(["menu"]); // se abren desde abajo, sin ocupar toda la pantalla

// ---- Contenido de cada ficha y el dato que se ve en su botón ----
const resumenes = new Map();
function pagina(id) {
  let p = document.getElementById(`p-${id}`);
  if (!p) { p = crear("div", undefined, "pagina"); p.id = `p-${id}`; p.hidden = true; document.getElementById("cuerpo").append(p); }
  return p;
}
function poner(id, valor, ...hijos) {
  resumenes.set(id, valor || "");
  if (hijos.length) pagina(id).replaceChildren(...hijos);
}

function fila(nombreIcono, texto, valor, alPulsar, clase = "") {
  const b = crear("button", undefined, `renglon ${clase}`), t = crear("span", texto);
  b.type = "button"; b.append(icono(nombreIcono), t);
  if (valor) b.append(crear("b", valor));
  b.append(icono("flecha")); b.addEventListener("click", alPulsar);
  return b;
}
function grupo(titulo, filas) {
  const s = crear("section", undefined, "grupo"), c = crear("div", undefined, "renglones");
  c.append(...filas); s.append(...(titulo ? [crear("h2", titulo)] : []), c);
  return s;
}
function pintarMenus() {
  for (const [caja, grupos] of Object.entries(MENUS)) {
    document.getElementById(caja).replaceChildren(...grupos.map(([titulo, ids]) => [titulo, ids.filter((id) => resumenes.has(id))]).filter(([, ids]) => ids.length)
      .map(([titulo, ids]) => grupo(titulo, ids.map((id) => fila(PAGINAS[id][1], PAGINAS[id][0], resumenes.get(id), () => abrir(id), /^⚠/.test(resumenes.get(id)) ? "alerta" : "")))));
  }
  pintarMosaicos();
}

// ---- Botones con su dato y un dibujo, en Inicio y en Viajes ----
function mosaico(nombreIcono, nombre, valor, chico, dibujo, alPulsar) {
  const b = crear("button", undefined, "mosaico"), cab = crear("span", undefined, "cab");
  b.type = "button"; cab.append(icono(nombreIcono), nombre);
  b.append(cab, crear("b", valor), crear("small", chico), dibujo); b.addEventListener("click", alPulsar);
  return b;
}
function pistaMini(...tramos) { // [clase, desde, ancho] en %
  const p = crear("span", undefined, "pista-mini");
  for (const [clase, x, w] of tramos) { const s = crear("i", undefined, clase); s.style.left = `${x}%`; s.style.width = `${Math.max(0, w)}%`; p.append(s); }
  return p;
}
const lienzoMini = () => nodo("svg", { viewBox: "0 0 120 28", class: "mini-dibujo", preserveAspectRatio: "none", "aria-hidden": "true" });
let datosInicio = null;
function pintarMosaicos() {
  if (!datosInicio) return;
  const { ls, vs, cap, ref } = datosInicio, u = ls[ls.length - 1], hay = ref && ref.valor > 0, titular = (id) => pagina(id).querySelector(".titular")?.textContent || "", out = [], deViaje = [];
  const cons = vs.filter((v) => v.gasto > 0).slice(-10).map((v) => v.gasto * cap / v.km), g = lienzoMini(), max = Math.max(...cons, 1);
  cons.forEach((n, i) => { const h = Math.max(2, n / max * 28); g.append(nodo("rect", { x: 120 - (cons.length - i) * 12, y: 28 - h, width: 8, height: h, rx: 2, class: i === cons.length - 1 ? "barra-m ultima" : "barra-m" })); });
  out.push(mosaico("barras", "Consumo", hay ? num(ref.valor) : "–", "kWh/100 km reales", g, () => irA("consumo")));
  if (hay) {
    const llega = u.soc - vista.km * vista.previsto / cap, resto = Math.max(0, llega);
    deViaje.push(mosaico("ruta", "¿Llego?", llega >= 0 ? `Sí, al ${num(llega, 0)} %` : "No llegas", `a ${num(vista.km, 0)} km de aquí`, pistaMini(["real", 0, resto], ["gasto", resto, u.soc - resto]), () => abrir("plan")));
  }
  out.push(mosaico("rayo", "Cargar", vista.objetivo <= u.soc ? "Ya la tienes" : titular("cargar"), `hasta el ${vista.objetivo} %, ${TOMAS[vista.toma] ? `a ${amperiosDe()} A` : "en rápida"}`, pistaMini(["real", 0, u.soc], ["carga", u.soc, vista.objetivo - u.soc]), () => abrir("cargar")));
  const n = Number(/^\d+/.exec(titular("largo"))?.[0] || 0), via = lienzoMini(); via.removeAttribute("preserveAspectRatio");
  via.append(nodo("line", { x1: 6, x2: 114, y1: 14, y2: 14, class: "via" }), ...Array.from({ length: n }, (_, i) => nodo("circle", { cx: 6 + (i + 1) / (n + 1) * 108, cy: 14, r: 6, class: "parada" })), nodo("circle", { cx: 6, cy: 14, r: 5, class: "extremo" }), nodo("circle", { cx: 114, cy: 14, r: 5, class: "extremo" }));
  deViaje.push(mosaico("mundo", "Viaje largo", titular("largo").split(",")[0], `en ${num(vista.ruta, 0)} km`, via, () => abrir("largo")));
  out.push(mosaico("tope", "Autonomía", hay ? `${num(100 * cap / ref.valor, 0)} km` : "Ver", "con el 100 %", pistaMini(["real", 0, u.soc]), () => abrir("autonomia")));
  const e = datosInicio.salud, soh = e?.hay ? Math.min(100, e.soh) : 0;
  out.push(mosaico("pila", "Salud", soh ? `${num(soh, 0)} %` : "Faltan datos", soh ? `${num(e.cap)} kWh, ±${num(Math.max(1, e.error), 0)} %` : "apunta tus viajes con +", pistaMini([soh ? "real" : "gasto", 0, soh || Math.min(100, (e?.pct || 0) / 40 * 100)]), () => abrir("soh")));
  document.getElementById("mosaicos").replaceChildren(...out); document.getElementById("mosaicos-viaje").replaceChildren(...deViaje);
}

// El Atto 3 de lado, con la batería en el suelo. Trazado mirando a la izquierda; el grupo lo gira.
const ATTO3 = [
  ["carroceria", "M146,398Q149,374 163,365Q195,351 250,346L322,338Q400,291 474,264Q520,252 590,253Q670,255 735,264L799,274Q806,277 799,281L791,285L836,321Q856,334 859,348L858,376Q867,398 867,432Q866,462 850,474L806,482H205L165,475Q150,462 147,440z"],
  ["brillo", "M158,398Q250,366 380,366L735,354Q800,356 852,380Q800,372 735,372L380,384Q250,384 158,410z"],
  ["cristal", "M326,339Q402,293 474,266L486,265Q420,296 366,340z"],
  ["cristal", "M770,284L797,283L839,322L821,319z"],
  ["marco", "M374,341Q440,288 500,269Q540,264 600,266L692,272Q728,280 753,312L720,322L420,338z"],
  ["cristal", "M424,335L431,309Q478,277 548,269L535,331z"],
  ["cristal", "M577,268L682,274L702,303V321L572,329z"],
  ["reflejo", "M452,333L506,277L526,273L474,332z"], ["reflejo", "M606,327L640,271L656,272L626,326z"],
  ["cromo", "M416,340L720,323L755,313"], ["cromo", "M478,262Q520,254 590,255Q670,257 757,271"],
  ["escama", "M766,296L792,316M757,300L780,317M775,292L805,317"],
  ["negro", "M196,484V462Q198,387 278,387Q354,387 358,466L545,462L666,470Q672,388 752,388Q824,389 827,458L866,431V445L850,475L806,483H205z"],
  ["negro", "M147,420L160,416L181,456L178,463L150,443z"], ["negro", "M842,445L845,420L864,408L865,430z"],
  ["hoja", "M368,487Q400,470 450,468L600,465Q640,469 662,487z"], ["hoja", "M147,446L170,474L204,484V488L164,478z"],
  ["junta", "M361,344V464M553,331Q545,370 543,486M736,334Q739,352 716,376L692,398M322,338L240,349M318,366L356,362"],
  ["tirador", "M498,363Q518,356 539,362Q520,369 498,363zM677,355Q697,348 719,354Q700,362 677,355z"],
  ["optica", "M152,388Q172,366 231,361L206,381L160,389z"], ["faro", "M156,383Q178,368 226,363L200,374z"],
  ["piloto", "M793,346L858,344V361L838,371Q815,362 793,346z"], ["pilotillo", "M806,350L857,348"],
  ["marco", "M404,336L424,337L428,325L418,320z"], ["espejo", "M371,338Q372,314 398,311Q420,311 422,323Q420,335 398,338z"],
];
function cocheLateral(c, soc) {
  const s = nodo("svg", { viewBox: "0 0 760 302", class: "lateral", "aria-hidden": "true" }), g = nodo("g", { transform: "translate(887,-236) scale(-1,1)" });
  g.append(nodo("ellipse", { cx: 507, cy: 526, rx: 355, ry: 9, class: "sombra" }), ...ATTO3.map(([k, d]) => nodo("path", { class: k, d })));
  for (const x of [278, 752]) {
    const r = nodo("g", { transform: `translate(${x},470)` });
    r.append(nodo("circle", { r: 67, class: "paso" }), nodo("circle", { r: 57, class: "goma" }), nodo("circle", { r: 45, class: "llanta" }));
    for (let i = 0; i < 5; i++) r.append(nodo("path", { class: "radios", transform: `rotate(${i * 72})`, d: "M-5,-9L-9,-27L-25,-36L-12,-42L5,-40L3,-25L7,-10z" }));
    r.append(nodo("circle", { r: 8, class: "buje" }));
    g.append(r);
  }
  s.append(g);
  for (let i = 0; i < 12; i++) {
    const x = 231 + i * 24, y = 188, h = 32, w = Math.max(0, Math.min(1, soc / 100 * 12 - i)) * 20;
    s.append(nodo("rect", { x, y, width: 20, height: h, rx: 4, class: "vacia" }));
    if (w) { const q = nodo("rect", { x, y, width: w, height: h, rx: Math.min(4, w / 2), class: soc <= 15 ? "llena poca" : "llena" }); q.style.animationDelay = `${i * 45}ms`; s.append(q); }
  }
  c.replaceChildren(s);
}

// ---- Abrir y cerrar fichas ----
const hoja = document.getElementById("hoja");
let hojaActual = null;
const nivel = () => history.state?.n || 0;
function abrir(id, enLugarDe = false) {
  history[enLugarDe ? "replaceState" : "pushState"]({ hoja: id, n: nivel() + (enLugarDe ? 0 : 1) }, "");
  mostrarHoja(id);
}
const atras = () => nivel() ? history.back() : mostrarHoja(null);
const cerrarTodo = () => nivel() ? history.go(-nivel()) : mostrarHoja(null);
function mostrarHoja(id) {
  if (id && !pagina(id).childElementCount) id = null;
  const antes = hojaActual;
  hojaActual = id;
  if (antes === "form-taller" && id !== antes) pagina(antes).replaceChildren();
  if (id) {
    for (const p of document.querySelectorAll(".pagina")) p.hidden = p.id !== `p-${id}`;
    document.getElementById("hoja-titulo").textContent = PAGINAS[id][0];
    hoja.className = BAJAS.has(id) ? "baja" : "";
    if (!hoja.open) hoja.showModal();
    document.getElementById("cuerpo").scrollTop = 0;
    for (const c of pagina(id).querySelectorAll(".lienzo")) if (!c.anchoDibujado) dibujar(c);
  } else {
    if (hoja.open) hoja.close();
    if (antes) pintarMosaicos(); // los botones reflejan lo que se ha elegido dentro
  }
  colocarAviso();
}
addEventListener("popstate", (e) => mostrarHoja(e.state?.hoja || null));
hoja.addEventListener("cancel", (e) => { e.preventDefault(); atras(); });
hoja.addEventListener("close", () => { if (hojaActual && !hoja.open) atras(); });
hoja.addEventListener("click", (e) => { if (e.target === hoja) atras(); }); // fuera de la ficha
document.getElementById("volver").addEventListener("click", atras);
if (history.state) history.replaceState(null, "");

const VISTAS = [...document.querySelectorAll("#pestanas [data-vista]")].map((b) => b.dataset.vista);
const vistaActual = () => document.querySelector('#pestanas [aria-pressed="true"]').dataset.vista;
function irA(nombre) {
  const paso = VISTAS.indexOf(nombre) - VISTAS.indexOf(vistaActual()), v = document.getElementById(`v-${nombre}`);
  v.classList.toggle("de-derecha", paso > 0); v.classList.toggle("de-izquierda", paso < 0);
  for (const x of document.querySelectorAll("#pestanas [data-vista]")) {
    x.setAttribute("aria-pressed", String(x.dataset.vista === nombre));
    document.getElementById(`v-${x.dataset.vista}`).hidden = x.dataset.vista !== nombre;
    if (x.dataset.vista === nombre) document.getElementById("titulo").textContent = x.dataset.titulo;
  }
  for (const c of document.querySelectorAll(`#v-${nombre} .lienzo`)) if (!c.anchoDibujado) dibujar(c);
  scrollTo(0, 0);
}
for (const b of document.querySelectorAll("#pestanas [data-vista]")) b.addEventListener("click", () => irA(b.dataset.vista));

// Deslizar el dedo a los lados cambia de pestaña. Los bordes se dejan para el gesto «atrás» del móvil.
let toque = null;
document.addEventListener("touchstart", (e) => {
  const t = e.touches[0], libre = e.touches.length === 1 && !hoja.open && !document.getElementById("panel").hidden && !e.target.closest("input, select, .tabla, #pestanas");
  toque = libre && t.clientX > 24 && t.clientX < innerWidth - 24 ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
}, { passive: true });
document.addEventListener("touchcancel", () => { toque = null; });
document.addEventListener("touchend", (e) => {
  const a = toque; toque = null;
  if (!a || hoja.open) return;
  const dx = e.changedTouches[0].clientX - a.x, dy = e.changedTouches[0].clientY - a.y;
  if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy) || Date.now() - a.t > 800) return;
  const otra = VISTAS[VISTAS.indexOf(vistaActual()) + (dx < 0 ? 1 : -1)];
  if (otra) irA(otra);
}, { passive: true });

document.getElementById("mas").addEventListener("click", () => abrir("menu"));
document.getElementById("abrir-ajustes").addEventListener("click", () => abrir("ajustes"));

// ---- Avisos breves, siempre por encima de lo que esté abierto ----
let relojAviso = 0;
function colocarAviso() {
  const a = document.getElementById("aviso"), sitio = hoja.open ? hoja : document.body;
  if (a.parentElement !== sitio) sitio.append(a);
}
function avisar(texto, fijo = false) {
  const a = document.getElementById("aviso");
  clearTimeout(relojAviso); colocarAviso();
  a.textContent = texto || ""; a.hidden = !texto;
  if (texto && !fijo) relojAviso = setTimeout(() => { a.hidden = true; }, Math.max(5000, texto.length * 80));
}
document.getElementById("aviso").addEventListener("click", (e) => { e.currentTarget.hidden = true; });

// ---- Menús fijos ----
pagina("menu").append(grupo("", [
  fila("ruta", "Un trayecto: km, kWh y tiempo", "", () => abrir("trayecto", true)),
  fila("rueda", "Cambio de neumáticos", "", () => abrirTaller(null, "ruedas", true)),
  fila("llave", "Revisión o taller", "", () => abrirTaller(null, "revision", true)),
  fila("pila", "Carga al 100 %", "", () => abrir("cuidado", true)),
]));
pagina("ajustes").append(
  grupo("", [fila("candado", PAGINAS.acceso[0], "", () => abrir("acceso")), fila("euro", PAGINAS.medidas[0], "", () => abrir("medidas")), fila("nube", PAGINAS.copia[0], "", () => abrir("copia")), fila("lista", "Registro de consultas y errores", "", () => abrir("log"))]),
  grupo("", [fila("ojo", "Ver un ejemplo", "", () => { cerrarTodo(); verEjemplo(); }), fila("papelera", "Borrar mis datos de este dispositivo", "", () => olvidar(), "alerta")]));
