"use strict";
// Libro de taller: cambios de neumáticos y revisiones apuntados a mano. Se guardan aquí y, cifrados, en GitHub (sinc.js).
const TALLER = "byd-taller";
const RUEDAS = [["di", "Del. izquierda"], ["dd", "Del. derecha"], ["ti", "Tras. izquierda"], ["td", "Tras. derecha"]];
const PIEZAS = [["frenos", "Líquido de frenos"], ["aceite", "Aceite de la transmisión"], ["refrigerante", "Refrigerante"], ["filtro", "Filtro del aire acondicionado"], ["pastDel", "Pastillas delanteras"], ["pastTras", "Pastillas traseras"], ["discDel", "Discos delanteros"], ["discTras", "Discos traseros"], ["escobillas", "Escobillas"], ["bat12", "Batería de 12 V"]];
const TRABAJOS = [["rotacion", "Rotación de ruedas"], ["alineacion", "Alineación"], ["software", "Actualizar el software"], ["pruebaBat", "Prueba de la batería"]];
const OPCIONES = {
  donde: ["Concesionario BYD", "Taller de neumáticos", "Otro taller", "Yo mismo"],
  visita: ["Revisión periódica", "Avería o reparación", "Garantía", "Llamada a revisión de BYD"],
  medida: ["Sin indicar", "235/50 R18", "215/55 R18", "Otra"],
  clase: ["Verano", "Cuatro estaciones", "Invierno"],
  marca: ["Sin indicar", "Bridgestone", "Continental", "Dunlop", "Falken", "Goodyear", "Hankook", "Kumho", "Michelin", "Nokian", "Pirelli", "Toyo", "Yokohama", "Otra"],
  motivo: ["Desgaste", "Pinchazo o daño", "Desgaste desigual", "Cambio de temporada", "Otro"],
};
const VACIOS = ["Sin indicar", "Otra", "Otro"];
const TALLER_EJEMPLO = [
  { id: 1, tipo: "ruedas", fecha: "2025-11-14", km: 9800, donde: "Taller de neumáticos", ruedas: ["ti", "td"], medida: "235/50 R18", clase: "Verano", marca: "Michelin", motivo: "Pinchazo o daño", coste: 290 },
  { id: 2, tipo: "revision", fecha: "2025-12-03", km: 10900, donde: "Concesionario BYD", visita: "Revisión periódica", hecho: ["frenos", "filtro", "alineacion"], coste: 180 }];

function leerTaller() {
  if (ejemplo) return TALLER_EJEMPLO;
  try { const r = JSON.parse(localStorage.getItem(TALLER)); return Array.isArray(r) ? r : []; } catch { return []; }
}
const kmDe = (t) => { const s = String(t).trim(); return s ? Number(s.replace(/[.\s]/g, "").replace(",", ".")) : NaN; };
const diaISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const deDia = (t) => { const [a, m, d] = t.split("-").map(Number); return new Date(a, m - 1, d); };
const fechaDia = (t) => deDia(t).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });

// Último registro que cumple la condición, por kilómetros
const ultimoDe = (rs, si) => rs.filter(si).reduce((a, r) => !a || r.km >= a.km ? r : a, null);
// Punto de partida de cada revisión: { km, fecha } o null si no está apuntada
function basesTaller() {
  const rs = leerTaller(), o = ejemplo ? {} : otros(), vieja = kmDe(o.revKm || "");
  const hecho = (k) => ultimoDe(rs, (r) => r.tipo === "revision" && r.hecho.includes(k));
  const mejor = (r) => vieja > 0 && (!r || r.km < vieja) ? { km: vieja, fecha: /^\d{4}-\d{2}$/.test(o.revMes || "") ? `${o.revMes}-01` : null } : r;
  const mirada = ultimoDe(rs, (r) => r.tipo === "revision" && (r.hecho.includes("rotacion") || r.hecho.includes("alineacion")));
  const porRueda = RUEDAS.map(([k]) => ultimoDe(rs, (r) => r === mirada || (r.tipo === "ruedas" && r.ruedas.includes(k))));
  return { revision: mejor(ultimoDe(rs, (r) => r.tipo === "revision" && r.visita === OPCIONES.visita[0])), frenos: mejor(hecho("frenos")), aceite: hecho("aceite"), refrigerante: hecho("refrigerante"),
    ruedas: porRueda.every(Boolean) ? porRueda.reduce((a, r) => r.km < a.km ? r : a) : null };
}

