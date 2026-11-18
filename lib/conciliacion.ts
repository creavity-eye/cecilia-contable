// Módulo 6: conciliación de banco y datáfonos. Complementa la conciliación nativa de World Office Cloud
// con el cruce de adquirencias (comisión y retenciones del datáfono) y la causación de gastos bancarios.

export interface MovBanco { fecha: string; descripcion: string; valor: number }
export interface MovLibro { fecha: string; descripcion: string; valor: number; documento: string }
export interface Cruce { banco?: MovBanco; libro?: MovLibro; estado: "conciliado" | "solo_banco" | "solo_libros" | "datafono"; nota: string }

const dias = (a: string, b: string) => Math.abs((+new Date(a) - +new Date(b)) / 864e5);

export function conciliar(banco: MovBanco[], libro: MovLibro[], ventasDatafono: { fecha: string; bruto: number }[]) {
  const usados = new Set<number>(); const cruces: Cruce[] = [];
  for (const b of banco) {
    // 1. Abonos de datáfono: bruto - neto = comisión + retenciones → se causan como gasto bancario / anticipos de impuestos
    if (/DATAFONO|REDEBAN|CREDIBANCO/i.test(b.descripcion)) {
      const v = ventasDatafono.find((x) => dias(x.fecha, b.fecha) <= 2 && b.valor < x.bruto && b.valor > x.bruto * 0.9);
      if (v) { cruces.push({ banco: b, estado: "datafono", nota: `Venta bruta ${v.bruto.toLocaleString("es-CO")} · descuentos ${(v.bruto - b.valor).toLocaleString("es-CO")} a causar` }); continue; }
    }
    // 2. Mismo valor y fecha ±3 días
    const i = libro.findIndex((l, k) => !usados.has(k) && l.valor === b.valor && dias(l.fecha, b.fecha) <= 3);
    if (i >= 0) { usados.add(i); cruces.push({ banco: b, libro: libro[i], estado: "conciliado", nota: "Cruce exacto" }); continue; }
    const gasto = /GMF|4X1000|COMISION|CUOTA MANEJO|INTERES/i.test(b.descripcion);
    cruces.push({ banco: b, estado: "solo_banco", nota: gasto ? "Gasto bancario: se propone causarlo" : "Sin soporte en libros: revisar" });
  }
  libro.forEach((l, k) => { if (!usados.has(k)) cruces.push({ libro: l, estado: "solo_libros", nota: "Cheque/pago no cobrado aún o error de digitación" }); });
  return cruces;
}

export function datosPrueba() {
  const banco: MovBanco[] = [
    { fecha: "2026-10-03", descripcion: "PAGO PROV CARNES DEL SABANA", valor: -4760000 },
    { fecha: "2026-10-05", descripcion: "ABONO DATAFONO REDEBAN", valor: 3858000 },
    { fecha: "2026-10-08", descripcion: "PAGO PROV FRUVER LA HUERTA", valor: -1785000 },
    { fecha: "2026-10-12", descripcion: "ABONO DATAFONO REDEBAN", valor: 5244000 },
    { fecha: "2026-10-15", descripcion: "PAGO NOMINA QUINCENA", valor: -18400000 },
    { fecha: "2026-10-31", descripcion: "GMF 4X1000", valor: -98000 },
    { fecha: "2026-10-31", descripcion: "COMISION CUOTA MANEJO", valor: -32000 },
    { fecha: "2026-10-20", descripcion: "TRANSFERENCIA RECIBIDA", valor: 1200000 },
  ];
  const libro: MovLibro[] = [
    { fecha: "2026-10-02", descripcion: "Egreso CE-201 Carnes del Sabana", valor: -4760000, documento: "CE-201" },
    { fecha: "2026-10-07", descripcion: "Egreso CE-202 Fruver La Huerta", valor: -1785000, documento: "CE-202" },
    { fecha: "2026-10-15", descripcion: "Nómina 1ª quincena", valor: -18400000, documento: "NO-10A" },
    { fecha: "2026-10-28", descripcion: "Egreso CE-209 Empaques Andinos", valor: -952000, documento: "CE-209" },
  ];
  const ventasDatafono = [{ fecha: "2026-10-04", bruto: 4000000 }, { fecha: "2026-10-11", bruto: 5430000 }];
  return { banco, libro, ventasDatafono };
}
