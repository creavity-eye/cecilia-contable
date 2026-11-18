"use server";
import { revalidatePath } from "next/cache";
import { leerDB, guardarDB } from "./db";
import { usuarioActual } from "./auth";
import { xmlPrueba, PROVEEDORES_PRUEBA } from "./causacion";

export async function cargarXML(fd: FormData) {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("soportes")) return;
  const sedeId = String(fd.get("sedeId"));
  if (u.rol === "colaborador" && !u.sedes.includes(sedeId)) return;
  const db = leerDB(); db.xmlCargados ??= [];
  for (const f of fd.getAll("xml")) {
    if (f instanceof File && f.size > 0) db.xmlCargados.push({ sedeId, xml: await f.text() });
  }
  guardarDB(db); revalidatePath("/modulos/facturas");
}

export async function cargarMuestras() {
  const u = await usuarioActual(); if (u.rol === "colaborador") return;
  const db = leerDB(); db.xmlCargados = [];
  db.sedes.forEach((s, i) => PROVEEDORES_PRUEBA.forEach(([nit, nom], j) => {
    const n = i * 10 + j;
    db.xmlCargados!.push({ sedeId: s.id, xml: xmlPrueba(n, nit, nom, 800000 + ((n * 373211) % 4200000)) });
  }));
  db.xmlCargados.push({ sedeId: db.sedes[0].id, xml: xmlPrueba(99, "900111222", "Carnes del Sabana SAS", 350000, true) });
  guardarDB(db); revalidatePath("/modulos/facturas");
}

export async function aprobarFactura(fd: FormData) {
  const u = await usuarioActual(); if (u.rol === "colaborador") return;
  const db = leerDB(); const i = Number(fd.get("i"));
  if (db.xmlCargados?.[i]) db.xmlCargados[i].aprobado = true;
  guardarDB(db); revalidatePath("/modulos/facturas");
}
