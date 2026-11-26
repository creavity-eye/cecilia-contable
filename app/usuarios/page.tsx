import { exigirDueno } from "@/lib/auth";
import { leerDB } from "@/lib/db";
import { crearUsuario, alternarUsuario, eliminarUsuario, editarUsuario, reiniciarDemo } from "@/lib/actions";
import Shell from "../components/Shell";
import { DEMO } from "@/lib/config";

const AVISO: Record<string, string> = { correo: "Ya existe un usuario con ese correo.", clave: "La contraseña debe tener al menos 10 caracteres." };

const PERMISOS = ["soportes", "inventarios", "compras", "nomina", "bancos", "impuestos"];
const ROL: Record<string, string> = { dueno: "Dueña", dueño: "Dueña", contador: "Contador", colaborador: "Colaborador" };
const PERM: Record<string, string> = { soportes: "Cargar facturas", inventarios: "Inventarios", compras: "Compras", nomina: "Nómina", bancos: "Bancos", impuestos: "Impuestos" };

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams;
  const u = await exigirDueno();
  const db = leerDB();
  return (
    <Shell u={u}>
      <div className="flex items-center justify-between mb-4"><h1 className="text-2xl font-bold">Usuarios y accesos</h1><span className="flex gap-4 items-center"><a href="/api/respaldo" className="text-sm underline">Descargar respaldo de datos</a>{DEMO && <form action={reiniciarDemo}><button className="text-sm underline text-stone-500">Reiniciar datos de demostración</button></form>}</span></div>
      {error && <p className="mb-4 text-sm bg-red-50 text-red-700 rounded-lg p-3">{AVISO[error] ?? "No se pudo guardar."}</p>}
      {ok && <p className="mb-4 text-sm bg-emerald-50 text-emerald-800 rounded-lg p-3">Acceso creado. Entrégale a la persona su correo y su contraseña por un canal privado.</p>}
      <section className="bg-white rounded-xl shadow-sm divide-y mb-6">
        {db.usuarios.map((x) => (
          <div key={x.id} className="p-3 flex flex-wrap items-center gap-3 text-sm">
            <b className={x.activo ? "" : "line-through text-stone-400"}>{x.nombre}</b>
            <span className="text-stone-500">{x.email}</span>
            <span className="px-2 py-0.5 rounded-full bg-stone-100">{ROL[x.rol] ?? x.rol}</span>
            <span className="text-stone-500">{x.sedes.includes("*") ? "Todas las sedes" : x.sedes.map((id) => db.sedes.find((s) => s.id === id)?.nombre).join(", ")}</span>
            {x.permisos.length > 0 && <span className="text-stone-500">· {x.permisos.map((p) => PERM[p] ?? p).join(", ")}</span>}
            {x.id !== u.id && (
              <span className="ml-auto flex gap-3">
                <form action={alternarUsuario}><input type="hidden" name="id" value={x.id} /><button className="underline">{x.activo ? "Suspender" : "Activar"}</button></form>
                <form action={eliminarUsuario}><input type="hidden" name="id" value={x.id} /><button className="text-red-600 underline">Eliminar</button></form>
              </span>
            )}
            {x.id !== u.id && (
              <details className="w-full"><summary className="cursor-pointer text-emerald-700 underline">Editar</summary>
                <form action={editarUsuario} className="mt-2 space-y-2">
                  <input type="hidden" name="id" value={x.id} />
                  <input name="nombre" defaultValue={x.nombre} className="border rounded-lg p-2 w-full" />
                  <select name="rol" defaultValue={x.rol} className="border rounded-lg p-2 w-full"><option value="colaborador">Colaborador</option><option value="contador">Contador</option></select>
                  <div>{db.sedes.map((s) => <label key={s.id} className="mr-4"><input type="checkbox" name="sedes" value={s.id} defaultChecked={x.sedes.includes(s.id)} /> {s.nombre}</label>)}</div>
                  <div>{PERMISOS.map((p) => <label key={p} className="mr-4"><input type="checkbox" name="permisos" value={p} defaultChecked={x.permisos.includes(p as never)} /> {PERM[p]}</label>)}</div>
                  {!DEMO && <input name="clave" type="password" minLength={10} placeholder="Nueva contraseña (vacío = no cambiar)" className="border rounded-lg p-2 w-full" />}
                  <button className="bg-emerald-700 text-white rounded-lg px-3 py-1">Guardar cambios</button>
                </form>
              </details>
            )}
          </div>
        ))}
      </section>

      <form action={crearUsuario} className="bg-white rounded-xl shadow-sm p-4 space-y-3 max-w-xl">
        <h2 className="font-semibold">Dar acceso a alguien</h2>
        <input name="nombre" required placeholder="Nombre" className="w-full border rounded-lg p-2" />
        <input name="email" type="email" required placeholder="Correo" className="w-full border rounded-lg p-2" />
        {!DEMO && <input name="clave" type="password" required minLength={10} placeholder="Contraseña inicial (mínimo 10)" className="w-full border rounded-lg p-2" />}
        <select name="rol" className="w-full border rounded-lg p-2">
          <option value="colaborador">Colaborador (solo lo que le habilites)</option>
          <option value="contador">Contador (revisa y aprueba todo)</option>
        </select>
        <fieldset><legend className="text-sm text-stone-500">Sedes (colaborador)</legend>
          {db.sedes.map((s) => <label key={s.id} className="mr-4 text-sm"><input type="checkbox" name="sedes" value={s.id} /> {s.nombre}</label>)}
        </fieldset>
        <fieldset><legend className="text-sm text-stone-500">Qué puede hacer (colaborador)</legend>
          {PERMISOS.map((p) => <label key={p} className="mr-4 text-sm"><input type="checkbox" name="permisos" value={p} /> {PERM[p]}</label>)}
        </fieldset>
        <button className="bg-emerald-700 text-white rounded-lg px-4 py-2">Crear acceso</button>
      </form>
    </Shell>
  );
}
