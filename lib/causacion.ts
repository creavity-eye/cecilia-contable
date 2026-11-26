// Módulo 1: lectura de factura electrónica (UBL 2.1 DIAN) y causación con cuenta, centro de costo y sede.
// Complementa la causación nativa de World Office Cloud: aquí van las REGLAS por proveedor/sede y la aprobación del contador.

export interface Factura {
  id: string; tipo: "factura" | "nota_credito"; nitProveedor: string; proveedor: string;
  fecha: string; subtotal: number; iva: number; total: number; cufe: string; sedeId: string;
}
export interface Linea { cuenta: string; nombre: string; debito: number; credito: number; tercero: string; centroCosto: string }
export interface Causacion { factura: Factura; lineas: Linea[]; regla: string; cuadra: boolean; avisos: string[] }

const tag = (xml: string, t: string) => xml.match(new RegExp(`<(?:\\w+:)?${t}[^>]*>([^<]*)</(?:\\w+:)?${t}>`))?.[1]?.trim() ?? "";

export function leerUBL(xml: string, sedeId: string): Factura {
  const esNota = /<(\w+:)?CreditNote[\s>]/.test(xml);
  const prov = xml.match(/AccountingSupplierParty[\s\S]*?<\/(?:\w+:)?AccountingSupplierParty>/)?.[0] ?? "";
  return {
    id: tag(xml, "ID"), tipo: esNota ? "nota_credito" : "factura",
    nitProveedor: tag(prov, "CompanyID"), proveedor: tag(prov, "RegistrationName"),
    fecha: tag(xml, "IssueDate"), cufe: tag(xml, "UUID"),
    subtotal: Number(tag(xml, "LineExtensionAmount")), iva: Number(tag(xml, "TaxAmount")),
    total: Number(tag(xml, "PayableAmount")), sedeId,
  };
}

// Reglas proveedor → cuenta del PUC. Editables por el contador desde la plataforma (no código).
export const REGLAS: Record<string, { cuenta: string; nombre: string; categoria: string }> = {
  "900111222": { cuenta: "143505", nombre: "Inventario materia prima", categoria: "Carnes" },
  "900333444": { cuenta: "143505", nombre: "Inventario materia prima", categoria: "Fruver" },
  "900555666": { cuenta: "143510", nombre: "Inventario empaques", categoria: "Empaques" },
  "900777888": { cuenta: "513525", nombre: "Gasto aseo y cafetería", categoria: "Aseo" },
};

export const RETEFUENTE = { uvt: 52_374, uvtMinimas: 27, tarifa: 0.025, servicios: { uvtMinimas: 4, tarifa: 0.04 } };

