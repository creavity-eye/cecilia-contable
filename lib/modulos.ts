// Módulos 2 (egresos), 5 (inventarios) y 7 (impuestos) con datos de prueba deterministas.
// Tarifas marcadas "verificar" deben confirmarse contra fuente oficial antes del video.

// ---------- Módulo 2: egresos ----------
export interface FacturaCxP { id: string; proveedor: string; total: number; saldo: number }
export interface Pago { id: string; proveedor: string; valor: number; aplicaA: string[]; tipo: "pago" | "anticipo" }
export interface Aplicacion { pago: Pago; detalle: { factura: string; aplicado: number; saldoQueda: number }[]; anticipoSobrante: number; avisos: string[] }

export function aplicarPagos(facturas: FacturaCxP[], pagos: Pago[]): Aplicacion[] {
  const saldos = new Map(facturas.map((f) => [f.id, f.saldo]));
  const anticipos = new Map<string, number>();
  return pagos.map((p) => {
    let restante = p.valor; const detalle: Aplicacion["detalle"] = []; const avisos: string[] = [];
    if (p.tipo === "anticipo") { anticipos.set(p.proveedor, (anticipos.get(p.proveedor) ?? 0) + p.valor); return { pago: p, detalle, anticipoSobrante: p.valor, avisos: ["Anticipo: queda en cuenta 133005 hasta que llegue la factura."] }; }
    // Primero se cruzan anticipos previos del proveedor
    const ant = anticipos.get(p.proveedor) ?? 0;
    if (ant > 0) { restante += ant; anticipos.set(p.proveedor, 0); avisos.push(`Se cruza anticipo previo de $${ant.toLocaleString("es-CO")}.`); }
    for (const id of p.aplicaA) {
      const s = saldos.get(id); if (s === undefined) { avisos.push(`Factura ${id} no existe: revisar soporte.`); continue; }
      const a = Math.min(s, restante); restante -= a; saldos.set(id, s - a);
      detalle.push({ factura: id, aplicado: a, saldoQueda: s - a });
    }
    if (restante > 0) { anticipos.set(p.proveedor, restante); avisos.push("Pago mayor al saldo: el excedente queda como anticipo (cuenta 133005)."); }
    return { pago: p, detalle, anticipoSobrante: restante, avisos };
  });
}

export function egresosPrueba() {
  const facturas: FacturaCxP[] = [
    { id: "FE-1000", proveedor: "Carnes del Sabana", total: 952000, saldo: 952000 },
    { id: "FE-1001", proveedor: "Fruver La Huerta", total: 1396121, saldo: 1396121 },
    { id: "FE-1002", proveedor: "Empaques Andinos", total: 1840242, saldo: 1840242 },
    { id: "FE-1003", proveedor: "Aseo Total", total: 2284363, saldo: 2284363 },
  ];
  const pagos: Pago[] = [
    { id: "CE-301", proveedor: "Carnes del Sabana", valor: 952000, aplicaA: ["FE-1000"], tipo: "pago" },
    { id: "CE-302", proveedor: "Fruver La Huerta", valor: 700000, aplicaA: ["FE-1001"], tipo: "pago" },
    { id: "CE-303", proveedor: "Empaques Andinos", valor: 500000, aplicaA: [], tipo: "anticipo" },
    { id: "CE-304", proveedor: "Empaques Andinos", valor: 1340242, aplicaA: ["FE-1002"], tipo: "pago" },
    { id: "CE-305", proveedor: "Aseo Total", valor: 2500000, aplicaA: ["FE-1003"], tipo: "pago" },
  ];
  return { facturas, pagos };
}

