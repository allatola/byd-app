"use strict";
// Este código es público: los datos del coche están cifrados en datos.json.
const $ = (id) => document.getElementById(id);
const CLAVE = "byd-consumo";
const FLUJO = "lectura.yml";
// En usuario.github.io/repositorio se deduce solo
const REPO = `${location.hostname.split(".")[0]}/${location.pathname.split("/")[1]}`;

// ---- Lo que eliges en gráficos y calculadoras se recuerda en este dispositivo ----
const GUSTOS = "byd-gustos", SIN_RECORDAR = new Set(["previsto", "pTemp"]); // salen siempre de tu media y de la última lectura
const gustosAhora = () => JSON.stringify(Object.fromEntries(Object.entries(vista).filter(([k]) => !SIN_RECORDAR.has(k))));
function recuperarGustos() {
  let g; try { g = JSON.parse(localStorage.getItem(GUSTOS)); } catch { g = null; }
  for (const [k, v] of Object.entries(g || {})) if (k in vista && !SIN_RECORDAR.has(k) && (typeof v === typeof vista[k] || k === "ritmo" && v in { tuyo: 1, templado: 1, frio: 1 })) vista[k] = v;
  if (!TOMAS[vista.toma] && vista.toma !== "rapida") vista.toma = "mono";
}
recuperarGustos();
let gustosGuardados = gustosAhora();
function guardarGustos() {
  const g = gustosAhora();
  if (ejemplo || g === gustosGuardados) return;
  try { localStorage.setItem(GUSTOS, g); gustosGuardados = g; } catch { /* sin sitio: se sigue sin recordar */ }
}
for (const tipo of ["click", "change"]) document.addEventListener(tipo, guardarGustos);

// Dos meses inventados para el botón «Ver un ejemplo»
function lecturasEjemplo() {
  const out = [], km = [12, 43, 8, 65, 24, 110, 18, 31, 52, 9, 78, 27, 15, 140, 36, 22], real = [21, 18, 24, 17, 19.5, 22, 20, 18.5, 17, 25, 21.5, 19];
  let soc = 90, odo = 10000, t = Date.UTC(2025, 10, 10, 7);
  const lee = (byd) => {
    const temp = Math.round(16 - out.length / 9 + (out.length * 7) % 6);
    out.push({ hora_utc: new Date(t).toISOString(), soc, km: odo, byd_kwh100: byd, byd_kwh: byd / 2, extra: { temp, ruedas: [2.5, 2.5, Math.round((2.5 - out.length / 248) * 100) / 100, 2.5] } });
  };
  lee(14);
  for (let i = 0; i < 44; i++) {
    const d = km[i % 16], c = real[i % 12] + i / 20, gasto = Math.max(1, Math.round(d * c / 60.5));
    if (soc - gasto < 12) { t += 9 * 36e5; soc = i % 3 ? 80 : 100; lee(out[out.length - 1].byd_kwh100); }
    t += 5 * 36e5; lee(out[out.length - 1].byd_kwh100);
    t += (d / 60 + 0.2) * 36e5; soc -= gasto; odo += d; lee(Math.round((13 + (i * 7) % 5 * 0.6) * 10) / 10);
    t += (i % 3 ? 17 : 26) * 36e5;
  }
  return out;
}

let cfg = null;
let ejemplo = false;

const num = (n, d = 1) => n.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
const decimal = (t) => Number(String(t).trim().replace(",", "."));
const fecha = (iso) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// ---- Cálculo (igual que lector.py) ----
// cortes: horas de lecturas donde un trayecto termina siempre
function viajes(ls, cortes = new Set()) {
  const out = [];
  let abierto = null;
  for (let i = 1; i < ls.length; i++) {
    const a = ls[i - 1], b = ls[i], km = b.km - a.km, gasto = a.soc - b.soc;
    if (km <= 0 || gasto < 0) {
      abierto = null;
      if (km > 0) out.push({ ini: a, fin: b, km, gasto: null });
    } else if (abierto) {
      abierto.fin = b; abierto.km += km; abierto.gasto += gasto;
    } else {
      abierto = { ini: a, fin: b, km, gasto };
      out.push(abierto);
    }
    if (cortes.has(b.hora_utc)) abierto = null;
  }
  return out;
}