// ---- Formulario ----
function selector(texto, opciones, valor) {
  const l = crear("label", texto), s = crear("select");
  s.append(...opciones.map((t) => { const o = crear("option", t); o.value = t; return o; }));
  if (valor && opciones.includes(valor)) s.value = valor;
  l.append(s);
  return [l, s];
}
function casillas(titulo, opciones, marcadas) {
  const f = crear("fieldset"), g = crear("div", undefined, "opciones");
  f.append(crear("legend", titulo), g);
  for (const [k, t] of opciones) {
    const b = crear("button", t); b.type = "button"; b.setAttribute("aria-pressed", String(marcadas.has(k)));
    b.addEventListener("click", () => { if (!marcadas.delete(k)) marcadas.add(k); b.setAttribute("aria-pressed", String(marcadas.has(k))); });
    g.append(b);
  }
  return f;
}
function formularioTaller(u, r, tipo) {
  const f = crear("form", undefined, "tarjeta taller"), est = { paso: 1, tipo: r?.tipo || tipo || "ruedas", ruedas: new Set(r?.ruedas || RUEDAS.map(([k]) => k)), hecho: new Set(r?.hecho || []) };
  const entrada = (texto, tipo, valor, marcador = "") => { const l = campo(texto, tipo, valor, marcador, () => {}); return [l, l.querySelector("input")]; };
  const par = (...ls) => { const d = crear("div", undefined, "dos"); d.append(...ls); return d; };
  const [lf, dia] = entrada("Fecha", "date", r?.fecha || diaISO(new Date())), [lk, km] = entrada("Km del coche", "text", String(Math.round(r?.km ?? u.km)));
  const [ld, donde] = selector("Dónde", OPCIONES.donde, r?.donde), [lc, coste] = entrada("Coste en € (opcional)", "text", r?.coste ? String(r.coste).replace(".", ",") : "");
  const [ln, notas] = entrada("Nota (opcional)", "text", r?.nota || ""), [lv, visita] = selector("Motivo de la visita", OPCIONES.visita, r?.visita);
  const [lme, medida] = selector("Medida", OPCIONES.medida, r?.medida), [lcl, clase] = selector("Tipo", OPCIONES.clase, r?.clase), [lmo, motivo] = selector("Motivo", OPCIONES.motivo, r?.motivo);
  const rara = r?.marca && !OPCIONES.marca.includes(r.marca), [lma, marca] = selector("Marca", OPCIONES.marca, rara ? "Otra" : r?.marca), [lo, otra] = entrada("¿Qué marca?", "text", rara ? r.marca : "");
  dia.max = diaISO(new Date()); notas.inputMode = otra.inputMode = "text"; notas.maxLength = 200; otra.maxLength = 30;
  const verMarca = () => { lo.hidden = marca.value !== "Otra"; };
  marca.addEventListener("change", verMarca); verMarca();
  const cabeza = crear("div"), deRuedas = crear("div"), deRevision = crear("div"), error = crear("p", "", "error"), seguir = crear("button"), volver = crear("button", "Volver al paso 1", "plano"), pasos = crear("p", "", "pasos"), uno = crear("div"), segundo = crear("div");
  error.setAttribute("role", "alert"); volver.type = "button"; volver.addEventListener("click", () => { est.paso = 1; ver(); });
  const ver = () => {
    uno.hidden = est.paso !== 1; segundo.hidden = volver.hidden = est.paso !== 2; error.textContent = "";
    pasos.textContent = est.paso === 1 ? "Paso 1 de 2: qué se hizo" : "Paso 2 de 2: cuándo y dónde"; pasos.className = `pasos p${est.paso}`;
    seguir.textContent = est.paso === 1 ? "Siguiente" : r ? "Guardar cambios" : "Guardar";
    deRuedas.hidden = est.tipo !== "ruedas"; deRevision.hidden = est.tipo !== "revision"; };
  segmento(cabeza, "Qué quieres anotar", [["ruedas", "Neumáticos"], ["revision", "Revisión o taller"]], est.tipo, (v) => {
    est.tipo = v; if (!r) donde.value = OPCIONES.donde[v === "ruedas" ? 1 : 0]; ver();
  });
  if (!r) donde.value = OPCIONES.donde[est.tipo === "ruedas" ? 1 : 0];
  deRuedas.append(casillas("Ruedas que se cambiaron", RUEDAS, est.ruedas), par(lma, lcl), lo, par(lme, lmo));
  deRevision.append(lv, casillas("Qué se cambió", PIEZAS, est.hecho), casillas("Otros trabajos", TRABAJOS, est.hecho));
  uno.append(cabeza, deRuedas, deRevision); segundo.append(par(lf, lk), ld, par(lc, ln));
  f.append(pasos, uno, segundo, error, seguir, volver);
  f.noValidate = true; ver();
  f.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const fallo = (t, en) => { error.textContent = t; en?.focus(); }, k = kmDe(km.value), c = coste.value.trim() ? decimal(coste.value) : null, esRuedas = est.tipo === "ruedas";
    if (esRuedas && !est.ruedas.size) return fallo("Elige al menos una rueda.");
    if (est.paso === 1) { est.paso = 2; ver(); $("cuerpo").scrollTop = 0; return; }
    if (ejemplo) return fallo("Estás viendo un ejemplo. Pon tu clave en Ajustes para guardar tus registros.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia.value) || dia.value > diaISO(new Date()) || dia.value < "2021-01-01") return fallo("Revisa la fecha: no puede ser futura.", dia);
    if (!(k >= 0 && k <= u.km + 5000)) return fallo(`Revisa los km: el coche tenía ${num(u.km, 0)} en la última lectura.`, km);
    if (c !== null && !(c >= 0 && c < 100000)) return fallo("Revisa el coste.", coste);
    if (!esRuedas && !est.hecho.size && visita.value !== OPCIONES.visita[0] && !notas.value.trim()) return fallo("Vuelve al paso 1 y elige qué se cambió, o escríbelo en la nota.", notas);
    const nuevo = { id: r?.id || Date.now(), tipo: est.tipo, fecha: dia.value, km: Math.round(k), donde: donde.value, ...(c !== null ? { coste: c } : {}), ...(notas.value.trim() ? { nota: notas.value.trim() } : {}),
      ...(esRuedas ? { ruedas: RUEDAS.map(([x]) => x).filter((x) => est.ruedas.has(x)), marca: marca.value === "Otra" ? otra.value.trim() || "Otra" : marca.value, clase: clase.value, medida: medida.value, motivo: motivo.value }
        : { visita: visita.value, hecho: [...PIEZAS, ...TRABAJOS].map(([x]) => x).filter((x) => est.hecho.has(x)) }) };
    try { localStorage.setItem(TALLER, JSON.stringify([...leerTaller().filter((x) => x.id !== nuevo.id), nuevo])); } catch { return fallo("Este navegador no deja guardar datos."); }
    avisarCambio();
    repintar(); atras(); avisar("Registro guardado. Próximas revisiones recalculadas.");
  });
  return f;
}
function abrirTaller(r, tipo, enLugarDe) {
  const ls = ultimo[0];
  pagina("form-taller").replaceChildren(formularioTaller(ls[ls.length - 1], r, tipo));
  abrir("form-taller", enLugarDe);
}