// ---------- Módulo 5: inventarios ----------
export const RECETAS: Record<string, Record<string, number>> = {
  "Bandeja paisa": { "Carne de res (kg)": 0.2, "Frijol (kg)": 0.15, "Arroz (kg)": 0.12, "Huevo (und)": 1, "Empaque domicilio (und)": 0.3, "Desengrasante aseo (l)": 0.02 },
  "Ajiaco": { "Pollo (kg)": 0.18, "Papa (kg)": 0.35, "Mazorca (und)": 0.5, "Empaque domicilio (und)": 0.3, "Desengrasante aseo (l)": 0.02 },
  "Churrasco": { "Carne de res (kg)": 0.35, "Papa (kg)": 0.2, "Empaque domicilio (und)": 0.2, "Desengrasante aseo (l)": 0.02 },
};
export function inventarioPrueba(sedeIdx: number) {
  const f = 1 + sedeIdx * 0.15;
  const vendidos: Record<string, number> = { "Bandeja paisa": Math.round(820 * f), "Ajiaco": Math.round(640 * f), "Churrasco": Math.round(410 * f) };
  const inicial: Record<string, number> = { "Carne de res (kg)": 420 * f, "Frijol (kg)": 160 * f, "Arroz (kg)": 130 * f, "Huevo (und)": 1000 * f, "Pollo (kg)": 140 * f, "Papa (kg)": 420 * f, "Mazorca (und)": 380 * f, "Empaque domicilio (und)": 700 * f, "Desengrasante aseo (l)": 60 * f };
  const compras: Record<string, number> = { "Carne de res (kg)": 120 * f, "Papa (kg)": 150 * f, "Pollo (kg)": 30 * f };
  return { vendidos, inicial, compras };
}
export interface DatosInventario { vendidos: Record<string, number>; inicial: Record<string, number>; compras: Record<string, number> }
// Recetas: en demo las de arriba; en producción las cargadas por la sede. Un plato sin receta no descuenta insumos.
export function cruzarInventario(d: DatosInventario, conteoFisico: Record<string, number>, recetas: Record<string, Record<string, number>> = RECETAS) {
  const consumo: Record<string, number> = {};
  for (const [plato, n] of Object.entries(d.vendidos)) for (const [ins, q] of Object.entries(recetas[plato] ?? {})) consumo[ins] = (consumo[ins] ?? 0) + q * n;
  return [...new Set([...Object.keys(d.inicial), ...Object.keys(consumo)])].map((ins) => {
    const teorico = (d.inicial[ins] ?? 0) + (d.compras[ins] ?? 0) - (consumo[ins] ?? 0);
    const fisico = conteoFisico[ins] ?? teorico;
    const dif = fisico - teorico; const pct = teorico ? dif / teorico : 0;
    return { insumo: ins, consumo: consumo[ins] ?? 0, teorico, fisico, dif, pct, ajuste: Math.abs(pct) > 0.03 };
  });
}
export function conteoPrueba(d: DatosInventario) {
  const filas = cruzarInventario(d, {});
  return Object.fromEntries(filas.map((r, i) => [r.insumo, Math.max(0, r.teorico * (i % 3 === 0 ? 0.93 : 0.995))]));
}

// ---------- Módulo 4: planeación de compras (sale del cruce de inventario) ----------
export function sugerirCompras(filas: ReturnType<typeof cruzarInventario>, diasCobertura = 7) {
  return filas.map((r) => {
    const consumoDiario = r.consumo / 30; const necesario = consumoDiario * diasCobertura;
    return { insumo: r.insumo, stock: r.fisico, necesario, comprar: Math.max(0, necesario - r.fisico) };
  }).filter((x) => x.comprar > 0);
}

// ---------- Módulo 7: impuestos ----------
// INC restaurantes 8 % (ET art. 512-1 y 512-9) · VERIFICAR responsabilidad y umbrales vigentes.
// Avisos y tableros 15 % sobre ICA (Ley 14/1983, art. 37) donde el municipio lo cobre · VERIFICAR por municipio.
// `ventas` son ingresos ANTES de INC (base gravable); el INC se calcula encima y no se incluye en ellas.
export function impuestosSede(ventas: number, icaPorMil: number, cobraAvisos: boolean, retenidoIca: number, retenidoFuente: number) {
  const inc = Math.round(ventas * 0.08);
  const ica = Math.round((ventas * icaPorMil) / 1000);
  const avisos = cobraAvisos ? Math.round(ica * 0.15) : 0;
  return { inc, ica, avisos, reteIcaDescontar: retenidoIca, reteFuenteAFavor: retenidoFuente, icaNeto: ica + avisos - retenidoIca };
}
