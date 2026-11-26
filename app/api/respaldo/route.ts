// Respaldo descargable para la dueña: todo lo de la plataforma en un archivo (sin contraseñas).
import { usuarioActual } from "@/lib/auth";
import { leerDB } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const u = await usuarioActual();
  if (u.rol !== "dueno") return new Response("Solo la dueña puede descargar el respaldo.", { status: 403 });
  const db = leerDB();
  const limpio = { ...db, usuarios: db.usuarios.map(({ clave: _c, ...x }) => x) };
  return new Response(JSON.stringify(limpio, null, 2), { headers: { "Content-Type": "application/json",
    "Content-Disposition": `attachment; filename="cecilia-respaldo-${new Date().toISOString().slice(0, 10)}.json"` } });
}
