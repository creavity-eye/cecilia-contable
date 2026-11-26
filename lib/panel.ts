// Indicadores del panel de la dueña. TODO se deriva de la DB y de los mismos cálculos de cada módulo
// (no hay cifras pegadas a mano): ventas/costos de ventasSede(), facturas y envíos de db.xmlCargados,
// impuestos de impuestosSede(), bancos de conciliar(), inventario de cruzarInventario()/sugerirCompras().
// En producción todo sale de las cargas reales (lib/cargas.ts); lo que falte se reporta, no se inventa.
import type { DB, Sede } from "./db";
import { DEMO } from "./config";
import { leerUBL, causar } from "./causacion";
import { impuestosSede, cruzarInventario, sugerirCompras } from "./modulos";
import { conciliar } from "./conciliacion";
import { ventasSede, bancosSede, inventarioSede, mesActual, type Faltante } from "./cargas";

// Retenciones practicadas a la sede (ReteICA y retefuente que le hicieron los clientes/datáfonos).
// Demo: proporción fija de las ventas. Producción: las de la carga "Ventas y costos del mes" (de los certificados).
export function impuestosDeSede(db: DB, s: Sede, mes = mesActual(db)) {
  const i = db.sedes.indexOf(s);
  const v = ventasSede(db, s.id).find((x) => x.mes === mes);
  const ventas = v?.ventas ?? 0;
  const t = impuestosSede(ventas, s.tarifaIcaPorMil, s.cobraAvisos !== false,
    DEMO ? Math.round(ventas * 0.0004 * (i + 1)) : v?.reteIca ?? 0, DEMO ? Math.round(ventas * 0.001) : v?.reteFuente ?? 0);
  // Retención en la fuente que la sede practicó a proveedores (cuenta 236540) según la causación de sus facturas.
  const retePracticada = (db.xmlCargados ?? []).filter((x) => x.sedeId === s.id).reduce((a, x) => {
    const c = causar(leerUBL(x.xml, x.sedeId), s.centroCosto);
    return a + c.lineas.filter((l) => l.cuenta === "236540").reduce((b, l) => b + l.credito - l.debito, 0);
  }, 0);
  return { ...t, retePracticada, totalPorPagar: t.inc + t.icaNeto + retePracticada };
}

