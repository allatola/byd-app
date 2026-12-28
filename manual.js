"use strict";
// Datos del manual del propietario del BYD ATTO 3 2024 (volante a la izquierda), con su página impresa.
const PRESION = { frio: 2.5, caliente: 3 };              // máximo sin aviso: 3,0 bar, elegido por el usuario; pág. 224: 250 kPa; pág. 206: rodando sube 0,3-0,4 bar
const REVISIONES = [                                      // págs. 190, 191 y 207: [nombre, primera, después, clave en el libro de taller, meses]
  ["Revisión general", 30000, 30000, "revision", 24], ["Líquido de frenos", 30000, 30000, "frenos", 24], ["Aceite de la transmisión", 30000, 48000, "aceite", 24],
  ["Refrigerante del motor", 90000, 90000, "refrigerante"], ["Desgaste de ruedas", 10000, 10000, "ruedas"]];
const DESGASTE = [["Pastillas delanteras", 8, 2], ["Pastillas traseras", 6.5, 2], ["Discos delanteros", 26, 24], ["Discos traseros", 12, 10]]; // pág. 224, mm
const DIA = 86400000, POR_ANO = 365.25 * DIA;
const instante = (u) => ejemplo ? new Date(u.hora_utc) : new Date();
const enBar = (v) => v > 100 ? v / 100 : v > 10 ? v * 0.0689476 : v; // kPa, psi o bar
const mesLargo = (d) => d.toLocaleDateString("es-ES", { month: "long", year: "numeric" });

function presionManual(ls, estado) {
  const e = estado?.secciones?.Estado, claves = ["left_front", "right_front", "left_rear", "right_rear"], datos = claves.map((k) => e?.datos?.[`${k}_tire_pressure`]);
  const hay = datos.every((v) => v > 0), dos = (n) => n.toLocaleString("es-ES", { maximumFractionDigits: 2 }), g = crear("div", undefined, "mini"), x = (v) => 6 + (Math.min(3.3, Math.max(1.9, v)) - 1.9) / 1.4 * 128;
  if (hay) ["Del. izquierda", "Del. derecha", "Tras. izquierda", "Tras. derecha"].forEach((n, i) => {
    const v = enBar(datos[i]), baja = v < PRESION.frio - 0.05, alta = v > PRESION.caliente + 0.05, d = crear("div"), svg = nodo("svg", { viewBox: "0 0 140 26", "aria-hidden": "true" });
    svg.append(nodo("rect", { x: 6, y: 9, width: 128, height: 8, rx: 4, class: "n0" }), nodo("rect", { x: x(PRESION.frio), y: 9, width: x(PRESION.caliente) - x(PRESION.frio), height: 8, class: "zona-bien" }),
      nodo("circle", { cx: x(v), cy: 13, r: 7, class: baja || alta ? "marca malo" : "marca" }));
    d.append(crear("b", `${dos(v)} bar`), crear("span", n), svg, crear("span", baja ? `Faltan ${dos(PRESION.frio - v)} bar` : alta ? `Sobran ${dos(v - PRESION.caliente)} bar` : "Correcta", baja || alta ? "aviso-rueda" : undefined));
    g.append(d);
  });
  const mal = hay ? datos.map(enBar).filter((v) => v < PRESION.frio - 0.05 || v > PRESION.caliente + 0.05).length : 0;
  poner("ruedas", !hay ? "Sin datos" : mal ? `⚠ ${mal} por revisar` : "✓ Bien", tarjeta("Presión recomendada: 2,5 bar", ...(hay ? [g] : [crear("p", "BYD no ha enviado la presión de tus ruedas. Suele llegar si lees con el coche encendido.", "nota")]),
    nota(`${hay ? "En verde, de 2,5 bar en frío a 3,0 rodando. " : ""}Mídela en frío, tras tres horas parado. Rodando sube 0,3 o 0,4 bar y no hay que quitar aire. Con remolque: 2,5 delante y 2,7 detrás.${hay && e.hora ? ` Leído: ${fecha(e.hora)}.` : ""}`)), ...historialRuedas(ls));
}

