// Monitoreo: Railway (o cualquier pinger) consulta esta ruta. 200 = la plataforma puede leer y escribir sus datos.
import fs from "node:fs";
import path from "node:path";
import { leerDB, rutaDatos } from "@/lib/db";
import { DEMO, faltantesProduccion, faltantesWO } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const r: Record<string, unknown> = { modo: DEMO ? "demo" : "produccion", worldOffice: process.env.WO_MODO ?? "simulado" };
  try {
    const db = leerDB();
    const prueba = path.join(rutaDatos(), ".escritura");
    fs.writeFileSync(prueba, String(Date.now())); fs.unlinkSync(prueba);
    const cola = db.xmlCargados ?? [];
    Object.assign(r, { datos: "ok", sedes: db.sedes.length, usuarios: db.usuarios.length,
      enCola: cola.filter((x) => x.aprobado && !x.envio?.ok).length, conError: cola.filter((x) => x.envio && !x.envio.ok).length,
      faltaConfigurar: [...faltantesProduccion(), ...faltantesWO()] });
    return Response.json({ ok: true, ...r });
  } catch (e) {
    return Response.json({ ok: false, ...r, error: (e as Error).message }, { status: 503 });
  }
}
