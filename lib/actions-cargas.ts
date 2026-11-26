"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { leerDB, conDB, sedesVisibles } from "./db";
import { usuarioActual } from "./auth";
import { tiposPermitidos, validarCSV } from "./cargas";

// Carga de un CSV de datos reales. Todo o nada: si una fila falla no se guarda nada.
// Rol, sede y permiso se revisan aquí de nuevo (no basta con lo que muestra el formulario).
export async function cargarCSV(fd: FormData) {
  const u = await usuarioActual();
  const tipo = String(fd.get("tipo") || ""), sedeId = String(fd.get("sedeId") || ""), mes = String(fd.get("mes") || "");
  const volver = (q: Record<string, string>): never => redirect(`/cargas?${new URLSearchParams({ tipo, sede: sedeId, mes, ...q })}`);
  const t = tiposPermitidos(u).find((x) => x.id === tipo);
  if (!t) return volver({ error: "No tienes permiso para cargar ese tipo de datos." });
  if (!sedesVisibles(u, leerDB()).some((s) => s.id === sedeId)) return volver({ error: "No tienes acceso a esa sede." });
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return volver({ error: "Elige el mes de los datos." });
  const f = fd.get("archivo");
  if (!(f instanceof File) || f.size === 0) return volver({ error: "Falta el archivo CSV." });
  if (f.size > 2_000_000) return volver({ error: "El archivo supera 2 MB: dividirlo." });
  const r = validarCSV(t.id, await f.text());
  if (!r.ok) return volver({ error: `${f.name}: ${r.errores.length} error(es). No se guardó nada.\n${r.errores.slice(0, 15).join("\n")}`
    + (r.errores.length > 15 ? `\n… y ${r.errores.length - 15} más.` : "") });
  await conDB((db) => {
    db.cargas ??= {};
    ((db.cargas[t.id] ??= {})[sedeId] ??= {})[mes] = { filas: r.filas, cargadoPor: u.nombre, fecha: new Date().toISOString() };
  });
  revalidatePath("/", "layout");
  volver({ ok: `${t.nombre}: ${r.filas.length} fila(s) guardadas.` });
}
