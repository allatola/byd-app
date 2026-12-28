"use strict";
// Guarda en GitHub, cifrado con la clave del usuario, lo apuntado a mano, y lo combina entre dispositivos.
// Cada apunte es una entrada { t: hora del cambio, v: valor o null si se borró }. Gana siempre el cambio más reciente.
const SINC = "byd-sinc", FLUJO_APUNTES = "apuntes.yml", ARCHIVO = "apuntes.json", MAXIMO = 60000;
const ALMACENES = { r: REGISTROS, t: TALLER };
let sincActiva = false, sincPendiente = false, sincReloj = 0, sincTexto = "", todoSubido = false;

const leerJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const igual = (a, b) => estable(a) === estable(b);
function estable(x) {
  if (Array.isArray(x)) return `[${x.map(estable).join()}]`;
  if (x && typeof x === "object") return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${estable(x[k])}`).join()}}`;
  return JSON.stringify(x) ?? "null";
}

// Anota en el mapa lo que ha cambiado en este dispositivo desde la última vez.
// reparar: falta una lista que sí debería tener apuntes (el navegador la perdió)
function capturar() {
  const previo = leerJSON(SINC), m = { ...(previo || {}) }, ahora = Date.now();
  const poner = (k, v, primera) => { if (!m[k] || !igual(m[k].v, v)) m[k] = { t: m[k] ? Math.max(ahora, m[k].t + 1) : primera, v }; };
  const quedan = (letra) => Object.entries(m).some(([k, x]) => k.startsWith(`${letra}:`) && x.v !== null);
  let reparar = !leerJSON(OTROS) && quedan("o");
  for (const [letra, almacen] of Object.entries(ALMACENES)) {
    const lista = leerJSON(almacen);
    if (!Array.isArray(lista)) { reparar ||= quedan(letra); continue; } // sin datos o dañado: no equivale a haberlo borrado
    const vivos = new Set(lista.map((x) => `${letra}:${x.id}`));
    for (const x of lista) poner(`${letra}:${x.id}`, x, x.id);
    for (const k of Object.keys(m)) if (k.startsWith(`${letra}:`) && m[k].v !== null && !vivos.has(k)) poner(k, null);
  }
  // La primera vez, los campos sueltos ceden ante lo que ya haya en GitHub
  for (const [k, v] of Object.entries(leerJSON(OTROS) || {})) poner(`o:${k}`, v, previo ? ahora : 1);
  localStorage.setItem(SINC, JSON.stringify(m));
  return { local: m, reparar };
}
function mezclar(a, b) {
  const m = { ...a };
  for (const [k, x] of Object.entries(b)) if (!m[k] || x.t > m[k].t || (x.t === m[k].t && estable(x.v) > estable(m[k].v))) m[k] = x;
  return m;
}
function aplicar(m) {
  const de = (letra) => Object.entries(m).filter(([k, x]) => k.startsWith(`${letra}:`) && x.v !== null).map(([, x]) => x.v).sort((a, b) => a.id - b.id);
  const viajes = de("r"), ultimoPorTramo = new Map(viajes.filter((r) => r.fin).map((r) => [r.fin, r.id])); // un solo apunte por trayecto
  localStorage.setItem(REGISTROS, JSON.stringify(viajes.filter((r) => !r.fin || ultimoPorTramo.get(r.fin) === r.id)));
  localStorage.setItem(TALLER, JSON.stringify(de("t")));
  localStorage.setItem(OTROS, JSON.stringify(Object.fromEntries(Object.entries(m).filter(([k, x]) => k.startsWith("o:") && x.v !== null).map(([k, x]) => [k.slice(2), x.v]))));
  localStorage.setItem(SINC, JSON.stringify(m));
}

// ---- Cifrado (mismo formato que datos.json) ----
const aBase64 = (u) => { let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const pasar = async (u, f) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(f)).arrayBuffer());
async function cifrarApuntes(m, clave) {
  let texto = new TextEncoder().encode(JSON.stringify({ tipo: "apuntes", m }));
  if (typeof CompressionStream === "function") texto = await pasar(texto, new CompressionStream("gzip"));
  const sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await llaveDe(sal, clave), texto));
  return { sal: aBase64(sal), iv: aBase64(iv), datos: aBase64(datos) };
}
async function descifrarApuntes(d, clave) {
  let u;
  try { u = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(d.iv) }, await llaveDe(bytes(d.sal), clave), bytes(d.datos))); }
  catch { throw new Error("lo guardado en GitHub se cifró con otra clave."); }
  if (u[0] === 0x1f && u[1] === 0x8b) u = await pasar(u, new DecompressionStream("gzip"));
  const x = JSON.parse(new TextDecoder().decode(u));
  if (x.tipo !== "apuntes" || !x.m || typeof x.m !== "object") throw new Error("el archivo de GitHub no se entiende.");
  return x.m;
}

