"use strict";
// Este código es público: los datos del coche están cifrados en datos.json.
const $ = (id) => document.getElementById(id);
const CLAVE = "byd-consumo";
const FLUJO = "lectura.yml";
// En usuario.github.io/repositorio se deduce solo
const REPO = `${location.hostname.split(".")[0]}/${location.pathname.split("/")[1]}`;
const EJEMPLO = `hora_utc,soc,km,byd_kwh100,byd_kwh
2026-01-05T08:00:00+00:00,90,10000,14.0,7.0
2026-01-05T09:00:00+00:00,75,10040,13.8,6.9
2026-01-05T12:00:00+00:00,75,10040,13.8,6.9
2026-01-05T13:00:00+00:00,56,10100,14.6,7.3
2026-01-06T07:00:00+00:00,100,10100,14.6,7.3
2026-01-06T08:00:00+00:00,93,10125,12.9,6.45
2026-01-06T12:00:00+00:00,93,10125,12.9,6.45
2026-01-06T14:00:00+00:00,62,10215,15.1,7.55`;

let cfg = null;
let ejemplo = false;

const num = (n, d = 1) => n.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
const decimal = (t) => Number(String(t).trim().replace(",", "."));
const fecha = (iso) => new Date(iso).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function avisar(texto) {
  $("aviso").textContent = texto || "";
  $("aviso").hidden = !texto;
}

// ---- Cálculo (igual que lector.py) ----
function leerCsv(texto) {
  const [cab, ...filas] = texto.trim().split(/\r?\n/);
  const campos = cab.split(",");
  return filas.filter(Boolean).map((f) => {
    const v = f.split(",");
    return Object.fromEntries(campos.map((c, i) => [c, c === "hora_utc" ? v[i] : v[i] ? Number(v[i]) : null]));
  });
}

function viajes(ls) {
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
function nodo(tipo, atributos = {}, texto) {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tipo);
  for (const [k, v] of Object.entries(atributos)) n.setAttribute(k, v);
  if (texto !== undefined) n.textContent = texto;
  return n;
}

function grafico(vs, cap) {
  const caja = $("grafico"), datos = vs.filter((v) => v.gasto !== null).slice(-8);
  caja.replaceChildren();
  $("detalle").textContent = datos.length ? "Toca un viaje para ver sus cifras." : "Aparecerá con tu primer viaje.";
  if (!datos.length) return;
  const W = 340, H = 180, izq = 26, base = 156, alto = 140;
  const valor = (v) => v.gasto * cap / v.km;
  const paso = Math.max(...datos.flatMap((v) => [valor(v), v.fin.byd_kwh100 || 0])) > 40 ? 20 : 10;
  const max = Math.ceil(Math.max(paso, ...datos.flatMap((v) => [valor(v), v.fin.byd_kwh100 || 0])) / paso) * paso;
  const svg = nodo("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": "Consumo por viaje en kWh/100 km" });
  const y = (n) => base - n / max * alto;
  for (let n = 0; n <= max; n += paso) {
    svg.append(nodo("line", { x1: izq, x2: W, y1: y(n), y2: y(n), class: n ? "rejilla" : "eje" }),
      nodo("text", { x: izq - 5, y: y(n) + 4, "text-anchor": "end" }, n));
  }
  const ancho = (W - izq) / datos.length, barra = Math.min(16, ancho / 2 - 4);
  const columna = (x, n, clase) => {
    const h = base - y(n), r = Math.min(4, h);
    return nodo("path", { class: clase, d: `M${x},${base}v${-(h - r)}q0,${-r} ${r},${-r}h${barra - 2 * r}q${r},0 ${r},${r}v${h - r}z` });
  };
  datos.forEach((v, i) => {
    const x0 = izq + i * ancho, c = x0 + ancho / 2, real = valor(v), byd = v.fin.byd_kwh100;
    const texto = `${fecha(v.fin.hora_utc)}: real ${num(real)}` + (byd === null ? "" : `, BYD ${num(byd)}`) + ` kWh/100 km (${num(v.km, 0)} km)`;
    const zona = nodo("rect", { x: x0, y: 0, width: ancho, height: H, class: "zona", tabindex: 0, role: "button", "aria-label": texto });
    const ver = () => {
      svg.querySelectorAll(".activa").forEach((n) => n.classList.remove("activa"));
      zona.classList.add("activa");
      $("detalle").textContent = texto;
    };
    ["click", "focus", "mouseenter"].forEach((e) => zona.addEventListener(e, ver));
    if (real > 0) svg.append(columna(c - barra - 1, real, "real"));
    if (byd > 0) svg.append(columna(c + 1, byd, "byd"));
    svg.append(nodo("text", { x: c, y: H - 8, "text-anchor": "middle" },
      new Date(v.fin.hora_utc).toLocaleDateString("es-ES", { day: "numeric", month: "numeric" })), zona);
  });
  caja.append(svg);
}

