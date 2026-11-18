import { usuarioActual } from "@/lib/auth";
import { leerDB, sedesVisibles } from "@/lib/db";
import { aprobar } from "@/lib/actions";
import Shell from "./components/Shell";

const cop = (n: number) => "$" + Math.round(n / 1e6).toLocaleString("es-CO") + " M";
const pct = (n: number) => (n * 100).toFixed(1) + " %";

export default async function Panel() {
  const u = await usuarioActual();
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  const ids = new Set(sedes.map((s) => s.id));
  const mes = "2026-10";
  const filas = sedes.map((s) => {
    const v = db.ventas.find((x) => x.sedeId === s.id && x.mes === mes)!;
    const pend = db.pendientes.filter((p) => p.sedeId === s.id && p.estado !== "aprobado");
    const utilidad = v.ventas - v.costoAlimento - v.nomina - v.gastos;
    const inc = v.ventas * 0.08; // impuesto al consumo 8 %: verificar base gravable antes del video
    const ica = (v.ventas * s.tarifaIcaPorMil) / 1000;
    return { s, v, pend, utilidad, inc, ica, alertas: pend.filter((p) => p.estado === "error").length };
  });
  const tot = filas.reduce((a, f) => ({ ventas: a.ventas + f.v.ventas, util: a.util + f.utilidad, imp: a.imp + f.inc + f.ica, pend: a.pend + f.pend.length }), { ventas: 0, util: 0, imp: 0, pend: 0 });
  const pendientes = db.pendientes.filter((p) => ids.has(p.sedeId) && p.estado !== "aprobado");
  const verValores = u.rol !== "colaborador";

  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold mb-1">Panel de control · octubre 2026</h1>
      <p className="text-sm text-stone-500 mb-5">{sedes.length} sede(s) visibles para tu rol</p>

      {verValores && (
        <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[["Ventas", cop(tot.ventas)], ["Utilidad operativa", cop(tot.util)], ["Impuestos por pagar", cop(tot.imp)], ["Pendientes contador", String(tot.pend)]].map(([k, v]) => (
            <div key={k} className="bg-white rounded-xl p-4 shadow-sm"><div className="text-xs text-stone-500">{k}</div><div className="text-2xl font-bold">{v}</div></div>
          ))}
        </section>
      )}

      <section className="bg-white rounded-xl shadow-sm overflow-x-auto mb-6">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left"><tr>
            <th className="p-3">Sede</th><th>Municipio</th>
            {verValores && <><th>Ventas</th><th>Costo alimento</th><th>Nómina</th><th>Utilidad</th></>}
            <th>Pendientes</th><th>Estado</th></tr></thead>
          <tbody>{filas.map((f) => {
            const semaforo = f.alertas > 0 ? "bg-red-500" : f.pend.length > 4 ? "bg-amber-400" : "bg-emerald-500";
            return (
              <tr key={f.s.id} className="border-t">
                <td className="p-3 font-medium">{f.s.nombre}</td><td>{f.s.municipio}</td>
                {verValores && <><td>{cop(f.v.ventas)}</td><td>{pct(f.v.costoAlimento / f.v.ventas)}</td><td>{pct(f.v.nomina / f.v.ventas)}</td><td>{cop(f.utilidad)}</td></>}
                <td>{f.pend.length}</td>
                <td><span className={`inline-block w-3 h-3 rounded-full ${semaforo}`} /> {f.alertas ? `${f.alertas} con error` : "ok"}</td>
              </tr>);
          })}</tbody>
        </table>
      </section>

      <h2 className="text-lg font-semibold mb-2">Bandeja de aprobación → World Office</h2>
      <section className="bg-white rounded-xl shadow-sm divide-y">
        {pendientes.slice(0, 12).map((p) => (
          <div key={p.id} className="p-3 flex items-center gap-3 text-sm">
            <span className={`text-xs px-2 py-0.5 rounded-full ${p.estado === "error" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>{p.estado === "error" ? "error" : "por aprobar"}</span>
            <span className="flex-1">{p.descripcion} · {db.sedes.find((s) => s.id === p.sedeId)?.nombre}</span>
            {verValores && <span>{cop(p.valor)}</span>}
            {u.rol !== "colaborador" && <form action={aprobar}><input type="hidden" name="id" value={p.id} /><button className="text-emerald-700 font-medium">Aprobar</button></form>}
          </div>
        ))}
        {pendientes.length === 0 && <p className="p-3 text-sm text-stone-500">Sin pendientes.</p>}
      </section>
    </Shell>
  );
}
