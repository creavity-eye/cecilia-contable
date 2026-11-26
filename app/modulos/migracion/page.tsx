import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB } from "@/lib/db";
import { REGLAS } from "@/lib/causacion";
import Shell from "../../components/Shell";

// Módulo 8: plan de migración a World Office Cloud. El detalle completo está en docs/MIGRACION.md;
// aquí se muestra el estado de los insumos que ya existen en la plataforma (sedes, centros de costo, reglas, terceros).
const FASES = [
  ["1", "Inventario", "PUC, terceros, centros de costo y sedes exportados de WO", "Conteos cuadran con WO"],
  ["2", "Mapeo", "Proveedor → cuenta → centro de costo por sede; tarifas ICA por municipio", "Contador firma la tabla"],
  ["3", "Carga inicial", "Saldos iniciales, inventario de apertura, empleados", "Balance de prueba = WO al corte"],
  ["4", "Paralelo 1 sede", "La sede piloto opera en la plataforma y en el método actual", "Diferencia 0 en el cierre semanal"],
  ["5", "Paralelo todas las sedes", "Se suman las demás sedes", "Diferencia 0 en todas"],
  ["6", "Corte", "La plataforma envía a WO por API", "Primer cierre sin hojas de cálculo"],
];

export default async function Migracion() {
  const u = await usuarioActual();
  if (u.rol === "colaborador") redirect("/");
  const db = leerDB();
  const nits = new Set((db.xmlCargados ?? []).map((x) => x.xml.match(/CompanyID>([^<]+)</)?.[1]).filter(Boolean));
  const sinRegla = [...nits].filter((n) => !REGLAS[n as string]);
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">8 · Migración a World Office Cloud</h1>
      <p className="text-sm text-stone-500 mb-4">World Office sigue siendo el libro oficial, la nómina electrónica y la causación DIAN nativa. La plataforma lo alimenta; no duplica su causación ni su conciliación.</p>
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[["Sedes / centros de costo", db.sedes.length], ["Reglas proveedor → cuenta", Object.keys(REGLAS).length], ["Terceros con facturas", nits.size], ["Terceros sin regla", sinRegla.length]].map(([k, v]) => (
          <div key={k} className="bg-white rounded-xl p-4 shadow-sm"><div className="text-xs text-stone-500">{k}</div><div className="text-2xl font-bold">{v}</div></div>))}
      </section>
      <div className="bg-white rounded-xl shadow-sm overflow-x-auto mb-6">
        <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-3">Semana</th><th>Fase</th><th>Entregable</th><th>Criterio de salida</th></tr></thead>
          <tbody>{FASES.map(([n, f, e, c]) => <tr key={n} className="border-t"><td className="p-3">{n}</td><td className="font-medium">{f}</td><td>{e}</td><td>{c}</td></tr>)}</tbody></table>
      </div>
      <h2 className="font-semibold mb-2">Mapa sede → centro de costo (se exporta a WO)</h2>
      <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-3">Sede</th><th>Municipio</th><th>Centro de costo</th><th>Banco</th><th>ICA (‰)</th></tr></thead>
          <tbody>{db.sedes.map((s) => <tr key={s.id} className="border-t"><td className="p-3">{s.nombre}</td><td>{s.municipio}</td><td>{s.centroCosto}</td><td>{s.banco}</td><td>{s.tarifaIcaPorMil}</td></tr>)}</tbody></table>
      </div>
      {sinRegla.length > 0 && <p className="text-sm text-amber-700 mt-3">Terceros sin regla de causación (el contador los mapea antes del corte): {sinRegla.join(", ")}</p>}
    </Shell>
  );
}