function pintar(ls, cap, precio, estado) {
  if (!ls.length) { $("panel").hidden = true; return avisar("Aún no hay lecturas guardadas."); }
  const u = ls[ls.length - 1], vs = viajes(ls), validos = vs.filter((v) => v.gasto !== null);
  const kmTotal = validos.reduce((s, v) => s + v.km, 0);
  const ref = media(vs, 100, cap) || (kmTotal > 0 ? media(vs, kmTotal, cap) : null);
  const util = ref && ref.valor > 0;
  $("soc").textContent = `${num(u.soc, 0)} %`;
  $("nivel").style.width = `${Math.min(100, Math.max(0, u.soc))}%`;
  $("autonomia").textContent = util ? `≈ ${num(u.soc * cap / ref.valor, 0)} km reales` : "";
  $("estado").textContent = `${num(u.km, 0)} km · dato del coche: ${fecha(u.hora_utc)}`;
  $("real").textContent = util ? num(ref.valor) : "–";
  $("coste").textContent = util && precio > 0 ? `${num(ref.valor * precio, 2)} €/100 km` : "";
  $("origen").textContent = util ? `Calculado con tus últimos ${num(ref.km, 0)} km y el % de batería gastado.` : "Hacen falta dos lecturas con un viaje entre ellas.";
  $("medias").replaceChildren(...[50, 100, 500].map((n) => {
    const d = document.createElement("div"), t = document.createElement("dt"), v = document.createElement("dd"), m = media(vs, n, cap);
    t.textContent = `${n} km`; v.textContent = m ? num(m.valor) : "–";
    d.append(t, v); return d;
  }));
  grafico(vs, cap);
  $("viajes").replaceChildren(...[...vs].reverse().slice(0, 50).map((v) => {
    const li = document.createElement("li"), f = document.createElement("div"), a = document.createElement("strong"), b = document.createElement("span"), p = document.createElement("p");
    f.className = "fila"; p.className = "nota";
    b.textContent = `${num(v.km, 0)} km`;
    p.textContent = `${fecha(v.fin.hora_utc)} · ${num(v.ini.soc, 0)} → ${num(v.fin.soc, 0)} %`;
    if (v.gasto === null) a.textContent = "Carga intermedia";
    else {
      a.textContent = `${num(v.gasto * cap / v.km)} kWh/100 km`;
      p.textContent += ` · ${num(v.gasto * cap / 100)} kWh · margen ±${num(cap / v.km)}`;
    }
    f.append(a, b); li.append(f, p); return li;
  }));
  if (!vs.length) $("viajes").textContent = "Todavía no hay viajes.";
  pintarDetalle(ls, vs, cap, precio, estado, ref);
  $("panel").hidden = false;
}

