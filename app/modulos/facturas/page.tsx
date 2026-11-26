import { usuarioActual } from "@/lib/auth";
import { redirect } from "next/navigation";
import { leerDB, sedesVisibles } from "@/lib/db";
import { leerUBL, causar, aDocumentoWO } from "@/lib/causacion";
import { cargarXML, cargarMuestras, aprobarFactura } from "@/lib/actions-modulos";
import { DEMO } from "@/lib/config";
import Shell from "../../components/Shell";

const $ = (n: number) => n ? "$" + n.toLocaleString("es-CO") : "";

export default async function Facturas({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const u = await usuarioActual();
  if (u.rol === "colaborador" && !u.permisos.includes("soportes")) redirect("/");
  const { error } = await searchParams;
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  const ids = new Set(sedes.map((s) => s.id));
  const items = (db.xmlCargados ?? []).map((x, i) => ({ ...x, i })).filter((x) => ids.has(x.sedeId)).map((x) => {
    const sede = db.sedes.find((s) => s.id === x.sedeId)!;
    const c = causar(leerUBL(x.xml, x.sedeId), sede.centroCosto);
    const fid = c.factura.cufe || c.factura.id;
    return { ...x, sede, c, fid };
  });
  const puedeCargar = true; // el colaborador sin permiso "soportes" ya fue redirigido
  const contador = u.rol !== "colaborador";
  const dueno = u.rol === "dueno";

  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">1 · Causación de facturas de compra</h1>
      <p className="text-sm text-stone-500 mb-4">World Office Cloud ya trae las facturas desde la DIAN. Aquí se aplican las reglas de cuenta, centro de costo y sede, y el contador aprueba antes de enviar.</p>

      <div className="flex flex-wrap gap-3 mb-6">
        {puedeCargar && (
          <form action={cargarXML} className="bg-white rounded-xl shadow-sm p-3 flex flex-wrap gap-2 items-center text-sm">
            <select name="sedeId" className="border rounded p-1">{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
            <input type="file" name="xml" accept=".xml" multiple />
            <button className="bg-emerald-700 text-white rounded px-3 py-1">Cargar XML</button>
          </form>
        )}
        {dueno && DEMO && sedes.length > 0 && <form action={cargarMuestras}><button className="bg-white rounded-xl shadow-sm p-3 text-sm">Cargar facturas de prueba</button></form>}
      </div>

      {error && <p className="mb-4 text-sm text-red-700">XML no reconocido como factura electrónica: {error}</p>}

      <div className="space-y-3">
        {items.map(({ fid, sede, c, aprobado }) => (
          <details key={fid} className="bg-white rounded-xl shadow-sm">
            <summary className="p-3 flex flex-wrap gap-3 items-center text-sm cursor-pointer">
              <span className={`text-xs px-2 py-0.5 rounded-full ${aprobado ? "bg-emerald-100 text-emerald-800" : c.avisos.length > 0 ? "bg-amber-100 text-amber-800" : "bg-stone-100"}`}>{aprobado ? "aprobada → cola WO" : "por aprobar"}</span>
              <b>{c.factura.tipo === "nota_credito" ? "Nota crédito" : "Factura"} {c.factura.id}</b>
              <span>{c.factura.proveedor}</span><span className="text-stone-500">{sede.nombre}</span>
              {contador && <span className="ml-auto font-medium">{$(c.factura.total)}</span>}
            </summary>
            {contador ? (
            <div className="p-3 border-t text-sm space-y-2">
              <p>Regla aplicada: <b>{c.regla}</b> · Centro de costo {sede.centroCosto} · {c.cuadra ? "✔ cuadra" : "✖ no cuadra"}</p>
              {c.avisos.map((a) => <p key={a} className="text-amber-700">⚠ {a}</p>)}
              <table className="w-full"><thead className="text-left text-stone-500"><tr><th>Cuenta</th><th>Nombre</th><th>Débito</th><th>Crédito</th><th>CC</th></tr></thead>
                <tbody>{c.lineas.map((l) => <tr key={l.cuenta} className="border-t"><td>{l.cuenta}</td><td>{l.nombre}</td><td>{$(l.debito)}</td><td>{$(l.credito)}</td><td>{l.centroCosto}</td></tr>)}</tbody></table>
              <details><summary className="text-stone-500 cursor-pointer">Documento que se enviará a World Office (JSON)</summary>
                <pre className="bg-stone-50 p-2 overflow-x-auto text-xs">{JSON.stringify(aDocumentoWO(c, sede.nombre), null, 2)}</pre></details>
              {contador && !aprobado && <form action={aprobarFactura}><input type="hidden" name="id" value={fid} /><button className="bg-emerald-700 text-white rounded px-3 py-1">Aprobar causación</button></form>}
            </div>
            ) : <p className="p-3 border-t text-sm text-stone-500">Soporte cargado. El contador revisa la causación.</p>}
          </details>
        ))}
        {items.length === 0 && <p className="text-sm text-stone-500">Aún no hay facturas cargadas.</p>}
      </div>
    </Shell>
  );
}
