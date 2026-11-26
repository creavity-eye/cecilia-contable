import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB, sedesVisibles } from "@/lib/db";
import { impuestosDeSede } from "@/lib/panel";
import { ventasSede, mesActual, nombreMes } from "@/lib/cargas";
import Shell, { FaltaCargar, SinSedes } from "../../components/Shell";

const $ = (n: number) => "$" + Math.round(n).toLocaleString("es-CO");

export default async function Impuestos() {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("impuestos")) redirect("/");
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  const mes = mesActual(db);
  const filas = sedes.map((s) => ({ s, v: ventasSede(db, s.id).find((x) => x.mes === mes), t: impuestosDeSede(db, s, mes) }));
  const faltan = filas.filter((f) => !f.v).map(({ s }) => ({ tipo: "ventas_mes" as const, sedeId: s.id, sede: s.nombre, mes }));
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">7 · Conciliación de impuestos · {nombreMes(mes)}</h1>
      <p className="text-sm text-stone-500 mb-2">ICA según los ingresos y el municipio de cada sede, avisos y tableros, y cruce de ReteICA, retención en la fuente e impuesto al consumo.</p>
      <p className="text-xs text-amber-700 mb-4">Fuentes en docs/FUENTES.md. INC 8 % (ET art. 512-1). ICA: Bogotá 13,8 ‰ vigente, Medellín 10 ‰; Chía y avisos y tableros por confirmar en el estatuto municipal.</p>
      {sedes.length === 0 && <SinSedes u={u} />}
      {faltan.length > 0 && <div className="mb-4"><FaltaCargar faltan={faltan} /></div>}
      {filas.some((f) => f.v) && <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-3">Sede</th><th>Municipio</th><th>Ventas antes de INC</th><th>INC 8 %</th><th>ICA (‰)</th><th>Avisos y tableros</th><th>ReteICA a descontar</th><th>ICA neto</th><th>Retefuente a favor</th><th>Retefuente practicada (por pagar)</th></tr></thead>
          <tbody>{filas.filter((f) => f.v).map(({ s, v, t }) => (
            <tr key={s.id} className="border-t"><td className="p-3 font-medium">{s.nombre}</td><td>{s.municipio}</td><td>{$(v!.ventas)}</td><td>{$(t.inc)}</td>
              <td>{$(t.ica)} ({s.tarifaIcaPorMil})</td><td>{s.cobraAvisos === false ? "No aplica" : $(t.avisos)}</td><td>{$(t.reteIcaDescontar)}</td><td className="font-medium">{$(t.icaNeto)}</td><td>{$(t.reteFuenteAFavor)}</td><td>{$(t.retePracticada)}</td></tr>))}</tbody></table>
      </div>}
    </Shell>
  );
}
