import Link from "next/link";
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth";
import { leerDB, sedesVisibles } from "@/lib/db";
import { tiposPermitidos, carga, nombreMes, mesHoy } from "@/lib/cargas";
import { cargarCSV } from "@/lib/actions-cargas";
import { DEMO } from "@/lib/config";
import Shell, { SinSedes } from "../components/Shell";

type Q = { tipo?: string; sede?: string; mes?: string; ok?: string; error?: string };

export default async function Cargas({ searchParams }: { searchParams: Promise<Q> }) {
  const u = await usuarioActual();
  const tipos = tiposPermitidos(u);
  if (!tipos.length) redirect("/");
  const q = await searchParams;
  const db = leerDB();
  const sedes = sedesVisibles(u, db);
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold">Cargar datos</h1>
      <p className="text-sm text-stone-500 mb-4">Los módulos calculan con lo que se carga aquí: un archivo CSV (UTF-8, separado por punto y coma o coma, con encabezados) por tipo, sede y mes. Cargar de nuevo el mismo tipo, sede y mes reemplaza lo anterior. Si una fila tiene un error no se guarda nada.
        {DEMO && " En modo demostración los módulos siguen mostrando los datos de ejemplo."}</p>
      {q.ok && <p className="mb-4 text-sm bg-emerald-50 text-emerald-800 rounded-lg p-3">Carga guardada · {q.ok}</p>}
      {q.error && <p className="mb-4 text-sm bg-red-50 text-red-700 rounded-lg p-3 whitespace-pre-line">{q.error}</p>}

      {sedes.length === 0 ? <SinSedes u={u} /> : (
        <form action={cargarCSV} className="bg-white rounded-xl shadow-sm p-4 flex flex-wrap gap-3 items-end text-sm mb-6">
          <label className="flex flex-col gap-1">Tipo de datos
            <select name="tipo" defaultValue={q.tipo} className="border rounded p-1">{tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
          <label className="flex flex-col gap-1">Sede
            <select name="sedeId" defaultValue={q.sede} className="border rounded p-1">{sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
          <label className="flex flex-col gap-1">Mes de los datos
            <input type="month" name="mes" required defaultValue={q.mes || mesHoy()} className="border rounded p-1" /></label>
          <label className="flex flex-col gap-1">Archivo CSV
            <input type="file" name="archivo" accept=".csv,text/csv" required /></label>
          <button className="bg-emerald-700 text-white rounded px-3 py-1.5">Cargar</button>
        </form>
      )}

      <h2 className="font-semibold mb-2">Qué está cargado</h2>
      <div className="bg-white rounded-xl shadow-sm overflow-x-auto mb-6">
        <table className="w-full text-sm"><thead className="bg-stone-50 text-left"><tr><th className="p-2">Tipo</th><th>Sede</th><th>Último mes</th><th>Filas</th><th>Cargado por</th><th>Fecha</th></tr></thead>
          <tbody>{tipos.flatMap((t) => sedes.map((s) => {
            const c = carga(db, t.id, s.id);
            return (
              <tr key={t.id + s.id} className="border-t">
                <td className="p-2">{t.nombre}</td><td>{s.nombre}</td>
                {c ? <><td>{nombreMes(c.mes)}</td><td>{c.filas.length}</td><td>{c.cargadoPor}</td><td>{new Date(c.fecha).toLocaleString("es-CO", { timeZone: "America/Bogota" })}</td></>
                  : <td colSpan={4} className="text-amber-700">sin cargar</td>}
              </tr>
            );
          }))}</tbody></table>
      </div>

      <h2 className="font-semibold mb-2">Plantillas</h2>
      <p className="text-xs text-stone-500 mb-2">Fechas AAAA-MM-DD o DD/MM/AAAA. Números sin símbolos o con $; decimales con coma (0,35); un punto seguido de tres cifras se lee como separador de miles (1.500 = mil quinientos).</p>
      <div className="grid md:grid-cols-2 gap-3">
        {tipos.map((t) => (
          <div key={t.id} className="bg-white rounded-xl shadow-sm p-3 text-sm">
            <div className="flex items-center gap-2"><b>{t.nombre}</b><Link href={t.ruta} className="text-xs text-stone-500 underline">módulo</Link>
              <a href={`/api/plantilla/${t.id}`} className="ml-auto text-emerald-700 underline">Descargar plantilla</a></div>
            <code className="block text-xs bg-stone-50 rounded p-1 my-1 break-all">{t.cols.map((c) => c.k).join(";")}</code>
            <p className="text-xs text-stone-500">{t.ayuda}</p>
          </div>
        ))}
      </div>
    </Shell>
  );
}