// ---- GitHub ----
async function api(ruta, opciones = {}, acepta = "application/vnd.github+json") {
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${REPO}${ruta}`, {
      ...opciones, cache: "no-store",
      headers: { Accept: acepta, "X-GitHub-Api-Version": "2022-11-28", ...(cfg.token && { Authorization: `Bearer ${cfg.token}` }) },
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

const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
async function descifrar(d, clave) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveKey"]);
  const llave = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: bytes(d.sal), iterations: 600000 },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  try {
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(d.iv) }, llave, bytes(d.datos))));
  } catch { throw new Error("La clave no es la que cifró los datos. Revísala en Ajustes."); }
}

async function actualizar() {
  let r;
  try { r = await api("/contents/datos.json", {}, "application/vnd.github.raw+json"); } catch (e) {
    if (e.estado !== 404) throw e;
    return avisar("Clave guardada. Aún no hay lecturas: haz la primera en GitHub, en Actions → Lectura BYD.");
  }
  const d = await descifrar(await r.json(), cfg.clave);
  pintar(d.lecturas, cfg.capacidad, cfg.precio, d.estado);
}

const ultimaEjecucion = async () =>
  (await (await api(`/actions/workflows/${FLUJO}/runs?event=workflow_dispatch&per_page=1`)).json()).workflow_runs[0];

async function leerCoche() {
  if (ejemplo) return avisar("Estás viendo un ejemplo. Pon tu clave en Ajustes.");
  if (!cfg.token) return avisar("Para leer desde aquí hace falta el token (Ajustes). También puedes hacerlo en GitHub: Actions → Lectura BYD.");
  const boton = $("leer");
  boton.disabled = true; boton.textContent = "Leyendo… (de 1 a 2 min)"; avisar("");
  try {
    const antes = (await ultimaEjecucion())?.id;
    const rama = (await (await api("")).json()).default_branch;
    await api(`/actions/workflows/${FLUJO}/dispatches`, { method: "POST", body: JSON.stringify({ ref: rama }) });
    for (let i = 0; ; i++) {
      if (i === 36) throw new Error("GitHub está tardando. Vuelve a abrir la app en unos minutos.");
      await new Promise((ok) => setTimeout(ok, 5000));
      const e = await ultimaEjecucion();
      if (!e || e.id === antes || e.status !== "completed") continue;
      if (e.conclusion !== "success") throw new Error("La lectura ha fallado. Mira el error en la pestaña Actions de GitHub.");
      break;
    }
    await actualizar();
    avisar("Lectura guardada.");
  } catch (e) { avisar(e.message); }
  boton.disabled = false; boton.textContent = "Leer el coche ahora";
}

// ---- Ajustes ----
function mostrarAjustes(si) { $("ajustes").hidden = !si; }

$("abrir-ajustes").addEventListener("click", () => mostrarAjustes($("ajustes").hidden));
$("leer").addEventListener("click", leerCoche);
$("ejemplo").addEventListener("click", () => {
  ejemplo = true; mostrarAjustes(false);
  avisar("Datos de ejemplo, no son de tu coche.");
  pintar(leerCsv(EJEMPLO), 60.5, 0.15, ESTADO_EJEMPLO);
});
$("olvidar").addEventListener("click", () => { localStorage.removeItem(CLAVE); location.reload(); });
$("crear").addEventListener("click", async () => {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", clave = [];
  while (clave.length < 28) for (const n of crypto.getRandomValues(new Uint8Array(40))) if (n < 224 && clave.length < 28) clave.push(letras[n % 56]);
  $("clave").value = clave.join(""); $("clave").type = "text";
  try { await navigator.clipboard.writeText($("clave").value); avisar("Clave copiada. Pégala en GitHub como CLAVE_DATOS y pulsa Guardar."); }
  catch { avisar("Copia la clave, pégala en GitHub como CLAVE_DATOS y pulsa Guardar."); }
});
$("formulario").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const clave = $("clave").value.trim(), capacidad = decimal($("capacidad").value), precio = decimal($("precio").value || 0);
  if (clave.length < 20) return avisar("La clave debe tener al menos 20 caracteres.");
  if (!(capacidad > 10 && capacidad < 200)) return avisar("Revisa la capacidad de la batería.");
  if (!(precio >= 0)) return avisar("Revisa el precio de la luz.");
  cfg = { clave, token: $("token").value.trim(), capacidad, precio };
  ejemplo = false; avisar("");
  try {
    await actualizar();
    localStorage.setItem(CLAVE, JSON.stringify(cfg));
    $("clave").type = "password"; mostrarAjustes(false);
  } catch (e) { avisar(e.message); }
});

async function iniciar() {
  try { cfg = JSON.parse(localStorage.getItem(CLAVE)); } catch { cfg = null; }
  if (!cfg || !cfg.clave) { cfg = null; return mostrarAjustes(true); }
  $("clave").value = cfg.clave; $("token").value = cfg.token;
  $("capacidad").value = String(cfg.capacidad).replace(".", ",");
  $("precio").value = cfg.precio ? String(cfg.precio).replace(".", ",") : "";
  try { await actualizar(); } catch (e) { avisar(e.message); }
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && cfg && !ejemplo && !$("leer").disabled) actualizar().catch((e) => avisar(e.message));
});
iniciar();
