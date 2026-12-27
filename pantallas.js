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
  comparado: ["¿Es mucho o poco?", "tope"], meses: ["Mes a mes", "barras"], actividad: ["Actividad", "calendario"], distancia: ["Según la distancia", "ruta"], temperatura: ["Según la temperatura", "temperatura"],
  byd: ["Lo que dice BYD", "ojo"], total: ["Total registrado", "rayo"], aparcado: ["Lo que pierde aparcado", "reloj"], gasolina: ["¿Y si fuera de gasolina?", "surtidor"], calculo: ["Cómo se calcula", "calculo"],
  viajes: ["Todos los viajes", "ruta"], cargas: ["Cargas detectadas", "cable"], dias: ["Días con el coche", "calendario"], records: ["Tus viajes en cifras", "tope"],
  ruedas: ["Ruedas", "rueda"], avisos: ["Avisos", "aviso"], conexion: ["Conexión y carga", "senal"], interior: ["Temperatura", "temperatura"],
  taller: ["Libro de taller", "llave"], revisiones: ["Próximas revisiones", "calendario"], cuidado: ["Cuidar la batería", "pila"], frenos: ["Desgaste de los frenos", "freno"], garantia: ["Garantía", "escudo"],
  vida: ["La vida de tu coche", "mundo"], datos: ["Todos los datos", "lista"],
  menu: ["¿Qué quieres apuntar?"], trayecto: ["Apuntar un trayecto"], "form-taller": ["Neumáticos y taller"],
  ajustes: ["Ajustes"], acceso: ["Clave y token", "candado"], medidas: ["Batería y precio de la luz", "euro"], copia: ["Copia en GitHub", "nube"],
};
const MENUS = {
  "m-consumo": [["Analizar", ["comparado", "meses", "actividad", "distancia", "temperatura", "byd"]], ["Dinero y cálculos", ["gasolina", "total", "aparcado", "calculo"]]],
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

// ---- Inicio: seis botones con su dato y un dibujo ----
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
  const { ls, vs, cap, ref } = datosInicio, u = ls[ls.length - 1], hay = ref && ref.valor > 0, titular = (id) => pagina(id).querySelector(".titular")?.textContent || "", out = [];
  const cons = vs.filter((v) => v.gasto > 0).slice(-10).map((v) => v.gasto * cap / v.km), g = lienzoMini(), max = Math.max(...cons, 1);
  cons.forEach((n, i) => { const h = Math.max(2, n / max * 28); g.append(nodo("rect", { x: 120 - (cons.length - i) * 12, y: 28 - h, width: 8, height: h, rx: 2, class: i === cons.length - 1 ? "barra-m ultima" : "barra-m" })); });
  out.push(mosaico("barras", "Consumo", hay ? num(ref.valor) : "–", "kWh/100 km reales", g, () => irA("consumo")));
  if (hay) {
    const llega = u.soc - vista.km * vista.previsto / cap, resto = Math.max(0, llega);
    out.push(mosaico("ruta", "¿Llego?", llega >= 0 ? `Sí, al ${num(llega, 0)} %` : "No llegas", `a ${num(vista.km, 0)} km de aquí`, pistaMini(["real", 0, resto], ["gasto", resto, u.soc - resto]), () => abrir("plan")));
  }
  out.push(mosaico("rayo", "Cargar", vista.objetivo <= u.soc ? "Ya la tienes" : titular("cargar"), `hasta el ${vista.objetivo} %`, pistaMini(["real", 0, u.soc], ["carga", u.soc, vista.objetivo - u.soc]), () => abrir("cargar")));
  const n = Number(/^\d+/.exec(titular("largo"))?.[0] || 0), via = lienzoMini(); via.removeAttribute("preserveAspectRatio");
  via.append(nodo("line", { x1: 6, x2: 114, y1: 14, y2: 14, class: "via" }), ...Array.from({ length: n }, (_, i) => nodo("circle", { cx: 6 + (i + 1) / (n + 1) * 108, cy: 14, r: 6, class: "parada" })), nodo("circle", { cx: 6, cy: 14, r: 5, class: "extremo" }), nodo("circle", { cx: 114, cy: 14, r: 5, class: "extremo" }));
  out.push(mosaico("mundo", "Viaje largo", titular("largo").split(",")[0], `en ${num(vista.ruta, 0)} km`, via, () => abrir("largo")));
  out.push(mosaico("tope", "Autonomía", hay ? `${num(100 * cap / ref.valor, 0)} km` : "Ver", "con el 100 %", pistaMini(["real", 0, u.soc]), () => abrir("autonomia")));
  const ps = ls.slice(-24), l = lienzoMini();
  if (ps.length > 1) l.append(nodo("polyline", { class: "trazo real", "vector-effect": "non-scaling-stroke", points: ps.map((p, i) => `${2 + i / (ps.length - 1) * 116},${26 - p.soc / 100 * 24}`).join(" ") }));
  out.push(mosaico("pila", "Batería", `${num(ls.length, 0)} ${ls.length === 1 ? "lectura" : "lecturas"}`, "cómo ha ido variando", l, () => abrir("bateria")));
  document.getElementById("mosaicos").replaceChildren(...out);
}