export function causar(f: Factura, centroCosto: string): Causacion {
  const avisos: string[] = [];
  const r = REGLAS[f.nitProveedor];
  if (!r) avisos.push("Proveedor sin regla: el contador debe asignar la cuenta (la IA sugiere una).");
  const cta = r ?? { cuenta: "143505", nombre: "Inventario materia prima (sugerida)", categoria: "?" };
  const signo = f.tipo === "nota_credito" ? -1 : 1;
  const L = (cuenta: string, nombre: string, valor: number, lado: "D" | "C"): Linea => {
    const v = valor * signo; const debe = (lado === "D") === v >= 0;
    return { cuenta, nombre, debito: debe ? Math.abs(v) : 0, credito: debe ? 0 : Math.abs(v), tercero: f.nitProveedor, centroCosto };
  };
  const lineas = [
    L(cta.cuenta, cta.nombre, f.subtotal, "D"),
    L("240810", "IVA descontable", f.iva, "D"),
    L("220505", "Proveedores nacionales", f.total, "C"),
  ];
  // Retención en la fuente por compras: 2,5 % (declarante) si la base supera la cuantía mínima.
  // UVT 2026 = $52.374 (Res. DIAN 000238/2025). La cuantía mínima (10 o 27 UVT) está en discusión: la fija el contador.
  const baseMin = RETEFUENTE.uvtMinimas * RETEFUENTE.uvt;
  if (f.subtotal >= baseMin && cta.cuenta.startsWith("14")) {
    const ret = Math.round(f.subtotal * RETEFUENTE.tarifa);
    lineas[2] = L("220505", "Proveedores nacionales", f.total - ret, "C");
    lineas.push(L("236540", "Retención en la fuente por compras 2,5 %", ret, "C"));
  } else if (cta.cuenta.startsWith("5135") && f.subtotal >= RETEFUENTE.servicios.uvtMinimas * RETEFUENTE.uvt) {
    // Servicios generales (aseo, vigilancia, etc.): 4 % (declarante) desde 4 UVT. El contador confirma la tarifa del proveedor.
    const ret = Math.round(f.subtotal * RETEFUENTE.servicios.tarifa);
    lineas[2] = L("220505", "Proveedores nacionales", f.total - ret, "C");
    lineas.push(L("236525", "Retención en la fuente por servicios 4 %", ret, "C"));
  }
  const d = lineas.reduce((a, l) => a + l.debito, 0), c = lineas.reduce((a, l) => a + l.credito, 0);
  if (Math.abs(f.subtotal + f.iva - f.total) > 1) avisos.push("Subtotal + IVA no coincide con el total de la factura.");
  return { factura: f, lineas, regla: r ? `${r.categoria} → ${r.cuenta}` : "sin regla", cuadra: Math.abs(d - c) < 1, avisos };
}

// Documento contable para World Office Cloud. Estructura A VALIDAR contra developer.worldoffice.cloud (Contabilidad).
export function aDocumentoWO(c: Causacion, sedeNombre: string) {
  return {
    tipoDocumento: c.factura.tipo === "nota_credito" ? "NC" : "FC",
    prefijoNumero: c.factura.id, fecha: c.factura.fecha, tercero: c.factura.nitProveedor,
    concepto: `${c.factura.tipo === "nota_credito" ? "Nota crédito" : "Factura"} ${c.factura.id} · ${sedeNombre}`,
    cufe: c.factura.cufe,
    renglones: c.lineas.map((l) => ({ cuenta: l.cuenta, centroCosto: l.centroCosto, debito: l.debito, credito: l.credito, tercero: l.tercero })),
  };
}

// Generador de XML UBL de prueba (forma mínima de la factura electrónica DIAN).
export function xmlPrueba(n: number, nit: string, nombre: string, subtotal: number, nota = false) {
  const iva = Math.round(subtotal * 0.19); const raiz = nota ? "CreditNote" : "Invoice";
  return `<?xml version="1.0"?><${raiz} xmlns:cbc="urn:cbc" xmlns:cac="urn:cac">
<cbc:ID>${nota ? "NC" : "FE"}-${1000 + n}</cbc:ID><cbc:UUID>cufe-prueba-${n}</cbc:UUID><cbc:IssueDate>2026-10-${String(1 + (n % 28)).padStart(2, "0")}</cbc:IssueDate>
<cac:AccountingSupplierParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>${nombre}</cbc:RegistrationName><cbc:CompanyID>${nit}</cbc:CompanyID></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>
<cac:TaxTotal><cbc:TaxAmount>${iva}</cbc:TaxAmount></cac:TaxTotal>
<cac:LegalMonetaryTotal><cbc:LineExtensionAmount>${subtotal}</cbc:LineExtensionAmount><cbc:PayableAmount>${subtotal + iva}</cbc:PayableAmount></cac:LegalMonetaryTotal>
</${raiz}>`;
}

export const PROVEEDORES_PRUEBA = [
  ["900111222", "Carnes del Sabana SAS"], ["900333444", "Fruver La Huerta SAS"],
  ["900555666", "Empaques Andinos SAS"], ["900777888", "Aseo Total Ltda"], ["901999000", "Lácteos Nuevos SAS"],
];
