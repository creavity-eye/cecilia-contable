"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { leerDB, guardarDB, sedesVisibles, conDB } from "./db";
import { DEMO } from "./config";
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

// Solo la dueña y solo en demo. Agrega facturas de prueba sin borrar las existentes (aprobadas o enviadas); evita duplicados por CUFE.
export async function cargarMuestras() {
  const u = await usuarioActual(); if (u.rol !== "dueno" || !DEMO) return; // en producción nunca se mezclan facturas de prueba
  const db = leerDB(); db.xmlCargados ??= []; if (!db.sedes.length) return;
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

// Envío a World Office a prueba de dobles: cada documento se marca "enviando" y se guarda ANTES de llamar
// a la API, y el resultado se guarda apenas llega. Un segundo clic, una caída o un reinicio no lo duplican:
// lo que quedó "enviando" más de 10 minutos se reintenta, y en modo real el conector busca primero si ya existe.
let enviandoLote = false;
export async function enviarAWO() {
  const u = await usuarioActual(); if (u.rol === "colaborador") return;
  if (enviandoLote) return;
  enviandoLote = true;
  try {
    const { WorldOfficeClient } = await import("./worldoffice");
    const { leerUBL, causar, aDocumentoWO } = await import("./causacion");
    let wo: InstanceType<typeof WorldOfficeClient>;
    try { wo = new WorldOfficeClient(); } catch { return; } // configuración incompleta: se ve en la pantalla de integración
    const limite = Date.now() - 10 * 60_000;
    const ids = (leerDB().xmlCargados ?? []).map((x, i) => ({ x, i }))
      .filter(({ x }) => x.aprobado && !x.envio?.ok && (!x.enviando || +new Date(x.enviando) < limite)).map(({ i }) => i);
    for (const i of ids) {
      const x = await conDB((db) => { const d = db.xmlCargados![i]; d.enviando = new Date().toISOString(); return d; });
      const sede = leerDB().sedes.find((s) => s.id === x.sedeId);
      let r: { ok: boolean; idWO?: string; error?: string };
      try {
        if (!sede) throw new Error("La sede de este documento ya no existe.");
        r = await wo.enviar(aDocumentoWO(causar(leerUBL(x.xml, x.sedeId), sede.centroCosto), sede.nombre));
      } catch (e) { r = { ok: false, error: (e as Error).message }; }
      await conDB((db) => { const d = db.xmlCargados![i]; delete d.enviando;
        d.envio = { ok: r.ok, idWO: r.idWO, error: r.error, fecha: new Date().toISOString(), intentos: (d.envio?.intentos ?? 0) + 1 }; });
    }
  } finally { enviandoLote = false; }
  revalidatePath("/integracion"); revalidatePath("/");
}

export async function aprobarTodas() {
  const u = await usuarioActual(); if (u.rol === "colaborador" || !DEMO) return; // atajo solo para la demo
  const db = leerDB(); (db.xmlCargados ?? []).forEach((x) => (x.aprobado = true));
  guardarDB(db); revalidatePath("/integracion"); revalidatePath("/modulos/facturas");
}

// Prueba de conexión de solo lectura (lista empresas): confirma token, URL y empresa sin escribir nada en World Office.
export async function probarConexionWO() {
  const u = await usuarioActual(); if (u.rol === "colaborador") return;
  const { WorldOfficeClient } = await import("./worldoffice");
  let r: string;
  try { r = await new WorldOfficeClient().probar(); } catch (e) { r = (e as Error).message; }
  redirect(`/integracion?prueba=${encodeURIComponent(r)}`);
}
