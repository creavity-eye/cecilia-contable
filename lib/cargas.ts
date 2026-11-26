// Datos reales por sede y mes, cargados como CSV en /cargas. En producción cada módulo calcula con estas filas
// (las mismas funciones de cálculo que usa la demo); en demo siguen los datos de prueba. Nunca se mezclan.
import { DEMO } from "./config";
import type { DB, Fila, Permiso, Sede, Usuario, VentaMes } from "./db";
import { datosPrueba, saldoInicialBanco, type MovBanco, type MovLibro } from "./conciliacion";
import { inventarioPrueba, conteoPrueba, RECETAS, type DatosInventario, type FacturaCxP, type Pago } from "./modulos";
import type { Empleado } from "./nomina";
import { leerUBL } from "./causacion";

type Col = { k: string; t: "fecha" | "texto" | "numero" | "lista" | "tipoPago"; min?: number; noCero?: boolean; entero?: boolean; opcional?: boolean };
export type TipoId = "extracto" | "libros" | "datafono" | "empleados" | "ventas_plato" | "recetas" | "inventario" | "pagos" | "ventas_mes";
export interface TipoCarga { id: TipoId; nombre: string; ruta: string; permiso: Permiso | null; ayuda: string; cols: Col[]; ejemplo: string[]; clave?: string[]; vacio?: boolean; unaFila?: boolean }

const pos = (k: string, extra: Partial<Col> = {}): Col => ({ k, t: "numero", min: 0, ...extra });
export const TIPOS: TipoCarga[] = [
  { id: "extracto", nombre: "Extracto bancario", ruta: "/modulos/bancos", permiso: "bancos",
    ayuda: "Entradas en positivo, salidas en negativo. saldo = saldo después del movimiento; el de la última fila es el saldo final del mes.",
    cols: [{ k: "fecha", t: "fecha" }, { k: "descripcion", t: "texto" }, { k: "valor", t: "numero", noCero: true }, { k: "saldo", t: "numero" }],
    ejemplo: ["2026-11-05", "ABONO DATAFONO", "3858000", "65858000"] },
  { id: "libros", nombre: "Movimientos en libros (egresos registrados)", ruta: "/modulos/bancos", permiso: "bancos", vacio: true,
    ayuda: "Lo registrado en contabilidad que debe aparecer en el banco. Pagos en negativo.",
    cols: [{ k: "fecha", t: "fecha" }, { k: "descripcion", t: "texto" }, { k: "valor", t: "numero", noCero: true }, { k: "documento", t: "texto" }],
    ejemplo: ["2026-11-02", "Egreso CE-201 proveedor de carnes", "-4760000", "CE-201"] },
  { id: "datafono", nombre: "Ventas de datáfono", ruta: "/modulos/bancos", permiso: "bancos", vacio: true,
    ayuda: "Venta bruta de cada cierre de datáfono; se cruza con el abono neto del banco para causar comisión y retenciones.",
    cols: [{ k: "fecha", t: "fecha" }, pos("bruto", { noCero: true })], ejemplo: ["2026-11-04", "4000000"] },
  { id: "empleados", nombre: "Empleados de nómina", ruta: "/modulos/nomina", permiso: "nomina",
    ayuda: "Un empleado por fila con el salario básico mensual y las horas del mes por tipo.",
    cols: [{ k: "nombre", t: "texto" }, { k: "cargo", t: "texto" }, pos("salario", { noCero: true }), pos("horas_extra_diurna"), pos("horas_extra_nocturna"), pos("horas_recargo_nocturno"), pos("horas_dominical")],
    ejemplo: ["Nombre Apellido", "Mesero(a)", "1800000", "6", "0", "12", "16"] },
  { id: "ventas_plato", nombre: "Ventas por plato (punto de venta)", ruta: "/modulos/inventarios", permiso: "inventarios", clave: ["plato"],
    ayuda: "Unidades vendidas de cada plato en el mes, tal como salen del punto de venta.",
    cols: [{ k: "plato", t: "texto" }, pos("cantidad", { entero: true })], ejemplo: ["Ajiaco", "640"] },
  { id: "recetas", nombre: "Recetas estándar", ruta: "/modulos/inventarios", permiso: "inventarios", clave: ["plato", "insumo"],
    ayuda: "Cantidad de cada insumo por plato (con la unidad en el nombre del insumo). Se usa la última carga de la sede.",
    cols: [{ k: "plato", t: "texto" }, { k: "insumo", t: "texto" }, pos("cantidad", { noCero: true })], ejemplo: ["Ajiaco", "Papa (kg)", "0,35"] },
  { id: "inventario", nombre: "Inventario y conteo físico", ruta: "/modulos/inventarios", permiso: "inventarios", clave: ["insumo"],
    ayuda: "Saldo al inicio del mes, compras del mes y conteo físico al cierre (vacío si aún no se contó).",
    cols: [{ k: "insumo", t: "texto" }, pos("inicial"), pos("compras"), pos("conteo_fisico", { opcional: true })], ejemplo: ["Papa (kg)", "420", "150", "395"] },
  { id: "pagos", nombre: "Pagos a proveedores", ruta: "/modulos/egresos", permiso: "compras", clave: ["documento"],
    ayuda: "tipo: pago o anticipo. aplica_a: números de las facturas que paga, separados por | (deben estar cargadas en Facturas).",
    cols: [{ k: "documento", t: "texto" }, { k: "proveedor", t: "texto" }, pos("valor", { noCero: true }), { k: "tipo", t: "tipoPago" }, { k: "aplica_a", t: "lista", opcional: true }],
    ejemplo: ["CE-301", "Proveedor de carnes SAS", "952000", "pago", "FE-1000|FE-1004"] },
  { id: "ventas_mes", nombre: "Ventas y costos del mes", ruta: "/", permiso: null, unaFila: true,
    ayuda: "Una sola fila. Ventas antes de INC. reteica_descontable y retefuente_a_favor: retenciones que le practicaron a la sede (0 si no hubo).",
    cols: [pos("ventas"), pos("costo_alimentos"), pos("nomina"), pos("gastos"), pos("reteica_descontable"), pos("retefuente_a_favor")],
    ejemplo: ["250000000", "82000000", "60000000", "35000000", "100000", "250000"] },
];
export const TIPO = Object.fromEntries(TIPOS.map((t) => [t.id, t])) as Record<TipoId, TipoCarga>;

