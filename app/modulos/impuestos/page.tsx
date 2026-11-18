import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB, sedesVisibles } from "@/lib/db";
import { impuestosSede } from "@/lib/modulos";
import Shell from "../../components/Shell";

const $ = (n: number) => "$" + Math.round(n).toLocaleString("es-CO");

export default async function Impuestos() {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("impuestos")) redirect("/");
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  const filas = sedes.map((s, i) => {
    const v = db.ventas.find((x) => x.sedeId === s.id && x.mes === "2026-10")!;
    return { s, v, t: impuestosSede(v.ventas, s.tarifaIcaPorMil, true, Math.round(v.ventas * 0.0004 * (i + 1)), Math.round(v.ventas * 0.001)) };
  });
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">7 · Conciliación de impuestos · octubre 2026</h1>
      <p className="text-sm text-stone-500 mb-2">ICA según los ingresos y el municipio de cada sede, avisos y tableros, y cruce de ReteICA, retención en la fuente e impuesto al consumo.</p>
      <p className="text-xs text-amber-700 mb-4">⚠ Tarifas de ICA por municipio y avisos y tableros: valores de ejemplo, pendientes de verificar contra los acuerdos municipales vigentes. INC 8 %: verificar responsabilidad del contribuyente.</p>
      <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-3">Sede</th><th>Municipio</th><th>Ingresos</th><th>INC 8 %</th><th>ICA (‰)</th><th>Avisos y tableros</th><th>ReteICA a descontar</th><th>ICA neto</th><th>Retefuente a favor</th></tr></thead>
          <tbody>{filas.map(({ s, v, t }) => (
            <tr key={s.id} className="border-t"><td className="p-3 font-medium">{s.nombre}</td><td>{s.municipio}</td><td>{$(v.ventas)}</td><td>{$(t.inc)}</td>
              <td>{$(t.ica)} ({s.tarifaIcaPorMil})</td><td>{$(t.avisos)}</td><td>{$(t.reteIcaDescontar)}</td><td className="font-medium">{$(t.icaNeto)}</td><td>{$(t.reteFuenteAFavor)}</td></tr>))}</tbody></table>
      </div>
    </Shell>
  );
}