// ---- Subida ----
async function leerRemoto() {
  try { return await (await leerArchivo(ARCHIVO)).json(); } catch (e) { if (e.estado === 404) return null; throw e; }
}
const ultimaSubida = async () => (await (await api(`/actions/workflows/${FLUJO_APUNTES}/runs?event=workflow_dispatch&per_page=1`)).json()).workflow_runs[0];
async function subir(m, clave, salAntes) {
  const datos = JSON.stringify(await cifrarApuntes(m, clave));
  if (datos.length > MAXIMO) throw new Error("hay demasiados apuntes para una sola subida.");
  const antes = (await ultimaSubida())?.id, rama = (await (await api("")).json()).default_branch;
  await api(`/actions/workflows/${FLUJO_APUNTES}/dispatches`, { method: "POST", body: JSON.stringify({ ref: rama, inputs: { datos } }) });
  for (let i = 0; i < 30; i++) {
    await new Promise((ok) => setTimeout(ok, ESPERA));
    const r = await leerRemoto();
    if (r && r.sal !== salAntes) return; // se comprueba el contenido en la vuelta siguiente
    const e = await ultimaSubida();
    if (e && e.id !== antes && e.conclusion === "failure") throw new Error("la subida ha fallado. Mira la pestaña Actions de GitHub.");
  }
  throw new Error("GitHub está tardando. Se volverá a intentar.");
}
let ESPERA = 6000;

// Con un formulario a medias no se repinta
const escribiendo = () => ["trayecto", "form-taller"].includes(hojaActual) || Boolean(document.activeElement?.matches("#hoja input:not([type=range]), #hoja select"));
function decirSinc(texto) {
  if (texto !== undefined) sincTexto = texto;
  for (const p of document.querySelectorAll(".sinc")) p.textContent = ejemplo ? "Es un ejemplo: no se guarda nada." : sincTexto || "Se guarda en este dispositivo y, con tu token, también en GitHub, cifrado.";
}

async function sincronizar() {
  if (ejemplo || !cfg) return;
  if (sincActiva) { sincPendiente = true; return; }
  sincActiva = true; sincPendiente = false;
  const mia = cfg;
  let subido = 0;
  try {
    for (let vuelta = 0; ; vuelta++) {
      const remoto = await leerRemoto(), de = remoto ? await descifrarApuntes(remoto, mia.clave) : {};
      if (cfg !== mia || ejemplo) return;
      const { local, reparar } = capturar(), m = mezclar(de, local); // sin esperas entre leer y escribir: no se pisa nada
      if (reparar || !igual(m, local)) {
        aplicar(m);
        if (ultimo && !escribiendo()) repintar();
      }
      if (igual(m, de)) { todoSubido = true; if (subido) registrar({ tipo: "Apuntes a GitHub", estado: "ok", texto: "Apuntes subidos, cifrados", ms: Date.now() - subido }); decirSinc(remoto ? "Guardado en GitHub, cifrado." : ""); break; }
      todoSubido = false;
      if (!mia.token) { decirSinc("Guardado solo en este dispositivo. Para subirlo a GitHub, pon tu token en Ajustes."); break; }
      if (vuelta === 4) throw new Error("hay cambios de otro dispositivo a la vez. Se volverá a intentar.");
      decirSinc("Guardado aquí. Subiendo a GitHub, tarda un minuto…");
      subido ||= Date.now();
      await subir(m, mia.clave, remoto?.sal);
      if (cfg !== mia || ejemplo) return;
    }
  } catch (e) {
    todoSubido = false;
    decirSinc(`Guardado en este dispositivo, pero aún no en GitHub: ${e.message}`);
    registrar({ tipo: "Apuntes a GitHub", estado: "error", texto: e.message });
  } finally {
    sincActiva = false;
    if (sincPendiente) avisarCambio();
  }
}
// Se llama al apuntar, editar o borrar algo. Espera un poco por si se sigue escribiendo.
function avisarCambio() {
  if (ejemplo) return;
  todoSubido = false;
  clearTimeout(sincReloj); sincReloj = setTimeout(sincronizar, 3000);
}
addEventListener("online", avisarCambio);
document.getElementById("subir").addEventListener("click", () => {
  if (ejemplo || !cfg) return decirSinc("Pon primero tu clave en Ajustes.");
  decirSinc("Comprobando…"); sincronizar();
});