function media(vs, minimo, cap) {
  let km = 0, gasto = 0;
  for (const v of [...vs].reverse()) {
    if (v.gasto === null) continue;
    km += v.km; gasto += v.gasto;
    if (km >= minimo) return { km, valor: gasto * cap / km };
  }
  return null;
}

// ---- Pantalla ----
let ultimo = null;
function repintar() { // sin perder el sitio
  const y = scrollY, c = $("cuerpo"), yc = c.scrollTop;
  pintar(...ultimo); scrollTo(0, y); c.scrollTop = yc;
}
function filaViaje(v, cap, completa) {
  const li = crear("li"), f = crear("div", undefined, "fila"), p = crear("p", fecha(v.fin.hora_utc), "nota");
  if (v.manual) p.textContent += " · Apuntado a mano"; else if (v.resto) p.textContent += " · Resto del tramo";
  f.append(crear("strong", v.gasto === null ? "Carga intermedia" : `${num(v.gasto * cap / v.km)} kWh/100 km`), crear("span", `${num(v.km, 0)} km`)); li.append(f);
  if (!v.manual && !v.resto && v.gasto !== null) li.append(tramo(v.ini.soc, v.fin.soc, "real"));
  if (completa && v.gasto !== null) p.textContent += ` · ${num(v.gasto * cap / 100)} kWh${v.manual ? "" : ` · margen${margen(v, cap)}`}`;
  if (completa && v.manual?.min > 0) p.textContent += ` · ${num(v.manual.min / 60, 2)} h, ${num(v.km / v.manual.min * 60, 0)} km/h`;
  li.append(p);
  if (completa && v.manual) {
    const x = crear("button", "Borrar este registro", "plano corto");
    x.type = "button"; x.addEventListener("click", () => borrarRegistro(v.manual.id)); li.append(x);
  }
  return li;
}

function pintar(ls, cap, precio, estado) {
  ultimo = [ls, cap, precio, estado];
  $("bienvenida").hidden = true; $("modo").hidden = !ejemplo;
  if (!ls.length) { $("panel").hidden = true; return avisar("Aún no hay lecturas guardadas.", true); }
  const u = ls[ls.length - 1], rs = ejemplo ? [] : leerRegistros(), vs = conRegistros(viajes(ls, cortes(rs)), rs, cap), validos = vs.filter((v) => v.gasto !== null);
  const kmTotal = validos.reduce((s, v) => s + v.km, 0);
  const ref = media(vs, 100, cap) || (kmTotal > 0 ? media(vs, kmTotal, cap) : null);
  const util = ref && ref.valor > 0;
  $("soc").textContent = `${num(u.soc, 0)} %`;
  cocheLateral($("celdas"), Math.min(100, Math.max(0, u.soc)));
  $("autonomia").textContent = util ? `≈ ${num(u.soc * cap / ref.valor, 0)} km reales` : "";
  const cifras = (caja, filas) => caja.replaceChildren(...filas.map(([a, b]) => { const d = crear("div"); d.append(crear("dt", a), crear("dd", b)); return d; }));
  cifras($("datos"), [["Kilometraje", `${num(u.km, 0)} km`], ["Energía", `${num(u.soc * cap / 100)} kWh`], ["Con el 100 %", util ? `${num(100 * cap / ref.valor, 0)} km` : "–"]]);
  $("estado").textContent = `Dato del coche: ${fecha(u.hora_utc)}`;
  $("real").textContent = util ? num(ref.valor) : "–";
  $("coste").textContent = util && precio > 0 ? `${num(ref.valor * precio, 2)} €/100 km` : "";
  $("origen").textContent = util ? `Calculado con tus últimos ${num(ref.km, 0)} km${validos.some((v) => v.manual) ? ", el % de batería y lo que has apuntado" : " y el % de batería gastado"}.` : "Hacen falta dos lecturas con un viaje entre ellas.";
  cifras($("medias"), [50, 100, 500].map((n) => { const m = media(vs, n, cap); return [`Últimos ${n} km`, m ? num(m.valor) : "–"]; }));
  resumenes.clear();
  const orden = [...vs].reverse(), pon = (id, n, completa) => $(id).replaceChildren(...(vs.length ? orden.slice(0, n).map((v) => filaViaje(v, cap, completa)) : [crear("li", "Todavía no hay viajes. Haz una lectura al salir y otra al llegar.")]));
  pon("ultimos", 3); pon("viajes", 50, true);
  poner("viajes", num(vs.length, 0));
  const cifrasViajes = records(vs, cap);
  if (cifrasViajes.length) poner("records", "", ...cifrasViajes);
  pintarDetalle(ls, vs, cap, precio, estado, ref);
  pintarCerebro(ls, ejemplo ? registrosEjemplo(ls) : rs, cap, precio, ref);
  $("panel").hidden = false;
  graficoBateria(ls);
  graficoViajes(vs, cap, ref);
  graficoActividad(vs, cap, precio);
  graficoDistancia(vs, cap, ref);
  planificador(u.soc, cap, precio, ref);
  pintarMenus();
  prepararRegistro(ls, cap);
  decirSinc();
}