export function indicadoresSede(db: DB, s: Sede, mes = mesActual(db)) {
  const hist = ventasSede(db, s.id).filter((x) => x.mes <= mes).sort((a, b) => a.mes.localeCompare(b.mes)).slice(-3);
  const v = hist.find((x) => x.mes === mes) ?? { sedeId: s.id, mes, ventas: 0, costoAlimento: 0, nomina: 0, gastos: 0 };
  const margen = v.ventas - v.costoAlimento - v.nomina - v.gastos;
  const foodCost = v.ventas ? v.costoAlimento / v.ventas : 0;
  const imp = impuestosDeSede(db, s, mes);
  const faltan: Faltante[] = DEMO || hist.some((x) => x.mes === mes) ? [] : [{ tipo: "ventas_mes", sedeId: s.id, sede: s.nombre, mes }];

  // Bancos (último mes cargado de la sede)
  const b = bancosSede(db, s);
  if (!b.ok) faltan.push(...b.faltan);
  const cruces = b.ok ? conciliar(b.banco, b.libro, b.ventasDatafono) : [];
  const saldoBanco = b.ok ? b.saldoFinal : 0;
  const sinConciliar = cruces.filter((c) => c.estado === "solo_banco" || c.estado === "solo_libros");
  const valorSinConciliar = sinConciliar.reduce((a, c) => a + Math.abs(c.banco?.valor ?? c.libro?.valor ?? 0), 0);

  // Facturas y World Office
  const xs = (db.xmlCargados ?? []).filter((x) => x.sedeId === s.id);
  const facturas = xs.map((x) => ({ x, f: leerUBL(x.xml, x.sedeId) }));
  const porAprobar = facturas.filter(({ x }) => !x.aprobado);
  const wo = {
    pendiente: xs.filter((x) => x.aprobado && !x.envio?.ok && !x.envio).length,
    enviado: xs.filter((x) => x.envio?.ok).length,
    error: xs.filter((x) => x.envio && !x.envio.ok).length,
  };

  // Inventario y compras sugeridas
  const inv = inventarioSede(db, s);
  if (!inv.ok) faltan.push(...inv.faltan);
  const filasInv = inv.ok ? cruzarInventario(inv.d, inv.conteo, inv.recetas) : [];
  const ajustes = filasInv.filter((r) => r.ajuste);
  const compras = sugerirCompras(filasInv);

  const pendientes = db.pendientes.filter((p) => p.sedeId === s.id && p.estado !== "aprobado");
  const erroresBandeja = pendientes.filter((p) => p.estado === "error").length;

  // Semáforo: rojo si hay errores de envío o costo de alimentos > 35 % o margen negativo; ámbar si hay ajustes de inventario,
  // partidas sin conciliar o más de 5 pendientes; verde en otro caso. Umbrales de gestión, editables.
  const motivos: string[] = [];
  if (margen < 0) motivos.push("margen negativo");
  if (foodCost > 0.35) motivos.push("costo de alimentos > 35 %");
  if (wo.error) motivos.push(`${wo.error} envío(s) rechazado(s) por World Office`);
  const ambar: string[] = [];
  if (erroresBandeja) ambar.push(`${erroresBandeja} documento(s) con error en la bandeja`);
  if (ajustes.length) ambar.push(`${ajustes.length} ajuste(s) de inventario`);
  if (sinConciliar.length) ambar.push(`${sinConciliar.length} partida(s) sin conciliar`);
  if (faltan.length) ambar.push(`falta cargar ${faltan.length} archivo(s) de datos`);
  if (pendientes.length + porAprobar.length > 5) ambar.push(`${pendientes.length + porAprobar.length} pendientes`);
  const semaforo: "rojo" | "ambar" | "verde" = motivos.length ? "rojo" : ambar.length ? "ambar" : "verde";

  return {
    s, v, hist, margen, foodCost, imp, saldoBanco, sinConciliar: sinConciliar.length, valorSinConciliar,
    porAprobar: porAprobar.length, valorPorAprobar: porAprobar.reduce((a, { f }) => a + f.total, 0), wo,
    ajustes: ajustes.length, compras, pendientes: pendientes.length, semaforo, motivos: [...motivos, ...ambar], faltan,
  };
}

export type IndicadoresSede = ReturnType<typeof indicadoresSede>;

export function consolidar(fs: IndicadoresSede[]) {
  const sum = (f: (x: IndicadoresSede) => number) => fs.reduce((a, x) => a + f(x), 0);
  const ventas = sum((x) => x.v.ventas);
  return {
    ventas, costo: sum((x) => x.v.costoAlimento), nomina: sum((x) => x.v.nomina), gastos: sum((x) => x.v.gastos),
    margen: sum((x) => x.margen), foodCost: ventas ? sum((x) => x.v.costoAlimento) / ventas : 0,
    inc: sum((x) => x.imp.inc), ica: sum((x) => x.imp.icaNeto), rete: sum((x) => x.imp.retePracticada),
    impuestos: sum((x) => x.imp.totalPorPagar), saldoBanco: sum((x) => x.saldoBanco),
    sinConciliar: sum((x) => x.sinConciliar), valorSinConciliar: sum((x) => x.valorSinConciliar),
    porAprobar: sum((x) => x.porAprobar), valorPorAprobar: sum((x) => x.valorPorAprobar),
    wo: { pendiente: sum((x) => x.wo.pendiente), enviado: sum((x) => x.wo.enviado), error: sum((x) => x.wo.error) },
    ajustes: sum((x) => x.ajustes), compras: sum((x) => x.compras.length), pendientes: sum((x) => x.pendientes),
  };
}