function revisiones(u) {
  const bases = basesTaller(), ahora = instante(u), tiempos = [], supuestas = [];
  let menor = Infinity;
  const filas = REVISIONES.map(([n, primera, cada, clave, meses]) => {
    const b = bases[clave];
    let desde = 0, toca = primera;
    if (b) { desde = b.km; toca = b.km + cada; }
    else { while (toca <= u.km) { desde = toca; toca += cada; } supuestas.push(n.toLowerCase()); }
    if (b?.fecha && meses) {
      const d = deDia(b.fecha), limite = new Date(d.getFullYear(), d.getMonth() + meses, 1);
      tiempos.push(`${n.toLowerCase()}, ${limite <= ahora ? "tocaba en " : ""}${mesLargo(limite)}`);
    }
    const falta = toca - u.km;
    menor = Math.min(menor, falta);
    return [`${n}: ${num(toca, 0)} km`, Math.min(1, (u.km - desde) / (toca - desde)), falta >= 0 ? `Faltan ${num(falta, 0)} km` : `Pasada por ${num(-falta, 0)} km`, falta < 0 ? "alerta" : falta < 1500 ? "byd" : "real"];
  });
  poner("revisiones", menor < 0 ? "⚠ Pasada" : `En ${num(menor, 0)} km`, tarjeta("Próximas revisiones", barras(filas, 1), ...(tiempos.length ? [nota(`Por tiempo, aunque no llegues a los km: ${tiempos.join("; ")}.`)] : []),
    ...(supuestas.length ? [nota(`Sin anotar en el libro de taller: ${supuestas.join(", ")}. Se supone que se hizo a su hora.`)] : []),
    nota("Según el manual: revisión y cambio del líquido de frenos cada 30.000 km o 24 meses, lo que llegue antes. Con uso de taxi, mucho polvo, frío o carga, conviene antes.")));
}

function cargaCompleta(ls, estado) {
  const u = ls[ls.length - 1], caja = crear("div"), est = ejemplo ? {} : { llena: otros().llena, honda: otros().honda }, ahora = instante(u);
  let llena = null, honda = null, minimo = 100;
  for (const l of ls) {
    minimo = Math.min(minimo, l.soc);
    if (l.soc >= 99.5) { llena = l.hora_utc; if (minimo < 10) honda = l.hora_utc; minimo = 100; }
  }
  const ultima = (a, b) => { const f = [a, b].filter(Boolean).map((t) => new Date(t).getTime()); return f.length ? Math.max(...f) : null; };
  const pinta = () => {
    const fila = (n, t, tope) => {
      if (!t) return [n, 0, "Sin apuntar", "ref"];
      const d = Math.max(0, Math.floor((ahora - t) / DIA));
      return [n, Math.min(1, d / tope), d === 0 ? "Hoy" : `Hace ${num(d, 0)} ${d === 1 ? "día" : "días"}`, d > tope ? "alerta" : "carga"];
    };
    const tl = ultima(ultima(llena, est.llena), ultima(honda, est.honda)), th = ultima(honda, est.honda), dias = tl ? (ahora - tl) / DIA : null;
    caja.replaceChildren(crear("p", dias === null ? "Carga al 100 % una vez a la semana" : dias > 7 ? "Comprueba si toca cargar al 100 %" : "Vas al día con la carga al 100 %", "frase"),
      barras([fila("Al 100 %, cada 7 días", tl, 7), fila("Del 10 % o menos al 100 %, cada 6 meses", th, 182)], 1));
  };
  const boton = (texto, k) => { const b = crear("button", texto, "plano corto"); b.type = "button"; b.addEventListener("click", () => { est[k] = new Date().toISOString(); if (ejemplo) est[k] = u.hora_utc; guardarOtro(k, est[k]); pinta(); }); return b; };
  pinta();
  const prog = estado?.secciones?.["Carga programada"]?.datos?.["charge.charge_until_full"] === true;
  return tarjeta("Cuida la batería", caja, boton("Hoy la he cargado al 100 %", "llena"), boton("Hoy, desde menos del 10 % al 100 %", "honda"),
    fichas([["pila", "7 días", "Máximo a 0 % sin cargar. El daño no lo cubre la garantía"], ["cable", "3 meses", "Cárgalo al menos así si está parado"], ["reloj", "Al llegar", "Con frío, carga con la batería aún caliente"], ["rayo", "Aire apagado", "Mientras cargas, para tardar menos"]]),
    nota(`${prog ? "Tu carga programada está puesta hasta el 100 %. " : ""}La batería es LFP: el manual pide cargarla entera cada semana, y desde menos del 10 % cada 3 a 6 meses, para que el porcentaje sea fiable.`));
}

function desgaste() {
  return tarjeta("Cuándo cambiar los frenos", ...DESGASTE.map(([n, nuevo, min]) => barras([[n, min, `Nuevo ${num(nuevo, nuevo % 1 ? 1 : 0)} mm, límite ${min} mm`, "alerta"]], nuevo)),
    nota("En rojo, el grosor mínimo que marca el manual. Compáralo con lo que te midan en el taller. En los neumáticos, el límite es 1,6 mm de dibujo."));
}