// Dueño y contador cargan todo; el colaborador solo lo que corresponde a sus permisos (ventas del mes: nunca).
export function tiposPermitidos(u: Usuario) {
  return TIPOS.filter((t) => u.rol !== "colaborador" || (t.permiso !== null && u.permisos.includes(t.permiso)));
}

// ---------- Lectura y validación del CSV ----------
// Separador ; o , (se detecta en el encabezado), comillas dobles, BOM de Excel y saltos CRLF.
export function leerCSV(texto: string) {
  const t = texto.replace(/^﻿/, "");
  const sep = (t.split(/\r?\n/, 1)[0] ?? "").includes(";") ? ";" : ",";
  const regs: { linea: number; celdas: string[] }[] = [];
  let celda = "", celdas: string[] = [], comillas = false, linea = 1, inicio = 1;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"') { if (t[i + 1] === '"') { celda += '"'; i++; } else comillas = false; }
      else { if (c === "\n") linea++; celda += c; }
    } else if (c === '"' && celda.trim() === "") { comillas = true; celda = ""; }
    else if (c === sep) { celdas.push(celda); celda = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      celdas.push(celda); regs.push({ linea: inicio, celdas }); celdas = []; celda = ""; inicio = ++linea;
    } else celda += c;
  }
  if (celda !== "" || celdas.length) { celdas.push(celda); regs.push({ linea: inicio, celdas }); }
  return { sep, abierta: comillas, regs: regs.filter((r) => r.celdas.some((x) => x.trim() !== "")) };
}