// El coche de lado, con la batería en el suelo
function cocheLateral(c, soc) {
  const s = nodo("svg", { viewBox: "0 0 360 156", class: "lateral", "aria-hidden": "true" });
  s.append(nodo("ellipse", { cx: 180, cy: 149, rx: 165, ry: 5, class: "sombra" }),
    nodo("path", { class: "carroceria", d: "M18,116V88Q18,72 32,65L62,34Q70,25 86,25H176Q193,25 206,35L246,66L308,75Q338,80 342,100V116Q342,127 330,127H30Q18,127 18,116z" }),
    nodo("path", { class: "cristal", d: "M64,63L86,41Q90,37 97,37H134V63zM142,37H174Q184,37 192,43L220,63H142z" }), nodo("path", { class: "junta", d: "M138,66V92M228,70V92M150,76h12M66,76h12" }),
    nodo("path", { class: "faro", d: "M318,84Q332,86 338,95L322,93z" }), nodo("path", { class: "piloto", d: "M19,82h16v6h-17z" }));
  for (let i = 0; i < 12; i++) {
    const x = 121 + i * 10, w = Math.max(0, Math.min(1, soc / 100 * 12 - i)) * 8;
    s.append(nodo("rect", { x, y: 100, width: 8, height: 17, rx: 2, class: "vacia" }));
    if (w) { const q = nodo("rect", { x, y: 100, width: w, height: 17, rx: Math.min(2, w / 2), class: soc <= 15 ? "llena poca" : "llena" }); q.style.animationDelay = `${i * 45}ms`; s.append(q); }
  }
  for (const x of [82, 280]) s.append(nodo("circle", { cx: x, cy: 124, r: 31, class: "paso" }), nodo("circle", { cx: x, cy: 124, r: 25, class: "goma" }), nodo("circle", { cx: x, cy: 124, r: 15, class: "llanta" }), nodo("path", { class: "radios", d: `M${x},110V138M${x - 14},124H${x + 14}M${x - 10},114L${x + 10},134M${x + 10},114L${x - 10},134` }));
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

function irA(nombre) {
  for (const x of document.querySelectorAll("#pestanas [data-vista]")) {
    x.setAttribute("aria-pressed", String(x.dataset.vista === nombre));
    document.getElementById(`v-${x.dataset.vista}`).hidden = x.dataset.vista !== nombre;
    if (x.dataset.vista === nombre) document.getElementById("titulo").textContent = x.dataset.titulo;
  }
  for (const c of document.querySelectorAll(`#v-${nombre} .lienzo`)) if (!c.anchoDibujado) dibujar(c);
  scrollTo(0, 0);
}
for (const b of document.querySelectorAll("#pestanas [data-vista]")) b.addEventListener("click", () => irA(b.dataset.vista));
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
  fila("ruta", "Un trayecto: km y kWh", "", () => abrir("trayecto", true)),
  fila("rueda", "Cambio de neumáticos", "", () => abrirTaller(null, "ruedas", true)),
  fila("llave", "Revisión o taller", "", () => abrirTaller(null, "revision", true)),
  fila("pila", "Carga al 100 %", "", () => abrir("cuidado", true)),
]));
pagina("ajustes").append(
  grupo("", [fila("candado", PAGINAS.acceso[0], "", () => abrir("acceso")), fila("euro", PAGINAS.medidas[0], "", () => abrir("medidas")), fila("nube", PAGINAS.copia[0], "", () => abrir("copia"))]),
  grupo("", [fila("ojo", "Ver un ejemplo", "", () => { cerrarTodo(); verEjemplo(); }), fila("papelera", "Borrar mis datos de este dispositivo", "", () => olvidar(), "alerta")]));
