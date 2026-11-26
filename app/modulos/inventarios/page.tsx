import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB, sedesVisibles } from "@/lib/db";
import { cruzarInventario, sugerirCompras } from "@/lib/modulos";
import { inventarioSede, nombreMes } from "@/lib/cargas";
import { DEMO } from "@/lib/config";
import Shell, { DatosEjemplo, FaltaCargar, SinSedes } from "../../components/Shell";

const n = (x: number) => x.toLocaleString("es-CO", { maximumFractionDigits: 1 });

export default async function Inventarios() {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("inventarios")) redirect("/");
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">5 · Inventarios y 4 · Planeación de compras {DEMO && <DatosEjemplo />}</h1>
      <p className="text-sm text-stone-500 mb-4">Platos vendidos × receta estándar = consumo teórico. Se compara con el conteo físico; diferencias de más de 3 % generan un ajuste para el contador.</p>
      {sedes.length === 0 && <SinSedes u={u} />}
      {sedes.map((s) => {
        const r = inventarioSede(db, s);
        if (!r.ok) return <section key={s.id} className="mb-8"><h2 className="font-semibold mb-2">{s.nombre} · {nombreMes(r.mes)}</h2><FaltaCargar faltan={r.faltan} /></section>;
        const d = r.d;
        const filas = cruzarInventario(d, r.conteo, r.recetas);
        const compras = sugerirCompras(filas);
        return (
          <section key={s.id} className="mb-8">
            <h2 className="font-semibold mb-2">{s.nombre}{DEMO ? "" : ` · ${nombreMes(r.mes)}`} · vendidos: {Object.entries(d.vendidos).map(([p, q]) => `${p} ${q}`).join(" · ")}</h2>
            {r.sinReceta.length > 0 && <p className="text-sm text-amber-700 mb-2">⚠ Platos vendidos sin receta cargada (no descuentan insumos): {r.sinReceta.join(", ")}.</p>}
            <div className="bg-white rounded-xl shadow-sm overflow-x-auto mb-3">
              <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-2">Insumo</th><th>Consumo receta</th><th>Saldo sistema</th><th>Conteo físico</th><th>Diferencia</th><th></th></tr></thead>
                <tbody>{filas.map((r) => (
                  <tr key={r.insumo} className="border-t"><td className="p-2">{r.insumo}</td><td>{n(r.consumo)}</td><td>{n(r.teorico)}</td><td>{n(r.fisico)}</td>
                    <td className={r.ajuste ? "text-red-700 font-medium" : ""}>{n(r.dif)} ({(r.pct * 100).toFixed(1)} %)</td>
                    <td>{r.ajuste ? "ajuste por aprobar" : "ok"}</td></tr>))}</tbody></table>
            </div>
            <div className="bg-emerald-50 rounded-xl p-3 text-sm">
              <b>Compra sugerida (7 días):</b> {compras.length ? compras.map((c) => `${c.insumo}: ${n(c.comprar)}`).join(" · ") : "nada por ahora"}
            </div>
          </section>
        );
      })}
    </Shell>
  );
}
