"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { leerDB, guardarDB, sedesVisibles } from "./db";
import { usuarioActual } from "./auth";
import { xmlPrueba, PROVEEDORES_PRUEBA, leerUBL } from "./causacion";

// Id estable de una factura cargada: CUFE (o, si no trae, el número de factura).
function idFactura(xml: string) { const f = leerUBL(xml, ""); return f.cufe || f.id; }

export async function cargarXML(fd: FormData) {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("soportes")) return;
  const sedeId = String(fd.get("sedeId"));
  if (u.rol === "colaborador" && !u.sedes.includes(sedeId)) return;
  const db = leerDB(); db.xmlCargados ??= [];
  const rechazados: string[] = [];
  for (const f of fd.getAll("xml")) {
    if (!(f instanceof File) || f.size === 0) continue;
    const xml = await f.text();
    const fac = leerUBL(xml, sedeId);
    // Sin CUFE/número o sin total no es una factura electrónica DIAN: no se crea una fila en cero.
    if (!(fac.cufe || fac.id) || !(fac.total > 0)) { rechazados.push(f.name); continue; }
    if (db.xmlCargados.some((x) => idFactura(x.xml) === idFactura(xml))) continue;
    db.xmlCargados.push({ sedeId, xml });
  }
  guardarDB(db); revalidatePath("/modulos/facturas");
  if (rechazados.length) redirect(`/modulos/facturas?error=${encodeURIComponent(rechazados.join(", "))}`);
}

// Solo la dueña. Agrega facturas de prueba sin borrar las existentes (aprobadas o enviadas); evita duplicados por CUFE.
export async function cargarMuestras() {
  const u = await usuarioActual(); if (u.rol !== "dueno") return;
  const db = leerDB(); db.xmlCargados ??= [];
  const existentes = new Set(db.xmlCargados.map((x) => idFactura(x.xml)));
  const agregar = (sedeId: string, xml: string) => { const id = idFactura(xml); if (!existentes.has(id)) { existentes.add(id); db.xmlCargados!.push({ sedeId, xml }); } };
  db.sedes.forEach((s, i) => PROVEEDORES_PRUEBA.forEach(([nit, nom], j) => {
    const n = i * 10 + j;
    agregar(s.id, xmlPrueba(n, nit, nom, 800000 + ((n * 373211) % 4200000)));
  }));
  agregar(db.sedes[0].id, xmlPrueba(99, "900111222", "Carnes del Sabana SAS", 350000, true));
  guardarDB(db); revalidatePath("/modulos/facturas");
}

export async function aprobarFactura(fd: FormData) {
  const u = await usuarioActual(); if (u.rol === "colaborador") return;
  const db = leerDB(); const id = String(fd.get("id"));
  const x = (db.xmlCargados ?? []).find((x) => idFactura(x.xml) === id);
  if (x && sedesVisibles(u, db).some((s) => s.id === x.sedeId)) x.aprobado = true;
  guardarDB(db); revalidatePath("/modulos/facturas");
}

export async function enviarAWO() {
  const u = await usuarioActual(); if (u.rol === "colaborador") return;
  const { WorldOfficeClient } = await import("./worldoffice");
  const { leerUBL, causar, aDocumentoWO } = await import("./causacion");
  const wo = new WorldOfficeClient();
  const db = leerDB();
  for (const x of db.xmlCargados ?? []) {
    if (!x.aprobado || x.envio?.ok) continue;
    const sede = db.sedes.find((s) => s.id === x.sedeId)!;
    const doc = aDocumentoWO(causar(leerUBL(x.xml, x.sedeId), sede.centroCosto), sede.nombre);
    const r = await wo.enviar(doc);
    x.envio = { ok: r.ok, idWO: r.idWO, error: r.error, fecha: new Date().toISOString(), intentos: (x.envio?.intentos ?? 0) + 1 };
  }
  guardarDB(db); revalidatePath("/integracion");
}

export async function aprobarTodas() {
  const u = await usuarioActual(); if (u.rol === "colaborador") return;
  const db = leerDB(); (db.xmlCargados ?? []).forEach((x) => (x.aprobado = true));
  guardarDB(db); revalidatePath("/integracion"); revalidatePath("/modulos/facturas");
}
