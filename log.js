"use strict";
// Registro de lo que pasa en cada consulta. Se queda en este dispositivo y nunca incluye la clave ni el token.
// Entrada: { t, tipo, estado: "ok" | "aviso" | "error", texto, ms, pasos: [[nombre, segundos]], notas: [], run, veces }
const LOG = "byd-log", LOG_MAXIMO = 80;
const leerLog = () => { try { const l = JSON.parse(localStorage.getItem(LOG)); return Array.isArray(l) ? l : []; } catch { return []; } };
function registrar(entrada) {
  if (ejemplo) return;
  const l = leerLog(), n = { t: Date.now(), pasos: [], notas: [], ...entrada, texto: String(entrada.texto || "").slice(0, 300) }, u = l[l.length - 1];
  // El mismo error repetido se cuenta, no se apunta otra vez
  if (u && !n.pasos.length && n.estado !== "ok" && u.tipo === n.tipo && u.texto === n.texto) { u.veces = (u.veces || 1) + 1; u.ultima = n.t; } else l.push(n);
  try { localStorage.setItem(LOG, JSON.stringify(l.slice(-LOG_MAXIMO))); } catch { /* sin sitio: se sigue sin apuntar */ }
  pintarLog();
}

// Consulta en marcha: se van sumando pasos y notas, y se guarda entera al acabar
let consulta = null;
function empezarConsulta(tipo) { consulta = { t: Date.now(), tipo, marcas: [], cuenta: new Map(), run: null }; }
const marcarPaso = (nombre) => consulta?.marcas.push([nombre, Date.now()]);
const anotar = (nota) => consulta?.cuenta.set(nota, (consulta.cuenta.get(nota) || 0) + 1);
function acabarConsulta(estado, texto) {
  if (!consulta) return;
  const { t, tipo, marcas, cuenta, run } = consulta, fin = Date.now();
  consulta = null;
  registrar({ t, tipo, estado, texto, run, ms: fin - t, pasos: marcas.map(([n, a], i) => [n, Math.round(((marcas[i + 1]?.[1] ?? fin) - a) / 100) / 10]), notas: [...cuenta].map(([n, v]) => v > 1 ? `${n} (${v} veces)` : n) });
}
// Fallos inesperados de la propia app
addEventListener("error", (e) => { if (e.message && !/ResizeObserver/.test(e.message)) registrar({ tipo: "Fallo de la app", estado: "error", texto: `${e.message} (${String(e.filename || "").split("/").pop().split("?")[0]}:${e.lineno})` }); });
addEventListener("unhandledrejection", (e) => registrar({ tipo: "Fallo de la app", estado: "error", texto: e.reason?.message || String(e.reason) }));

const SIGNO = { ok: "✓", aviso: "!", error: "✕" };
const horaLog = (t) => new Date(t).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const segundos = (s) => `${s.toLocaleString("es-ES", { maximumFractionDigits: 1 })} s`;
function logEnTexto() {
  return leerLog().reverse().map((e) => [`${horaLog(e.t)} [${e.estado.toUpperCase()}] ${e.tipo}: ${e.texto}${e.veces ? ` (${e.veces} veces, la última ${horaLog(e.ultima)})` : ""}${e.ms ? ` (${segundos(e.ms / 1000)})` : ""}`,
    ...e.pasos.map(([n, s]) => `  - ${n}: ${segundos(s)}`), ...e.notas.map((n) => `  * ${n}`), ...(e.run ? [`  GitHub: ejecución ${e.run}`] : [])].join("\n")).join("\n");
}
function pintarLog() {
  const l = leerLog().reverse(), lecturas = l.filter((e) => e.tipo === "Lectura del coche"), bien = lecturas.filter((e) => e.estado !== "error"), p = pagina("log");
  const abiertas = new Set([...p.querySelectorAll("details[open]")].map((d) => d.dataset.t));
  if (!l.length) return p.replaceChildren(tarjeta("Registro", crear("p", "Todavía no hay nada apuntado", "frase"), nota("Aquí saldrá cada lectura del coche, con lo que tarda cada paso y los errores.")));
  const ul = crear("ul", undefined, "log");
  for (const e of l) {
    const li = crear("li"), d = crear("details"), s = crear("summary"), t = crear("span");
    d.dataset.t = e.t; d.open = abiertas.has(String(e.t));
    t.append(crear("b", e.texto), crear("small", `${e.tipo} · ${horaLog(e.ultima || e.t)}${e.ms ? ` · ${segundos(Math.round(e.ms / 1000))}` : ""}${e.veces ? ` · ${e.veces} veces` : ""}`));
    s.append(crear("i", SIGNO[e.estado], `signo ${e.estado}`), t); d.append(s);
    if (e.pasos.length) d.append(lista(e.pasos.map(([n, seg]) => [n, segundos(seg)])));
    for (const n of e.notas) d.append(nota(n));
    if (e.run) { const a = crear("a", "Ver esta lectura en GitHub"); a.href = `https://github.com/${REPO}/actions/runs/${e.run}`; a.target = "_blank"; a.rel = "noopener noreferrer"; d.append(a); }
    if (d.childElementCount === 1) d.append(nota("Sin más detalles."));
    li.append(d); ul.append(li);
  }
  const copiar = crear("button", "Copiar el registro"), borrar = crear("button", "Borrar el registro", "plano");
  copiar.type = borrar.type = "button";
  copiar.addEventListener("click", async () => { try { await navigator.clipboard.writeText(logEnTexto()); avisar("Registro copiado. No lleva la clave ni el token."); } catch { avisar("Este navegador no deja copiar."); } });
  borrar.addEventListener("click", () => { localStorage.removeItem(LOG); pintarLog(); avisar("Registro borrado."); });
  const tiempos = lecturas.filter((e) => e.estado !== "error" && e.ms && !e.notas.some((n) => n.startsWith("Se retomó"))).map((e) => e.ms / 1000);
  p.replaceChildren(...(lecturas.length ? [tarjeta("Resumen", fichas([["ojo", `${num(bien.length, 0)} de ${num(lecturas.length, 0)}`, "Lecturas correctas"], ...(tiempos.length ? [["reloj", segundos(Math.round(tiempos.reduce((a, b) => a + b, 0) / tiempos.length)), "Tardan de media"]] : [])]))] : []),
    tarjeta("Lo que ha pasado", ul, nota(`Toca una línea para ver los detalles. Se guardan las últimas ${LOG_MAXIMO}, solo en este dispositivo.`), copiar, borrar));
}
