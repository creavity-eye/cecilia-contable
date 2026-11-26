import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB, sedesVisibles } from "@/lib/db";
import { impuestosDeSede } from "@/lib/panel";
import Shell from "../../components/Shell";

const $ = (n: number) => "$" + Math.round(n).toLocaleString("es-CO");

export default async function Impuestos() {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("impuestos")) redirect("/");
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  const filas = sedes.map((s) => {
    const v = db.ventas.find((x) => x.sedeId === s.id && x.mes === "2026-10")!;
    return { s, v, t: impuestosDeSede(db, s) };
  });
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">7 · Conciliación de impuestos · octubre 2026</h1>
      <p className="text-sm text-stone-500 mb-2">ICA según los ingresos y el municipio de cada sede, avisos y tableros, y cruce de ReteICA, retención en la fuente e impuesto al consumo.</p>
      <p className="text-xs text-amber-700 mb-4">Fuentes en docs/FUENTES.md. INC 8 % (ET art. 512-1). ICA: Bogotá 13,8 ‰ vigente, Medellín 10 ‰; Chía y avisos y tableros por confirmar en el estatuto municipal.</p>
      <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-3">Sede</th><th>Municipio</th><th>Ventas antes de INC</th><th>INC 8 %</th><th>ICA (‰)</th><th>Avisos y tableros</th><th>ReteICA a descontar</th><th>ICA neto</th><th>Retefuente a favor</th><th>Retefuente practicada (por pagar)</th></tr></thead>
          <tbody>{filas.map(({ s, v, t }) => (
            <tr key={s.id} className="border-t"><td className="p-3 font-medium">{s.nombre}</td><td>{s.municipio}</td><td>{$(v.ventas)}</td><td>{$(t.inc)}</td>
              <td>{$(t.ica)} ({s.tarifaIcaPorMil})</td><td>{s.cobraAvisos === false ? "No aplica" : $(t.avisos)}</td><td>{$(t.reteIcaDescontar)}</td><td className="font-medium">{$(t.icaNeto)}</td><td>{$(t.reteFuenteAFavor)}</td><td>{$(t.retePracticada)}</td></tr>))}</tbody></table>
      </div>
    </Shell>
  );
}
