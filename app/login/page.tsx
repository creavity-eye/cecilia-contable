import { leerDB } from "@/lib/db";
import { entrar } from "@/lib/actions";

import { connection } from "next/server";

export default async function Login() {
  await connection();
  const db = leerDB();
  const etiqueta = { dueno: "Dueño", contador: "Contador", colaborador: "Colaborador" };
  return (
    <main className="min-h-screen grid place-items-center bg-stone-100 p-4">
      <form action={entrar} className="w-full max-w-sm bg-white rounded-2xl shadow p-8 space-y-4">
        <h1 className="text-2xl font-bold text-emerald-900">Cecilia · Contabilidad</h1>
        <p className="text-sm text-stone-500">Demo con datos de prueba. Elige con quién entrar.</p>
        <select name="uid" className="w-full border rounded-lg p-2">
          {db.usuarios.filter((u) => u.activo).map((u) => (
            <option key={u.id} value={u.id}>{u.nombre} — {etiqueta[u.rol]}</option>
          ))}
        </select>
        <button className="w-full bg-emerald-700 text-white rounded-lg py-2 font-medium">Entrar</button>
      </form>
    </main>
  );
}
