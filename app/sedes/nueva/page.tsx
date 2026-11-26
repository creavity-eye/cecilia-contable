import { exigirDueno } from "@/lib/auth";
import { crearSede } from "@/lib/actions";
import Shell from "../../components/Shell";

export default async function NuevaSede() {
  const u = await exigirDueno();
  return (
    <Shell u={u}>
      <h1 className="text-2xl font-bold mb-4">Agregar una sede</h1>
      <form action={crearSede} className="bg-white rounded-xl shadow-sm p-4 space-y-3 max-w-xl">
        <input name="nombre" required placeholder="Nombre de la sede (ej. Cecilia Usaquén)" className="w-full border rounded-lg p-2" />
        <input name="municipio" required placeholder="Municipio" className="w-full border rounded-lg p-2" />
        <input name="banco" required placeholder="Banco principal" className="w-full border rounded-lg p-2" />
        <input name="ica" type="number" step="0.01" placeholder="Tarifa ICA (por mil)" className="w-full border rounded-lg p-2" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="cobraAvisos" defaultChecked /> El municipio cobra avisos y tableros (15 % sobre el ICA)</label>
        <p className="text-xs text-stone-500">El centro de costo se asigna solo. No hace falta nadie técnico.</p>
        <button className="bg-emerald-700 text-white rounded-lg px-4 py-2">Crear sede</button>
      </form>
    </Shell>
  );
}