// Números: "$" y espacios se ignoran; decimales con coma o punto; "1.500.000" (puntos de miles) también vale.
export function leerNumero(s: string): number | null {
  let x = s.replace(/[\s$]/g, "");
  if (/^[-+]?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(x)) x = x.replace(/\./g, "").replace(",", ".");
  else if (/^[-+]?\d+([.,]\d+)?$/.test(x)) x = x.replace(",", ".");
  else return null;
  return Number(x);
}
// Fechas AAAA-MM-DD o DD/MM/AAAA (como las guarda Excel en español); se valida que el día exista.
export function leerFecha(s: string): string | null {
  const a = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/), b = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = a ? `${a[1]}-${a[2]}-${a[3]}` : b ? `${b[3]}-${b[2].padStart(2, "0")}-${b[1].padStart(2, "0")}` : "";
  const d = new Date(iso + "T00:00:00Z");
  return iso && !isNaN(+d) && d.toISOString().slice(0, 10) === iso ? iso : null;
}
const normal = (h: string) => h.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase().replace(/\s+/g, "_");

// Todo o nada: si una sola fila tiene un error, no se guarda ninguna. Los errores citan el número de línea del archivo.
export function validarCSV(id: TipoId, texto: string): { ok: true; filas: Fila[] } | { ok: false; errores: string[] } {
  const T = TIPO[id];
  const { regs, abierta } = leerCSV(texto);
  if (abierta) return { ok: false, errores: ["Hay comillas sin cerrar en el archivo."] };
  if (!regs.length) return { ok: false, errores: ["El archivo está vacío: falta la fila de encabezados."] };
  const enc = regs[0].celdas.map(normal), esperadas = T.cols.map((c) => c.k);
  const faltan = esperadas.filter((k) => !enc.includes(k)), sobran = enc.filter((k, i) => !esperadas.includes(k) || enc.indexOf(k) !== i);
  if (faltan.length || sobran.length) return { ok: false, errores: [`Encabezados incorrectos. Se esperan: ${esperadas.join(";")}.`
    + (faltan.length ? ` Faltan: ${faltan.join(", ")}.` : "") + (sobran.length ? ` Sobran o repetidos: ${sobran.join(", ")}.` : "")] };
  const datos = regs.slice(1), errores: string[] = [];
  if (!datos.length && !T.vacio) errores.push("El archivo no tiene filas de datos.");
  if (T.unaFila && datos.length > 1) errores.push(`Debe tener una sola fila de datos y tiene ${datos.length}.`);
  if (datos.length > 5000) return { ok: false, errores: ["Más de 5.000 filas: dividir el archivo."] };
  const vistos = new Map<string, number>();
  const filas = datos.map(({ linea, celdas }) => {
    const f: Fila = {}, mal: string[] = [];
    if (celdas.length !== enc.length) { errores.push(`Fila ${linea}: tiene ${celdas.length} columnas y el encabezado ${enc.length}.`); return f; }
    for (const c of T.cols) {
      const v = celdas[enc.indexOf(c.k)].trim();
      if (!v) { if (c.opcional) f[c.k] = c.t === "lista" ? [] : null; else mal.push(`${c.k} está vacío`); continue; }
      if (c.t === "texto") { if (v.length > 200) mal.push(`${c.k} supera 200 caracteres`); else f[c.k] = v; }
      else if (c.t === "fecha") { const d = leerFecha(v); if (d) f[c.k] = d; else mal.push(`${c.k} "${v}" no es una fecha válida (AAAA-MM-DD o DD/MM/AAAA)`); }
      else if (c.t === "lista") f[c.k] = v.split("|").map((x) => x.trim()).filter(Boolean);
      else if (c.t === "tipoPago") { const x = v.toLowerCase(); if (x === "pago" || x === "anticipo") f[c.k] = x; else mal.push(`${c.k} debe ser "pago" o "anticipo"`); }
      else {
        const n = leerNumero(v);
        if (n === null) mal.push(`${c.k} "${v}" no es un número`);
        else if (c.noCero && n === 0) mal.push(`${c.k} no puede ser 0`);
        else if (c.min !== undefined && n < c.min) mal.push(`${c.k} no puede ser negativo`);
        else if (c.entero && !Number.isInteger(n)) mal.push(`${c.k} debe ser un número entero`);
        else f[c.k] = n;
      }
    }
    if (T.clave && !mal.length) {
      const k = T.clave.map((x) => String(f[x]).toLowerCase()).join("|");
      if (vistos.has(k)) mal.push(`repetida (${T.clave.join(" + ")} igual que la fila ${vistos.get(k)})`); else vistos.set(k, linea);
    }
    if (mal.length) errores.push(`Fila ${linea}: ${mal.join("; ")}.`);
    return f;
  });
  return errores.length ? { ok: false, errores } : { ok: true, filas };
}

