// Plantilla CSV de cada tipo de carga: encabezados exactos + una fila de ejemplo. Separador ; y BOM para que Excel la abra bien.
import { usuarioActual } from "@/lib/auth";
import { TIPO, type TipoId } from "@/lib/cargas";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ tipo: string }> }) {
  await usuarioActual();
  const t = TIPO[(await params).tipo as TipoId];
  if (!t) return new Response("Tipo de plantilla desconocido.", { status: 404 });
  const csv = "﻿" + [t.cols.map((c) => c.k), t.ejemplo].map((fila) => fila.join(";")).join("\r\n") + "\r\n";
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="plantilla-${t.id}.csv"` } });
}