// ---- Tarjeta ----
function libroTaller(u) {
  const rs = [...leerTaller()].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.km - a.km), nuevo = crear("button", "Nuevo registro"), hijos = [];
  nuevo.type = "button"; nuevo.addEventListener("click", () => abrirTaller());
  const puestas = RUEDAS.map(([k, n]) => [n, ultimoDe(rs, (r) => r.tipo === "ruedas" && r.ruedas.includes(k))]);
  if (puestas.some(([, r]) => r)) {
    const g = crear("div", undefined, "mini"), max = Math.max(10000, ...puestas.map(([, r]) => r ? u.km - r.km : 0));
    for (const [n, r] of puestas) {
      const d = crear("div"), pista = crear("div", undefined, "pista"), b = crear("div", undefined, "real"), hechos = r ? Math.max(0, u.km - r.km) : 0;
      b.style.width = `${hechos ? Math.max(1, hechos / max * 100) : 0}%`; pista.append(b);
      d.append(crear("b", r ? `${num(hechos, 0)} km` : "Sin anotar"), crear("span", n), pista, crear("span", r ? [r.marca, r.clase].filter((x) => !VACIOS.includes(x)).join(", ") : "–"));
      g.append(d);
    }
    hijos.push(crear("h3", "Km de tus neumáticos"), g);
  }
  if (rs.length) {
    const ul = crear("ul"), total = rs.reduce((s, r) => s + (r.coste || 0), 0), nombres = new Map([...PIEZAS, ...TRABAJOS]);
    for (const r of rs) {
      const li = crear("li"), cab = crear("div", undefined, "ficha"), t = crear("p"), chips = crear("div", undefined, "hechos"), botones = crear("div", undefined, "acciones"), editar = crear("button", "Editar", "plano corto"), borrar = crear("button", "Borrar", "plano corto");
      t.append(crear("b", r.tipo === "ruedas" ? "Cambio de neumáticos" : r.visita), crear("span", `${fechaDia(r.fecha)}, ${num(r.km, 0)} km. ${r.donde}${r.coste ? `, ${num(r.coste, r.coste % 1 ? 2 : 0)}\u00a0€` : ""}`));
      cab.append(icono(r.tipo === "ruedas" ? "rueda" : "llave"), t);
      const textos = r.tipo === "ruedas" ? [...(r.ruedas.length === 4 ? ["Las cuatro"] : RUEDAS.filter(([k]) => r.ruedas.includes(k)).map(([, n]) => n)), ...[r.marca, r.clase, r.medida, r.motivo].filter((x) => !VACIOS.includes(x))] : r.hecho.map((k) => nombres.get(k));
      chips.append(...textos.map((x) => crear("span", x)));
      editar.type = borrar.type = "button";
      editar.addEventListener("click", () => abrirTaller(r));
      borrar.addEventListener("click", () => {
        if (ejemplo) return avisar("Es un ejemplo: no se puede borrar.");
        if (!borrar.dataset.seguro) { borrar.dataset.seguro = "1"; borrar.textContent = "Pulsa otra vez para borrar"; return; }
        localStorage.setItem(TALLER, JSON.stringify(leerTaller().filter((x) => x.id !== r.id)));
        avisarCambio();
        repintar(); avisar("Registro borrado.");
      });
      botones.append(editar, borrar);
      li.append(cab, ...(textos.length ? [chips] : []), ...(r.nota ? [crear("p", r.nota, "nota")] : []), botones);
      ul.append(li);
    }
    hijos.push(crear("h3", "Historial"), ul, ...(total ? [nota(`Total anotado: ${num(total, total % 1 ? 2 : 0)} €.`)] : []));
  } else hijos.push(nota("Anota cuándo cambiaste los neumáticos y qué te cambiaron en la última revisión. Las próximas revisiones se calcularán con eso."));
  return tarjeta("Libro de taller", nuevo, ...hijos, crear("p", "", "nota sinc"));
}