// ---- GitHub ----
async function api(ruta, opciones = {}, acepta = "application/vnd.github+json", token = cfg.token) {
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${REPO}${ruta}`, {
      ...opciones, cache: "no-store",
      headers: { Accept: acepta, "X-GitHub-Api-Version": "2022-11-28", ...(token && { Authorization: `Bearer ${token}` }) },
    });
  } catch { throw new Error("Sin conexión con GitHub."); }
  if (r.ok) return r;
  const error = new Error({
    401: "El token no es válido o ha caducado. Cámbialo en Ajustes.",
    403: "Demasiadas consultas seguidas, o el token no tiene permiso. Espera un rato y prueba otra vez.",
    404: "GitHub no encuentra lo que pide la web. Revisa los permisos del token.",
  }[r.status] || `GitHub ha respondido con el error ${r.status}.`);
  error.estado = r.status;
  throw error;
}

// El repositorio es público: si el token no deja leer un archivo, se lee sin él
async function leerArchivo(nombre) {
  const pide = (token) => api(`/contents/${nombre}`, {}, "application/vnd.github.raw+json", token);
  try { return await pide(cfg.token); } catch (e) { if (cfg.token && (e.estado === 403 || e.estado === 404)) return pide(""); throw e; }
}

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
async function llaveDe(sal, clave) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: 600000 }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function descifrar(d, clave) {
  const llave = await llaveDe(bytes(d.sal), clave);
  try {
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(d.iv) }, llave, bytes(d.datos))));
  } catch { throw new Error("La clave no es la que cifró los datos. Revísala en Ajustes."); }
}

// El número que cambia al final evita que GitHub conteste con una copia guardada de hace un minuto
const bajarDatos = async () => (await leerArchivo(`datos.json?t=${Date.now()}`)).json();
async function mostrar(d) {
  const x = await descifrar(d, cfg.clave);
  pintar(x.lecturas, cfg.capacidad, cfg.precio, x.estado);
  sincronizar(); // la clave ya está comprobada: ha abierto datos.json
  return x;
}
async function actualizar() {
  let d;
  try { d = await bajarDatos(); } catch (e) {
    if (e.estado !== 404) throw e;
    return avisar("Clave guardada. Aún no hay lecturas: haz la primera en GitHub, en Actions → Lectura BYD.", true);
  }
  await mostrar(d);
}

const ultimaEjecucion = async () =>
  (await (await api(`/actions/workflows/${FLUJO}/runs?event=workflow_dispatch&per_page=1&t=${Date.now()}`)).json()).workflow_runs[0];

// Una lectura en marcha se apunta aquí: si el móvil se bloquea o se cierra la web, al volver se sigue esperando.
// { t: cuándo se pidió, antes: ejecución anterior, sal: marca de los datos que había, hora: última lectura que había }
const PENDIENTE = "byd-lectura";
let PAUSA = 3000;
// Pasos de una lectura: [texto, % en que empieza, segundos que suele durar]. El paso lo dice GitHub;
// dentro de cada uno la barra se acerca al siguiente sin llegar hasta que empieza de verdad.
const PASOS = { pedir: ["Pidiendo la lectura", 0, 2], cola: ["Esperando turno en GitHub", 6, 10], preparar: ["Preparando el lector", 26, 9], coche: ["Preguntando al coche", 46, 12], guardar: ["Guardando los datos cifrados", 86, 3], recibir: ["Recibiendo los datos", 93, 5], fin: ["Listo", 100, 1] };
const progreso = { paso: null, desde: 0, reloj: 0 };
function pintarProgreso() {
  const orden = Object.values(PASOS), [, a, seg] = PASOS[progreso.paso], b = orden[orden.indexOf(PASOS[progreso.paso]) + 1]?.[1] ?? 100;
  const v = a + (b - a) * 0.95 * (1 - Math.exp(-(Date.now() - progreso.desde) / 1000 / seg));
  $("barra").style.width = `${v}%`; $("progreso").setAttribute("aria-valuenow", Math.round(v));
}
function irAlPaso(paso) {
  const orden = Object.keys(PASOS);
  if (progreso.paso && orden.indexOf(paso) <= orden.indexOf(progreso.paso)) return; // nunca hacia atrás
  if (paso !== "fin") marcarPaso(PASOS[paso][0]);
  progreso.paso = paso; progreso.desde = Date.now(); $("paso").textContent = PASOS[paso][0]; pintarProgreso();
}
function mostrarProgreso(si) {
  clearInterval(progreso.reloj); progreso.paso = null;
  $("leyendo").hidden = !si; $("leer").hidden = si;
  if (si) { $("barra").style.width = "0"; irAlPaso("pedir"); progreso.reloj = setInterval(pintarProgreso, 250); }
}
// Paso en que va la ejecución, según GitHub. Devuelve true si los datos ya están guardados.
async function seguirPasos(id) {
  const pasos = (await (await api(`/actions/runs/${id}/jobs?t=${Date.now()}`)).json()).jobs?.[0]?.steps || [];
  const va = (n) => pasos.find((p) => p.name === n)?.status, empezado = (n) => ["in_progress", "completed"].includes(va(n));
  if (empezado("Guardar")) irAlPaso("guardar"); else if (empezado("Leer")) irAlPaso("coche"); else if (pasos.some((p) => p.status !== "queued" && p.status !== "pending")) irAlPaso("preparar");
  return pasos.find((p) => p.name === "Guardar")?.conclusion === "success";
}
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
const pasajero = (e) => ![401, 404].includes(e.estado); // sin conexión, saturación…: se vuelve a intentar
// Por qué ha fallado una lectura: lo que dejó dicho lector.py, o al menos en qué paso se paró
async function motivoFallo(id) {
  try {
    const t = (await (await api(`/actions/runs/${id}/jobs?t=${Date.now()}`)).json()).jobs?.[0], ruta = `/check-runs/${t.id}/annotations`;
    const paso = t.steps?.find((p) => p.conclusion === "failure")?.name;
    if (paso) anotar(`Falló en el paso «${paso}» de GitHub`);
    const notas = await (await api(ruta).catch(() => api(ruta, {}, undefined, ""))).json();
    return notas.map((n) => n.message || "").find((m) => m.startsWith("ERROR: "))?.slice(7) || "";
  } catch { return ""; }
}
async function pedirLectura() {
  const antes = (await ultimaEjecucion())?.id ?? null, rama = (await (await api("")).json()).default_branch;
  const sal = await bajarDatos().then((d) => d.sal, (e) => { if (e.estado === 404) return null; throw e; });
  await api(`/actions/workflows/${FLUJO}/dispatches`, { method: "POST", body: JSON.stringify({ ref: rama }) });
  const p = { t: Date.now(), antes, sal, hora: ultimo ? ultimo[0][ultimo[0].length - 1]?.hora_utc : null };
  localStorage.setItem(PENDIENTE, JSON.stringify(p));
  return p;
}
async function esperarLectura(p) {
  irAlPaso("cola");
  for (let i = 0; ; i++) {
    if (i === 100) throw new Error("GitHub está tardando. Vuelve a abrir la app en unos minutos.");
    let e;
    try { e = await ultimaEjecucion(); } catch (x) { if (!pasajero(x)) throw x; anotar(`${x.message} Se reintentó`); }
    if (e && e.id !== p.antes && consulta) consulta.run = e.id;
    if (e && e.id !== p.antes && e.status === "completed") {
      if (e.conclusion !== "success") { const m = await motivoFallo(e.id); throw new Error(m ? `La lectura ha fallado: ${m}` : "La lectura ha fallado. Mira los detalles en Ajustes → Registro."); }
      break;
    }
    if (e && e.id !== p.antes) { try { if (await seguirPasos(e.id)) break; } catch { /* solo sirve para la barra */ } }
    await pausa(PAUSA);
  }
  irAlPaso("recibir");
  // Terminada no significa que GitHub ya entregue el archivo nuevo: se pide hasta que cambie
  for (let i = 0; i < 20; i++) {
    let d;
    try { d = await bajarDatos(); } catch (x) { if (!pasajero(x)) throw x; anotar(`${x.message} Se reintentó`); }
    if (d && d.sal !== p.sal) return d;
    if (d) anotar("GitHub entregó todavía los datos anteriores");
    await pausa(Math.min(PAUSA, PAUSA / 2 + i * PAUSA / 10));
  }
  throw new Error("La lectura está hecha, pero GitHub aún no la entrega. Vuelve a abrir la app en un minuto.");
}
async function leerCoche(pendiente = null) {
  if (ejemplo) return avisar("Estás viendo un ejemplo. Pon tu clave en Ajustes.");
  if (!cfg.token) return avisar("Para leer desde aquí hace falta el token (Ajustes). También puedes hacerlo en GitHub: Actions → Lectura BYD.");
  const boton = $("leer"), mia = cfg;
  if (boton.disabled) return;
  boton.disabled = true; empezarConsulta("Lectura del coche");
  if (pendiente) anotar(`Se retomó una lectura pedida a las ${new Date(pendiente.t).toLocaleTimeString("es-ES")}`);
  mostrarProgreso(true); avisar("");
  let pantalla = null;
  try { pantalla = await navigator.wakeLock.request("screen"); } catch { /* sin permiso: la pantalla puede apagarse */ }
  try {
    const p = pendiente || await pedirLectura(), d = await esperarLectura(p);
    if (cfg.clave === mia.clave && !ejemplo) {
      const x = await mostrar(d);
      irAlPaso("fin"); $("barra").style.width = "100%";
      const u = ultimo[0][ultimo[0].length - 1], anterior = p.hora && ultimo[0].find((l) => l.hora_utc === p.hora);
      avisar(u.hora_utc === p.hora ? `Leído, pero BYD sigue dando el dato de ${fecha(u.hora_utc)}. El coche no ha enviado nada más nuevo.`
        : anterior && u.km > anterior.km ? `Lectura guardada: ${num(u.km - anterior.km, 0)} km más. Con el botón + puedes apuntar los kWh y el tiempo.` : "Lectura guardada.");
      // Lo que BYD no ha contestado en esta lectura
      const porque = { TimeoutError: "tardó demasiado", ValueError: "coche dormido" };
      for (const [n, er] of Object.entries(x.estado?.errores || {})) anotar(`Sin datos de «${n}»: ${porque[er] || er}`);
      anotar(`Dato del coche: ${fecha(u.hora_utc)}, ${num(u.soc, 0)} %, ${num(u.km, 0)} km`);
      acabarConsulta(u.hora_utc === p.hora ? "aviso" : "ok", u.hora_utc === p.hora ? "BYD ha repetido el dato anterior" : "Lectura guardada");
    }
  } catch (e) { avisar(e.message, true); acabarConsulta("error", e.message); }
  acabarConsulta("aviso", "Interrumpida: has cambiado de clave o de modo");
  localStorage.removeItem(PENDIENTE);
  pantalla?.release().catch(() => {});
  if (progreso.paso === "fin") { clearInterval(progreso.reloj); await pausa(500); }
  mostrarProgreso(false); boton.disabled = false;
}
function seguirLectura() {
  let p; try { p = JSON.parse(localStorage.getItem(PENDIENTE)); } catch { p = null; }
  if (p && Date.now() - p.t < 30 * 60000 && cfg?.token) return leerCoche(p);
  if (p) registrar({ t: p.t, tipo: "Lectura del coche", estado: "aviso", texto: "Se cerró la app antes de ver el resultado" });
  localStorage.removeItem(PENDIENTE);
}

// ---- Ajustes ----
$("leer").addEventListener("click", () => leerCoche());
function verEjemplo() {
  ejemplo = true; vista.previsto = vista.pTemp = null;
  pintar(lecturasEjemplo(), 60.5, 0.15, ESTADO_EJEMPLO);
  irA("resumen"); avisar("Datos de ejemplo, no son de tu coche.");
}
$("ejemplo").addEventListener("click", verEjemplo);
$("modo").addEventListener("click", () => location.reload());
$("empezar").addEventListener("click", () => abrir("acceso"));
function olvidar() {
  const n = leerRegistros().length, t = ejemplo ? 0 : leerTaller().length;
  if (!confirm(`Se borrarán de este dispositivo la clave, el token${n || t || ejemplo ? ` y lo apuntado a mano${ejemplo ? "" : ` (${n} trayectos y ${t} registros de taller)`}` : ""}.${(n || t || ejemplo) && !todoSubido ? " Lo que no esté en GitHub no se podrá recuperar." : ""}`)) return;
  localStorage.removeItem(CLAVE); localStorage.removeItem(REGISTROS); localStorage.removeItem(OTROS); localStorage.removeItem(TALLER); localStorage.removeItem(SINC); localStorage.removeItem(GUSTOS); localStorage.removeItem(PENDIENTE); localStorage.removeItem(LOG); location.reload();
}
$("crear").addEventListener("click", async () => {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", clave = [];
  while (clave.length < 28) for (const n of crypto.getRandomValues(new Uint8Array(40))) if (n < 224 && clave.length < 28) clave.push(letras[n % 56]);
  $("clave").value = clave.join(""); $("clave").type = "text";
  try { await navigator.clipboard.writeText($("clave").value); avisar("Clave copiada. Pégala en GitHub como CLAVE_DATOS y pulsa Guardar."); }
  catch { avisar("Copia la clave, pégala en GitHub como CLAVE_DATOS y pulsa Guardar."); }
});
$("formulario").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const clave = $("clave").value.trim(), m = leerMedidas();
  if (clave.length < 20) return avisar("La clave debe tener al menos 20 caracteres.");
  if (!m) return;
  cfg = { clave, token: $("token").value.trim(), ...m };
  if (ejemplo) { Object.assign(vista, JSON.parse(gustosGuardados)); }
  ejemplo = false; vista.previsto = vista.pTemp = null; avisar("");
  try {
    await actualizar();
    localStorage.setItem(CLAVE, JSON.stringify(cfg));
    $("clave").type = "password"; cerrarTodo();
  } catch (e) { avisar(e.message, true); }
});
function leerMedidas() {
  const capacidad = decimal($("capacidad").value), precio = decimal($("precio").value || 0);
  if (!(capacidad > 10 && capacidad < 200)) return avisar("Revisa la capacidad de la batería.");
  if (!(precio >= 0)) return avisar("Revisa el precio de la luz.");
  return { capacidad, precio };
}
$("formulario-medidas").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const m = leerMedidas();
  if (!m) return;
  if (cfg && !ejemplo) {
    Object.assign(cfg, m); localStorage.setItem(CLAVE, JSON.stringify(cfg)); vista.previsto = null;
    if (ultimo) { ultimo[1] = m.capacidad; ultimo[2] = m.precio; repintar(); }
  }
  cerrarTodo(); avisar(cfg && !ejemplo ? "Guardado. Cálculos actualizados." : "Se guardará cuando pongas tu clave.");
});

async function iniciar() {
  try { cfg = JSON.parse(localStorage.getItem(CLAVE)); } catch { cfg = null; }
  if (!cfg || !cfg.clave) { cfg = null; cocheLateral($("coche-bienvenida"), 80); $("bienvenida").hidden = false; return; }
  $("clave").value = cfg.clave; $("token").value = cfg.token;
  $("capacidad").value = String(cfg.capacidad).replace(".", ",");
  $("precio").value = cfg.precio ? String(cfg.precio).replace(".", ",") : "";
  try { await actualizar(); } catch (e) { avisar(e.message, true); registrar({ tipo: "Abrir los datos", estado: "error", texto: e.message }); }
  seguirLectura();
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && cfg && !ejemplo && !$("leer").disabled && !escribiendo()) actualizar().catch((e) => { avisar(e.message); registrar({ tipo: "Abrir los datos", estado: "error", texto: e.message }); });
});
pintarLog();
iniciar();
