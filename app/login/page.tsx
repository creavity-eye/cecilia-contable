import { leerDB } from "@/lib/db";
import { entrar } from "@/lib/actions";
import { DEMO, faltantesProduccion } from "@/lib/config";
import { connection } from "next/server";

const ERRORES: Record<string, string> = {
  datos: "Correo o contraseña incorrectos.",
  bloqueado: "Demasiados intentos. Espera 15 minutos e intenta de nuevo.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await connection();
  const { error } = await searchParams;
  const falta = faltantesProduccion();
  if (falta.length) return (
    <main className="min-h-screen grid place-items-center bg-stone-100 p-4">
      <div className="max-w-md bg-white rounded-2xl shadow p-8 text-sm"><h1 className="text-xl font-bold mb-2">Falta configurar la plataforma</h1>
        <p className="mb-2">Antes de abrirla hay que definir en Railway:</p><ul className="list-disc ml-5">{falta.map((f) => <li key={f}>{f}</li>)}</ul></div>
    </main>);
  const db = leerDB();
  const etiqueta = { dueno: "Dueña", contador: "Contador", colaborador: "Colaborador" };
  return (
    <main className="min-h-screen grid place-items-center bg-stone-100 p-4">
      <form action={entrar} className="w-full max-w-sm bg-white rounded-2xl shadow p-8 space-y-4">
        <h1 className="text-2xl font-bold text-emerald-900">Cecilia · Contabilidad</h1>
        {error && <p className="text-sm bg-red-50 text-red-700 rounded-lg p-2">{ERRORES[error] ?? "No se pudo entrar."}</p>}
        {DEMO ? (<>
          <p className="text-sm text-stone-500">Demo con datos de prueba. Elige con quién entrar.</p>
          <select name="uid" className="w-full border rounded-lg p-2">
            {db.usuarios.filter((u) => u.activo).map((u) => <option key={u.id} value={u.id}>{u.nombre} — {etiqueta[u.rol]}</option>)}
          </select>
        </>) : (<>
          <input name="email" type="email" required autoComplete="username" placeholder="Correo" className="w-full border rounded-lg p-2" />
          <input name="clave" type="password" required autoComplete="current-password" placeholder="Contraseña" className="w-full border rounded-lg p-2" />
        </>)}
        <button className="w-full bg-emerald-700 text-white rounded-lg py-2 font-medium">Entrar</button>
      </form>
    </main>
  );
}