// ---------- Consulta de lo cargado ----------
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const nombreMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1] ?? m} ${m.slice(0, 4)}`;
export const mesHoy = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 7); // hora de Colombia

export function carga(db: DB, tipo: TipoId, sedeId: string, mes?: string) {
  const porMes = db.cargas?.[tipo]?.[sedeId] ?? {};
  const m = mes ?? Object.keys(porMes).sort().pop();
  return m && porMes[m] ? { mes: m, ...porMes[m] } : undefined;
}
// Mes del panel: el último con datos (demo: el de las ventas de prueba); si no hay nada, el mes en curso.
export function mesActual(db: DB) {
  const meses = DEMO ? db.ventas.map((v) => v.mes)
    : Object.values(db.cargas ?? {}).flatMap((porSede) => Object.values(porSede).flatMap((porMes) => Object.keys(porMes)));
  return meses.sort().pop() ?? mesHoy();
}
// Último mes cargado de un grupo de tipos para la sede (o el mes del panel si no hay ninguno).
function mesDe(db: DB, tipos: TipoId[], sedeId: string) {
  return tipos.map((t) => carga(db, t, sedeId)?.mes).filter((m): m is string => !!m).sort().pop() ?? mesActual(db);
}

export interface Faltante { tipo: TipoId; sedeId: string; sede: string; mes: string }
type Res<T> = ({ ok: true; mes: string } & T) | { ok: false; mes: string; faltan: Faltante[] };
const num = (v: Fila[string]) => Number(v ?? 0);
const txt = (v: Fila[string]) => String(v ?? "");

function requerir(db: DB, s: Sede, mes: string, tipos: TipoId[], deCualquierMes: TipoId[] = []) {
  const c = Object.fromEntries(tipos.map((t) => [t, carga(db, t, s.id, deCualquierMes.includes(t) ? undefined : mes)]));
  const faltan = tipos.filter((t) => !c[t]).map((t) => ({ tipo: t, sedeId: s.id, sede: s.nombre, mes }));
  return { c, faltan };
}

export function ventasSede(db: DB, sedeId: string): VentaMes[] {
  if (DEMO) return db.ventas.filter((x) => x.sedeId === sedeId);
  return Object.entries(db.cargas?.ventas_mes?.[sedeId] ?? {}).map(([mes, { filas: [f] }]) => ({ sedeId, mes,
    ventas: num(f.ventas), costoAlimento: num(f.costo_alimentos), nomina: num(f.nomina), gastos: num(f.gastos),
    reteIca: num(f.reteica_descontable), reteFuente: num(f.retefuente_a_favor) }));
}

export function bancosSede(db: DB, s: Sede): Res<{ banco: MovBanco[]; libro: MovLibro[]; ventasDatafono: { fecha: string; bruto: number }[]; saldoFinal: number }> {
  if (DEMO) {
    const idx = db.sedes.indexOf(s), d = datosPrueba(idx);
    return { ok: true, mes: "2026-10", ...d, saldoFinal: saldoInicialBanco(idx) + d.banco.reduce((a, b) => a + b.valor, 0) };
  }
  const mes = mesDe(db, ["extracto", "libros", "datafono"], s.id);
  const { c, faltan } = requerir(db, s, mes, ["extracto", "libros", "datafono"]);
  if (faltan.length) return { ok: false, mes, faltan };
  const ex = c.extracto!.filas;
  return { ok: true, mes,
    banco: ex.map((f) => ({ fecha: txt(f.fecha), descripcion: txt(f.descripcion), valor: num(f.valor) })),
    libro: c.libros!.filas.map((f) => ({ fecha: txt(f.fecha), descripcion: txt(f.descripcion), valor: num(f.valor), documento: txt(f.documento) })),
    ventasDatafono: c.datafono!.filas.map((f) => ({ fecha: txt(f.fecha), bruto: num(f.bruto) })),
    saldoFinal: num(ex[ex.length - 1].saldo) };
}

export function inventarioSede(db: DB, s: Sede): Res<{ d: DatosInventario; conteo: Record<string, number>; recetas: Record<string, Record<string, number>>; sinReceta: string[] }> {
  if (DEMO) { const d = inventarioPrueba(db.sedes.indexOf(s)); return { ok: true, mes: "2026-10", d, conteo: conteoPrueba(d), recetas: RECETAS, sinReceta: [] }; }
  const mes = mesDe(db, ["ventas_plato", "inventario"], s.id);
  const { c, faltan } = requerir(db, s, mes, ["ventas_plato", "inventario", "recetas"], ["recetas"]);
  if (faltan.length) return { ok: false, mes, faltan };
  const vendidos = Object.fromEntries(c.ventas_plato!.filas.map((f) => [txt(f.plato), num(f.cantidad)]));
  const inv = c.inventario!.filas;
  const recetas: Record<string, Record<string, number>> = {};
  for (const f of c.recetas!.filas) (recetas[txt(f.plato)] ??= {})[txt(f.insumo)] = num(f.cantidad);
  return { ok: true, mes, recetas, sinReceta: Object.keys(vendidos).filter((p) => !recetas[p]),
    d: { vendidos, inicial: Object.fromEntries(inv.map((f) => [txt(f.insumo), num(f.inicial)])), compras: Object.fromEntries(inv.map((f) => [txt(f.insumo), num(f.compras)])) },
    conteo: Object.fromEntries(inv.filter((f) => f.conteo_fisico !== null).map((f) => [txt(f.insumo), num(f.conteo_fisico)])) };
}

export function empleadosSede(db: DB, s: Sede): Res<{ empleados: Empleado[] }> {
  const mes = mesDe(db, ["empleados"], s.id);
  const { c, faltan } = requerir(db, s, mes, ["empleados"]);
  if (faltan.length) return { ok: false, mes, faltan };
  return { ok: true, mes, empleados: c.empleados!.filas.map((f, i) => ({ id: `e-${s.id}-${i}`, nombre: txt(f.nombre), cargo: txt(f.cargo), sedeId: s.id, salario: num(f.salario),
    horas: { extraDiurna: num(f.horas_extra_diurna), extraNocturna: num(f.horas_extra_nocturna), nocturno: num(f.horas_recargo_nocturno), dominical: num(f.horas_dominical) } })) };
}

// Egresos: los pagos vienen de la carga; las facturas por pagar son las facturas de compra cargadas de la sede.
export function egresosSede(db: DB, s: Sede): Res<{ facturas: FacturaCxP[]; pagos: Pago[] }> {
  const mes = mesDe(db, ["pagos"], s.id);
  const { c, faltan } = requerir(db, s, mes, ["pagos"]);
  if (faltan.length) return { ok: false, mes, faltan };
  const facturas = (db.xmlCargados ?? []).filter((x) => x.sedeId === s.id).map((x) => leerUBL(x.xml, s.id))
    .filter((f) => f.tipo === "factura").map((f) => ({ id: f.id, proveedor: f.proveedor, total: f.total, saldo: f.total }));
  return { ok: true, mes, facturas, pagos: c.pagos!.filas.map((f) => ({ id: txt(f.documento), proveedor: txt(f.proveedor), valor: num(f.valor),
    tipo: f.tipo === "anticipo" ? "anticipo" : "pago", aplicaA: Array.isArray(f.aplica_a) ? f.aplica_a : [] })) };
}
